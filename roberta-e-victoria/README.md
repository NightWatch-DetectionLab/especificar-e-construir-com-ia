# NightWatch Detection Lab

Ferramenta que recebe logs de autenticação em JSON, executa regras de detecção e devolve
alertas explicáveis, com os IDs dos eventos que servem de evidência. Tem uma API (FastAPI) e uma
interface web (React + TypeScript) que a consome.

> Projeto acadêmico (DiverseDev). Use apenas logs, IPs e contas sintéticos. Um alerta indica
> um **possível** comportamento suspeito; não confirma invasão nem substitui a investigação humana.

| Regra | Nome | Detecta | Padrão |
|---|---|---|---|
| AUTH-001 | Possible Brute Force | N ou mais falhas do mesmo IP em uma janela móvel | 5 falhas em 300 s |
| AUTH-002 | Success After Failures | N ou mais falhas de um par IP + conta seguidas de sucesso | 5 falhas em 600 s |
| AUTH-003 | Out-of-Hours Login | Login bem-sucedido fora do horário permitido | 08:00–18:00, America/Sao_Paulo |

## Para quem vai avaliar

- **Onde está cada entregável, com estado e pendências:** [`docs/entregaveis.md`](docs/entregaveis.md).
- **Documentos acadêmicos:** [PRD](docs/prd.md), [Design](docs/design.md), [Spec](docs/spec.md), [Constituição](docs/constituicao.md), [Padrões](docs/padroes.md), [Plano](docs/plano.md); revisão crítica em [`docs/revisao.md`](docs/revisao.md) (rascunho a ser assinado pela dupla); conformidade e decisões pendentes em [`docs/conformidade-academica.md`](docs/conformidade-academica.md).
- **Ver funcionando em 4 minutos:** [`docs/roteiro-demonstracao.md`](docs/roteiro-demonstracao.md); protótipo e capturas: [`docs/prototipo/README.md`](docs/prototipo/README.md).

## Sumário

