"""AUTH-001 — Possible Brute Force (docs/spec.md)."""

from datetime import datetime, timedelta


def test_cinco_falhas_do_mesmo_ip_em_cinco_minutos_geram_alerta_auth_001():
    """CS-07: 5 falhas do mesmo IP em 5 minutos geram um alerta AUTH-001."""
    lote = [
        {
            "id": f"E0{n}",
            "timestamp": f"2026-12-09T14:0{n - 1}:00Z",
            "source_ip": "192.0.2.45",
            "username": "usuario1",
            "status": "failure",
        }
        for n in range(1, 6)
    ]
    instantes = [datetime.fromisoformat(evento["timestamp"]) for evento in lote]

    assert {evento["source_ip"] for evento in lote} == {"192.0.2.45"}
    assert all(evento["status"] == "failure" for evento in lote)
    assert max(instantes) - min(instantes) <= timedelta(minutes=5)

    # A regra é importada antes dos modelos: se ela não existir, a falha aponta para ela.
    from backend.detection import auth_001  # noqa: I001
    from backend.models.event import Event
    from backend.models.rules import BruteForceParams

    eventos = [
        Event(
            id=evento["id"],
            timestamp=instante,
            source_ip=evento["source_ip"],
            username=evento["username"],
            status=evento["status"],
        )
        for evento, instante in zip(lote, instantes, strict=True)
    ]

    alertas = auth_001.detect(eventos, BruteForceParams())

    assert len(alertas) == 1
    assert alertas[0].rule_id == "AUTH-001"
