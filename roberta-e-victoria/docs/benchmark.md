# Gerador de eventos sintéticos e benchmark

Data: 15/12/2026

## Resumo

- `benchmark/gerador.py` gera lotes de eventos de autenticação reproduzíveis por seed, no
  formato aceito por `POST /api/analyze`. Cada lote mistura tráfego legítimo com cenários
  controlados das regras AUTH-001, AUTH-002 e AUTH-003, e registra o resultado esperado de
  cada cenário.
- `benchmark/amostras/` tem as amostras de 100, 1.000, 5.000 e 10.000 eventos (seed 2026),
  cada uma com o arquivo `.esperado.json` correspondente.
- `benchmark/executar.py` mede o tempo da API com essas amostras e confere, a cada execução,
  métricas, alertas e evidências.
- **Resultado:** a API respondeu às quatro amostras em 2,7 a 105 ms (mediana, servidor
  uvicorn real), cerca de 100 mil eventos por segundo a partir de 1.000 eventos. As 160
  respostas conferidas (4 amostras × 2 modos × 20 repetições) bateram com o esperado, sem
  nenhuma divergência.
- A suíte passou de 177 para 208 testes, todos passando em Python 3.13 e 3.11. O contrato da
  API, as regras de detecção e os exemplos existentes não foram alterados. Nenhuma dependência
  nova: o gerador e o benchmark usam só a biblioteca padrão e o que já estava instalado.

## Como executar

Na pasta raiz do projeto (`roberta-e-victoria`), com o ambiente virtual ativo:

```bash
# Recriar as quatro amostras (seed 2026)
python -m benchmark.gerador

# Outros lotes
python -m benchmark.gerador --eventos 2500 --seed 7 --saida /tmp/lotes
python -m benchmark.gerador --eventos 10000 --conjuntos 60   # mais cenários por lote

# Benchmark com a API no mesmo processo (não precisa subir servidor)
python -m benchmark.executar
python -m benchmark.executar --repeticoes 20 --saida-json resultados.json

# Benchmark contra a API em execução (em outro terminal: python -m uvicorn backend.main:app)
python -m benchmark.executar --url http://localhost:8000

# Testes
python -m pytest tests/test_gerador.py
```

O `benchmark.executar` imprime o ambiente e a tabela de resultados em Markdown. Ele termina com
código 1 se alguma resposta divergir do esperado.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `benchmark/gerador.py` | Gerador e linha de comando |
| `benchmark/verificacao.py` | Comparação entre a resposta da API e o resultado esperado |
| `benchmark/executar.py` | Benchmark e linha de comando |
| `benchmark/amostras/sinteticos_NNNNN.json` | Corpo da requisição, um evento por linha |
| `benchmark/amostras/sinteticos_NNNNN.esperado.json` | Resultado esperado e descrição de cada cenário |
| `tests/test_gerador.py` | 31 testes do gerador, da verificação e do benchmark |
| `.gitattributes` | Mantém as amostras com quebra de linha LF (ver Limitações) |

As amostras ficam fora de `examples/`: o `tests/test_examples.py` exige uma resposta salva para
cada arquivo de `examples/requests/`, e as fixtures existentes não podiam ser alteradas.

## Metodologia

### Composição de um lote

Cada lote tem exatamente o número de eventos pedido, em duas partes.

**Tráfego legítimo**, que por construção nunca dispara regra:
- cerca de 1 usuário a cada 20 eventos (`usuario0001`, `usuario0002`…), cada um com 1 ou 2 IPs
  próprios;
- logins em cinco dias úteis (07 a 11/12/2026), em horário aleatório entre 08:05 e 17:55 de
  São Paulo;
- 8% de falhas, limitadas a 4 por IP no lote inteiro. Assim nenhum IP chega às 5 falhas que a
  AUTH-001 e a AUTH-002 exigem, e nenhum sucesso cai fora do horário da AUTH-003.

**Cenários controlados**, um conjunto a cada 500 eventos (mínimo 1). Cada conjunto tem 12
cenários, cada cenário com IP exclusivo:

