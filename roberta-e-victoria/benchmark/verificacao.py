"""Compara a resposta da API com o resultado esperado registrado pelo gerador."""

from typing import Any

from benchmark.gerador import chave_do_alerta

_CAMPOS_DO_ALERTA = ("rule_id", "source_ip", "username", "failure_count", "evidence_ids")


def divergencias(resposta: dict[str, Any], esperado: dict[str, Any]) -> list[str]:
    """Lista as diferenças entre a resposta e o esperado; lista vazia significa consistente.

    Confere as métricas (`summary`) por igualdade e os alertas pelos campos que o gerador
    controla: regra, IP, conta, quantidade de falhas e IDs de evidência.
    """
    problemas = []
    if "error" in resposta:
        return [f"a API recusou o lote: {resposta['error'].get('message')}"]

    if resposta["summary"] != esperado["summary"]:
        problemas.append(f"métricas: obtido {resposta['summary']}, esperado {esperado['summary']}")

    obtidos = sorted(
        ({campo: alerta[campo] for campo in _CAMPOS_DO_ALERTA} for alerta in resposta["alerts"]),
        key=chave_do_alerta,
    )
    esperados = esperado["alertas"]
    faltando = [alerta for alerta in esperados if alerta not in obtidos]
    sobrando = [alerta for alerta in obtidos if alerta not in esperados]
    problemas += [f"alerta esperado e não gerado: {alerta}" for alerta in faltando]
    problemas += [f"alerta gerado e não esperado: {alerta}" for alerta in sobrando]
    return problemas
