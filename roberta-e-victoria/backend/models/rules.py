"""Parâmetros configuráveis das regras de detecção.

São modelos Pydantic para que os limites sejam validados em um só lugar, tanto
quando chegam pela API quanto quando o motor é usado diretamente em testes.
"""

import re
from datetime import time
from functools import cache
from typing import Annotated
from zoneinfo import ZoneInfo, available_timezones

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic_core import PydanticCustomError

from backend.config import (
    MIN_FAILURES_MAX,
    MIN_FAILURES_MIN,
    WINDOW_SECONDS_MAX,
    WINDOW_SECONDS_MIN,
)

# [0-9] e não \d: em Python, \d também aceita dígitos de outros alfabetos ("٨", "８").
_HHMM = re.compile(r"([01][0-9]|2[0-3]):[0-5][0-9]")


@cache
def _iana_timezones() -> frozenset[str]:
    """Nomes IANA válidos. Comparar com a lista, e não só tentar `ZoneInfo(nome)`, evita
    aceitar nomes que o sistema de arquivos tolera (no Windows, "America/Sao_Paulo ")."""
    return frozenset(available_timezones())


MinFailures = Annotated[
    int,
    Field(
        strict=True,
        ge=MIN_FAILURES_MIN,
        le=MIN_FAILURES_MAX,
        description=f"Quantidade mínima de falhas ({MIN_FAILURES_MIN} a {MIN_FAILURES_MAX}).",
    ),
]
WindowSeconds = Annotated[
    int,
    Field(
        strict=True,
        ge=WINDOW_SECONDS_MIN,
        le=WINDOW_SECONDS_MAX,
        description=f"Janela em segundos ({WINDOW_SECONDS_MIN} a {WINDOW_SECONDS_MAX}).",
    ),
]


class _RuleParams(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class BruteForceParams(_RuleParams):
    """AUTH-001: N ou mais falhas do mesmo IP em uma janela móvel de W segundos."""

    min_failures: MinFailures = 5
    window_seconds: WindowSeconds = 300


class SuccessAfterFailuresParams(_RuleParams):
    """AUTH-002: N ou mais falhas de um par IP + conta seguidas de sucesso em até W segundos."""

    min_failures: MinFailures = 5
    window_seconds: WindowSeconds = 600


class OutOfHoursParams(_RuleParams):
    """AUTH-003: horário permitido [start_time, end_time) no fuso `timezone`, todos os dias."""

    start_time: str = Field("08:00", description="Início permitido, HH:MM (inclusivo).")
    end_time: str = Field("18:00", description="Fim permitido, HH:MM (exclusivo).")
    timezone: str = Field("America/Sao_Paulo", description="Nome IANA do fuso da política.")

    @field_validator("start_time", "end_time")
    @classmethod
    def _check_hhmm(cls, value: str) -> str:
        if not _HHMM.fullmatch(value):
            raise PydanticCustomError(
                "time_format", "Horário inválido: use o formato HH:MM, de 00:00 a 23:59."
            )
        return value

    @field_validator("timezone")
    @classmethod
    def _check_timezone(cls, value: str) -> str:
        if value not in _iana_timezones():
            raise PydanticCustomError(
                "timezone", "Fuso horário inválido: use um nome IANA, como 'America/Sao_Paulo'."
            )
        return value

    @model_validator(mode="after")
    def _check_range(self) -> "OutOfHoursParams":
        if self.start >= self.end:
            raise PydanticCustomError(
                "time_range",
                "O horário inicial deve ser anterior ao final. Intervalos que atravessam "
                "a meia-noite (ex.: 22:00–06:00) não são suportados.",
            )
        return self

    @property
    def start(self) -> time:
        return time.fromisoformat(self.start_time)

    @property
    def end(self) -> time:
        return time.fromisoformat(self.end_time)

    @property
    def zone(self) -> ZoneInfo:
        return ZoneInfo(self.timezone)


class DetectionConfig(BaseModel):
    """Parâmetros de todas as regras. Campos omitidos assumem os valores padrão."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    auth_001: BruteForceParams = Field(default_factory=BruteForceParams)
    auth_002: SuccessAfterFailuresParams = Field(default_factory=SuccessAfterFailuresParams)
    auth_003: OutOfHoursParams = Field(default_factory=OutOfHoursParams)
