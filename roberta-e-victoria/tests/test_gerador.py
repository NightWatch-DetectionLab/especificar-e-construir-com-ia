"""Gerador de eventos sintéticos e benchmark (benchmark/)."""

import copy
import ipaddress
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from benchmark import executar
from benchmark.gerador import (
    PASTA_PADRAO,
    TAMANHOS_PADRAO,
    Configuracao,
    gerar,
    main,
    nome_da_amostra,
)
from benchmark.verificacao import divergencias

FAIXAS_DE_DOCUMENTACAO = [
    ipaddress.ip_network(rede)
    for rede in ("192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24", "2001:db8::/32")
]


def analisar(corpo: bytes):
    return TestClient(app).post(
        "/api/analyze", content=corpo, headers={"Content-Type": "application/json"}
    )


def test_mesma_seed_e_configuracao_geram_o_mesmo_lote():
    primeiro = gerar(Configuracao(eventos=1000, seed=42))
    segundo = gerar(Configuracao(eventos=1000, seed=42))

    assert primeiro.corpo() == segundo.corpo()
    assert primeiro.esperado == segundo.esperado


def test_seeds_diferentes_geram_lotes_diferentes():
    assert gerar(Configuracao(1000, seed=1)).corpo() != gerar(Configuracao(1000, seed=2)).corpo()


@pytest.mark.parametrize("eventos", [60, 100, 1000])
def test_quantidade_de_eventos_e_ids_unicos(eventos):
    lote = gerar(Configuracao(eventos))
    ids = [evento["id"] for evento in lote.eventos]

    assert len(lote.eventos) == eventos
    assert len(set(ids)) == eventos
    assert lote.esperado["summary"]["total_events"] == eventos


@pytest.mark.parametrize("seed", [1, 2, 3])
@pytest.mark.parametrize("eventos", [100, 1000])
def test_lote_gerado_e_aceito_e_a_api_devolve_o_resultado_esperado(eventos, seed):
    lote = gerar(Configuracao(eventos, seed))
    resposta = analisar(lote.corpo())

    assert resposta.status_code == 200
    assert divergencias(resposta.json(), lote.esperado) == []


def test_trafego_legitimo_sozinho_nao_gera_alertas():
    lote = gerar(Configuracao(eventos=2000, seed=7, conjuntos=0))
    resposta = analisar(lote.corpo())

    assert lote.esperado["alertas"] == []
    assert resposta.json()["alerts"] == []
    assert divergencias(resposta.json(), lote.esperado) == []


def test_cada_conjunto_tem_positivos_e_controles_negativos_das_tres_regras():
    cenarios = gerar(Configuracao(eventos=1000)).esperado["cenarios"]

    for conjunto in (1, 2):
        do_conjunto = [cenario for cenario in cenarios if cenario["conjunto"] == conjunto]
        for regra in ("AUTH-001", "AUTH-002", "AUTH-003"):
            resultados = {c["gera_alerta"] for c in do_conjunto if c["regra"] == regra}
            assert resultados == {True, False}, (conjunto, regra)


def test_dados_sao_sinteticos_e_variados():
    eventos = gerar(Configuracao(eventos=10_000)).eventos
    ips = [ipaddress.ip_address(evento["source_ip"]) for evento in eventos]
    timestamps = [evento["timestamp"] for evento in eventos]

    assert all(any(ip in rede for rede in FAIXAS_DE_DOCUMENTACAO) for ip in ips)
    assert {ip.version for ip in ips} == {4, 6}
    assert any(t.endswith("Z") for t in timestamps)
    assert any(t.endswith("-03:00") for t in timestamps)
    assert {evento["status"] for evento in eventos} == {"success", "failure"}
    assert len({evento["username"] for evento in eventos}) > 400
    assert timestamps != sorted(timestamps)  # fora de ordem: a API precisa ordenar


def test_muitos_conjuntos_esgotam_os_ipv4_e_seguem_com_ipv6():
    lote = gerar(Configuracao(eventos=10_000, seed=4, conjuntos=60))  # 600 IPs de cenário
    resposta = analisar(lote.corpo())

    assert lote.esperado["summary"]["alerts_by_rule"] == {
        "AUTH-001": 120,
        "AUTH-002": 120,
        "AUTH-003": 120,
    }
    assert divergencias(resposta.json(), lote.esperado) == []


@pytest.mark.parametrize(
    "config",
    [
        Configuracao(eventos=59),
        Configuracao(eventos=10_001),
        Configuracao(eventos=1000, conjuntos=-1),
        Configuracao(eventos=60, conjuntos=2),
    ],
)
def test_configuracao_invalida_e_recusada(config):
    with pytest.raises(ValueError):
        gerar(config)


@pytest.mark.parametrize("eventos", TAMANHOS_PADRAO)
def test_amostra_versionada_e_reproduzivel_pela_seed_registrada(eventos):
    corpo = PASTA_PADRAO / f"{nome_da_amostra(eventos)}.json"
    esperado = json.loads(corpo.with_name(corpo.stem + ".esperado.json").read_text("utf-8"))
    gerador = esperado["gerador"]

    lote = gerar(
        Configuracao(gerador["eventos"], gerador["seed"], gerador["conjuntos_de_cenarios"])
    )

    assert lote.corpo() == corpo.read_bytes(), "Rode: python -m benchmark.gerador"
    assert lote.esperado == esperado


@pytest.mark.parametrize("eventos", TAMANHOS_PADRAO)
def test_amostra_versionada_e_aceita_e_consistente(eventos):
    corpo = PASTA_PADRAO / f"{nome_da_amostra(eventos)}.json"
    esperado = json.loads(corpo.with_name(corpo.stem + ".esperado.json").read_text("utf-8"))
    resposta = analisar(corpo.read_bytes())

    assert resposta.status_code == 200
    assert divergencias(resposta.json(), esperado) == []


def test_verificacao_aponta_metricas_e_evidencias_divergentes():
    lote = gerar(Configuracao(eventos=100))
    resposta = analisar(lote.corpo()).json()

    adulterado = copy.deepcopy(lote.esperado)
    adulterado["summary"]["failed_events"] += 1
    adulterado["alertas"][0]["evidence_ids"] = adulterado["alertas"][0]["evidence_ids"][1:]
    problemas = divergencias(resposta, adulterado)

    assert any(problema.startswith("métricas") for problema in problemas)
    assert any("esperado e não gerado" in problema for problema in problemas)
    assert any("gerado e não esperado" in problema for problema in problemas)


def test_verificacao_aponta_lote_recusado():
    assert divergencias({"error": {"message": "Lote rejeitado"}}, {})[0].startswith("a API recusou")


def test_linha_de_comando_grava_corpo_e_esperado(tmp_path: Path):
    main(["--eventos", "100", "--seed", "5", "--saida", str(tmp_path)])

    corpo = tmp_path / "sinteticos_00100.json"
    esperado = json.loads((tmp_path / "sinteticos_00100.esperado.json").read_text("utf-8"))
    assert len(json.loads(corpo.read_bytes())["events"]) == 100
    assert esperado["gerador"]["seed"] == 5


def test_benchmark_mede_e_confere_a_amostra():
    amostra = PASTA_PADRAO / "sinteticos_00100.json"
    medicao = executar.medir(amostra, executar._envio_em_processo(), repeticoes=2)

    assert medicao.consistente
    assert medicao.eventos == 100
    assert medicao.api_min_ms <= medicao.api_mediana_ms <= medicao.api_max_ms
    assert "| 100 |" in executar.tabela([medicao])