| Regra | Cenário | Gera alerta |
|---|---|:---:|
| AUTH-001 | 5 a 8 falhas do mesmo IP, uma a cada 20–45 s, contra contas variadas | sim |
| AUTH-001 | 5 falhas em exatamente 300 s (limite inclusivo) | sim |
| AUTH-001 | 4 falhas do mesmo IP (abaixo do limiar) | não |
| AUTH-001 | 5 falhas em 304 s (fora da janela) | não |
| AUTH-002 | 5 ou 6 falhas e um sucesso do mesmo IP e conta, em até 510 s | sim |
| AUTH-002 | 5 falhas e um sucesso com exatamente 600 s entre a primeira falha e o sucesso | sim |
| AUTH-002 | 4 falhas e um sucesso (abaixo do limiar) | não |
| AUTH-002 | 5 falhas e um sucesso a 601 s da primeira falha | não |
| AUTH-003 | Sucesso à noite (19:00–06:59 em São Paulo) | sim |
| AUTH-003 | Sucesso exatamente às 18:00:00 (fim exclusivo) | sim |
| AUTH-003 | Sucesso exatamente às 08:00:00 (início inclusivo) | não |
| AUTH-003 | Sucesso às 17:59:59 | não |

Nos cenários da AUTH-002, as falhas ficam a 90 s uma da outra. Assim quaisquer 5 delas ocupam
360 s e não disparam a AUTH-001 por acidente.

**Variação dos dados**

| Amostra | Usuários | IPs distintos | Eventos em IPv6 | Horário com `-03:00` | Falhas | Conjuntos | Alertas esperados |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 19 | 18 | 24% | 21% | 47% | 1 | 6 |
| 1.000 | 67 | 81 | 5% | 33% | 16% | 2 | 12 |
| 5.000 | 312 | 414 | 5% | 30% | 15% | 10 | 60 |
| 10.000 | 618 | 828 | 17% | 31% | 15% | 20 | 120 |

- **Horários:** a maioria em UTC (`Z`), cerca de 30% com o deslocamento de São Paulo (`-03:00`).
- **IPs:** parte dos IPv6 é escrita por extenso, em maiúsculas ou minúsculas
  (`2001:0DB8:000A:…`), o que exercita a normalização da API.
- **Ordem:** os eventos são embaralhados antes de receberem os IDs (`E00001`, `E00002`…), então
  chegam fora de ordem cronológica e a API precisa ordená-los.
- **Amostra de 100:** a taxa de falhas é alta porque os 47 eventos do único conjunto de
  cenários são quase metade do lote.

Todos os dados são sintéticos: os IPs vêm só das faixas reservadas para documentação
(`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` e `2001:db8::/32`), e as contas são
fictícias. Um teste garante isso.

### Reprodutibilidade

O gerador usa um único `random.Random(seed)` e não lê o relógio, então a mesma seed e a mesma
configuração produzem o mesmo arquivo, byte a byte. O `.esperado.json` registra a seed e a
configuração. O teste `test_amostra_versionada_e_reproduzivel_pela_seed_registrada` regenera
cada amostra versionada e compara com o arquivo.

### Resultado esperado

O `.esperado.json` é calculado a partir da construção dos cenários, **sem executar o motor de
detecção**. Por isso a comparação com a resposta da API é uma verificação independente. Ele
registra:

- `summary`: total de eventos, falhas, sucessos, alertas e alertas por regra;
- `alertas`: para cada alerta, regra, IP (forma canônica), conta, quantidade de falhas e IDs de
  evidência em ordem cronológica;
- `cenarios`: os 12 cenários de cada conjunto, com descrição, IP, IDs dos eventos e se devem
  gerar alerta.

O esperado vale para os parâmetros padrão da API: AUTH-001 com 5 falhas em 300 s, AUTH-002 com
5 falhas em 600 s e AUTH-003 das 08:00 às 18:00 em America/Sao_Paulo.

### Conferência de consistência

`benchmark/verificacao.py` compara cada resposta com o esperado:
- **métricas:** o `summary` precisa ser idêntico;
- **alertas:** o conjunto de alertas precisa ser idêntico nos campos regra, IP, conta,
  `failure_count` e `evidence_ids` (com a ordem dos IDs);
- qualquer alerta faltando, alerta a mais ou resposta de erro conta como divergência.

Um teste adultera o esperado de propósito e confirma que as três divergências são apontadas.

### Medição de desempenho

