"""Respostas de erro padronizadas: {"error": {"code", "message", "details"}}.

Nenhuma resposta expõe stack trace, caminho de arquivo ou conteúdo do lote.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.config import MAX_ERROR_DETAILS
from backend.models.schemas import ErrorBody, ErrorDetail, ErrorResponse
from backend.services.validator import BatchValidationError, describe_errors, is_malformed_json

logger = logging.getLogger("nightwatch")

_HTTP_ERRORS: dict[int, tuple[str, str]] = {
    404: ("NOT_FOUND", "Recurso não encontrado."),
    405: ("METHOD_NOT_ALLOWED", "Método HTTP não permitido para este endpoint."),
}


class AnalysisProcessingError(Exception):
    """Falha inesperada ao analisar um lote que já tinha passado pela validação."""


def error_response(
    status_code: int,
    code: str,
    message: str,
    details: list[ErrorDetail] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body = ErrorResponse(error=ErrorBody(code=code, message=message, details=details or []))
    return JSONResponse(
        status_code=status_code, content=body.model_dump(mode="json"), headers=headers
    )


def validation_error_response(details: list[ErrorDetail]) -> JSONResponse:
    message = (
        f"Lote rejeitado: {len(details)} problema(s) de validação. Nenhuma regra foi executada."
    )
    if len(details) > MAX_ERROR_DETAILS:
        message += f" Exibindo os primeiros {MAX_ERROR_DETAILS}."
    return error_response(422, "VALIDATION_ERROR", message, details[:MAX_ERROR_DETAILS])


def payload_too_large_response(max_bytes: int) -> JSONResponse:
    limit_mib = max_bytes / (1024 * 1024)
    return error_response(
        413,
        "PAYLOAD_TOO_LARGE",
        f"O corpo da requisição excede o limite de {limit_mib:g} MiB. Nenhuma regra foi executada.",
    )


def internal_error_response() -> JSONResponse:
    return error_response(500, "INTERNAL_ERROR", "Erro interno inesperado. Tente novamente.")


def _invalid_json_response(details: list[ErrorDetail]) -> JSONResponse:
    return error_response(
        400,
        "INVALID_JSON",
        "JSON malformado: o corpo da requisição não pôde ser interpretado. "
        "Nenhuma regra foi executada.",
        details,
    )


async def _handle_request_validation(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = exc.errors()
    if is_malformed_json(errors):
        return _invalid_json_response(describe_errors(errors, None))
    return validation_error_response(describe_errors(errors, exc.body))


async def _handle_batch_validation(request: Request, exc: BatchValidationError) -> JSONResponse:
    return validation_error_response(exc.details)


async def _handle_processing_error(request: Request, exc: AnalysisProcessingError) -> JSONResponse:
    logger.error(
        "analysis_failed request_id=%s",
        getattr(request.state, "request_id", None),
        exc_info=exc.__cause__ or exc,
    )
    return error_response(
        500,
        "PROCESSING_ERROR",
        "Erro interno ao processar a análise. Tente novamente; se persistir, informe o "
        "valor do cabeçalho X-Request-ID.",
    )


async def _handle_http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if exc.status_code == 400:
        # O FastAPI só levanta 400 quando não consegue ler o corpo como texto
        # (o JSON com sintaxe errada vira RequestValidationError, tratado acima).
        return _invalid_json_response(
            [ErrorDetail(message="Codificação inválida: envie o JSON em UTF-8.")]
        )
    code, message = _HTTP_ERRORS.get(
        exc.status_code, ("HTTP_ERROR", "Não foi possível atender à requisição.")
    )
    return error_response(exc.status_code, code, message, headers=getattr(exc, "headers", None))


async def _handle_unexpected(request: Request, exc: Exception) -> JSONResponse:
    """Última rede de proteção. Erros dentro da aplicação são tratados antes, no
    `RequestLogMiddleware`, para que a resposta passe pelo CORS e leve o X-Request-ID."""
    logger.error("unexpected_error path=%s", request.url.path, exc_info=exc)
    return internal_error_response()


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, _handle_request_validation)
    app.add_exception_handler(BatchValidationError, _handle_batch_validation)
    app.add_exception_handler(AnalysisProcessingError, _handle_processing_error)
    app.add_exception_handler(StarletteHTTPException, _handle_http_exception)
    app.add_exception_handler(Exception, _handle_unexpected)
