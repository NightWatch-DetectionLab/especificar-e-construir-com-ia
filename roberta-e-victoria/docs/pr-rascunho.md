# Rascunho de PR

**NÃO publicada. Nenhum PR foi aberto.** O estado de PRs existentes não foi verificado (`gh` sem autenticação). Este texto não declara aprovação do professor nem validação humana. A PR serve para **revisão antecipada do frontend integrado**, não é necessariamente a versão definitiva.

| Campo | Valor |
|---|---|
| Origem | `NightWatch-DetectionLab/especificar-e-construir-com-ia`, branch `integracao/entrega-academica` |
| Base | `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria` (nunca a `main`) |
| Fonte da base | [`feedback-aula-04.md`](../feedback-aula-04.md) (12/12 e 15/12): "Abram 'Compare & pull request' com base em `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria`. Não usem a `main` como base." O feedback fala do branch `backend`; aplicar a mesma base a esta branch é inferência |
| Commit final | HEAD da branch `integracao/entrega-academica` no momento da abertura (o orquestrador informa o hash do push no relatório) |
| Contexto | O PR #6 (backend, spec e constituição) foi mergeado em 16/12 e o PR #8 foi fechado pela dupla, segundo `feedback-aula-07.md` |

## Título

feat: integra o frontend do NightWatch Detection Lab (revisão antecipada)

## Descrição

**Pedido de revisão antecipada.** Esta PR disponibiliza o frontend integrado para avaliação e feedback do professor antes da entrega definitiva. Ela não é necessariamente a versão final: a revisão crítica (`docs/revisao.md`), a apresentação e ajustes pedidos por vocês serão feitos até sexta-feira (18/12). Gostaríamos especialmente de feedback sobre: (1) a **importação de arquivo JSON próprio** e a **execução inicial da amostra 04**, duas decisões de escopo tomadas em 17/12 (spec e padrões atualizados; **não foram aprovadas pelo professor**); (2) a **variação B** do plano; (3) o protótipo (materiais históricos mais capturas); (4) a estrutura da revisão crítica.

Esta PR completa o laboratório sobre o backend e os documentos já entregues: acrescenta a **interface** (React + TypeScript) que consome a API de detecção, as amostras, a integração com a API real e a documentação de entrega. A API, o gerador de eventos e os documentos acadêmicos da Roberta não mudam de contrato.

### Onde está cada entregável (índice: [`docs/entregaveis.md`](entregaveis.md))

| Entregável do laboratório | Onde |
|---|---|
| Spec, Design, Plano, Constituição | [`spec.md`](spec.md), [`design.md`](design.md), [`plano.md`](plano.md), [`constituicao.md`](constituicao.md), [`padroes.md`](padroes.md). **Atualizados em 17/12**: spec (Jornada 5, demonstração inicial), `padroes.md`, PRD, design e plano (variação B definitiva). A constituição não mudou |
| Protótipo | [`prototipo/README.md`](prototipo/README.md): (1) materiais anteriores ao código (PDF do Conceito Inicial com wireframe, PDF de mockups do Design System), (2) estudo intermediário (lab HTML da sidebar), (3) capturas da interface final, incluindo estados de erro. Os materiais são históricos; não há protótipo clicável |
| Código e testes | `backend/`, `frontend/`, `tests/`, `benchmark/`; amostras em `frontend/public/samples/` (variação B do plano) |
| README | [`README.md`](../README.md) e [`frontend/README.md`](../frontend/README.md) |
| Revisão | [`revisao.md`](revisao.md): **proposta fundamentada em evidências, ainda não revisada nem assinada pela dupla**; confirmações do backend a cargo da Roberta |
| Conformidade e decisões pendentes | [`conformidade-academica.md`](conformidade-academica.md) |
| Demonstração (4 min e estendida) | [`roteiro-demonstracao.md`](roteiro-demonstracao.md) |

### O que a PR acrescenta

- Interface: Painel, Alertas (lista e detalhe), Eventos (evidências), Observatório, Amostras e importação, Regras de detecção; temas claro e escuro.
- Aviso de que alerta é possibilidade (CS-32) como um único componente no App Shell, nas seis visões (commit `dc140b2`), além do aviso específico do Observatório.
- Identidade canônica de IP no cliente (IPv6 em grafias diferentes, `c71d804`) e `format`/`format:check` com `--end-of-line auto` (`42d50d7`).
- Documentação de entrega: índice de entregáveis, conformidade, roteiro, checklist e este rascunho.
- Dados somente sintéticos; lotes, resultados e evidências ficam em memória.

## Como testar

```powershell
# raiz do projeto
python -m venv .venv ; .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m pytest -q ; python -m ruff check backend tests
python -m uvicorn backend.main:app            # terminal 1
# terminal 2
Set-Location frontend ; npm ci ; Copy-Item .env.example .env.local
npm run lint ; npm run typecheck ; npm run format:check ; npm run test ; npm run build
npm run dev                                   # http://127.0.0.1:5173
```