0. [Integrantes e contribuições](#integrantes-e-contribuições)
1. [Escopo](#escopo)
2. [Arquitetura](#arquitetura)
3. [Pré-requisitos](#pré-requisitos)
4. [Início rápido (API + interface)](#início-rápido-api--interface)
5. [Variáveis de ambiente](#variáveis-de-ambiente)
6. [Verificações e testes](#verificações-e-testes)
7. [Gerador de eventos e amostras](#gerador-de-eventos-e-amostras)
8. [Fluxo de investigação na interface](#fluxo-de-investigação-na-interface)
9. [Limitações](#limitações)
10. [Backend](#backend) (tutorial, guias, estrutura, explicação)
11. [Documentação](#documentação)

## Integrantes e contribuições

Somente o que está documentado em commits e documentos:

| Integrante | Contribuição |
|---|---|
| **Roberta Tambasco** | Backend (API FastAPI, as três regras, validação, testes), gerador de eventos sintéticos e benchmark, exemplos de requisição e resposta, PRD, design, spec, constituição, padrões e plano |
| **Victória Maciel** | Frontend (React + TypeScript): Design System, interface, integração com a API, testes do frontend, documentação do frontend e da integração |

O frontend foi desenvolvido com **Claude Code** (agente principal) e subagentes especializados, descritos em [`AGENTS.md`](AGENTS.md) e [`CLAUDE.md`](CLAUDE.md); a revisão humana precede cada commit, mas **nenhuma validação humana foi registrada até agora** (ver [`docs/revisao.md`](docs/revisao.md) e o checklist em [`docs/checklist-validacao-humana.md`](docs/checklist-validacao-humana.md)).

## Tecnologias

Backend: Python 3.11+, FastAPI, Pydantic, pytest, Ruff. Frontend: React, TypeScript (strict), Vite, Tailwind CSS, shadcn/ui, Vitest e React Testing Library. Versões exatas em `requirements*.txt` e `frontend/package.json`.

## Escopo

- **Dentro:** três regras de autenticação, limites de 10.000 eventos e 2 MiB por lote, lote aceito
  ou recusado por inteiro, validação de cenário (alvos esperados × obtidos), interface com Painel,
  Alertas, Eventos, Observatório, Amostras e importação e Regras de detecção.
- **Fora:** persistência (lotes, logs, resultados e evidências ficam só em memória), dados reais,
  autenticação de usuários, regras além das três, e ligar/desligar regras individualmente.
- Escopo ampliado em 17/12/2026 (decisão da Victória, sem aprovação do professor): a interface também
  importa um arquivo JSON sintético próprio, só no navegador e em memória (ADR-FE-05, `docs/spec.md`,
  Jornada 5), e executa a amostra 04 uma vez ao abrir, como demonstração (ADR-FE-19). Ver
  [`docs/conformidade-academica.md`](docs/conformidade-academica.md).

## Arquitetura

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

## Pré-requisitos

- **Python 3.11 ou superior** (backend; verificado aqui com 3.13).
- **Node.js 24.19.x e npm 11.17+** (frontend; `engines` em `frontend/package.json` e `.nvmrc`).
- Windows (PowerShell ou Git Bash) verificado. Linux/macOS: comandos equivalentes, **não verificados**.

## Início rápido (API + interface)

Duas janelas de terminal, ambas a partir da pasta raiz do projeto (a que contém este README).

**1. API** (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m uvicorn backend.main:app --reload
```

Linux/macOS (não verificado): `python3 -m venv .venv && source .venv/bin/activate`, depois os
mesmos comandos `python -m ...`. Saúde: <http://localhost:8000/api/health>; Swagger:
<http://localhost:8000/docs>.

**2. Interface**

```powershell
Set-Location frontend
npm ci
Copy-Item .env.example .env.local     # Git Bash: cp .env.example .env.local
npm run dev
```

Abra <http://127.0.0.1:5173> (porta estrita). Sem `.env.local` a interface não sabe onde está a
API e avisa `Configure VITE_API_BASE_URL`. Ao abrir, o Painel executa **uma vez** a amostra 04
pela API real (ADR-FE-19); com a API parada, ele avisa e não inventa resultado.

> **Portas ocupadas:** se a 8000 estiver em uso, inicie a API com `--port N` e ajuste `VITE_API_BASE_URL` em `frontend/.env.local`; se a 5173 estiver em uso, o Vite falha (porta estrita): libere-a, ou ajuste a porta e inclua a nova origem em `NIGHTWATCH_CORS_ORIGINS`. Comandos conferidos em clone limpo (Windows, Python 3.13, Node 24.19.0) em 17/12/2026.

## Variáveis de ambiente

| Onde | Variável | Padrão | Uso |
|---|---|---|---|
| Frontend (`frontend/.env.local`, a partir de `frontend/.env.example`) | `VITE_API_BASE_URL` | exemplo: `http://127.0.0.1:8000` (sem valor padrão no código) | URL base da API. Variáveis `VITE_*` são públicas |
| Backend | `NIGHTWATCH_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173` | Origens permitidas, separadas por vírgula (5173: `npm run dev`; 4173: `npm run preview`) |
| Backend | `NIGHTWATCH_LOG_LEVEL` | `INFO` | `DEBUG`, `INFO`, `WARNING` ou `ERROR` |

O backend **não tem `.env.example`**: as duas variáveis são opcionais e, se quiser defini-las,
crie você mesmo um `.env` na pasta onde inicia a API (ou use variáveis do ambiente).
`.env`, `.venv` e `node_modules` não são versionados.

## Verificações e testes

Backend (raiz do projeto, venv ativo):

```bash
python -m pytest -q                    # contagem: ver docs/revisao.md (seção Evidência)
python -m ruff check backend tests     # lint
python -m ruff format --check .        # formatação
```

Frontend (`frontend/`):

```bash
npm run lint
npm run typecheck
npm run format:check
npm run test        # Vitest; contagem: ver docs/revisao.md (seção Evidência)
npm run build
```

Resultados da sprint de integração e do que continua não verificado:
[`docs/relatorio-frontend.md`](docs/relatorio-frontend.md) (seção 17).

## Gerador de eventos e amostras

```bash
python -m benchmark.gerador --eventos 1000 --seed 2026 --saida lotes-locais
python -m benchmark.executar --url http://localhost:8000
```

Gera lotes sintéticos reproduzíveis (60 a 10.000 eventos), que podem ser importados na
interface. Guia curto: [`docs/gerador-e-amostras.md`](docs/gerador-e-amostras.md); metodologia e
medições: [`docs/benchmark.md`](docs/benchmark.md).

**Amostras da interface:** cinco lotes oficiais em `frontend/public/samples/` (cópias de
`examples/requests/01` a `05`), escolhidas em *Amostras e importação* ou no seletor rápido do
Painel. **Importação:** *Amostras e importação* aceita um arquivo `.json` com uma lista de eventos
ou um objeto com `events` (e, opcionalmente, `rules` e `expected_targets`); a interface recusa
antes de enviar o que exceder 10.000 eventos ou 2 MiB.

## Fluxo de investigação na interface

1. **Painel:** métricas, linha do tempo, volume por regra e selo de validação de cenário.
2. **Alertas:** lista e detalhe (regra, alvo, motivo). O aviso de que alerta é possibilidade
   fica no rodapé de todas as visões.
3. **Eventos:** os eventos que sustentam o alerta, pelos IDs de evidência.
4. **Observatório:** relações entre alertas, eventos, IPs e contas.
5. **Regras de detecção:** ajuste de parâmetros e nova execução; valores fora dos limites voltam
   como erro da API.

## Limitações

- Limiares didáticos; NAT (um IP, vários usuários) e ataques distribuídos não são cobertos.
- AUTH-003 usa uma política única e não aceita intervalos que atravessam a meia-noite.
- IPv4-mapeado (`::ffff:1.2.3.4`): a interface compara IPs pela forma canônica (IPv6 em grafias diferentes conta como um só endereço); o rótulo segue o Python 3.13, e em 3.11 ou 3.12 a API usaria outra forma.
- O Observatório cai para cerca de 8 fps com cerca de 11 mil nós.
- O gerador não tem modo "sem alertas" nem "uma regra" e não emite `expected_targets`.
- Nenhuma validação humana (acessibilidade, jornadas, leitor de tela) foi feita.

---

# Backend

> Conteúdo original do README do backend, preservado. Os comandos assumem a pasta raiz do projeto.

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

**Configurar o ambiente** — as variáveis são opcionais: `NIGHTWATCH_CORS_ORIGINS` (origens do
frontend, separadas por vírgula; padrão: as portas 5173 e 4173 de `localhost` e `127.0.0.1`) e
`NIGHTWATCH_LOG_LEVEL` (padrão `INFO`). O backend lê um `.env` na pasta onde a API é iniciada,
mas **não há `.env.example` no backend** (o texto original mandava copiá-lo; não existe). Só o
frontend tem `frontend/.env.example`.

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
frontend/                # interface React + TypeScript (ver frontend/README.md)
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

## Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/entregaveis.md`](docs/entregaveis.md) | Índice dos entregáveis, estado e pendências |
| [`docs/prd.md`](docs/prd.md), [`docs/design.md`](docs/design.md) | Requisitos e decisões de produto |
| [`docs/spec.md`](docs/spec.md), [`docs/constituicao.md`](docs/constituicao.md), [`docs/padroes.md`](docs/padroes.md), [`docs/plano.md`](docs/plano.md) | Especificação, constituição, padrões e plano |
| [`docs/api.md`](docs/api.md), [`docs/architecture.md`](docs/architecture.md) | Contrato da API e arquitetura |
| [`docs/conformidade-academica.md`](docs/conformidade-academica.md) | Matriz de conformidade, contradições e decisões pendentes |
| [`docs/roteiro-demonstracao.md`](docs/roteiro-demonstracao.md) | Roteiro de 4 minutos e roteiro estendido |
| [`docs/revisao.md`](docs/revisao.md) | Revisão crítica (rascunho a assinar) |
| [`docs/prototipo/README.md`](docs/prototipo/README.md) | Protótipo: índice das capturas da tela |
| [`docs/checklist-validacao-humana.md`](docs/checklist-validacao-humana.md) | Checklist de 10 a 15 min antes da PR |
| [`docs/gerador-e-amostras.md`](docs/gerador-e-amostras.md) | Gerador e amostras |
| [`docs/decisoes-frontend.md`](docs/decisoes-frontend.md), [`docs/relatorio-frontend.md`](docs/relatorio-frontend.md) | ADRs e relatório do frontend |
| [`docs/pr-rascunho.md`](docs/pr-rascunho.md) | Rascunho (não publicado) do PR |
