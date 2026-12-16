"""Contrato JSON da API (entrada, saída e erros).

O Pydantic valida a forma de cada campo. Regras que dependem do lote inteiro,
como IDs únicos, ficam em `services/validator.py`.
"""

from datetime import UTC, datetime, timedelta
from ipaddress import ip_address
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field
from pydantic_core import PydanticCustomError

from backend.config import MAX_EVENTS, MAX_ID_LENGTH, MAX_USERNAME_LENGTH
from backend.models.event import AuthStatus
from backend.models.rules import DetectionConfig

# ---------------------------------------------------------------------------
# Validadores de campo
# ---------------------------------------------------------------------------

# Um dia de folga em cada ponta do calendário do Python (anos 1 a 9999). Nenhum
# fuso se afasta 24 h do UTC, então converter um instante aceito para UTC ou
# para o fuso da AUTH-003 nunca sai do calendário (o que seria um erro 500).
_FIRST_INSTANT = datetime.min.replace(tzinfo=UTC) + timedelta(days=1)
_LAST_INSTANT = datetime.max.replace(tzinfo=UTC) - timedelta(days=1)


def _parse_timestamp(value: Any) -> datetime:
    """Aceita somente ISO 8601 com data, hora e fuso (ex.: 2026-12-09T14:00:00Z)."""
    if isinstance(value, datetime):
        parsed = value
    elif isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value)
        except ValueError:
            raise PydanticCustomError(
                "timestamp_format",
                "Timestamp inválido: use ISO 8601 com data, hora e fuso "
                "(ex.: '2026-12-09T14:00:00Z').",
            ) from None
    else:
        raise PydanticCustomError(
            "timestamp_type",
            "O timestamp deve ser um texto ISO 8601 (ex.: '2026-12-09T14:00:00Z').",
        )
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        raise PydanticCustomError(
            "timestamp_timezone",
            "O timestamp deve incluir hora e fuso horário (ex.: 'Z' ou '-03:00').",
        )
    if not _FIRST_INSTANT <= parsed <= _LAST_INSTANT:
        raise PydanticCustomError(
            "timestamp_range",
            "Timestamp fora do intervalo suportado: use instantes entre "
            "0001-01-02T00:00:00Z e 9999-12-30T23:59:59Z.",
        )
    return parsed


def _check_ip(value: str) -> str:
    try:
        ip_address(value)
    except ValueError:
        raise PydanticCustomError(
            "ip_address", "Endereço IP inválido: informe um IPv4 ou IPv6 válido."
        ) from None
    return value


def _reject_blank(value: str) -> str:
    if not value.strip():
        raise PydanticCustomError("blank_string", "Não pode ser vazio nem conter apenas espaços.")
    return value


Timestamp = Annotated[datetime, BeforeValidator(_parse_timestamp)]
IpAddressText = Annotated[str, AfterValidator(_check_ip)]
EventId = Annotated[
    str, Field(min_length=1, max_length=MAX_ID_LENGTH), AfterValidator(_reject_blank)
]
Username = Annotated[
    str, Field(min_length=1, max_length=MAX_USERNAME_LENGTH), AfterValidator(_reject_blank)
]

# ---------------------------------------------------------------------------
# Entrada
# ---------------------------------------------------------------------------


class EventIn(BaseModel):
    """Evento de autenticação como recebido no lote."""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "id": "E01",
                    "timestamp": "2026-12-09T14:00:00Z",
                    "source_ip": "192.0.2.45",
                    "username": "usuario1",
                    "status": "failure",
                }
            ]
        },
    )

    id: EventId = Field(description="Identificador único do evento no lote.")
    timestamp: Timestamp = Field(description="ISO 8601 com fuso obrigatório.")
    source_ip: IpAddressText = Field(description="IPv4 ou IPv6 de origem.")
    username: Username = Field(description="Conta usada na tentativa (diferencia maiúsculas).")
    status: AuthStatus = Field(description="Resultado da autenticação.")


