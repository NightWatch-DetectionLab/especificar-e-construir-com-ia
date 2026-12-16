"""Motor, formato dos alertas e métricas (PRD, critérios 1.2, 1.3, 5.1, 5.2 e 5.4)."""

from datetime import UTC, datetime

from backend.detection.engine import RULE_IDS, run_detection
from backend.services.alert_service import build_summary, result_message, to_alert_out
from backend.services.analysis import analyze
from backend.services.validator import parse_request
from tests.helpers import IP_Y, concept_sample, event_payload, failures, success


def test_motor_executa_as_tres_regras_e_ordena_os_alertas():
    # 03:00 UTC = 00:00 em São Paulo: o sucesso também viola o horário (AUTH-003).
    night = datetime(2026, 12, 10, 3, 0, tzinfo=UTC)
    events = [
        *failures(5, step=10, base=night),
        success("S01", 60, base=night),
        *failures(5, step=10, prefix="G", ip=IP_Y, base=night),
    ]
    alerts = run_detection(events)

    assert [(alert.rule_id, alert.source_ip) for alert in alerts] == [
        ("AUTH-001", "192.0.2.45"),
        ("AUTH-001", IP_Y),
        ("AUTH-002", "192.0.2.45"),
        ("AUTH-003", "192.0.2.45"),
    ]


def test_amostra_do_conceito_gera_um_alerta_auth_001():
    """Critério 5.4."""
    response = analyze(parse_request({"events": concept_sample()}))

    assert response.summary.total_events == 7
    assert response.summary.failed_events == 6
    assert response.summary.successful_events == 1
    assert [alert.rule_id for alert in response.alerts] == ["AUTH-001"]
    assert response.alerts[0].source_ip == "192.0.2.45"
    assert response.alerts[0].evidence_ids == ["E01", "E02", "E04", "E05", "E07"]


def test_resultado_independe_da_ordem_e_do_fuso_dos_timestamps():
    """Critério 1.3: mesmo lote embaralhado e com offsets diferentes."""
    shifted = concept_sample()
    shifted[0]["timestamp"] = "2026-12-09T11:00:00-03:00"
    shifted[3]["timestamp"] = "2026-12-09T23:02:00+09:00"
    shuffled = list(reversed(shifted))

    original = analyze(parse_request({"events": concept_sample()}))
    variant = analyze(parse_request({"events": shuffled}))

    assert variant == original


def test_lote_vazio_tem_metricas_zeradas_e_mensagem_sem_alertas():
    """Critérios 1.2 e 5.2."""
    response = analyze(parse_request({"events": []}))

    assert response.summary.model_dump() == {
        "total_events": 0,
        "failed_events": 0,
        "successful_events": 0,
        "total_alerts": 0,
        "alerts_by_rule": {"AUTH-001": 0, "AUTH-002": 0, "AUTH-003": 0},
    }
    assert response.alerts == []
    assert response.message.startswith("Nenhum alerta")


def test_resumo_conta_alertas_por_regra_incluindo_zeros():
    alerts = run_detection(failures(5))
    summary = build_summary(failures(5), alerts)

    assert summary.alerts_by_rule == {"AUTH-001": 1, "AUTH-002": 0, "AUTH-003": 0}
    assert list(summary.alerts_by_rule) == list(RULE_IDS)


def test_mensagem_com_alertas_deixa_claro_que_e_possivel_e_nao_confirmado():
    """Critério 5.3."""
    message = result_message(2)

    assert message.startswith("2 alertas gerados")
    assert "possível" in message
    assert "não uma invasão confirmada" in message


def test_alerta_no_formato_da_api_tem_todos_os_campos():
    """Critério 5.1: regra, alvo e evidências, além de horário e contagem."""
    alert = to_alert_out(run_detection(failures(5))[0])
    data = alert.model_dump(mode="json")

    assert data == {
        "rule_id": "AUTH-001",
        "rule_name": "Possible Brute Force",
        "message": data["message"],
        "source_ip": "192.0.2.45",
        "username": None,
        "start_time": "2026-12-09T14:00:00Z",
        "end_time": "2026-12-09T14:04:00Z",
        "failure_count": 5,
        "evidence_ids": ["F01", "F02", "F03", "F04", "F05"],
    }


def test_parametros_usados_sao_devolvidos_na_resposta():
    request = parse_request(
        {"events": [event_payload("E01")], "rules": {"auth_001": {"min_failures": 3}}}
    )
    response = analyze(request)

    assert response.rules.auth_001.min_failures == 3
    assert response.rules.auth_001.window_seconds == 300
