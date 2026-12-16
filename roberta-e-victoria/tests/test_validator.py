"""Validação do lote e dos parâmetros (PRD, critérios 1.1, 1.4, 2.7, 3.10 e 4.7)."""

import pytest

from backend.config import MAX_EVENTS
from backend.services.analysis import analyze
from backend.services.validator import BatchValidationError, ensure_unique_ids, parse_request
from tests.helpers import event_payload


def rejection(payload) -> list:
    """Valida e devolve os detalhes do erro; falha o teste se o lote for aceito."""
    with pytest.raises(BatchValidationError) as excinfo:
        request = parse_request(payload)
        ensure_unique_ids(request.events)
    return excinfo.value.details


def test_requisicao_valida_usa_parametros_padrao():
    request = parse_request({"events": [event_payload("E01")]})

    assert len(request.events) == 1
    assert request.rules.auth_001.min_failures == 5
    assert request.rules.auth_001.window_seconds == 300
    assert request.rules.auth_002.window_seconds == 600
    assert request.rules.auth_003.timezone == "America/Sao_Paulo"
    assert request.expected_targets is None


def test_lote_vazio_e_valido():
    assert parse_request({"events": []}).events == []


def test_ipv6_e_aceito():
    assert parse_request({"events": [event_payload("E01", ip="2001:db8::1")]})


def test_campo_obrigatorio_ausente_indica_evento_e_campo():
    payload = event_payload("E07")
    del payload["username"]
    [detail] = rejection({"events": [event_payload("E01"), payload]})

    assert (detail.index, detail.event_id, detail.field) == (1, "E07", "username")
    assert detail.message == "Campo obrigatório ausente."


@pytest.mark.parametrize("ip", ["999.1.1.1", "192.0.2", "abc", "", "192.0.2.045"])
def test_ip_invalido_e_rejeitado(ip):
    [detail] = rejection({"events": [event_payload("E01", ip=ip)]})

    assert detail.field == "source_ip"
    assert "IP inválido" in detail.message


@pytest.mark.parametrize(
    ("timestamp", "fragment"),
    [
        ("2026-12-09T14:00:00", "fuso"),
        ("2026-12-09", "fuso"),
        ("ontem às 14h", "ISO 8601"),
        ("2026-13-09T14:00:00Z", "ISO 8601"),
        (1765288800, "texto ISO 8601"),
    ],
)
def test_timestamp_invalido_ou_sem_fuso_e_rejeitado(timestamp, fragment):
    [detail] = rejection({"events": [event_payload("E01", timestamp)]})

    assert detail.field == "timestamp"
    assert fragment in detail.message


@pytest.mark.parametrize(
    "timestamp",
    [
        "0001-01-01T00:00:00+01:00",  # em UTC, cairia antes do ano 1
        "0001-01-01T01:00:00Z",  # no fuso da AUTH-003 (UTC-3), cairia antes do ano 1
        "9999-12-31T23:00:00Z",  # em um fuso UTC+X, passaria do ano 9999
        "9999-12-31T23:00:00-14:00",  # em UTC, passaria do ano 9999
    ],
)
def test_timestamp_nos_limites_do_calendario_e_rejeitado(timestamp):
    """Critério 1.1: rejeitado com evento e campo, em vez de estourar na análise (HTTP 500)."""
    [detail] = rejection({"events": [event_payload("E01", timestamp)]})

    assert (detail.index, detail.event_id, detail.field) == (0, "E01", "timestamp")
    assert "intervalo suportado" in detail.message


@pytest.mark.parametrize(
    ("timestamp", "timezone"),
    [
        # Fusos com os maiores deslocamentos da base IANA em cada ponta do calendário.
        ("0001-01-02T00:00:00Z", "Asia/Manila"),  # UTC-15:56 no ano 1
        ("9999-12-30T23:59:59Z", "Pacific/Kiritimati"),  # UTC+14:00
    ],
)
def test_timestamp_no_limite_suportado_e_analisado_em_qualquer_fuso(timestamp, timezone):
    """O primeiro e o último instante aceitos não estouram na conversão de fuso da AUTH-003."""
    request = parse_request(
        {
            "events": [event_payload("E01", timestamp, status="success")],
            "rules": {"auth_003": {"timezone": timezone}},
        }
    )
    assert analyze(request).summary.total_events == 1


@pytest.mark.parametrize("status", ["SUCCESS", "blocked", "", None])
def test_status_desconhecido_e_rejeitado(status):
    [detail] = rejection({"events": [event_payload("E01", status=status)]})

    assert detail.field == "status"
    assert "'success' ou 'failure'" in detail.message


def test_campo_extra_e_rejeitado():
    payload = event_payload("E01") | {"severity": "high"}
    [detail] = rejection({"events": [payload]})

    assert (detail.field, detail.message) == ("severity", "Campo não permitido.")


@pytest.mark.parametrize("bad_id", ["", "   ", 123])
def test_id_vazio_ou_nao_textual_e_rejeitado(bad_id):
    [detail] = rejection({"events": [event_payload(bad_id)]})
    assert detail.field == "id"


def test_ids_duplicados_rejeitam_o_lote_e_apontam_a_repeticao():
    details = rejection(
        {"events": [event_payload("E01"), event_payload("E02"), event_payload("E01")]}
    )

    assert len(details) == 1
    assert (details[0].index, details[0].event_id, details[0].field) == (2, "E01", "id")
    assert "índice 0" in details[0].message


