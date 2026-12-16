# NightWatch Detection Lab — Backend

API que recebe logs de autenticação em JSON, valida e normaliza os eventos, executa regras
de detecção e devolve alertas explicáveis, com os IDs dos eventos que servem de evidência.

> Projeto acadêmico (DiverseDev). Use apenas logs, IPs e contas sintéticos. Um alerta indica
> um **possível** comportamento suspeito; não confirma invasão nem substitui a investigação humana.

| Regra | Nome | Detecta | Padrão |
|---|---|---|---|
| AUTH-001 | Possible Brute Force | N ou mais falhas do mesmo IP em uma janela móvel | 5 falhas em 300 s |
| AUTH-002 | Success After Failures | N ou mais falhas de um par IP + conta seguidas de sucesso | 5 falhas em 600 s |
| AUTH-003 | Out-of-Hours Login | Login bem-sucedido fora do horário permitido | 08:00–18:00, America/Sao_Paulo |

Requisitos e decisões de produto: [`docs/prd.md`](docs/prd.md) e
[`docs/design.md`](docs/design.md).

## Tutorial: da instalação ao primeiro alerta

Pré-requisito: **Python 3.11 ou superior** (testado com 3.11, 3.13 e 3.15). Todos os comandos
abaixo são executados na pasta raiz do projeto (a que contém este README).

### 1. Criar o ambiente e instalar as dependências

**Windows (PowerShell)**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

Se o PowerShell bloquear o `Activate.ps1`, rode uma vez
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` ou use `.\.venv\Scripts\python.exe`
no lugar de `python` nos comandos seguintes.

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
```

`requirements.txt` tem só o necessário para rodar a API; `requirements-dev.txt` acrescenta
pytest, o cliente HTTP dos testes e o Ruff.

### 2. Iniciar a API

```bash
python -m uvicorn backend.main:app --reload
```

- Documentação interativa (Swagger): <http://localhost:8000/docs>
- Saúde: <http://localhost:8000/api/health>

### 3. Enviar um lote de exemplo

```powershell
# PowerShell
Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/analyze `
  -ContentType "application/json" -InFile examples/requests/01_forca_bruta.json | ConvertTo-Json -Depth 10
```

```bash
# bash / Git Bash
curl -s -X POST http://localhost:8000/api/analyze \
  -H "Content-Type: application/json" --data @examples/requests/01_forca_bruta.json
```

A resposta traz um alerta AUTH-001 para `192.0.2.45` com as evidências
`E01, E02, E04, E05, E07` (a amostra do Conceito Inicial v0.1).

### 4. Rodar os testes

```bash
python -m pytest            # suíte completa
python -m pytest -v         # um teste por linha
python -m pytest tests/test_auth_002.py   # só uma regra
python -m ruff check backend tests        # lint
```

## Guias rápidos

**Mudar os parâmetros de uma regra** — envie só o que muda; o resto assume o padrão:

```json
{ "events": [ ... ], "rules": { "auth_001": { "min_failures": 3 }, "auth_003": { "timezone": "UTC" } } }
```

**Conferir se uma regra se comporta como esperado** — informe os alvos esperados:

```json
{ "events": [ ... ], "expected_targets": { "auth_001": ["192.0.2.45"], "auth_003": [] } }
```

A resposta traz `validation` com `missing` (esperados não detectados) e `unexpected`
(detectados não esperados) por regra.

**Configurar o ambiente** — copie `.env.example` para `.env`. As variáveis são opcionais:
`NIGHTWATCH_CORS_ORIGINS` (origens do frontend, separadas por vírgula; padrão
`http://localhost:5173,http://127.0.0.1:5173`) e `NIGHTWATCH_LOG_LEVEL` (padrão `INFO`).

**Atualizar os exemplos depois de mudar o contrato** — `python -m examples.gerar_respostas`.
O teste `tests/test_examples.py` falha enquanto os exemplos estiverem desatualizados.

**Gerar lotes sintéticos e medir o desempenho** — `python -m benchmark.gerador` recria as
amostras de 100, 1.000, 5.000 e 10.000 eventos em `benchmark/amostras/` (use `--eventos` e
`--seed` para outros lotes). `python -m benchmark.executar` mede a API com essas amostras e
confere alertas, métricas e evidências; com `--url http://localhost:8000`, mede a API em
execução. Detalhes em [`docs/benchmark.md`](docs/benchmark.md).