Roteiro: [`roteiro-demonstracao.md`](roteiro-demonstracao.md). Verificado apenas em Windows; Linux e macOS não foram verificados. Se a porta 8000 ou 5173 estiver ocupada, ajuste `--port`, `VITE_API_BASE_URL` e `NIGHTWATCH_CORS_ORIGINS` (ver `README.md`).

## Resultados reais das verificações

Clone limpo da branch no commit `607f8b0` (clone local novo, sem reutilizar `node_modules`, `.venv` nem `.env`; Windows 11 Home 10.0.26300; Python 3.13.17; Node 24.19.0; npm 11.17.0; git 2.55.0), em 17/12/2026:

- Backend: `python -m venv .venv` e `pip install -r requirements-dev.txt` ok; `pytest -q` = **208 passed**; `ruff check backend tests` e `ruff format --check .` ok; API em outra porta, `GET /api/health` = `{"status":"ok","version":"0.1.0"}`; gerador (`--eventos 1000 --seed 2026 --saida lotes-locais`) ok; `benchmark.executar --url` com tabela consistente (100 a 10.000 eventos, mediana de 7,2 a 294 ms).
- Frontend: `npm ci` (0 vulnerabilidades), `.env.local` a partir de `.env.example`; `npm run lint`, `typecheck`, `format:check`, `test` (**1.114 testes em 67 arquivos**) e `build` com código de saída 0. Saída literal dos testes em [`revisao.md`](revisao.md) (seção Evidência).
- Navegador: `npm run dev` na porta 5174 (a 5173 estava ocupada) com Edge; interface igual à API em 100% dos casos testados (5 amostras e 3 lotes do gerador de 1.000 e 10.000 eventos, 120 e 180 alertas), 0 exceções.
- **Não verificado:** Linux e macOS; cancelamento de requisição no navegador (só testes unitários); validação humana.

Verificações anteriores, feitas por agentes (automatizadas, **não** são validação humana; a contagem de testes não mede qualidade):

- API real × interface: 33 lotes (986 alertas) coerentes pelos guardas; 43 lotes importados, 35 aceitos e 8 recusados como esperado; 10.001 eventos devolvem 422 e corpo acima de 2 MiB devolve 413.
- Navegador (Edge, build de produção, API integrada): interface igual à API em 14 de 14 casos; 84 combinações de largura, tema e visão sem rolagem horizontal; API indisponível tratada. Detalhes em [`relatorio-frontend.md`](relatorio-frontend.md), seção 17.2.
- Capturas: [`capturas/`](capturas/README.md) (16/12).

**IPv6 (CS-37):** corrigido no frontend por identidade canônica de IP usada só para comparar, agrupar e chavear (`frontend/src/lib/ip.ts`, commit `c71d804`; igual a `ipaddress` do Python em 3.052 casos; valor original, payload e snapshot intactos). No Edge, contra lotes do gerador, "IPs distintos" passou a contar endereços reais (81, 828 e 926, e não 90, 1.057 e 1.169 por grafia) e não houve nó de IP sem eventos por causa de grafia. Limitação: a forma do IPv4-mapeado (`::ffff:1.2.3.4`) segue o Python 3.13; em 3.11 ou 3.12 a API devolveria `::ffff:102:304` (afeta só o rótulo exibido).

## Limitações

- Nenhuma validação humana (acessibilidade, jornadas, leitor de tela).
- Importação de arquivo próprio e execução inicial da amostra 04: incluídas na spec e no `padroes.md` em 17/12 por decisão da Victória, **sem aprovação do professor**; basta ocultar a importação ou remover `autoStartDemo` se ele discordar.
- IPv4-mapeado (`::ffff:a.b.c.d`): o rótulo exibido segue o Python 3.13; em 3.11 ou 3.12 a API usaria outra forma (só afeta o rótulo).
- Observatório cai para cerca de 8 fps com cerca de 11 mil nós.
- Gerador sem modo "sem alertas" ou "uma regra", sem `expected_targets`, sem interface.
- Sem CI; sem verificação em Linux ou macOS.
- `revisao.md` não está revisado nem assinado; o protótipo não inclui wireframe clicável nem mockups de Alertas e Observatório dedicados; autoavaliações individuais ainda não escritas.

## Checklist de revisão

- [ ] Base `aluno/roberta-e-victoria` do repositório `flaviocrispin/...` (não a `main`).
- [ ] `docs/revisao.md` revisado e assinado pela dupla, com a saída real dos testes.
- [ ] Decisões de escopo de 17/12 (importação, demonstração inicial) confirmadas ou revertidas pelo professor.
- [ ] `git ls-files` sem `.env`, `.venv`, `node_modules`, `dist`, lotes gerados.
- [ ] `AGENTS.md`, `CLAUDE.md` e `.claude/` (mantidos como evidência do processo com IA; `AGENTS.md` tem nota de contexto histórico).
- [ ] Checklist [`checklist-validacao-humana.md`](checklist-validacao-humana.md) executado por pessoa.
