"""Benchmark da API com as amostras sintéticas de benchmark/amostras/.

Para cada amostra, mede o tempo de resposta em duas camadas e confere, a cada execução,
se alertas, métricas e evidências batem com o resultado esperado do gerador:

- **API**: `POST /api/analyze` completo (leitura do corpo, validação, normalização,
  detecção e serialização). Por padrão roda o app FastAPI no mesmo processo; com
  `--url`, envia para um servidor em execução (uvicorn).
- **Análise**: só validação, normalização e detecção (`parse_request` + `analyze`),
  sem HTTP e sem serializar a resposta.

Uso, na raiz do projeto:
    python -m benchmark.executar
    python -m benchmark.executar --repeticoes 20 --url http://localhost:8000
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import platform
import statistics
import sys
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import asdict, dataclass
from pathlib import Path
from time import perf_counter
from typing import Any

from benchmark.gerador import PASTA_PADRAO
from benchmark.verificacao import divergencias

Envio = Callable[[bytes], tuple[int, dict[str, Any]]]


@dataclass(frozen=True)
class Medicao:
    amostra: str
    eventos: int
    kib: float
    repeticoes: int
    api_mediana_ms: float
    api_min_ms: float
    api_max_ms: float
    analise_mediana_ms: float
    eventos_por_segundo: int
    consistente: bool
    divergencias: list[str]


def _envio_em_processo() -> Envio:
    from fastapi.testclient import TestClient

    from backend.main import app

    cliente = TestClient(app)

    def enviar(corpo: bytes) -> tuple[int, dict[str, Any]]:
        resposta = cliente.post(
            "/api/analyze", content=corpo, headers={"Content-Type": "application/json"}
        )
        return resposta.status_code, resposta.json()

    return enviar


def _envio_http(url: str) -> Envio:
    endereco = url.rstrip("/") + "/api/analyze"

    def enviar(corpo: bytes) -> tuple[int, dict[str, Any]]:
        pedido = urllib.request.Request(
            endereco, data=corpo, headers={"Content-Type": "application/json"}, method="POST"
        )
        try:
            with urllib.request.urlopen(pedido, timeout=60) as resposta:
                return resposta.status, json.loads(resposta.read())
        except urllib.error.HTTPError as erro:
            return erro.code, json.loads(erro.read())

    return enviar


def _analise(corpo: bytes) -> None:
    from backend.services.analysis import analyze
    from backend.services.validator import parse_request

    analyze(parse_request(json.loads(corpo)))


def _cronometrar(funcao: Callable[[], Any]) -> tuple[float, Any]:
    inicio = perf_counter()
    resultado = funcao()
    return (perf_counter() - inicio) * 1000, resultado


def medir(amostra: Path, enviar: Envio, repeticoes: int) -> Medicao:
    corpo = amostra.read_bytes()
    esperado = json.loads(amostra.with_name(amostra.stem + ".esperado.json").read_text("utf-8"))
    enviar(corpo)  # aquecimento: importações e caches ficam fora da medição
    _analise(corpo)

    tempos_api, tempos_analise, problemas = [], [], []
    for _ in range(repeticoes):
        ms, (status, resposta) = _cronometrar(lambda: enviar(corpo))
        tempos_api.append(ms)
        if status != 200:
            problemas.append(f"HTTP {status}")
        problemas += divergencias(resposta, esperado)
        tempos_analise.append(_cronometrar(lambda: _analise(corpo))[0])

    eventos = esperado["summary"]["total_events"]
    mediana = statistics.median(tempos_api)
    return Medicao(
        amostra=amostra.name,
        eventos=eventos,
        kib=round(len(corpo) / 1024, 1),
        repeticoes=repeticoes,
        api_mediana_ms=round(mediana, 1),
        api_min_ms=round(min(tempos_api), 1),
        api_max_ms=round(max(tempos_api), 1),
        analise_mediana_ms=round(statistics.median(tempos_analise), 1),
        eventos_por_segundo=round(eventos / (mediana / 1000)),
        consistente=not problemas,
        divergencias=sorted(set(problemas))[:10],
    )


def ambiente(url: str | None) -> dict[str, str]:
    return {
        "python": sys.version.split()[0],
        "sistema": platform.platform(),
        "processador": platform.processor() or platform.machine(),
        "nucleos": str(os.cpu_count()),
        "modo": f"servidor em {url}" if url else "app FastAPI no mesmo processo (TestClient)",
    }


def tabela(medicoes: list[Medicao]) -> str:
    linhas = [
        "| Eventos | Corpo (KiB) | API mediana (ms) | API mín–máx (ms) "
        "| Análise mediana (ms) | Eventos/s (API) | Consistente |",
        "|---:|---:|---:|---:|---:|---:|:---:|",
    ]
    for m in medicoes:
        linhas.append(
            f"| {_br(m.eventos)} | {_br(m.kib, 1)} | {_br(m.api_mediana_ms, 1)} "
            f"| {_br(m.api_min_ms, 1)}–{_br(m.api_max_ms, 1)} | {_br(m.analise_mediana_ms, 1)} "
            f"| {_br(m.eventos_por_segundo)} | {'sim' if m.consistente else 'NÃO'} |"
        )
    return "\n".join(linhas)


def _br(valor: float, casas: int = 0) -> str:
    """Formato brasileiro: ponto no milhar e vírgula no decimal (1.227,6)."""
    texto = f"{valor:,.{casas}f}"
    return texto.replace(",", "_").replace(".", ",").replace("_", ".")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--amostras", type=Path, default=PASTA_PADRAO)
    parser.add_argument("--repeticoes", type=int, default=10)
    parser.add_argument("--url", help="servidor em execução, ex.: http://localhost:8000")
    parser.add_argument("--saida-json", type=Path, help="grava as medições brutas em JSON")
    args = parser.parse_args(argv)

    logging.disable(logging.INFO)  # o log por requisição da API distorceria a medição
    enviar = _envio_http(args.url) if args.url else _envio_em_processo()
    amostras = sorted(
        caminho
        for caminho in args.amostras.glob("*.json")
        if not caminho.name.endswith(".esperado.json")
    )
    if not amostras:
        print(f"Nenhuma amostra em {args.amostras}. Rode: python -m benchmark.gerador")
        return 1

    medicoes = [medir(amostra, enviar, args.repeticoes) for amostra in amostras]
    info = ambiente(args.url)
    print("\n".join(f"- {chave}: {valor}" for chave, valor in info.items()))
    print(f"- repetições por amostra: {args.repeticoes} (após 1 aquecimento)\n")
    print(tabela(medicoes))
    for m in medicoes:
        for problema in m.divergencias:
            print(f"{m.amostra}: {problema}")

    if args.saida_json:
        args.saida_json.write_text(
            json.dumps(
                {"ambiente": info, "medicoes": [asdict(m) for m in medicoes]},
                indent=2,
                ensure_ascii=False,
            )
            + "\n",
            encoding="utf-8",
        )
    return 0 if all(m.consistente for m in medicoes) else 1


if __name__ == "__main__":
    raise SystemExit(main())
