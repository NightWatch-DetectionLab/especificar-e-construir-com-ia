"""AUTH-003 — Out-of-Hours Login.

Regra adotada:
- Só contam eventos `success`.
- A hora local é calculada a partir do instante UTC no fuso da política
  (`timezone`), e não no fuso que veio no log (PRD, critério 4.5).
- Horário permitido: `start_time <= hora local < end_time` (início inclusivo,
  fim exclusivo), igual para todos os dias da semana.
- Intervalos que atravessam a meia-noite não são suportados: são rejeitados na
  validação dos parâmetros.
- Um alerta por evento fora do horário.
"""

from collections.abc import Sequence
from datetime import datetime

from backend.models.alert import Alert
from backend.models.event import Event, chronological
from backend.models.rules import OutOfHoursParams

RULE_ID = "AUTH-003"
RULE_NAME = "Out-of-Hours Login"


def detect(events: Sequence[Event], params: OutOfHoursParams) -> list[Alert]:
    zone, start, end = params.zone, params.start, params.end
    alerts: list[Alert] = []

    for event in chronological(events):
        if not event.is_success:
            continue
        local_time = event.timestamp.astimezone(zone)
        if start <= local_time.time() < end:
            continue
        alerts.append(_build_alert(event, local_time, params))

    return alerts


def _build_alert(event: Event, local_time: datetime, params: OutOfHoursParams) -> Alert:
    message = (
        f"Login bem-sucedido de '{event.username}' (IP {event.source_ip}) em "
        f"{local_time:%d/%m/%Y %H:%M:%S} ({params.timezone}), fora do horário permitido "
        f"{params.start_time}–{params.end_time}."
    )
    return Alert(
        rule_id=RULE_ID,
        rule_name=RULE_NAME,
        message=message,
        source_ip=event.source_ip,
        username=event.username,
        start_time=event.timestamp,
        end_time=event.timestamp,
        failure_count=None,
        evidence_ids=(event.id,),
    )
