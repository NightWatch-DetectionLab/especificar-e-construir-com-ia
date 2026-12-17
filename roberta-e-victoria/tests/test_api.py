"""Integração HTTP de `POST /api/analyze` e `GET /api/health`."""

import json

import pytest
from fastapi.testclient import TestClient

from backend.api import routes
from backend.config import MAX_BODY_BYTES, MAX_EVENTS
from backend.main import app
from backend.services import analysis
from tests.helpers import concept_sample, event_payload


@pytest.fixture
def client():
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client


def assert_error(response, status_code: int, code: str) -> dict:
    assert response.status_code == status_code
    body = response.json()
    assert set(body) == {"error"}
    assert body["error"]["code"] == code
    assert body["error"]["message"]
    return body["error"]


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "0.1.0"}


def test_requisicao_valida_com_alertas(client):
    response = client.post("/api/analyze", json={"events": concept_sample()})

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"summary", "alerts", "message", "validation", "rules"}
    assert body["summary"]["total_alerts"] == 1
    assert body["alerts"][0]["rule_id"] == "AUTH-001"
    assert body["alerts"][0]["evidence_ids"] == ["E01", "E02", "E04", "E05", "E07"]
    assert body["alerts"][0]["start_time"] == "2026-12-09T14:00:00Z"
    assert "possível comportamento suspeito" in body["message"]
    assert body["validation"] is None


def test_requisicao_valida_sem_alertas(client):
    events = [event_payload("E01", "2026-12-09T13:00:00Z", status="success")]
    response = client.post("/api/analyze", json={"events": events})

    assert response.status_code == 200
    body = response.json()
    assert body["alerts"] == []
    assert body["summary"]["total_alerts"] == 0
    assert body["message"].startswith("Nenhum alerta")


def test_lote_vazio_retorna_resultado_zerado(client):
    response = client.post("/api/analyze", json={"events": []})

    assert response.status_code == 200
    assert response.json()["summary"]["total_events"] == 0


def test_resposta_com_validacao_de_cenario(client):
    payload = {"events": concept_sample(), "expected_targets": {"auth_001": ["192.0.2.45"]}}
    response = client.post("/api/analyze", json=payload)

    assert response.json()["validation"]["passed"] is True


def test_parametros_personalizados(client):
    payload = {"events": concept_sample(), "rules": {"auth_001": {"min_failures": 6}}}
    body = client.post("/api/analyze", json=payload).json()

    assert body["alerts"] == []
    assert body["rules"]["auth_001"] == {"min_failures": 6, "window_seconds": 300}


def test_json_malformado_retorna_400(client):
    response = client.post(
        "/api/analyze", content=b'{"events": [', headers={"Content-Type": "application/json"}
    )
    error = assert_error(response, 400, "INVALID_JSON")
    assert "caractere" in error["details"][0]["message"]


@pytest.mark.parametrize(
    ("mutation", "field"),
    [
        ({"source_ip": "300.1.1.1"}, "source_ip"),
        ({"timestamp": "2026-12-09T14:00:00"}, "timestamp"),
        ({"timestamp": "amanhã"}, "timestamp"),
        ({"timestamp": "0001-01-01T00:00:00+01:00"}, "timestamp"),  # antes: HTTP 500
        ({"status": "unknown"}, "status"),
    ],
)
def test_evento_invalido_retorna_422_e_identifica_evento_e_campo(client, mutation, field):
    events = concept_sample()
    events[2] |= mutation
    error = assert_error(
        client.post("/api/analyze", json={"events": events}), 422, "VALIDATION_ERROR"
    )

    assert "Nenhuma regra foi executada" in error["message"]
    assert error["details"] == [
        {"index": 2, "event_id": "E03", "field": field, "message": error["details"][0]["message"]}
    ]


def test_campo_ausente_retorna_422(client):
    events = concept_sample()
    del events[0]["status"]
    error = assert_error(
        client.post("/api/analyze", json={"events": events}), 422, "VALIDATION_ERROR"
    )

    assert error["details"][0]["field"] == "status"
    assert error["details"][0]["message"] == "Campo obrigatório ausente."


def test_ids_duplicados_retornam_422(client):
    events = concept_sample()
    events[6]["id"] = "E01"
    error = assert_error(
        client.post("/api/analyze", json={"events": events}), 422, "VALIDATION_ERROR"
    )

    assert error["details"][0]["index"] == 6
    assert error["details"][0]["field"] == "id"


@pytest.mark.parametrize("mutation", [{"source_ip": "300.1.1.1"}, {"id": "E01"}])
def test_lote_invalido_nao_executa_nenhuma_regra(client, monkeypatch, mutation):
    """Critério 1.1: "E nenhuma regra é executada" (erro de forma e ID repetido)."""
    calls = []
    monkeypatch.setattr(analysis, "run_detection", lambda *args: calls.append(args) or [])
    events = concept_sample()
    events[6] |= mutation

    response = client.post("/api/analyze", json={"events": events})

    assert_error(response, 422, "VALIDATION_ERROR")
    assert calls == []


def test_lote_com_exatamente_10000_eventos_e_aceito(client):
    """Critério 1.4: o limite de eventos é inclusivo e 10.000 eventos cabem em 2 MiB."""
    events = [event_payload(f"E{n:05d}") for n in range(MAX_EVENTS)]
    response = client.post("/api/analyze", json={"events": events})

    assert response.status_code == 200
    assert response.json()["summary"]["total_events"] == MAX_EVENTS