def test_todos_os_problemas_do_lote_sao_listados():
    events = [event_payload("E01", ip="x"), event_payload("E02", status="ok")]
    details = rejection({"events": events})

    assert [(d.index, d.field) for d in details] == [(0, "source_ip"), (1, "status")]


def test_lote_acima_do_limite_de_eventos_e_rejeitado():
    """Critério 1.4."""
    events = [event_payload(f"E{n}") for n in range(MAX_EVENTS + 1)]
    [detail] = rejection({"events": events})

    assert detail.field == "events"
    assert f"limite de {MAX_EVENTS} eventos" in detail.message


@pytest.mark.parametrize(
    ("rules", "field", "fragment"),
    [
        ({"auth_001": {"min_failures": 1}}, "rules.auth_001.min_failures", "maior ou igual a 2"),
        (
            {"auth_001": {"min_failures": 101}},
            "rules.auth_001.min_failures",
            "menor ou igual a 100",
        ),
        (
            {"auth_001": {"window_seconds": 0}},
            "rules.auth_001.window_seconds",
            "maior ou igual a 1",
        ),
        (
            {"auth_001": {"window_seconds": 3601}},
            "rules.auth_001.window_seconds",
            "menor ou igual a 3600",
        ),
        ({"auth_002": {"min_failures": 1}}, "rules.auth_002.min_failures", "maior ou igual a 2"),
        (
            {"auth_002": {"min_failures": 101}},
            "rules.auth_002.min_failures",
            "menor ou igual a 100",
        ),
        (
            {"auth_002": {"window_seconds": 0}},
            "rules.auth_002.window_seconds",
            "maior ou igual a 1",
        ),
        ({"auth_002": {"window_seconds": 3601}}, "rules.auth_002.window_seconds", "3600"),
        ({"auth_002": {"min_failures": "5"}}, "rules.auth_002.min_failures", "número inteiro"),
        ({"auth_002": {"min_failures": 5.5}}, "rules.auth_002.min_failures", "número inteiro"),
        ({"auth_003": {"start_time": "8:00"}}, "rules.auth_003.start_time", "HH:MM"),
        ({"auth_003": {"end_time": "24:00"}}, "rules.auth_003.end_time", "HH:MM"),
        # Dígitos não ASCII (árabe-índico e de largura total) não formam um HH:MM válido.
        ({"auth_003": {"start_time": "0٨:00"}}, "rules.auth_003.start_time", "HH:MM"),
        ({"auth_003": {"end_time": "18:0８"}}, "rules.auth_003.end_time", "HH:MM"),
        ({"auth_003": {"timezone": "Mars/Base"}}, "rules.auth_003.timezone", "IANA"),
        ({"auth_003": {"timezone": "../etc"}}, "rules.auth_003.timezone", "IANA"),
        # O Windows ignora espaço e ponto no fim do nome de arquivo; o nome IANA não.
        ({"auth_003": {"timezone": "America/Sao_Paulo "}}, "rules.auth_003.timezone", "IANA"),
        ({"auth_003": {"timezone": "America/Sao_Paulo."}}, "rules.auth_003.timezone", "IANA"),
        ({"auth_003": {"timezone": "america/sao_paulo"}}, "rules.auth_003.timezone", "IANA"),
        (
            {"auth_003": {"start_time": "22:00", "end_time": "06:00"}},
            "rules.auth_003",
            "meia-noite",
        ),
        ({"auth_004": {}}, "rules.auth_004", "não permitido"),
    ],
)
def test_parametros_invalidos_identificam_o_parametro(rules, field, fragment):
    """Critérios 2.7, 3.10 e 4.7."""
    [detail] = rejection({"events": [], "rules": rules})

    assert detail.index is None
    assert detail.field == field
    assert fragment in detail.message


@pytest.mark.parametrize("rule", ["auth_001", "auth_002"])
@pytest.mark.parametrize(
    "params",
    [{"min_failures": 2, "window_seconds": 3600}, {"min_failures": 100, "window_seconds": 1}],
)
def test_limites_dos_parametros_sao_inclusivos(rule, params):
    """Critérios 2.7 e 3.10: 2 e 100 falhas, 1 e 3.600 s são aceitos."""
    request = parse_request({"events": [], "rules": {rule: params}})
    assert getattr(request.rules, rule).model_dump() == params


def test_alvo_esperado_com_ip_invalido_e_rejeitado():
    [detail] = rejection({"events": [], "expected_targets": {"auth_001": ["300.0.0.1"]}})
    assert detail.field == "expected_targets.auth_001[0]"


@pytest.mark.parametrize(
    ("payload", "fragment"), [([], "objeto JSON"), ({}, "Campo obrigatório"), ("x", "objeto JSON")]
)
def test_corpo_com_formato_errado_e_rejeitado(payload, fragment):
    [detail] = rejection(payload)
    assert fragment in detail.message


def test_evento_que_nao_e_objeto_e_rejeitado():
    [detail] = rejection({"events": ["E01"]})

    assert (detail.index, detail.field) == (0, None)
    assert detail.message == "Deve ser um objeto JSON."