- **Duas camadas medidas:**
  - **API:** `POST /api/analyze` completo, com leitura do corpo, validação, normalização,
    detecção e serialização da resposta;
  - **Análise:** só `parse_request` + `analyze`, sem HTTP.
- **Dois modos:** app FastAPI no mesmo processo (`TestClient`), e servidor uvicorn real em
  `localhost`, chamado com `urllib`.
- **Procedimento:** 1 execução de aquecimento e 20 medidas por amostra, com `time.perf_counter`.
  O relatório usa a mediana e mostra o mínimo e o máximo.
- **Log desligado:** o log por requisição da API fica desligado no processo do benchmark, para
  não medir escrita em terminal.
- **Ambiente:** Linux x86_64, processador Intel Xeon com 2 núcleos, Python 3.13.18, as versões
  de `requirements.txt`.

## Resultados

### Servidor uvicorn real (`--url`)

| Eventos | Corpo (KiB) | API mediana (ms) | API mín–máx (ms) | Análise mediana (ms) | Eventos/s (API) | Consistente |
|---:|---:|---:|---:|---:|---:|:---:|
| 100 | 12,0 | 2,7 | 2,5–3,2 | 1,1 | 37.416 | sim |
| 1.000 | 122,4 | 9,6 | 9,4–10,6 | 7,9 | 103.648 | sim |
| 5.000 | 612,3 | 47,2 | 44,2–69,2 | 43,2 | 105.963 | sim |
| 10.000 | 1.227,6 | 104,9 | 100,1–129,0 | 101,0 | 95.316 | sim |

### App no mesmo processo (`TestClient`)

| Eventos | Corpo (KiB) | API mediana (ms) | API mín–máx (ms) | Análise mediana (ms) | Eventos/s (API) | Consistente |
|---:|---:|---:|---:|---:|---:|:---:|
| 100 | 12,0 | 4,9 | 4,4–8,0 | 1,1 | 20.208 | sim |
| 1.000 | 122,4 | 12,8 | 12,0–16,4 | 8,6 | 77.897 | sim |
| 5.000 | 612,3 | 49,5 | 46,1–75,8 | 43,1 | 100.938 | sim |
| 10.000 | 1.227,6 | 104,1 | 102,2–127,7 | 99,4 | 96.030 | sim |

### Onde o tempo da análise é gasto

Medição separada das etapas de `analyze`, mediana de 11 execuções:

| Etapa | 1.000 eventos | 10.000 eventos |
|---|---:|---:|
| Leitura do JSON (`json.loads`) | 0,5 ms (7%) | 6,5 ms (6%) |
| Validação Pydantic | 3,6 ms (44%) | 42,6 ms (38%) |
| IDs únicos | 0,1 ms (2%) | 1,7 ms (2%) |
| Normalização (UTC, IP canônico, ordenação) | 3,2 ms (39%) | 49,1 ms (44%) |
| Detecção (AUTH-001, AUTH-002, AUTH-003) | 0,8 ms (10%) | 15,5 ms (14%) |

### Leitura dos resultados

- **O tempo cresce de forma linear:** cerca de 10 µs por evento a partir de 1.000 eventos, o
  que confirma o objetivo de design de uma passada por regra depois da ordenação.
- **O lote máximo é processado em cerca de 0,1 s.** Com 10.000 eventos (o limite do contrato),
  a resposta leva por volta de 105 ms.
- **O HTTP pesa pouco nos lotes grandes.** A análise responde por 96% do tempo com 10.000
  eventos; o HTTP e a serialização somam de 2 a 5 ms.
- **A detecção não é o gargalo.** As três regras juntas levam 15,5 ms em 10.000 eventos. A maior
  parte do tempo vai para a validação Pydantic e para a normalização.
- **Metade da normalização é a canonização de IPs.** A conversão com `ipaddress` leva cerca de
  24 ms em 10.000 eventos. É uma oportunidade de otimização registrada aqui, mas não aplicada:
  o pedido era não alterar o backend.
- **No `TestClient`, os lotes pequenos parecem mais lentos** do que no servidor real (4,9 ms
  contra 2,7 ms com 100 eventos). O `TestClient` executa o app numa thread auxiliar a cada
  chamada, o que soma alguns milissegundos fixos. Para estimar o tempo real, vale a tabela do
  uvicorn.
