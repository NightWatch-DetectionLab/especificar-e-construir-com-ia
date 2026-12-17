# Rascunho de PR

**NÃO publicada. Nenhum PR foi aberto.** O estado de PRs existentes não foi verificado (`gh` sem autenticação). Este texto não declara aprovação do professor nem validação humana.

| Campo | Valor |
|---|---|
| Origem | `NightWatch-DetectionLab/especificar-e-construir-com-ia`, branch `integracao/entrega-academica` |
| Base | `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria` (nunca a `main`) |
| Fonte da base | [`feedback-aula-04.md`](../feedback-aula-04.md) (12/12 e 15/12): "Abram 'Compare & pull request' com base em `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria`. Não usem a `main` como base." O feedback fala do branch `backend`; aplicar a mesma base a esta branch é inferência |
| Commit final | [PREENCHER PELO ORQUESTRADOR: hash final do HEAD] |
| Contexto | O PR #6 (backend, spec e constituição) foi mergeado em 16/12 e o PR #8 foi fechado pela dupla, segundo `feedback-aula-07.md` |

## Título

feat: integra a interface e a documentação final do NightWatch Detection Lab à entrega

## Descrição

Esta PR completa o laboratório sobre o backend e os documentos já entregues: acrescenta a **interface** (React + TypeScript) que consome a API de detecção, as amostras, a integração com a API real e a documentação de entrega. A API, o gerador de eventos e os documentos acadêmicos da Roberta não mudam de contrato.

### Onde está cada entregável (índice: [`docs/entregaveis.md`](entregaveis.md))

| Entregável do laboratório | Onde |
|---|---|
| Spec, Design, Plano, Constituição | [`spec.md`](spec.md), [`design.md`](design.md), [`plano.md`](plano.md), [`constituicao.md`](constituicao.md), [`padroes.md`](padroes.md) (sem alteração) |
| Protótipo | [`prototipo/README.md`](prototipo/README.md): índice das capturas da tela implementada. Não é um wireframe anterior ao código |
| Código e testes | `backend/`, `frontend/`, `tests/`, `benchmark/`; amostras em `frontend/public/samples/` (variação B do plano) |
| README | [`README.md`](../README.md) e [`frontend/README.md`](../frontend/README.md) |
| Revisão | [`revisao.md`](revisao.md): **rascunho a ser revisado e assinado pela dupla** |
| Conformidade e decisões pendentes | [`conformidade-academica.md`](conformidade-academica.md) |
| Demonstração (4 min e estendida) | [`roteiro-demonstracao.md`](roteiro-demonstracao.md) |

### O que a PR acrescenta

- Interface: Painel, Alertas (lista e detalhe), Eventos (evidências), Observatório, Amostras e importação, Regras de detecção; temas claro e escuro.
- Aviso de que alerta é possibilidade (CS-32) no Painel e em Alertas.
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

Roteiro: [`roteiro-demonstracao.md`](roteiro-demonstracao.md). Verificado apenas em Windows; Linux e macOS não foram verificados.

## Resultados reais das verificações

Resultados do clone limpo da versão final: [PREENCHER PELO ORQUESTRADOR: resultados finais dos testes do clone limpo]

Verificações anteriores, feitas por agentes (automatizadas, **não** são validação humana; a contagem de testes não mede qualidade):

- API real × interface: 33 lotes (986 alertas) coerentes pelos guardas; 43 lotes importados, 35 aceitos e 8 recusados como esperado; 10.001 eventos devolvem 422 e corpo acima de 2 MiB devolve 413.
- Navegador (Edge, build de produção, API integrada): interface igual à API em 14 de 14 casos; 84 combinações de largura, tema e visão sem rolagem horizontal; API indisponível tratada. Detalhes em [`relatorio-frontend.md`](relatorio-frontend.md), seção 17.2.
- Capturas: [`capturas/`](capturas/README.md) (16/12).

IPv6 (grafias diferentes do mesmo endereço, critério CS-37 da spec): [PREENCHER PELO ORQUESTRADOR: resultado de IPv6/CS-37]

## Limitações

- Nenhuma validação humana (acessibilidade, jornadas, leitor de tela).
- Importação de arquivo próprio diverge de `spec.md` e `padroes.md` (divergência não resolvida; ver `conformidade-academica.md`).
- Execução automática da amostra 04 × "sob demanda" (ADR-FE-19), decisão pendente.
- IPv6 em grafias mistas pode duplicar nós no Observatório e inflar "IPs distintos" (ver marcador acima).
- Observatório cai para cerca de 8 fps com cerca de 11 mil nós.
- Gerador sem modo "sem alertas" ou "uma regra", sem `expected_targets`, sem interface.
- Sem CI; sem verificação em Linux ou macOS.
- `revisao.md` é rascunho; o protótipo é um índice de capturas.

## Checklist de revisão

- [ ] Base `aluno/roberta-e-victoria` do repositório `flaviocrispin/...` (não a `main`).
- [ ] `docs/revisao.md` revisado e assinado pela dupla, com a saída real dos testes.
- [ ] Decisões pendentes de `docs/conformidade-academica.md` respondidas.
- [ ] `git ls-files` sem `.env`, `.venv`, `node_modules`, `dist`, lotes gerados.
- [ ] Incluir ou não `AGENTS.md`, `CLAUDE.md` e `.claude/`.
- [ ] Checklist [`checklist-validacao-humana.md`](checklist-validacao-humana.md) executado por pessoa.
