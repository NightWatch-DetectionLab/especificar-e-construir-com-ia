"""AUTH-003 — Out-of-Hours Login (PRD, história 4)."""

from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from backend.detection import auth_003
from backend.models.event import Event
from backend.models.rules import OutOfHoursParams

DEFAULTS = OutOfHoursParams()  # 08:00–18:00, America/Sao_Paulo (UTC-03:00, sem horário de verão)


def login(event_id: str, iso_utc: str, status: str = "success") -> Event:
    timestamp = datetime.fromisoformat(iso_utc).astimezone(UTC)
    return Event(
        id=event_id, timestamp=timestamp, source_ip="192.0.2.45", username="usuario1", status=status
    )


def test_login_fora_do_horario_gera_alerta():
    """Critério 4.1: 23:00 em São Paulo = 02:00 UTC do dia seguinte."""
    alerts = auth_003.detect([login("E01", "2026-12-10T02:00:00Z")], DEFAULTS)

    assert len(alerts) == 1
    alert = alerts[0]
    assert alert.rule_id == "AUTH-003"
    assert alert.evidence_ids == ("E01",)
    assert alert.username == "usuario1"
    assert alert.failure_count is None
    assert "23:00:00" in alert.message


def test_login_dentro_do_horario_nao_gera_alerta():
    """Critério 4.2: 10:00 em São Paulo = 13:00 UTC."""
    assert auth_003.detect([login("E01", "2026-12-09T13:00:00Z")], DEFAULTS) == []


@pytest.mark.parametrize(
    ("local_time", "expected_alerts"),
    [
        ("07:59:59", 1),
        ("08:00:00", 0),  # início inclusivo
        ("17:59:59", 0),
        ("18:00:00", 1),  # fim exclusivo
    ],
)
def test_limites_exatos_do_horario_permitido(local_time, expected_alerts):
    """Critério 4.3."""
    event = login("E01", f"2026-12-09T{local_time}-03:00")
    assert len(auth_003.detect([event], DEFAULTS)) == expected_alerts


def test_falha_fora_do_horario_nao_gera_alerta():
    """Critério 4.4."""
    assert auth_003.detect([login("E01", "2026-12-10T02:00:00Z", status="failure")], DEFAULTS) == []


def test_avaliacao_usa_o_fuso_da_politica_e_nao_o_do_log():
    """Critério 4.5: 01:00 UTC do dia 10 = 22:00 do dia 09 em São Paulo."""
    alerts = auth_003.detect([login("E01", "2026-12-10T01:00:00Z")], DEFAULTS)

    assert len(alerts) == 1
    assert "09/12/2026 22:00:00" in alerts[0].message


def test_tres_sucessos_fora_do_horario_geram_tres_alertas():
    """Critério 4.6."""
    events = [
        login("E01", "2026-12-09T05:00:00-03:00"),
        login("E02", "2026-12-09T19:30:00-03:00"),
        login("E03", "2026-12-09T23:59:00-03:00"),
    ]
    alerts = auth_003.detect(events, DEFAULTS)
    assert [alert.evidence_ids for alert in alerts] == [("E01",), ("E02",), ("E03",)]


def test_mesmo_instante_com_offsets_diferentes_tem_o_mesmo_resultado():
    in_utc = login("E01", "2026-12-10T02:00:00Z")
    in_tokyo = login("E01", "2026-12-10T11:00:00+09:00")

    assert auth_003.detect([in_utc], DEFAULTS) == auth_003.detect([in_tokyo], DEFAULTS)


@pytest.mark.parametrize(
    ("timezone", "expected_alerts"),
    [
        ("America/Sao_Paulo", 0),  # 09:30 local
        ("UTC", 0),  # 12:30 local
        ("Asia/Tokyo", 1),  # 21:30 local
        ("America/Los_Angeles", 1),  # 04:30 local
    ],
)
def test_diferentes_fusos_da_politica(timezone, expected_alerts):
    params = OutOfHoursParams(timezone=timezone)
    event = login("E01", "2026-12-09T12:30:00Z")
    assert len(auth_003.detect([event], params)) == expected_alerts


def test_horario_de_verao_e_respeitado_pelo_fuso():
    """America/New_York: 12:30 UTC é 08:30 no verão (EDT) e 07:30 no inverno (EST)."""
    params = OutOfHoursParams(timezone="America/New_York")
    summer = login("V01", "2026-07-01T12:30:00Z")
    winter = login("I01", "2026-12-01T12:30:00Z")

    alerts = auth_003.detect([summer, winter], params)
    assert [alert.evidence_ids for alert in alerts] == [("I01",)]


def test_politica_personalizada():
    params = OutOfHoursParams(start_time="09:30", end_time="17:15", timezone="UTC")
    events = [login("E01", "2026-12-09T09:29:00Z"), login("E02", "2026-12-09T17:14:59Z")]

    alerts = auth_003.detect(events, params)
    assert [alert.evidence_ids for alert in alerts] == [("E01",)]


@pytest.mark.parametrize(("start", "end"), [("22:00", "06:00"), ("08:00", "08:00")])
def test_intervalos_que_atravessam_a_meia_noite_nao_sao_suportados(start, end):
    """Critério 4.7 e premissa do PRD: a política não atravessa a meia-noite."""
    with pytest.raises(ValidationError, match="meia-noite"):
        OutOfHoursParams(start_time=start, end_time=end)
