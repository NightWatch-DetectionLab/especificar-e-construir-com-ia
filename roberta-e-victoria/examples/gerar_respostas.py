"""Regenera examples/responses/ enviando cada arquivo de examples/requests/ à API real.

Uso, na raiz do projeto: python -m examples.gerar_respostas
O teste tests/test_examples.py falha se as respostas salvas ficarem desatualizadas.
"""

import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.main import app

EXAMPLES_DIR = Path(__file__).parent


def main() -> None:
    client = TestClient(app)
    for request_file in sorted((EXAMPLES_DIR / "requests").glob("*.json")):
        response = client.post(
            "/api/analyze",
            content=request_file.read_bytes(),
            headers={"Content-Type": "application/json"},
        )
        output = EXAMPLES_DIR / "responses" / request_file.name
        output.write_text(
            json.dumps(response.json(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
        print(f"{request_file.name}: HTTP {response.status_code}")


if __name__ == "__main__":
    main()
