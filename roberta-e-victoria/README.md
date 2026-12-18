# NightWatch Detection Lab

Ferramenta que recebe logs de autenticação em JSON, executa regras de detecção e devolve
alertas explicáveis, com os IDs dos eventos que servem de evidência. Tem uma API (FastAPI) e uma
interface web (React + TypeScript) que a consome.

> Projeto acadêmico (DiverseDev). Use apenas logs, IPs e contas sintéticos. Um alerta indica
> um **possível** comportamento suspeito; não confirma invasão nem substitui a investigação humana.

Três regras de detecção: AUTH-001 (força bruta), AUTH-002 (sucesso após falhas) e AUTH-003 (login fora do horário). Os detalhes estão em [Regras de detecção](#regras-de-detecção).

## Para quem vai avaliar

- **Onde está cada entregável, com estado e pendências:** [`docs/entregaveis.md`](docs/entregaveis.md).
- **Documentos acadêmicos:** [PRD](docs/prd.md), [Design](docs/design.md), [Spec](docs/spec.md), [Constituição](docs/constituicao.md), [Padrões](docs/padroes.md), [Plano](docs/plano.md); revisão crítica em [`docs/revisao.md`](docs/revisao.md); conformidade e decisões pendentes em [`docs/conformidade-academica.md`](docs/conformidade-academica.md).
- **Ver funcionando em 4 minutos:** [`docs/roteiro-demonstracao.md`](docs/roteiro-demonstracao.md); protótipo e capturas: [`docs/prototipo/README.md`](docs/prototipo/README.md).

## Como este README está organizado

O conteúdo segue as quatro formas do Diátaxis. Cada uma responde a uma necessidade diferente do leitor e fica separada das outras.

| Forma | Para que serve | Onde está |
|---|---|---|
| **Tutorial** | Aprender fazendo, do zero até o primeiro alerta | [Tutorial: início rápido, do zero ao primeiro alerta](#tutorial-início-rápido-do-zero-ao-primeiro-alerta) |
| **Guias** | Resolver uma tarefa concreta | [Guias](#guias), com um guia por tarefa (configurar, testar, gerar lotes, resolver problemas e outros) |
| **Referência** | Consultar um dado exato | [Referência](#referência): regras, requisitos, endpoints, erros, limites, variáveis de ambiente, amostras e estrutura |
| **Explicação** | Entender o porquê das escolhas | [Explicação](#explicação): escopo, arquitetura, fluxo da interface, decisões de projeto, desempenho e limitações |

Fora dessas quatro formas, a seção [Sobre o projeto](#sobre-o-projeto) traz as pessoas e a lista de documentos.

## Tutorial: início rápido, do zero ao primeiro alerta

Neste tutorial você sobe a API e a interface e vê o primeiro alerta, em cerca de cinco minutos. Os comandos são do Windows (PowerShell). Para Linux ou macOS, veja [Como usar Linux ou macOS](#como-usar-linux-ou-macos).

Antes de começar, tenha Python 3.11 ou superior e Node.js 24.19 com npm instalados. As versões estão em [Requisitos](#requisitos-e-tecnologias).

### 1. Criar o ambiente

Abra um terminal na pasta raiz do projeto (a que contém este README) e rode:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

### 2. Iniciar a API

```powershell
python -m uvicorn backend.main:app --reload
```

Deixe este terminal aberto. Abra <http://localhost:8000/api/health>. Você deve ver `{"status":"ok","version":"0.1.0"}`.

### 3. Enviar um lote de exemplo

Abra um segundo terminal, na pasta raiz do projeto, e rode:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/analyze `
  -ContentType "application/json" -InFile examples/requests/01_forca_bruta.json | ConvertTo-Json -Depth 10
```

A resposta traz um alerta AUTH-001 para `192.0.2.45`, com as evidências `E01, E02, E04, E05, E07`.

### 4. Iniciar a interface

No segundo terminal:

```powershell
Set-Location frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Abra <http://127.0.0.1:5173>. Você deve ver o Painel já com o resultado da amostra 04. A primeira análise roda uma vez, pela API real.

### 5. Rodar os testes do backend

Abra um terceiro terminal na pasta raiz do projeto e rode:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pytest -q
```

Você deve ver todos os testes passando.

Pronto: a API respondeu, a interface mostrou o resultado e os testes passaram. Se algo falhar, veja [Como resolver problemas comuns](#como-resolver-problemas-comuns). Para outras tarefas, veja os [Guias](#guias).

## Guias

Cada guia resolve uma tarefa e assume que você já fez o [tutorial](#tutorial-início-rápido-do-zero-ao-primeiro-alerta). Os comandos partem da pasta raiz do projeto.

### Como usar Linux ou macOS

Os comandos de Linux e macOS são equivalentes, mas **não foram verificados**. Crie o ambiente com `python3 -m venv .venv && source .venv/bin/activate`, depois use os mesmos comandos `python -m ...` do tutorial. Para enviar o lote de exemplo:

```bash
curl -s -X POST http://localhost:8000/api/analyze \
  -H "Content-Type: application/json" --data @examples/requests/01_forca_bruta.json
```

Na interface, troque `Copy-Item .env.example .env.local` por `cp .env.example .env.local`.

### Como configurar o ambiente

As variáveis são opcionais. Para definir uma, crie um `.env` na pasta onde a API é iniciada, ou use variáveis do ambiente. Na interface, copie `frontend/.env.example` para `frontend/.env.local`. Os nomes, os padrões e o uso de cada variável estão em [Variáveis de ambiente](#variáveis-de-ambiente).

### Como mudar os parâmetros de uma regra

Envie só o que muda; o resto assume o padrão:

```json
{ "events": [ ... ], "rules": { "auth_001": { "min_failures": 3 }, "auth_003": { "timezone": "UTC" } } }
```

### Como conferir se uma regra se comporta como esperado

Informe os alvos esperados:

```json
{ "events": [ ... ], "expected_targets": { "auth_001": ["192.0.2.45"], "auth_003": [] } }
```

A resposta traz `validation` com `missing` (esperados não detectados) e `unexpected` (detectados não esperados) por regra.

### Como rodar as verificações e os testes

Backend (raiz do projeto, ambiente virtual ativo):

```bash
python -m pytest -q                       # suíte completa
python -m pytest -v                       # um teste por linha
python -m pytest tests/test_auth_002.py   # só uma regra
python -m ruff check backend tests        # lint
python -m ruff format --check .           # formatação
```

Frontend (pasta `frontend/`):

```bash
npm run lint
npm run typecheck
npm run format:check
npm run test        # Vitest
npm run build
```

A contagem de testes está em [`docs/revisao.md`](docs/revisao.md) (seção Evidência). Os resultados da sprint de integração e o que continua não verificado estão em [`docs/relatorio-frontend.md`](docs/relatorio-frontend.md) (seção 17).

### Como gerar lotes sintéticos e medir o desempenho

```bash
python -m benchmark.gerador --eventos 1000 --seed 2026 --saida lotes-locais
python -m benchmark.executar --url http://localhost:8000
```

O primeiro comando gera um lote sintético reproduzível (use `--eventos` e `--seed` para outros lotes). Sem argumentos, `python -m benchmark.gerador` recria as amostras de 100, 1.000, 5.000 e 10.000 eventos em `benchmark/amostras/`. O segundo comando mede a API em execução e confere alertas, métricas e evidências. Sem `--url`, `python -m benchmark.executar` roda a API no mesmo processo. Detalhes em [`docs/gerador-e-amostras.md`](docs/gerador-e-amostras.md) e [`docs/benchmark.md`](docs/benchmark.md).

### Como importar um lote na interface

Abra *Amostras e importação*. Escolha uma das amostras ou importe um arquivo `.json`, por exemplo um lote gerado como no guia anterior. O formato aceito está em [Amostras e formato de importação](#amostras-e-formato-de-importação).

### Como atualizar os exemplos depois de mudar o contrato

Rode `python -m examples.gerar_respostas`. O teste `tests/test_examples.py` falha enquanto os exemplos estiverem desatualizados.

### Como acrescentar uma regra

Crie `backend/detection/auth_00X.py` com `RULE_ID`, `RULE_NAME` e `detect(events, params) -> list[Alert]`. Adicione os parâmetros em `backend/models/rules.py` e registre a regra em `RULES` (`backend/detection/engine.py`).

### Como resolver problemas comuns

**O PowerShell bloqueia o `Activate.ps1`.** Rode uma vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, ou use `.\.venv\Scripts\python.exe` no lugar de `python` nos comandos.

**A porta 8000 está em uso.** Inicie a API com `--port N` e ajuste `VITE_API_BASE_URL` em `frontend/.env.local` para a nova porta.

**A porta 5173 está em uso.** O Vite usa porta estrita e falha. Libere a porta, ou use outra e inclua a nova origem em `NIGHTWATCH_CORS_ORIGINS`.

**A interface avisa `Configure VITE_API_BASE_URL`.** Falta o arquivo `frontend/.env.local`. Copie o `frontend/.env.example` para esse nome e reinicie o `npm run dev`.

**A interface avisa que a API não respondeu.** Confira se a API está de pé em <http://localhost:8000/api/health>. Com a API parada, o Painel avisa e não inventa resultado.

Comandos conferidos em clone limpo (Windows, Python 3.13, Node 24.19.0) em 17/12/2026.

## Referência

### Regras de detecção

| Regra | Nome | Detecta | Padrão |
|---|---|---|---|
| AUTH-001 | Possible Brute Force | N ou mais falhas do mesmo IP em uma janela móvel | 5 falhas em 300 s |
| AUTH-002 | Success After Failures | N ou mais falhas de um par IP + conta seguidas de sucesso | 5 falhas em 600 s |
| AUTH-003 | Out-of-Hours Login | Login bem-sucedido fora do horário permitido | 08:00–18:00, America/Sao_Paulo |

### Requisitos e tecnologias

- **Python:** 3.11 ou superior (testado com 3.11, 3.13 e 3.15).
- **Node.js e npm:** Node.js 24.19.x e npm 11.17 ou superior (`engines` em `frontend/package.json` e `.nvmrc`).
- **Sistema:** Windows (PowerShell ou Git Bash) verificado. Linux e macOS não foram verificados.
- **Dependências do backend:** `requirements.txt` tem o necessário para rodar a API. `requirements-dev.txt` acrescenta pytest, o cliente HTTP dos testes e o Ruff.

Backend: Python 3.11+, FastAPI, Pydantic, pytest, Ruff. Frontend: React, TypeScript (strict), Vite, Tailwind CSS, shadcn/ui, Vitest e React Testing Library. Versões exatas em `requirements*.txt` e `frontend/package.json`.

### Endpoints

| Método e rota | O que faz |
|---|---|
| `GET /api/health` | Informa que a API está no ar |
| `POST /api/analyze` | Recebe os eventos, as regras (opcional) e os alvos esperados (opcional). Devolve métricas, alertas com evidências, a validação de cenário e os parâmetros usados |

A documentação interativa (Swagger) fica em <http://localhost:8000/docs>.

### Erros

Todo erro usa o formato `{"error": {"code", "message", "details"}}`.

| HTTP | `code` | Quando |
|---|---|---|
| 400 | `INVALID_JSON` | Corpo com JSON inválido ou fora de UTF-8 |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo acima de 2 MiB |
| 422 | `VALIDATION_ERROR` | Lote ou parâmetro inválido (nenhuma regra é executada) |
| 404 | `NOT_FOUND` | Rota inexistente |
| 405 | `METHOD_NOT_ALLOWED` | Método errado |
| 500 | `PROCESSING_ERROR` | Falha inesperada na análise de um lote válido |
| 500 | `INTERNAL_ERROR` | Qualquer outra falha inesperada |

### Limites

| O quê | Valor |
|---|---|
| Eventos por lote | até 10.000 |
| Tamanho do corpo | até 2 MiB |
| `id` do evento / `username` | até 128 / até 256 caracteres |
| Falhas mínimas (AUTH-001 e AUTH-002) | de 2 a 100 |
| Janela (AUTH-001 e AUTH-002) | de 1 a 3.600 segundos |
| Problemas listados em um erro 422 | até 50 |

### Variáveis de ambiente

| Onde | Variável | Padrão | Uso |
|---|---|---|---|
| Frontend (`frontend/.env.local`, a partir de `frontend/.env.example`) | `VITE_API_BASE_URL` | exemplo: `http://127.0.0.1:8000` (sem valor padrão no código) | URL base da API. Variáveis `VITE_*` são públicas |
| Backend | `NIGHTWATCH_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173` | Origens permitidas, separadas por vírgula (5173: `npm run dev`; 4173: `npm run preview`) |
| Backend | `NIGHTWATCH_LOG_LEVEL` | `INFO` | `DEBUG`, `INFO`, `WARNING` ou `ERROR` |

O backend lê um `.env` na pasta onde a API é iniciada e não tem `.env.example`. Só o frontend tem `frontend/.env.example`. `.env`, `.venv` e `node_modules` não são versionados.

### Amostras e formato de importação

- **Amostras oficiais:** cinco lotes em `frontend/public/samples/`, cópias de `examples/requests/01` a `05`. Estão em *Amostras e importação* e no seletor rápido do Painel.
- **Arquivo importado:** `.json` com uma lista de eventos, ou um objeto com `events` e, opcionalmente, `rules` e `expected_targets`.
- **Limite na interface:** a interface recusa, antes de enviar, o que exceder 10.000 eventos ou 2 MiB.
- **Lotes gerados:** o gerador produz lotes sintéticos reproduzíveis de 60 a 10.000 eventos, que podem ser importados na interface.

### Estrutura do repositório

```
backend/
├── main.py              # cria o app FastAPI, CORS, middlewares e handlers de erro
├── config.py            # limites do PRD e variáveis de ambiente
├── api/
│   ├── routes.py        # GET /api/health e POST /api/analyze
│   ├── errors.py        # respostas de erro padronizadas
│   └── middleware.py    # limite de 2 MiB e log por requisição (sem conteúdo dos eventos)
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
frontend/                # interface React + TypeScript (ver frontend/README.md)
docs/                    # contrato, decisões e relatório
```

### Mais detalhes

- Contrato completo da API, códigos HTTP e tipos TypeScript: [`docs/api.md`](docs/api.md)
- Decisões, premissas e perguntas em aberto: [`docs/decisoes-backend.md`](docs/decisoes-backend.md)
- Relatório de implementação e saída do pytest: [`docs/relatorio-backend.md`](docs/relatorio-backend.md)
- Exemplos de entrada e saída: [`examples/requests/`](examples/requests) e [`examples/responses/`](examples/responses)
- Gerador de eventos sintéticos, benchmark e resultados: [`docs/benchmark.md`](docs/benchmark.md)

## Explicação

### Escopo

- **Dentro:** três regras de autenticação, limites de 10.000 eventos e 2 MiB por lote, lote aceito
  ou recusado por inteiro, validação de cenário (alvos esperados × obtidos), interface com Painel,
  Alertas, Eventos, Observatório, Amostras e importação e Regras de detecção.
- **Fora:** persistência (lotes, logs, resultados e evidências ficam só em memória), dados reais,
  autenticação de usuários, regras além das três, e ligar/desligar regras individualmente.
- Escopo ampliado em 17/12/2026: a interface também
  importa um arquivo JSON sintético próprio, só no navegador e em memória (ADR-FE-05, `docs/spec.md`,
  Jornada 5), e executa a amostra 04 uma vez ao abrir, como demonstração (ADR-FE-19). Ver
  [`docs/conformidade-academica.md`](docs/conformidade-academica.md).

### Arquitetura

```
 navegador ── frontend (React 19 + TypeScript + Vite, 127.0.0.1:5173)
                 │  fetch  GET /api/health · POST /api/analyze
                 ▼
              API FastAPI (localhost:8000): api → services → detection → models
```

- A **detecção acontece só na API**. O frontend importa e valida a forma do lote, envia, e
  apresenta métricas, alertas, evidências e o Observatório; não reimplementa regras.
- Frontend organizado por funcionalidade (`frontend/src/features/`), com camada HTTP central em
  `frontend/src/services/api/`. Detalhes em [`docs/architecture.md`](docs/architecture.md) e
  [`frontend/README.md`](frontend/README.md).

### Fluxo de investigação na interface

1. **Painel:** métricas, linha do tempo, volume por regra e selo de validação de cenário.
2. **Alertas:** lista e detalhe (regra, alvo, motivo). O aviso de que alerta é possibilidade
   fica no rodapé de todas as visões.
3. **Eventos:** os eventos que sustentam o alerta, pelos IDs de evidência.
4. **Observatório:** relações entre alertas, eventos, IPs e contas.
5. **Regras de detecção:** ajuste de parâmetros e nova execução; valores fora dos limites voltam
   como erro da API.

### Como uma análise é processada

A API recebe o corpo e o Pydantic valida a forma de cada campo.
O serviço de análise confere se os IDs são únicos, o normalizador converte os horários para
UTC, padroniza os IPs e ordena os eventos por `(timestamp, id)`. O motor executa as três
regras e ordena os alertas; o serviço de alertas monta métricas e mensagem; e, se houver alvos
esperados, o serviço de cenário compara esperado e obtido.

### Por que o motor é independente da API

Cada regra é uma função que recebe eventos e
parâmetros e devolve alertas, sem HTTP. Isso permite testar cada regra isoladamente, em
milissegundos, e reaproveitar o motor em outra interface sem mudanças.

### Por que o lote é aceito ou rejeitado por inteiro

Uma análise parcial silenciosa poderia
esconder justamente o evento que geraria o alerta. Por isso um único problema rejeita o lote,
e a resposta lista todos os problemas encontrados de uma vez.

### Desempenho

Cada regra faz uma única passada sobre os eventos ordenados, com janelas
deslizantes em `deque`. Um lote de 10.000 eventos foi analisado em cerca de 100 ms de ponta a
ponta (medição local, ver [`docs/benchmark.md`](docs/benchmark.md)).

### Limitações

- Limiares didáticos; NAT (um IP, vários usuários) e ataques distribuídos não são cobertos.
- AUTH-003 usa uma política única e não aceita intervalos que atravessam a meia-noite.
- IPv4-mapeado (`::ffff:1.2.3.4`): a interface compara IPs pela forma canônica (IPv6 em grafias diferentes conta como um só endereço); o rótulo segue o Python 3.13, e em 3.11 ou 3.12 a API usaria outra forma.
- O Observatório cai para cerca de 8 fps com cerca de 11 mil nós.
- O gerador não tem modo "sem alertas" nem "uma regra" e não emite `expected_targets`.
- Nenhuma validação humana (acessibilidade, jornadas, leitor de tela) foi feita.

## Sobre o projeto

### Integrantes e contribuições

Somente o que está documentado em commits e documentos:

| Integrante | Contribuição |
|---|---|
| **Roberta Tambasco** | Backend (API FastAPI, as três regras, validação, testes), gerador de eventos sintéticos e benchmark, exemplos de requisição e resposta, PRD, design, spec, constituição, padrões e plano |
| **Victória Maciel** | Frontend (React + TypeScript): Design System, interface, integração com a API, testes do frontend, documentação do frontend e da integração |

O frontend foi desenvolvido com **Claude Code** (agente principal) e subagentes especializados, descritos em [`AGENTS.md`](AGENTS.md) e [`CLAUDE.md`](CLAUDE.md); a revisão humana precede cada commit, mas **nenhuma validação humana foi registrada até agora** (ver [`docs/revisao.md`](docs/revisao.md) e o checklist em [`docs/checklist-validacao-humana.md`](docs/checklist-validacao-humana.md)).

### Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/entregaveis.md`](docs/entregaveis.md) | Índice dos entregáveis, estado e pendências |
| [`docs/prd.md`](docs/prd.md), [`docs/design.md`](docs/design.md) | Requisitos e decisões de produto |
| [`docs/spec.md`](docs/spec.md), [`docs/constituicao.md`](docs/constituicao.md), [`docs/padroes.md`](docs/padroes.md), [`docs/plano.md`](docs/plano.md) | Especificação, constituição, padrões e plano |
| [`docs/api.md`](docs/api.md), [`docs/architecture.md`](docs/architecture.md) | Contrato da API e arquitetura |
| [`docs/conformidade-academica.md`](docs/conformidade-academica.md) | Matriz de conformidade, contradições e decisões pendentes |
| [`docs/roteiro-demonstracao.md`](docs/roteiro-demonstracao.md) | Roteiro de 4 minutos e roteiro estendido |
| [`docs/revisao.md`](docs/revisao.md) | Revisão crítica da dupla: o que foi rejeitado, corrigido e aceito com ressalva, e a evidência dos testes |
| [`docs/prototipo/README.md`](docs/prototipo/README.md) | Protótipo clicável (17/12), wireframe e mockups anteriores ao código e capturas da interface |
| [`docs/checklist-validacao-humana.md`](docs/checklist-validacao-humana.md) | Checklist de 10 a 15 min antes da PR |
| [`docs/gerador-e-amostras.md`](docs/gerador-e-amostras.md) | Gerador e amostras |
| [`docs/decisoes-frontend.md`](docs/decisoes-frontend.md), [`docs/relatorio-frontend.md`](docs/relatorio-frontend.md) | ADRs e relatório do frontend |
| [`docs/pr-rascunho.md`](docs/pr-rascunho.md) | Rascunho (não publicado) do PR |
