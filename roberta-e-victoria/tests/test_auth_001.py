"""AUTH-001 — Possible Brute Force (PRD, história 2)."""

from datetime import timedelta

from backend.detection import auth_001
from backend.models.rules import BruteForceParams
from tests.helpers import IP_X, IP_Y, USER_B, event, failures, success

DEFAULTS = BruteForceParams()


def test_quatro_falhas_na_janela_nao_geram_alerta():
    """Critério 2.1 (CA01)."""
    assert auth_001.detect(failures(4), DEFAULTS) == []


def test_cinco_falhas_na_janela_geram_alerta_com_os_cinco_ids():
    """Critério 2.2 (CA02)."""
    alerts = auth_001.detect(failures(5), DEFAULTS)

    assert len(alerts) == 1
    alert = alerts[0]
    assert alert.rule_id == "AUTH-001"
    assert alert.source_ip == IP_X
    assert alert.failure_count == 5
    assert alert.evidence_ids == ("F01", "F02", "F03", "F04", "F05")


def test_falhas_de_ips_diferentes_nao_sao_somadas():
    """Critério 2.3 (CA03): 3 falhas de um IP e 2 de outro."""
    events = failures(3, ip=IP_X) + failures(2, ip=IP_Y, prefix="G")
    assert auth_001.detect(events, DEFAULTS) == []


def test_cinco_falhas_em_301_segundos_nao_geram_alerta():
    """Critério 2.4 (CA04): fora da janela, as falhas não contam juntas."""
    events = failures(4, step=60) + [event("F05", 301)]
    assert auth_001.detect(events, DEFAULTS) == []


def test_cinco_falhas_em_exatamente_300_segundos_geram_alerta():
    """Critério 2.5 (CA05): o limite da janela é inclusivo."""
    events = failures(4, step=60) + [event("F05", 300)]
    alerts = auth_001.detect(events, DEFAULTS)

    assert len(alerts) == 1
    assert alerts[0].end_time - alerts[0].start_time == timedelta(seconds=300)


def test_sucessos_nao_contam_e_ha_um_unico_alerta_por_ip():
    """Critério 2.6 (CA07): sucessos intercalados e falhas após o disparo."""
    events = [
        event("E01", 0),
        success("S01", 10),
        event("E02", 20),
        event("E03", 30),
        success("S02", 35),
        event("E04", 40),
        event("E05", 50),
        event("E06", 60),
        event("E07", 70),
    ]
    alerts = auth_001.detect(events, DEFAULTS)

    assert len(alerts) == 1
    assert alerts[0].evidence_ids == ("E01", "E02", "E03", "E04", "E05")


def test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta():
    """Critério 2.6 (CA07): um alerta por IP por análise, mesmo com 10 falhas seguidas."""
    alerts = auth_001.detect(failures(10, step=20), DEFAULTS)

    assert len(alerts) == 1
    assert alerts[0].evidence_ids == ("F01", "F02", "F03", "F04", "F05")


def test_eventos_fora_de_ordem_sao_analisados_corretamente():
    """Critério 1.3 (CA06) aplicado à regra."""
    events = list(reversed(failures(5)))
    alerts = auth_001.detect(events, DEFAULTS)

    assert [alert.evidence_ids for alert in alerts] == [("F01", "F02", "F03", "F04", "F05")]


def test_janela_deslizante_descarta_falhas_antigas():
    """A falha inicial isolada sai da janela; as cinco seguintes disparam o alerta."""
    events = [event("F00", 0)] + failures(5, start=400, step=10)
    alerts = auth_001.detect(events, DEFAULTS)

    assert len(alerts) == 1
    assert "F00" not in alerts[0].evidence_ids
    assert alerts[0].failure_count == 5


def test_ips_diferentes_geram_alertas_independentes():
    events = failures(5, ip=IP_X) + failures(5, ip=IP_Y, prefix="G")
    alerts = auth_001.detect(events, DEFAULTS)

    assert sorted(alert.source_ip for alert in alerts) == sorted([IP_X, IP_Y])


def test_parametros_personalizados_sao_respeitados():
    params = BruteForceParams(min_failures=3, window_seconds=60)

    assert len(auth_001.detect(failures(3, step=30), params)) == 1
    assert auth_001.detect(failures(3, step=31), params) == []


def test_alerta_explica_o_motivo_e_as_contas_alvo():
    events = failures(3) + failures(2, start=180, prefix="G", user=USER_B)
    alert = auth_001.detect(events, DEFAULTS)[0]

    assert alert.username is None
    assert "5 falhas" in alert.message
    assert IP_X in alert.message
    assert "usuario1, usuario2" in alert.message
    assert alert.start_time < alert.end_time


def test_lote_vazio_nao_gera_alerta():
    assert auth_001.detect([], DEFAULTS) == []
