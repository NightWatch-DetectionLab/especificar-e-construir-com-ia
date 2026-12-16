"""Regenera examples/responses/ enviando cada arquivo de examples/requests/ à API real.

Uso, na raiz do projeto: python -m examples.gerar_respostas
O teste tests/test_examples.py falha se as respostas salvas ficarem desatualizadas.
"""

import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.main import app
from examples.lotes_extremos import CASOS

EXAMPLES_DIR = Path(__file__).parent


def main() -> None:
    client = TestClient(app)
    casos = {path.name: path.read_bytes for path in (EXAMPLES_DIR / "requests").glob("*.json")}
    casos.update(CASOS)  # lotes grandes, gerados por código
    for name, body in sorted(casos.items()):
        response = client.post(
            "/api/analyze", content=body(), headers={"Content-Type": "application/json"}
        )
        output = EXAMPLES_DIR / "responses" / name
        output.write_text(
            json.dumps(response.json(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
        print(f"{name}: HTTP {response.status_code}")


if __name__ == "__main__":
    main()
