"""Apresentação dos resultados: alertas no formato da API, métricas e mensagem."""

from collections import Counter
from collections.abc import Sequence

from backend.detection.engine import RULE_IDS
from backend.models.alert import Alert
from backend.models.event import Event
from backend.models.schemas import AlertOut, AnalysisSummary

DISCLAIMER = (
    "Cada alerta indica um possível comportamento suspeito, não uma invasão confirmada; "
    "investigue as evidências."
)


def to_alert_out(alert: Alert) -> AlertOut:
    return AlertOut(
        rule_id=alert.rule_id,
        rule_name=alert.rule_name,
        message=alert.message,
        source_ip=alert.source_ip,
        username=alert.username,
        start_time=alert.start_time,
        end_time=alert.end_time,
        failure_count=alert.failure_count,
        evidence_ids=list(alert.evidence_ids),
    )


def build_summary(events: Sequence[Event], alerts: Sequence[Alert]) -> AnalysisSummary:
    failed = sum(1 for event in events if event.is_failure)
    per_rule = Counter(alert.rule_id for alert in alerts)
    return AnalysisSummary(
        total_events=len(events),
        failed_events=failed,
        successful_events=len(events) - failed,
        total_alerts=len(alerts),
        alerts_by_rule={rule_id: per_rule.get(rule_id, 0) for rule_id in RULE_IDS},
    )


def result_message(total_alerts: int) -> str:
    if total_alerts == 0:
        return "Nenhum alerta gerado: nenhuma regra foi acionada por este lote."
    label = "alerta gerado" if total_alerts == 1 else "alertas gerados"
    return f"{total_alerts} {label}. {DISCLAIMER}"
