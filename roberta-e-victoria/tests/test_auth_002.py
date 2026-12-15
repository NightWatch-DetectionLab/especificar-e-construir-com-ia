"""AUTH-002 — Success After Failures (PRD, história 3)."""

from backend.detection import auth_002
from backend.models.rules import SuccessAfterFailuresParams
from tests.helpers import IP_X, IP_Y, USER_A, USER_B, event, failures, success

DEFAULTS = SuccessAfterFailuresParams()


def test_cinco_falhas_seguidas_de_sucesso_geram_alerta():
    """Critério 3.1: mesmo IP e mesma conta, dentro de 600 s."""
    events = failures(5) + [success("S01", 300)]
    alerts = auth_002.detect(events, DEFAULTS)

    assert len(alerts) == 1
    alert = alerts[0]
    assert alert.rule_id == "AUTH-002"
    assert (alert.source_ip, alert.username) == (IP_X, USER_A)
    assert alert.failure_count == 5
    assert alert.evidence_ids == ("F01", "F02", "F03", "F04", "F05", "S01")


def test_quantidade_insuficiente_de_falhas_nao_gera_alerta():
    """Critério 3.2."""
    events = failures(4) + [success("S01", 300)]
    assert auth_002.detect(events, DEFAULTS) == []


def test_sucesso_de_outro_ip_nao_gera_alerta_nem_encerra_a_sequencia():
    """Critério 3.3: o sucesso de Y + A não fecha a sequência de X + A."""
    events = failures(5) + [success("S_Y", 300, ip=IP_Y)]
    assert auth_002.detect(events, DEFAULTS) == []

    events.append(success("S_X", 310))
    alerts = auth_002.detect(events, DEFAULTS)
    assert [alert.evidence_ids[-1] for alert in alerts] == ["S_X"]


def test_sucesso_de_outra_conta_nao_gera_alerta_nem_encerra_a_sequencia():
    """Critério 3.3: o sucesso de X + B não fecha a sequência de X + A."""
    events = failures(5) + [success("S_B", 300, user=USER_B)]
    assert auth_002.detect(events, DEFAULTS) == []

    events.append(success("S_A", 310))
    assert len(auth_002.detect(events, DEFAULTS)) == 1


def test_sucesso_intermediario_zera_a_sequencia():
    """Critério 3.4: 3 falhas, sucesso, 3 falhas, sucesso."""
    events = (
        failures(3)
        + [success("S01", 200)]
        + failures(3, start=210, prefix="G")
        + [success("S02", 400)]
    )
    assert auth_002.detect(events, DEFAULTS) == []


def test_eventos_de_outros_pares_nao_entram_nas_evidencias():
    """Critério 3.5: falhas de X + A intercaladas com outras contas e IPs."""
    events = [
        event("A1", 0),
        event("B1", 5, user=USER_B),
        event("A2", 10),
        event("Y1", 15, ip=IP_Y),
        event("A3", 20),
        success("B2", 25, user=USER_B),
        event("A4", 30),
        event("Y2", 35, ip=IP_Y),
        event("A5", 40),
        success("A6", 50),
    ]
    alerts = auth_002.detect(events, DEFAULTS)

    assert len(alerts) == 1
    assert alerts[0].evidence_ids == ("A1", "A2", "A3", "A4", "A5", "A6")


def test_sucesso_a_exatamente_600_segundos_da_primeira_falha_gera_alerta():
    """Critério 3.6: os dois extremos da janela são incluídos."""
    events = failures(5, step=60) + [success("S01", 600)]
    assert len(auth_002.detect(events, DEFAULTS)) == 1


def test_sucesso_fora_da_janela_nao_gera_alerta():
    """Critério 3.7: 601 s entre a primeira falha e o sucesso."""
    events = failures(5, step=60) + [success("S01", 601)]
    assert auth_002.detect(events, DEFAULTS) == []


def test_falha_mais_antiga_que_a_janela_fica_fora_das_evidencias():
    """Critério 3.8: só a primeira de 6 falhas está a mais de 600 s do sucesso."""
    events = [event("F00", 0)] + failures(5, start=100, step=60) + [success("S01", 601)]
    alerts = auth_002.detect(events, DEFAULTS)

    assert len(alerts) == 1
    assert "F00" not in alerts[0].evidence_ids
    assert alerts[0].failure_count == 5


def test_duas_sequencias_validas_geram_dois_alertas():
    """Critério 3.9: cada alerta com as evidências da sua sequência."""
    events = (
        failures(5)
        + [success("S01", 300)]
        + failures(5, start=1000, prefix="G")
        + [success("S02", 1300)]
    )
    alerts = auth_002.detect(events, DEFAULTS)

    assert [alert.evidence_ids for alert in alerts] == [
        ("F01", "F02", "F03", "F04", "F05", "S01"),
        ("G01", "G02", "G03", "G04", "G05", "S02"),
    ]


def test_falhas_sem_sucesso_nao_geram_alerta():
    assert auth_002.detect(failures(10), DEFAULTS) == []


def test_segundo_sucesso_logo_apos_o_alerta_nao_repete_o_alerta():
    events = failures(5) + [success("S01", 300), success("S02", 310)]
    assert len(auth_002.detect(events, DEFAULTS)) == 1


def test_eventos_fora_de_ordem_sao_analisados_corretamente():
    events = [success("S01", 300)] + list(reversed(failures(5)))
    alerts = auth_002.detect(events, DEFAULTS)

    assert [alert.evidence_ids for alert in alerts] == [("F01", "F02", "F03", "F04", "F05", "S01")]


def test_parametros_personalizados_sao_respeitados():
    params = SuccessAfterFailuresParams(min_failures=3, window_seconds=120)
    events = failures(3, step=30) + [success("S01", 120)]

    assert len(auth_002.detect(events, params)) == 1
    assert auth_002.detect(events, SuccessAfterFailuresParams()) == []


def test_alerta_explica_o_motivo():
    alert = auth_002.detect(failures(5) + [success("S01", 300)], DEFAULTS)[0]

    assert USER_A in alert.message
    assert IP_X in alert.message
    assert "5 falhas" in alert.message
    assert alert.end_time - alert.start_time == (
        success("S01", 300).timestamp - failures(1)[0].timestamp
    )