- **Os máximos vêm de pausas isoladas.** Picos como 69–129 ms aparecem em poucas repetições e
  são compatíveis com a coleta de lixo do Python e com o agendamento do sistema; a mediana é
  estável entre execuções.

## Testes

`tests/test_gerador.py` tem 31 testes:
- **Reprodutibilidade:** mesma seed e mesma configuração geram o mesmo lote; seeds diferentes
  geram lotes diferentes.
- **Contagem:** quantidade exata de eventos e IDs únicos.
- **Aceitação e consistência:** a API aceita lotes de 100 e 1.000 eventos com três seeds, e a
  resposta bate com o esperado.
- **Tráfego legítimo:** sozinho, não gera nenhum alerta.
- **Cenários:** cada conjunto tem cenários positivos e controles negativos das três regras.
- **Dados:** só faixas de documentação, IPv4 e IPv6, os dois formatos de horário, sucessos e
  falhas, eventos fora de ordem.
- **IPs de cenário:** com 60 conjuntos, os IPv4 de cenário acabam e o gerador segue com IPv6.
- **Configuração inválida:** é recusada (menos de 60 eventos, mais de 10.000, conjuntos
  negativos, conjuntos que não cabem no lote).
- **Amostras versionadas:** são reproduzíveis pela seed registrada, aceitas pela API e
  consistentes.
- **Verificação:** aponta métricas e evidências adulteradas, e também lote recusado.
- **Linha de comando e benchmark:** a linha de comando grava o corpo e o esperado, e o
  benchmark mede e confere uma amostra.

Suíte completa: **208 testes passando** (177 existentes + 31 novos) em Python 3.13.18 e 3.11.18.
O Ruff não aponta nada.

## Limitações

- **Números de uma máquina só.** As medições foram feitas no ambiente de desenvolvimento
  (Linux, 2 núcleos). No computador de vocês os tempos serão outros. Para comparar, rodem
  `python -m benchmark.executar --url http://localhost:8000` com a API no ar e registrem a
  tabela.
- **Uma requisição por vez, em `localhost`.** O benchmark não mede concorrência, carga
  sustentada nem latência de rede. Isso combina com o uso previsto (análise sob demanda, sem
  infraestrutura), mas não diz como a API se comporta com vários usuários simultâneos.
- **Lotes acima do limite ficam de fora.** O teto é o do contrato: 10.000 eventos e 2 MB. As
  recusas acima disso já estão nos exemplos `09_lote_acima_do_limite_10001_eventos` e
  `10_corpo_acima_de_2_mb`.
- **Tráfego legítimo simplificado.** Horários uniformes dentro do expediente, poucos IPs por
  usuário e falhas limitadas a 4 por IP. Por isso o benchmark não estima a taxa de falsos
  positivos em tráfego real, como vários usuários atrás do mesmo IP (NAT).
- **Cenários isolados.** Cada cenário usa um IP exclusivo, então o gerador não combina ataques
  no mesmo IP (por exemplo, força bruta e conta comprometida juntas). Essas interações são
  cobertas pelos testes de unidade das regras, não por este gerador.
- **Esperado só para os parâmetros padrão.** Para outros parâmetros, a verificação acusaria
  divergência mesmo com a API correta.
- **Reprodutibilidade entre versões do Python.** Ela depende do algoritmo do `random` do Python,
  que na prática não muda entre versões, mas não é uma garantia formal. Foi verificada em 3.11 e
  3.13. Se outra versão gerar bytes diferentes, o teste de reprodutibilidade falha e aponta o
  problema.
- **Quebra de linha no Git do Windows.** O Git no Windows pode converter LF em CRLF no checkout,
  o que quebraria a comparação byte a byte. O `.gitattributes` mantém as amostras em LF.
- **Tamanho versionado.** As quatro amostras e os esperados somam cerca de 2,1 MB no
  repositório (1,2 MB só a de 10.000). Os lotes extremos de `examples/` são gerados por código
  para não versionar megabytes; aqui as amostras foram versionadas porque o pedido as lista como
  entregável. Se o tamanho incomodar, dá para apagá-las e recriá-las com
  `python -m benchmark.gerador`.
