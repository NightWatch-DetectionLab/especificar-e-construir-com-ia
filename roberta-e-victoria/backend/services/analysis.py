"""Fluxo completo de uma análise, independente do HTTP.

validação do lote -> normalização -> motor de detecção -> resultados -> cenário
"""

from backend.detection.engine import run_detection
from backend.models.schemas import AnalyzeRequest, AnalyzeResponse
from backend.services.alert_service import build_summary, result_message, to_alert_out
from backend.services.normalizer import normalize_events
from backend.services.scenario import validate_scenario
from backend.services.validator import ensure_unique_ids


def analyze(request: AnalyzeRequest) -> AnalyzeResponse:
    ensure_unique_ids(request.events)
    events = normalize_events(request.events)
    alerts = run_detection(events, request.rules)
    return AnalyzeResponse(
        summary=build_summary(events, alerts),
        alerts=[to_alert_out(alert) for alert in alerts],
        message=result_message(len(alerts)),
        validation=validate_scenario(request.expected_targets, alerts),
        rules=request.rules,
    )
