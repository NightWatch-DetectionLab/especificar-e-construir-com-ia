"""Normalização: UTC, IP canônico e ordenação (PRD, critérios 1.3 e 1.5)."""

from datetime import UTC, datetime

from backend.models.schemas import EventIn
from backend.services.normalizer import canonical_ip, normalize_event, normalize_events
from tests.helpers import event_payload


def raw(event_id: str, timestamp: str, **kwargs) -> EventIn:
    return EventIn.model_validate(event_payload(event_id, timestamp, **kwargs))


def test_timestamp_com_offset_e_convertido_para_utc():
    event = normalize_event(raw("E01", "2026-12-09T11:00:00-03:00"))

    assert event.timestamp == datetime(2026, 12, 9, 14, 0, tzinfo=UTC)
    assert event.timestamp.utcoffset().total_seconds() == 0


def test_campos_sao_preservados():
    event = normalize_event(raw("E01", "2026-12-09T14:00:00Z", user="Admin", status="success"))

    assert (event.id, event.username, event.status) == ("E01", "Admin", "success")
    assert event.is_success and not event.is_failure


def test_ip_e_convertido_para_a_forma_canonica():
    event = normalize_event(raw("E01", "2026-12-09T14:00:00Z", ip="2001:0DB8:0000::0001"))

    assert event.source_ip == "2001:db8::1"
    assert canonical_ip("192.0.2.45") == "192.0.2.45"


def test_eventos_sao_ordenados_cronologicamente_mesmo_com_fusos_diferentes():
    events = normalize_events(
        [
            raw("E03", "2026-12-09T14:02:00Z"),
            raw("E01", "2026-12-09T11:00:00-03:00"),  # 14:00 UTC
            raw("E02", "2026-12-09T23:01:00+09:00"),  # 14:01 UTC
        ]
    )
    assert [event.id for event in events] == ["E01", "E02", "E03"]


def test_empate_de_timestamp_e_resolvido_pelo_id():
    """Critério 1.5."""
    events = normalize_events(
        [
            raw("E10", "2026-12-09T14:00:00Z"),
            raw("E02", "2026-12-09T11:00:00-03:00"),
            raw("E05", "2026-12-09T14:00:00Z"),
        ]
    )
    assert [event.id for event in events] == ["E02", "E05", "E10"]


def test_lote_vazio_resulta_em_lista_vazia():
    assert normalize_events([]) == []
