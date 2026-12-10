"""AUTH-001 — Possible Brute Force (referência: MITRE ATT&CK T1110).

Regra adotada:
- Só contam eventos `failure`, agrupados pelo IP de origem.
- Janela móvel de `window_seconds`, com limite inclusivo: falhas com até W
  segundos entre a primeira e a última da janela entram na contagem.
- Ao atingir `min_failures` pela primeira vez, emite um alerta para o IP com os
  IDs da janela que o acionou. Falhas posteriores do mesmo IP não geram novos
  alertas na mesma análise.
"""

from collections import deque
from collections.abc import Sequence
from datetime import timedelta

from backend.detection.common import elapsed_seconds
from backend.models.alert import Alert
from backend.models.event import Event, chronological
from backend.models.rules import BruteForceParams

RULE_ID = "AUTH-001"
RULE_NAME = "Possible Brute Force"


def detect(events: Sequence[Event], params: BruteForceParams) -> list[Alert]:
    window = timedelta(seconds=params.window_seconds)
    open_windows: dict[str, deque[Event]] = {}
    alerted_ips: set[str] = set()
    alerts: list[Alert] = []

    for event in chronological(events):
        if not event.is_failure or event.source_ip in alerted_ips:
            continue
        failures = open_windows.setdefault(event.source_ip, deque())
        failures.append(event)
        while event.timestamp - failures[0].timestamp > window:
            failures.popleft()
        if len(failures) >= params.min_failures:
            alerts.append(_build_alert(tuple(failures), params))
            alerted_ips.add(event.source_ip)
            del open_windows[event.source_ip]

    return alerts


def _build_alert(failures: tuple[Event, ...], params: BruteForceParams) -> Alert:
    first, last = failures[0], failures[-1]
    accounts = ", ".join(sorted({event.username for event in failures}))
    message = (
        f"Possível força bruta: {len(failures)} falhas de autenticação do IP {first.source_ip} "
        f"em {elapsed_seconds(first.timestamp, last.timestamp)} s "
        f"(limiar: {params.min_failures} falhas em até {params.window_seconds} s). "
        f"Contas-alvo: {accounts}."
    )
    return Alert(
        rule_id=RULE_ID,
        rule_name=RULE_NAME,
        message=message,
        source_ip=first.source_ip,
        username=None,
        start_time=first.timestamp,
        end_time=last.timestamp,
        failure_count=len(failures),
        evidence_ids=tuple(event.id for event in failures),
    )
