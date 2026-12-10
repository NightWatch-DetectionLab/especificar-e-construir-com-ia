"""Validação do lote e tradução dos erros para mensagens claras.

Política: o lote é aceito por inteiro ou rejeitado por inteiro. Basta um
evento inválido (ou um ID repetido) para que nenhuma regra seja executada.
"""

from collections.abc import Mapping, Sequence
from typing import Any

from pydantic import ValidationError

from backend.config import MAX_EVENTS, MAX_ID_LENGTH
from backend.models.schemas import AnalyzeRequest, ErrorDetail, EventIn

_OBJECT_ERRORS = {"model_type", "model_attributes_type", "dict_type"}

_MESSAGES: dict[str, str] = {
    "missing": "Campo obrigatório ausente.",
    "extra_forbidden": "Campo não permitido.",
    "string_type": "Deve ser um texto.",
    "string_too_short": "Não pode ser vazio.",
    "string_too_long": "Deve ter no máximo {max_length} caracteres.",
    "int_type": "Deve ser um número inteiro.",
    "int_parsing": "Deve ser um número inteiro.",
    "int_from_float": "Deve ser um número inteiro.",
    "greater_than_equal": "Deve ser maior ou igual a {ge}.",
    "less_than_equal": "Deve ser menor ou igual a {le}.",
    "list_type": "Deve ser uma lista.",
    "too_long": "Deve ter no máximo {max_length} itens (recebidos: {actual_length}).",
    "model_type": "Deve ser um objeto JSON.",
    "model_attributes_type": "Deve ser um objeto JSON.",
    "dict_type": "Deve ser um objeto JSON.",
}


class BatchValidationError(Exception):
    """Lote rejeitado. `details` lista cada problema encontrado."""

    def __init__(self, details: list[ErrorDetail]) -> None:
        super().__init__(f"{len(details)} problema(s) de validação")
        self.details = details


def parse_request(payload: Any) -> AnalyzeRequest:
    """Valida um corpo já decodificado (uso fora do HTTP: testes e scripts)."""
    try:
        return AnalyzeRequest.model_validate(payload)
    except ValidationError as exc:
        raise BatchValidationError(describe_errors(exc.errors(), payload)) from None


def ensure_unique_ids(events: Sequence[EventIn]) -> None:
    """Rejeita o lote se algum `id` se repetir; aponta cada repetição."""
    first_index: dict[str, int] = {}
    details: list[ErrorDetail] = []
    for index, event in enumerate(events):
        if event.id in first_index:
            details.append(
                ErrorDetail(
                    index=index,
                    event_id=event.id,
                    field="id",
                    message=(
                        "ID duplicado: o mesmo id já aparece no evento de índice "
                        f"{first_index[event.id]}."
                    ),
                )
            )
        else:
            first_index[event.id] = index
    if details:
        raise BatchValidationError(details)


def is_malformed_json(errors: Sequence[Mapping[str, Any]]) -> bool:
    return any(error.get("type") == "json_invalid" for error in errors)


def describe_errors(errors: Sequence[Mapping[str, Any]], body: Any) -> list[ErrorDetail]:
    """Converte erros do Pydantic/FastAPI em `ErrorDetail` (evento, campo e mensagem)."""
    return [_describe(error, body) for error in errors]


def _describe(error: Mapping[str, Any], body: Any) -> ErrorDetail:
    loc = tuple(error.get("loc", ()))
    if loc and loc[0] == "body":
        loc = loc[1:]
    if error.get("type") == "json_invalid":
        position = loc[0] if loc else "?"
        return ErrorDetail(
            message=f"JSON malformado: verifique a sintaxe perto do caractere {position}."
        )

    message = _translate(error, loc)
    if len(loc) >= 2 and loc[0] == "events" and isinstance(loc[1], int):
        index = loc[1]
        return ErrorDetail(
            index=index,
            event_id=_event_id_at(body, index),
            field=_format_path(loc[2:]),
            message=message,
        )
    return ErrorDetail(field=_format_path(loc), message=message)


def _translate(error: Mapping[str, Any], loc: tuple[Any, ...]) -> str:
    kind = error.get("type", "")
    ctx = error.get("ctx") or {}

    if not loc and kind == "missing":
        return "Corpo da requisição ausente: envie um objeto JSON com o campo 'events'."
    if not loc and kind in _OBJECT_ERRORS:
        return "O corpo da requisição deve ser um objeto JSON com o campo 'events'."
    if kind == "too_long" and loc == ("events",):
        return (
            f"O lote excede o limite de {MAX_EVENTS} eventos "
            f"(recebidos: {ctx.get('actual_length', '?')})."
        )
    if kind == "literal_error":
        accepted = str(ctx.get("expected", "")).replace(" or ", " ou ")
        return f"Valor não permitido. Valores aceitos: {accepted}."

    template = _MESSAGES.get(kind)
    if template is None:
        # Erros próprios (PydanticCustomError) já trazem a mensagem em português.
        return str(error.get("msg", "Valor inválido."))
    try:
        return template.format(**ctx)
    except (KeyError, IndexError, ValueError):
        return template


def _format_path(parts: Sequence[Any]) -> str | None:
    path = ""
    for part in parts:
        if isinstance(part, int):
            path += f"[{part}]"
        else:
            path += f".{part}" if path else str(part)
    return path or None


def _event_id_at(body: Any, index: int) -> str | None:
    try:
        event = body["events"][index]
    except (TypeError, KeyError, IndexError):
        return None
    if isinstance(event, Mapping) and isinstance(event.get("id"), str):
        return event["id"][:MAX_ID_LENGTH]
    return None
