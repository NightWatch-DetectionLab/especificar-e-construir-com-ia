# Gerador de eventos e amostras

Guia curto. Metodologia, medições e limitações detalhadas estão em [`benchmark.md`](benchmark.md) (não repetidas aqui).

## Comando

Na raiz do projeto, com a `.venv` ativa:

```bash
python -m benchmark.gerador                                   # recria as 4 amostras versionadas
python -m benchmark.gerador --eventos 2500 --seed 7 --saida lotes-locais
```

| Parâmetro | Padrão | Regra |
|---|---|---|
| `--eventos N` | `100, 1000, 5000, 10000` | Pode repetir. Aceita 60 a 10.000; fora disso `ValueError` (verificado: `--eventos 5` falha com "eventos deve estar entre 60 e 10000") |
| `--seed S` | `2026` | Mesma seed e mesmos parâmetros geram arquivos idênticos byte a byte |
| `--conjuntos K` | `eventos // 500` (mínimo 1) | Cada conjunto traz 12 cenários (4 por regra: 2 geram alerta, com limites inclusivos e exclusivos; 2 quase-alerta) |
| `--saida DIR` | `benchmark/amostras/` | Pasta de destino |

Exemplo verificado: `--eventos 100` imprime `100 eventos, 6 alertas esperados {'AUTH-001': 2, 'AUTH-002': 2, 'AUTH-003': 2}`.

## Formato

- `sinteticos_NNNNN.json`: corpo de `POST /api/analyze`, `{"events": [...]}`, um evento por linha, com `id`, `timestamp`, `source_ip`, `username`, `status`.
- `sinteticos_NNNNN.esperado.json`: resultado esperado em formato próprio (`gerador`, `parametros`, `summary`, `alertas`, `cenarios`). **Não** é o formato `expected_targets` da API e a interface não o aceita (recusa com "Formato não reconhecido").
- Dados sintéticos: IPs de faixas de documentação (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32), contas fictícias, horários em UTC (`Z`) e `-03:00`, IPv6 em grafias variadas, eventos embaralhados, datas de 7 a 11/12/2026.

## Reprodutibilidade e limites

- Verificado pela Frente A: seed 2026 com 10.000 eventos reproduz o arquivo versionado byte a byte; `--eventos 2500 --seed 7` gerado duas vezes é idêntico.
- O resumo do gerador coincidiu com o `summary` da API nos lotes conferidos; nos demais, a contagem de alertas por regra bateu. Frente B: o conjunto (regra, IP, conta, evidências) devolvido pela API é igual ao esperado.
- Só vale para os parâmetros padrão das regras. Não gera lotes inválidos nem acima de 10.000 eventos.

## O que o gerador NÃO faz

- Não tem modo "sem alertas" nem "só uma regra": todo lote mistura as três regras.
- Não emite `rules` nem `expected_targets`.
- Não tem interface.

## Usar os lotes na interface

1. Gere um lote (`--saida` fora de `benchmark/amostras/`, por exemplo `lotes-locais`; **não versione lotes gerados**).
2. Suba a API e a interface (ver `README.md`).
3. Em *Amostras e importação*, importe o `sinteticos_NNNNN.json` e execute.
4. Os lotes de 100 a 10.000 eventos são aceitos (o de 10.000 tem cerca de 1,2 MiB, abaixo de 2 MiB). A API devolveu 6, 12, 60 e 120 alertas para 100, 1.000, 5.000 e 10.000 eventos (seed 2026).
5. IPv6: o gerador escreve o mesmo endereço de formas diferentes; a interface compara IPs pela forma canônica (ADR-FE-21), então "IPs distintos" e os nós do Observatório contam endereços reais (verificado no Edge: 81, 828 e 926 para lotes do gerador). O valor do evento continua como foi escrito. Com ~11 mil nós o Observatório cai para ~8 fps.

A amostra de 100 eventos não está no catálogo da interface (seria um 6º botão); decisão pendente em [`decisoes-frontend.md`](decisoes-frontend.md).

## Benchmark

`python -m benchmark.executar` (API no mesmo processo) ou `--url http://localhost:8000` (API em execução). Tempos do `benchmark.md` foram medidos pela dupla em outra máquina; no Windows de verificação, 10.000 eventos levaram cerca de 270 a 550 ms.
