"""Validação de cenário: esperado x obtido (PRD, história 6)."""

from backend.services.analysis import analyze
from backend.services.validator import parse_request
from tests.helpers import concept_sample, event_payload


def run(expected_targets, events=None):
    payload = {"events": concept_sample() if events is None else events}
    if expected_targets is not None:
        payload["expected_targets"] = expected_targets
    return analyze(parse_request(payload)).validation


def brute_force_and_compromise_events():
    """5 falhas + sucesso de 192.0.2.45/usuario1 (dispara AUTH-001 e AUTH-002)."""
    events = [event_payload(f"E0{n}", f"2026-12-09T14:0{n}:00Z") for n in range(1, 6)]
    events.append(event_payload("E06", "2026-12-09T14:06:00Z", status="success"))
    return events


def test_validacao_passa_quando_o_esperado_e_igual_ao_detectado():
    """Critério 6.1."""
    validation = run({"auth_001": ["192.0.2.45"]})

    assert validation.passed is True
    [rule] = validation.rules
    assert (rule.rule_id, rule.missing, rule.unexpected) == ("AUTH-001", [], [])


def test_validacao_falha_e_lista_ausentes_e_inesperados():
    """Critério 6.1."""
    validation = run({"auth_001": ["192.0.2.10"]})

    assert validation.passed is False
    [rule] = validation.rules
    assert rule.missing == ["192.0.2.10"]
    assert rule.unexpected == ["192.0.2.45"]
    assert rule.detected == ["192.0.2.45"]


def test_pares_ip_e_conta_sao_comparados_na_auth_002():
    """Critério 6.1."""
    expected = {"auth_002": [{"source_ip": "192.0.2.45", "username": "usuario1"}]}
    validation = run(expected, brute_force_and_compromise_events())

    assert validation.passed is True
    assert validation.rules[0].detected[0].model_dump() == {
        "source_ip": "192.0.2.45",
        "username": "usuario1",
    }


def test_conta_diferente_na_auth_002_faz_a_validacao_falhar():
    expected = {"auth_002": [{"source_ip": "192.0.2.45", "username": "admin"}]}
    validation = run(expected, brute_force_and_compromise_events())

    assert validation.passed is False
    assert validation.rules[0].missing[0].username == "admin"
    assert validation.rules[0].unexpected[0].username == "usuario1"


def test_sem_alvos_esperados_nao_ha_validacao():
    """Critério 6.2."""
    assert run(None) is None
    assert run({}) is None


def test_somente_regras_com_alvos_informados_sao_validadas():
    """Critério 6.2."""
    validation = run({"auth_001": ["192.0.2.45"], "auth_002": None})
    assert [rule.rule_id for rule in validation.rules] == ["AUTH-001"]


def test_lista_vazia_com_alerta_faz_a_validacao_falhar():
    """Critério 6.3."""
    validation = run({"auth_001": []})

    assert validation.passed is False
    assert validation.rules[0].unexpected == ["192.0.2.45"]


def test_lista_vazia_sem_alerta_passa():
    validation = run({"auth_002": [], "auth_003": []})

    assert validation.passed is True
    assert [rule.rule_id for rule in validation.rules] == ["AUTH-002", "AUTH-003"]


def test_grafias_diferentes_do_mesmo_ip_sao_o_mesmo_alvo():
    events = [
        event_payload(f"E0{n}", f"2026-12-09T14:0{n}:00Z", ip="2001:db8::1") for n in range(1, 6)
    ]
    validation = run({"auth_001": ["2001:0DB8:0000:0000:0000:0000:0000:0001"]}, events)

    assert validation.passed is True


def test_auth_003_usa_a_conta_como_alvo():
    events = [event_payload("E01", "2026-12-10T02:00:00Z", user="admin", status="success")]
    validation = run({"auth_003": ["admin"]}, events)

    assert validation.passed is True
    assert validation.rules[0].detected == ["admin"]


def test_validacao_geral_falha_se_qualquer_regra_falhar():
    validation = run({"auth_001": ["192.0.2.45"], "auth_003": ["usuario1"]})

    assert [rule.passed for rule in validation.rules] == [True, False]
    assert validation.passed is False
