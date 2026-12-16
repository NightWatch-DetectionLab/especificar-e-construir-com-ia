"""Lotes de estados extremos, gerados por código para não versionar megabytes de JSON.

Os de 1 evento e do 06 ficam em examples/requests/. Estes são grandes demais para isso:
cada um é montado aqui e sua resposta real fica em examples/responses/ com o mesmo nome.

A API não tem timeout próprio de processamento. Os únicos limites são os do PRD
(critério 1.4): 10.000 eventos por lote e 2 MB por corpo.
"""

import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from backend.config import MAX_BODY_BYTES, MAX_EVENTS

_START = datetime(2026, 12, 9, 15, 0, tzinfo=UTC)  # 12:00 em São Paulo: dentro do horário


def _event(n: int, *, ip: str, user: str, status: str) -> dict[str, str]:
    stamp = _START + timedelta(seconds=n)
    return {
        "id": f"E{n + 1:05d}",
        "timestamp": stamp.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source_ip": ip,
        "username": user,
        "status": status,
    }


def lote(total: int) -> bytes:
    """`total` eventos: 5 falhas seguidas de um mesmo IP (1 alerta AUTH-001) e o resto são
    logins de sucesso de contas distintas, que não disparam nenhuma regra."""
    events = [
        _event(n, ip="203.0.113.9", user="admin", status="failure") for n in range(min(5, total))
    ]
    events += [
        _event(n, ip=f"198.51.100.{n % 250 + 1}", user=f"usuario{n:05d}", status="success")
        for n in range(len(events), total)
    ]
    return json.dumps({"events": events}, separators=(",", ":")).encode("utf-8")


def corpo_acima_de_2_mb() -> bytes:
    """Corpo com 1 byte além de 2 MB; o campo extra só serve para encher o corpo."""
    prefix, suffix = b'{"events": [], "padding": "', b'"}'
    padding = b"x" * (MAX_BODY_BYTES + 1 - len(prefix) - len(suffix))
    return prefix + padding + suffix


# nome do arquivo de resposta -> gerador do corpo da requisição
CASOS: dict[str, Callable[[], bytes]] = {
    "08_lote_no_limite_10000_eventos.json": lambda: lote(MAX_EVENTS),
    "09_lote_acima_do_limite_10001_eventos.json": lambda: lote(MAX_EVENTS + 1),
    "10_corpo_acima_de_2_mb.json": corpo_acima_de_2_mb,
}