class TargetPair(BaseModel):
    """Alvo da AUTH-002: par IP de origem + conta."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    source_ip: IpAddressText
    username: Username


class ExpectedTargets(BaseModel):
    """Alvos que o usuário espera que cada regra detecte (validação de cenário).

    `null` ou ausente: a regra não é validada. Lista vazia: espera-se nenhum alerta.
    """

    model_config = ConfigDict(extra="forbid")

    auth_001: list[IpAddressText] | None = Field(
        None, max_length=MAX_EVENTS, description="IPs esperados na AUTH-001."
    )
    auth_002: list[TargetPair] | None = Field(
        None, max_length=MAX_EVENTS, description="Pares IP + conta esperados na AUTH-002."
    )
    auth_003: list[Username] | None = Field(
        None, max_length=MAX_EVENTS, description="Contas esperadas na AUTH-003."
    )


class AnalyzeRequest(BaseModel):
    """Corpo de `POST /api/analyze`."""

    model_config = ConfigDict(extra="forbid")

    events: list[EventIn] = Field(
        max_length=MAX_EVENTS, description=f"Lote de eventos (0 a {MAX_EVENTS})."
    )
    rules: DetectionConfig = Field(
        default_factory=DetectionConfig, description="Parâmetros das regras; omitidos = padrão."
    )
    expected_targets: ExpectedTargets | None = Field(
        None, description="Opcional: alvos esperados por regra para validar o cenário."
    )


# ---------------------------------------------------------------------------
# Saída
# ---------------------------------------------------------------------------


class AlertOut(BaseModel):
    rule_id: str = Field(examples=["AUTH-001"])
    rule_name: str = Field(examples=["Possible Brute Force"])
    message: str = Field(description="Explicação legível de por que o alerta foi gerado.")
    source_ip: str
    username: str | None = Field(description="Conta envolvida; null na AUTH-001 (agrupa por IP).")
    start_time: datetime = Field(description="Instante da primeira evidência (UTC).")
    end_time: datetime = Field(description="Instante da última evidência (UTC).")
    failure_count: int | None = Field(description="Falhas contadas; null na AUTH-003.")
    evidence_ids: list[str] = Field(description="IDs dos eventos que justificam o alerta.")


class AnalysisSummary(BaseModel):
    total_events: int
    failed_events: int
    successful_events: int
    total_alerts: int
    alerts_by_rule: dict[str, int]


class RuleValidationOut(BaseModel):
    rule_id: str
    passed: bool
    expected: list[str | TargetPair]
    detected: list[str | TargetPair]
    missing: list[str | TargetPair] = Field(description="Esperados que não foram detectados.")
    unexpected: list[str | TargetPair] = Field(description="Detectados que não eram esperados.")


class ScenarioValidationOut(BaseModel):
    passed: bool = Field(description="Verdadeiro se todas as regras validadas passaram.")
    rules: list[RuleValidationOut]


class AnalyzeResponse(BaseModel):
    summary: AnalysisSummary
    alerts: list[AlertOut]
    message: str
    validation: ScenarioValidationOut | None = Field(
        description="Presente apenas quando `expected_targets` foi informado."
    )
    rules: DetectionConfig = Field(description="Parâmetros efetivamente usados na análise.")


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str


# ---------------------------------------------------------------------------
# Erros
# ---------------------------------------------------------------------------


class ErrorDetail(BaseModel):
    index: int | None = Field(None, description="Posição do evento no lote (base 0), se houver.")
    event_id: str | None = Field(None, description="`id` do evento, quando legível.")
    field: str | None = Field(None, description="Campo com problema.")
    message: str


class ErrorBody(BaseModel):
    code: str = Field(examples=["VALIDATION_ERROR"])
    message: str
    details: list[ErrorDetail] = Field(default_factory=list)


class ErrorResponse(BaseModel):
    error: ErrorBody
