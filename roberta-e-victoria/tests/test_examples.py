"""Garante que os exemplos documentados em examples/ são as respostas reais da API."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.main import app

EXAMPLES_DIR = Path(__file__).resolve().parent.parent / "examples"
REQUEST_FILES = sorted((EXAMPLES_DIR / "requests").glob("*.json"))


def test_existem_exemplos():
    assert len(REQUEST_FILES) >= 6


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
