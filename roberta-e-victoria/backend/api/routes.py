"""Rotas HTTP. A API só recebe, delega a análise ao serviço e responde."""

import json
import logging
from time import perf_counter
from typing import Any

from fastapi import APIRouter, Request

from backend.api.errors import AnalysisProcessingError
from backend.config import APP_VERSION
from backend.models.schemas import AnalyzeRequest, AnalyzeResponse, ErrorResponse, HealthResponse
from backend.services.analysis import analyze
from backend.services.validator import BatchValidationError

logger = logging.getLogger("nightwatch")

router = APIRouter(prefix="/api", tags=["NightWatch"])

_ERROR_RESPONSES: dict[int | str, dict[str, Any]] = {
    400: {"model": ErrorResponse, "description": "JSON malformado."},
    413: {"model": ErrorResponse, "description": "Corpo acima de 2 MiB."},
    422: {
        "model": ErrorResponse,
        "description": "Lote ou parâmetros inválidos; o lote inteiro é rejeitado.",
    },
    500: {"model": ErrorResponse, "description": "Falha inesperada durante o processamento."},
}


@router.get("/health", response_model=HealthResponse, summary="Verifica se a API está no ar")
def health() -> HealthResponse:
    return HealthResponse(status="ok", version=APP_VERSION)


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    responses=_ERROR_RESPONSES,
    summary="Analisa um lote de eventos de autenticação",
    description=(
        "Valida o lote, normaliza os eventos (UTC e ordem cronológica), executa "
        "AUTH-001, AUTH-002 e AUTH-003 e devolve métricas, alertas com evidências e, "
        "se `expected_targets` for informado, o resultado da validação de cenário."
    ),
)
def analyze_logs(payload: AnalyzeRequest, request: Request) -> AnalyzeResponse:
    started = perf_counter()
    try:
        result = analyze(payload)
    except BatchValidationError:
        raise
    except Exception as exc:
        raise AnalysisProcessingError from exc

    logger.info(
        json.dumps(
            {
                "event": "analysis_completed",
                "request_id": getattr(request.state, "request_id", None),
                "events": result.summary.total_events,
                "alerts_by_rule": result.summary.alerts_by_rule,
                "duration_ms": round((perf_counter() - started) * 1000, 2),
            }
        )
    )
    return result