**Acrescentar uma regra** — crie `backend/detection/auth_00X.py` com `RULE_ID`, `RULE_NAME`
e `detect(events, params) -> list[Alert]`, adicione os parâmetros em
`backend/models/rules.py` e registre a regra em `RULES` (`backend/detection/engine.py`).

## Referência

- Contrato completo da API, códigos HTTP e tipos TypeScript: [`docs/api.md`](docs/api.md)
- Decisões, premissas e perguntas em aberto: [`docs/decisoes-backend.md`](docs/decisoes-backend.md)
- Relatório de implementação e saída do pytest: [`docs/relatorio-backend.md`](docs/relatorio-backend.md)
- Exemplos de entrada e saída: [`examples/requests/`](examples/requests) e [`examples/responses/`](examples/responses)
- Gerador de eventos sintéticos, benchmark e resultados: [`docs/benchmark.md`](docs/benchmark.md)

### Estrutura

```
backend/
├── main.py              # cria o app FastAPI, CORS, middlewares e handlers de erro
├── config.py            # limites do PRD e variáveis de ambiente
├── api/
│   ├── routes.py        # GET /api/health e POST /api/analyze
│   ├── errors.py        # respostas de erro padronizadas
│   └── middleware.py    # limite de 2 MB e log por requisição (sem conteúdo dos eventos)
├── models/
│   ├── event.py         # Event normalizado (dataclass imutável)
│   ├── alert.py         # Alert padronizado (dataclass imutável)
│   ├── rules.py         # parâmetros das regras, com limites validados
│   └── schemas.py       # contrato JSON (Pydantic): entrada, saída e erros
├── services/
│   ├── validator.py     # IDs únicos e tradução dos erros para mensagens claras
│   ├── normalizer.py    # UTC, IP canônico e ordenação (timestamp, id)
│   ├── alert_service.py # alertas no formato da API, métricas e mensagem
│   ├── scenario.py      # validação de cenário: esperado x obtido
│   └── analysis.py      # fluxo completo, independente do HTTP
└── detection/
    ├── engine.py        # registro das regras e ordenação dos alertas
    ├── common.py
    ├── auth_001.py
    ├── auth_002.py
    └── auth_003.py
tests/                   # pytest: uma suíte por componente e por regra
examples/                # requisições de exemplo e respostas reais da API
benchmark/               # gerador de lotes sintéticos, amostras e benchmark
docs/                    # contrato, decisões e relatório
```

## Explicação

**Fluxo de uma análise.** A API recebe o corpo e o Pydantic valida a forma de cada campo.
O serviço de análise confere se os IDs são únicos, o normalizador converte os horários para
UTC, padroniza os IPs e ordena os eventos por `(timestamp, id)`. O motor executa as três
regras e ordena os alertas; o serviço de alertas monta métricas e mensagem; e, se houver alvos
esperados, o serviço de cenário compara esperado e obtido.

**Por que o motor é independente da API.** Cada regra é uma função que recebe eventos e
parâmetros e devolve alertas, sem HTTP. Isso permite testar cada regra isoladamente, em
milissegundos, e reaproveitar o motor em outra interface sem mudanças.

**Por que o lote é aceito ou rejeitado por inteiro.** Uma análise parcial silenciosa poderia
esconder justamente o evento que geraria o alerta. Por isso um único problema rejeita o lote,
e a resposta lista todos os problemas encontrados de uma vez.

**Desempenho.** Cada regra faz uma única passada sobre os eventos ordenados, com janelas
deslizantes em `deque`. Um lote de 10.000 eventos foi analisado em cerca de 100 ms de ponta a
ponta (medição local, ver [`docs/benchmark.md`](docs/benchmark.md)).

**Limitações conhecidas.** Os limiares são didáticos. Um IP pode representar vários usuários
legítimos (NAT), e ataques distribuídos entre muitos IPs não são detectados pela AUTH-001. A
AUTH-003 usa uma única política para todos os dias e não aceita intervalos que atravessam a
meia-noite.
