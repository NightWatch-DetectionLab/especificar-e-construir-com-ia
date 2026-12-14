"""Garante que os exemplos documentados em examples/ são as respostas reais da API."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.config import MAX_BODY_BYTES, MAX_EVENTS
from backend.main import app
from examples.lotes_extremos import CASOS, lote

EXAMPLES_DIR = Path(__file__).resolve().parent.parent / "examples"
REQUEST_FILES = sorted((EXAMPLES_DIR / "requests").glob("*.json"))


def test_existem_exemplos():
    assert len(REQUEST_FILES) >= 7


@pytest.mark.parametrize("request_file", REQUEST_FILES, ids=lambda path: path.stem)
def test_resposta_salva_corresponde_a_resposta_real(request_file):
    expected = json.loads((EXAMPLES_DIR / "responses" / request_file.name).read_text("utf-8"))
    response = TestClient(app).post(
        "/api/analyze",
        content=request_file.read_bytes(),
        headers={"Content-Type": "application/json"},
    )

    assert response.status_code == (422 if "error" in expected else 200)
    assert response.json() == expected, "Rode: python -m examples.gerar_respostas"


def _post(body: bytes):
    return TestClient(app).post(
        "/api/analyze", content=body, headers={"Content-Type": "application/json"}
    )


@pytest.mark.parametrize("name", sorted(CASOS))
def test_resposta_salva_do_lote_extremo_corresponde_a_resposta_real(name):
    expected = json.loads((EXAMPLES_DIR / "responses" / name).read_text("utf-8"))
    response = _post(CASOS[name]())

    status_por_erro = {"VALIDATION_ERROR": 422, "PAYLOAD_TOO_LARGE": 413}
    assert response.status_code == status_por_erro.get(expected.get("error", {}).get("code"), 200)
    assert response.json() == expected, "Rode: python -m examples.gerar_respostas"


def test_lote_com_1_evento():
    body = (EXAMPLES_DIR / "requests" / "07_lote_com_1_evento.json").read_bytes()
    response = _post(body)

    assert response.status_code == 200
    assert response.json()["summary"]["total_events"] == 1
    assert response.json()["alerts"] == []


def test_lote_no_limite_e_aceito_e_cabe_em_2_mb():
    body = CASOS["08_lote_no_limite_10000_eventos.json"]()
    response = _post(body)

    assert len(json.loads(body)["events"]) == MAX_EVENTS
    assert len(body) < MAX_BODY_BYTES  # o limite de eventos é o que vale primeiro
    assert response.status_code == 200
    assert response.json()["summary"]["total_events"] == MAX_EVENTS
    assert response.json()["summary"]["alerts_by_rule"]["AUTH-001"] == 1


def test_lote_acima_do_limite_e_rejeitado_com_422_sem_executar_regras():
    body = lote(MAX_EVENTS + 1)
    response = _post(body)

    assert len(body) < MAX_BODY_BYTES  # rejeitado pela contagem, não pelo tamanho
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert error["details"][0]["field"] == "events"
    assert "10001" in error["details"][0]["message"]


def test_corpo_acima_de_2_mb_retorna_413():
    body = CASOS["10_corpo_acima_de_2_mb.json"]()
    response = _post(body)

    assert len(body) == MAX_BODY_BYTES + 1
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"
