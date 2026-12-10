"""AUTH-002 — Success After Failures (possível comprometimento de conta).

Regra adotada, por par (IP de origem, conta) — a conta diferencia maiúsculas:
- Uma falha do par entra na sequência desse par.
- Um sucesso do par avalia a sequência e a encerra (zera), gerando alerta ou não.
- Eventos de outros pares (outro IP ou outra conta) são ignorados: não contam,
  não interrompem e não encerram a sequência do par analisado.
- Janela: só contam as falhas com no máximo `window_seconds` até o sucesso
  (os dois extremos incluídos). Falhas mais antigas são descartadas.
- Se restarem `min_failures` ou mais falhas, o alerta traz todas elas e o
  sucesso como evidências.
"""

from collections import deque
from collections.abc import Sequence
from datetime import datetime, timedelta

from backend.detection.common import elapsed_seconds
from backend.models.alert import Alert
from backend.models.event import Event, chronological
from backend.models.rules import SuccessAfterFailuresParams

RULE_ID = "AUTH-002"
RULE_NAME = "Success After Failures"

_PairKey = tuple[str, str]


def detect(events: Sequence[Event], params: SuccessAfterFailuresParams) -> list[Alert]:
    window = timedelta(seconds=params.window_seconds)
    sequences: dict[_PairKey, deque[Event]] = {}
    alerts: list[Alert] = []

    for event in chronological(events):
        key = (event.source_ip, event.username)
        if event.is_failure:
            failures = sequences.setdefault(key, deque())
            failures.append(event)
            # Uma falha a mais de W da falha atual também estará a mais de W de
            # qualquer sucesso futuro, então pode ser descartada já.
            _discard_expired(failures, event.timestamp, window)
            continue

        failures = sequences.pop(key, None)
        if not failures:
            continue
        _discard_expired(failures, event.timestamp, window)
        if len(failures) >= params.min_failures:
            alerts.append(_build_alert(tuple(failures), event, params))

    return alerts


def _discard_expired(failures: deque[Event], reference: datetime, window: timedelta) -> None:
    while failures and reference - failures[0].timestamp > window:
        failures.popleft()


def _build_alert(
    failures: tuple[Event, ...], success: Event, params: SuccessAfterFailuresParams
) -> Alert:
    first = failures[0]
    message = (
        f"Possível comprometimento de conta: login bem-sucedido de '{success.username}' "
        f"a partir do IP {success.source_ip} após {len(failures)} falhas em "
        f"{elapsed_seconds(first.timestamp, success.timestamp)} s "
        f"(limiar: {params.min_failures} falhas em até {params.window_seconds} s)."
    )
    return Alert(
        rule_id=RULE_ID,
        rule_name=RULE_NAME,
        message=message,
        source_ip=success.source_ip,
        username=success.username,
        start_time=first.timestamp,
        end_time=success.timestamp,
        failure_count=len(failures),
        evidence_ids=(*(event.id for event in failures), success.id),
    )