def test_parametros_incorretos_retornam_422(client):
    payload = {"events": [], "rules": {"auth_002": {"window_seconds": 0}}}
    error = assert_error(client.post("/api/analyze", json=payload), 422, "VALIDATION_ERROR")

    assert error["details"][0]["field"] == "rules.auth_002.window_seconds"


def test_campo_events_ausente_retorna_422(client):
    error = assert_error(client.post("/api/analyze", json={}), 422, "VALIDATION_ERROR")
    assert error["details"][0]["field"] == "events"


def test_corpo_acima_de_2_mb_retorna_413(client):
    """Critério 1.4: rejeitado antes do parse."""
    body = b'{"events": [], "padding": "' + b"x" * MAX_BODY_BYTES + b'"}'
    response = client.post(
        "/api/analyze", content=body, headers={"Content-Type": "application/json"}
    )
    error = assert_error(response, 413, "PAYLOAD_TOO_LARGE")
    assert "2 MiB" in error["message"]


def test_corpo_com_exatamente_2_mb_passa_pelo_limite_e_um_byte_a_mais_nao(client):
    """Critério 1.4: o limite é "mais de 2 MiB"; exatamente 2 MiB segue para a validação."""
    prefix, suffix = b'{"events": [], "padding": "', b'"}'
    at_limit = prefix + b"x" * (MAX_BODY_BYTES - len(prefix) - len(suffix)) + suffix
    headers = {"Content-Type": "application/json"}
    assert len(at_limit) == MAX_BODY_BYTES

    # Passa pelo limite de tamanho e é recusado depois, pelo campo extra.
    response = client.post("/api/analyze", content=at_limit, headers=headers)
    assert_error(response, 422, "VALIDATION_ERROR")

    response = client.post("/api/analyze", content=at_limit + b" ", headers=headers)
    assert_error(response, 413, "PAYLOAD_TOO_LARGE")


def test_corpo_acima_de_2_mb_sem_content_length_retorna_413(client):
    def chunks():
        yield b'{"events": [], "padding": "'
        for _ in range(3):
            yield b"x" * (1024 * 1024)
        yield b'"}'

    response = client.post(
        "/api/analyze", content=chunks(), headers={"Content-Type": "application/json"}
    )
    assert_error(response, 413, "PAYLOAD_TOO_LARGE")


def test_muitos_erros_sao_limitados_na_resposta(client):
    events = [event_payload(f"E{n}", ip="x") for n in range(80)]
    error = assert_error(
        client.post("/api/analyze", json={"events": events}), 422, "VALIDATION_ERROR"
    )

    assert len(error["details"]) == 50
    assert "80 problema(s)" in error["message"]


def test_erro_inesperado_retorna_500_sem_detalhes_internos(client, monkeypatch):
    def explode(_request):
        raise RuntimeError("segredo interno: /srv/app/backend/x.py linha 42")

    monkeypatch.setattr(routes, "analyze", explode)
    response = client.post(
        "/api/analyze",
        json={"events": concept_sample()},
        headers={"Origin": "http://localhost:5173"},
    )

    assert_error(response, 500, "PROCESSING_ERROR")
    assert "segredo" not in response.text
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_erro_fora_da_analise_retorna_500_com_cors_e_request_id(client, monkeypatch):
    """Sem CORS o navegador esconde a resposta e o frontend só vê "falha de comunicação"."""

    def explode():
        raise RuntimeError("segredo interno: /srv/app/backend/x.py linha 42")

    monkeypatch.setattr(routes, "perf_counter", explode)
    response = client.post(
        "/api/analyze",
        json={"events": concept_sample()},
        headers={"Origin": "http://localhost:5173"},
    )

    assert_error(response, 500, "INTERNAL_ERROR")
    assert "segredo" not in response.text
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert len(response.headers["x-request-id"]) == 32


def test_corpo_que_nao_e_utf8_retorna_400_invalid_json(client):
    response = client.post(
        "/api/analyze",
        content=b'{"events": ["\xff"]}',
        headers={"Content-Type": "application/json"},
    )
    error = assert_error(response, 400, "INVALID_JSON")
    assert "Nenhuma regra foi executada" in error["message"]
    assert "UTF-8" in error["details"][0]["message"]


def test_rota_inexistente_retorna_404_padronizado(client):
    assert_error(client.get("/api/inexistente"), 404, "NOT_FOUND")


def test_metodo_nao_permitido_retorna_405_padronizado(client):
    response = client.get("/api/analyze")
    assert_error(response, 405, "METHOD_NOT_ALLOWED")
    assert response.headers["allow"] == "POST"


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        # `npm run preview` (build do frontend) serve na porta 4173.
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
)
def test_cors_permite_a_origem_do_frontend(client, origin):
    response = client.options(
        "/api/analyze",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_cors_nao_libera_origens_desconhecidas(client):
    response = client.post(
        "/api/analyze", json={"events": []}, headers={"Origin": "http://malicioso.example"}
    )
    assert "access-control-allow-origin" not in response.headers


def test_toda_resposta_tem_request_id(client):
    response = client.post("/api/analyze", json={"events": []})
    assert len(response.headers["x-request-id"]) == 32


def test_log_nao_registra_conteudo_dos_eventos(client, caplog):
    caplog.set_level("INFO", logger="nightwatch")
    client.post("/api/analyze", json={"events": concept_sample()})

    logged = "\n".join(record.getMessage() for record in caplog.records)
    assert "analysis_completed" in logged
    assert "192.0.2.45" not in logged
    assert "usuario1" not in logged
    assert json.loads(caplog.records[-1].getMessage())["status"] == 200
