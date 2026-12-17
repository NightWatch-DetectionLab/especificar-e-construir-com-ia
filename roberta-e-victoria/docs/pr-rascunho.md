# Rascunho de PR

**NÃO publicada. Nenhum PR foi aberto.** O estado do PR existente não foi verificado (`gh` sem autenticação, HTTP 401).

| Campo | Valor |
|---|---|
| Origem | branch `integracao/entrega-academica` (merge do frontend na ponta de `aluno/roberta-e-victoria`, mais o aviso CS-32 e a documentação) |
| Base | `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria`. Fonte: `feedback-aula-04.md` (12/12 e 15/12): "Abram 'Compare & pull request' com base em ... `aluno/roberta-e-victoria`. Não usem a `main` como base." |
| Repositório de origem local | fork `NightWatch-DetectionLab/especificar-e-construir-com-ia` (a confirmar o dono do fork que abrirá o PR) |

O feedback fala do fork e da branch `backend`; aplicar a mesma base ao frontend é inferência.

## Título

feat: integra a interface do NightWatch Detection Lab (Painel, Alertas, Eventos, Observatório) à entrega acadêmica

## Descrição

Interface React + TypeScript + Vite que consome a API de detecção (AUTH-001, AUTH-002, AUTH-003) e apresenta métricas, alertas com evidências, eventos, validação de cenário e Observatório. Só dados sintéticos; lotes e resultados ficam em memória. O backend e o gerador de eventos da Roberta permanecem como estavam (sem mudança de contrato). Inclui o aviso de que alerta é possibilidade no Painel e em Alertas (CS-32) e documentação de conformidade.

## Resumo das contribuições

- Frontend completo: Painel, Alertas (master-detail), Eventos, Observatório, Amostras e importação, Regras de detecção; temas claro e escuro; 13 commits revisados mais merge de integração.
- Componente `AlertDisclaimer` (`src/components/shared/alert-disclaimer.tsx`) e teste `tests/alert-disclaimer.test.tsx`.
- Documentação: `README.md` reestruturado, `frontend/README.md`, `docs/conformidade-academica.md`, `docs/roteiro-demonstracao.md`, `docs/checklist-validacao-humana.md`, `docs/gerador-e-amostras.md`, ADR-FE-20, relatório do frontend (seções 16.7 e 17).
- Backend, gerador, benchmark, spec, constituição e padrões: da Roberta, sem alteração.

## Como testar

```powershell
# raiz do projeto
python -m venv .venv ; .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m pytest ; python -m ruff check backend tests
python -m uvicorn backend.main:app            # terminal 1
# terminal 2
Set-Location frontend ; npm ci ; Copy-Item .env.example .env.local
npm run lint ; npm run typecheck ; npm run format:check ; npm run test ; npm run build
npm run dev                                   # http://127.0.0.1:5173
```

Roteiro manual: `docs/roteiro-demonstracao.md`.

## Evidências de verificação

- Backend: 208 testes passando; `ruff check` e `ruff format --check` ok.
- Frontend: lint, typecheck, `format:check` (com `--end-of-line auto`), build ok; Vitest com 1.029 testes em 65 arquivos.
- API real × guardas × Observatório: 33 lotes (986 alertas) coerentes; 43 lotes importados (35 aceitos, 8 recusados como esperado); 10.001 -> 422, corpo > 2 MiB -> 413.
- QA em navegador (Edge, build de produção, API integrada): interface = API em 14 de 14 casos (5 amostras e 8 lotes importados); 84 combinações de largura, tema e visão sem rolagem horizontal; API indisponível tratada; 0 exceções. Observatório a 60 fps com 10.000 eventos e 180 alertas (abertura em ~0,4 s). Automatizado, não é validação humana. Detalhes: `docs/relatorio-frontend.md`, seção 17.2.
- Capturas em `docs/capturas/` (verificação técnica de 16/12).

## Limitações

- Nenhuma validação humana (acessibilidade, jornadas, leitor de tela).
- Importação de arquivo próprio diverge de `spec.md` e `padroes.md` (decisão pendente).
- Execução automática da amostra 04 × "sob demanda" (ADR-FE-19, decisão pendente de confirmação).
- IPv6 em grafias mistas pode duplicar nós de IP no Observatório e inflar "IPs distintos".
- Observatório cai para cerca de 8 fps com cerca de 11 mil nós.
- Gerador: sem modo sem-alertas/uma-regra, sem `expected_targets`, sem UI.
- Sem CI (depende do professor). `docs/revisao.md` ainda não existe.

## Confirmar antes de abrir

- [ ] Base `aluno/roberta-e-victoria` do repositório `flaviocrispin/...` (não a `main`) e o estado do PR rascunho existente.
- [ ] `gh auth login` e conferência de revisões/comentários pendentes.
- [ ] Decisões humanas de `docs/conformidade-academica.md`.
- [ ] `git ls-files` sem `.env`, `.venv`, `node_modules`, `dist`, lotes gerados.
- [ ] Incluir ou não `AGENTS.md`, `CLAUDE.md`, `.claude/`.
- [ ] Preencher os marcadores da QA integrada; revisão humana de cada commit.
