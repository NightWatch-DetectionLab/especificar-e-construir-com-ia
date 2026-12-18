# Matriz de achados

> **Atualização de contexto (17/12/2026, tarde):** esta auditoria foi escrita com a PR #10 em revisão. Desde então a PR foi **mesclada pelo professor** em `aluno/roberta-e-victoria` (`06c6ac9`) e a Roberta acrescentou commits (backend, documentos e `revisao.md`); o estado integrado está descrito na seção 16 do [relatório](relatorio-auditoria.md). O texto abaixo preserva o que era verdade em `8aedcf6`.

Auditoria pós-PR · base `8aedcf6` · 17/12/2026 · **atualizada após a sprint corretiva** (coluna Situação e seção "Correções aplicadas"). Prioridades: **P0** compromete entrega, segurança ou integridade dos resultados · **P1** corrigir antes da entrega definitiva · **P2** recomendado, sem bloquear · **P3** evolução ou refinamento. Classificação: Confirmado · Potencial · Melhoria de qualidade · Falso positivo · Não aplicável.

**Nenhum achado P0. Um P1, dois P2, quatorze P3 e um informativo (18 no total).** Os ids `SEC-` vêm da auditoria de segurança e robustez; os `QA-`, do QA exploratório. O antigo SEC-12 virou QA-07 depois que o agente principal o reproduziu. Evidências em `scratchpad\qa-out\` (ver [relatório](relatorio-auditoria.md#evidências)).

## Resumo

| Id | Título | Categoria | Classificação | Prioridade | Responsável | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| QA-07 | Suíte do frontend falha com a paralelização padrão em máquina com muitos núcleos | Qualidade de testes | Confirmado | **P1** | Victória | **Corrigido** (local, não publicado)
| SEC-01 | Importação de JSON com aninhamento extremo lança `RangeError` e deixa "Lendo…" | Robustez | Confirmado | P2 | Victória | **Corrigido** (local, não publicado)
| QA-01 | Cabeçalho "API conectada" desatualizado após a API cair | Usabilidade/estado | Confirmado | P2 | Victória | **Corrigido** (local, não publicado)
| SEC-02 | Sem timeout automático nas requisições | Robustez | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| SEC-03 | Frontend ignora timestamps ISO que o backend aceita | Contrato | Potencial | P3 | Roberta (formato) / Victória (aviso) | Aberto (P3, fora desta sprint)
| SEC-04 | Controle/bidi aceitos em `username` e `id`, sem neutralização | Spoofing visual | Potencial | P3 | Victória (exibição) / Roberta (regra) | Aberto (P3, fora desta sprint)
| SEC-05 | Mensagem 422 do Pydantic em inglês (surrogate isolado) | Contrato/i18n | Melhoria de qualidade | P3 | Roberta | Aberto (P3, fora desta sprint)
| SEC-06 | 400 `HTTP_ERROR` genérico para UTF-8 inválido e aninhamento extremo | Contrato | Melhoria de qualidade | P3 | Roberta | **Resolvido pela Roberta** (`939d062`; reverificado em 17/12)
| SEC-07 | `@radix-ui/react-slot` sem uso | Dependências | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| SEC-08 | Sem CSP; script de tema inline | Hardening | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| SEC-09 | Guards não conferem coerência interna da resposta | Robustez | Potencial | P3 | Victória | Aberto (P3, fora desta sprint)
| SEC-11 | E-mails pessoais nos metadados do histórico do Git | Privacidade | Informativo | P3 | Decisão humana | Aberto (P3, fora desta sprint)
| QA-02 | Importação que termina após sair da visão descarta resultado | Condição de corrida | Potencial | P3 | Victória | Aberto (P3, fora desta sprint)
| QA-03 | Observatório redesenha continuamente em repouso | Desempenho | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| QA-04 | Alvos de ponteiro com menos de 24 px de altura | Acessibilidade (2.5.8) | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| QA-05 | Título do documento fixo; sem URL por visão | Acessibilidade (2.4.2) | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| QA-06 | Ordem de foco do drawer móvel | Acessibilidade | Melhoria de qualidade | P3 | Victória | Aberto (P3, fora desta sprint)
| SEC-10 | `expected_targets`/`rules` aceitam listas grandes (dentro do limite) | Limite | Falso positivo (informativo) | — | — | —

## Detalhes

### QA-07 · Suíte do frontend falha com a paralelização padrão sob carga (P1, Confirmado, corrigido)
- **Componente:** testes do frontend (`vitest run`); `frontend/vite.config.ts` (sem `maxWorkers` nem `testTimeout`).
- **Pré-condições:** máquina com 16 processadores lógicos (Windows 11, Node 24.19.0), worktree limpa em `8aedcf6`.
- **Passos:** `cd frontend && npx vitest run` (3 vezes); depois `npx vitest run --maxWorkers=4`; depois os cinco arquivos que falharam, isolados.
- **Esperado:** 67 arquivos e 1.114 testes passando, como registrado em `docs/relatorio-frontend.md`.
- **Observado:** com a paralelização padrão, 5, 6 e 6 testes falharam nas três rodadas (todos de Observatório, páginas de análise e consistência entre visões; `waitFor`/timeout de 5 s). Com `--maxWorkers=4`: 1.114/1.114 passam. Os cinco arquivos isolados: 69/69 passam. O conjunto de falhos varia de uma rodada para outra, o que indica dependência de carga, não defeito de lógica. O Agente 01 viu 1 falha em uma de duas rodadas; o agente principal reproduziu em 3 de 3. **Precisão (sprint corretiva):** a investigação posterior mostrou que, com a máquina ociosa, a execução padrão também passou em 3 de 4 rodadas; ela falha quando outro processo compete por CPU, e as três rodadas da auditoria ocorreram com carga residual não medida. A causa é saturação: o Vitest usa um worker por núcleo (15 aqui), cada um um jsdom pesado.
- **Evidência:** `scratchpad\qa-out\seg\flaky-run1.txt`, `flaky-run2.txt`, `flaky-run3.txt` (saídas completas).
- **Impacto:** quem rodar `npm test` em máquina com muitos núcleos (professor, avaliadores, CI com mais processadores) pode ver testes vermelhos sem defeito do produto, o que enfraquece a evidência "1.114 testes passam".
- **Probabilidade:** depende de carga externa em máquinas com muitos núcleos; em máquina ociosa passou em 3 de 4 rodadas (padrão). Runners de 2–4 vCPUs não foram verificados.
- **Recomendação:** config apenas, sem tocar o produto: `test: { maxWorkers: 4 }` e/ou `testTimeout: 15000` em `vite.config.ts`, ou timeout próprio nos testes de Observatório (mesmo padrão do commit `a2c55b9`). Alternativa sem mudança: documentar `npx vitest run --maxWorkers=4` no README do frontend.
- **Esforço:** pequeno. **Risco de regressão:** baixo (afeta só a execução dos testes).
- **Responsável sugerido:** Victória (com autorização, por tocar `vite.config.ts`).

### SEC-01 · Importação com aninhamento extremo (P2, Confirmado, corrigido)
- **Componente:** `frontend/src/features/ingestion/import-json.ts:73` (`JSON.stringify(body)` fora do `try`; o `try` das linhas 51–53 protege só o parse) e `components/batch-selector.tsx:118-133` (`importFile` sem `catch`/`finally`).
- **Pré-condições:** arquivo `.json` com `events` e um campo extra aninhado em mais de ~4.000 níveis (cerca de 10 KB).
- **Passos:** `npx vitest run tests-explore/deep.test.tsx` (cópia em `qa-out\seg\tests-explore\`).
- **Esperado:** erro de importação tratado (`malformed-json`/`unsupported-shape`) e spinner encerrado.
- **Observado:** profundidade 3.000 OK; 5.000 → `RangeError: Maximum call stack size exceeded`, rejeição não tratada e "Lendo…" permanece. `prepareSubmission` já trata o mesmo caso.
- **Precisão (sprint corretiva):** a reprodução original foi em Node/jsdom (Vitest). No Edge 159, `JSON.stringify` de 400.000 níveis **não** lançou; a importação terminou com "0 eventos". O defeito depende do motor JavaScript e do tamanho de pilha; a correção trata a exceção onde quer que ela ocorra.
- **Impacto:** baixo (trava só a sessão do próprio usuário; recarregar resolve). **Probabilidade:** baixa (exige arquivo adversarial e motor com pilha menor).
- **Recomendação:** `try/catch` em `importJsonText` e `finally` com `setReading(null)` em `importFile`. **Esforço:** pequeno. **Regressão:** baixa.

### QA-01 · Saúde da API desatualizada (P2, Confirmado, corrigido)
- **Componente:** `frontend/src/features/health/useApiHealth.ts` (consulta só ao montar e no `retry`).
- **Passos:** abrir o Painel com a API no ar; parar a API; clicar "Executar análise".
- **Esperado:** indicador coerente com o erro. **Observado:** painel "Falha de comunicação com a API" e cabeçalho "API conectada · v0.1.0". Ao religar, só "Tentar novamente" atualiza. (API real parada e religada.)
- **Evidência:** `qa-out\qa\down-5-run-fail.png`.
- **Recomendação:** ao falhar com `kind: 'network'`, marcar a saúde como `offline`. **Esforço:** pequeno. **Regressão:** baixa.

### SEC-02 · Sem timeout automático (P3)
`frontend/src/services/api/http.ts` (~linha 109). Com a conexão aceita e sem resposta, a UI fica em "executando" até o usuário cancelar (cancelamento manual verificado). Recomendação: `AbortSignal.timeout(~30 s)` combinado com o sinal do usuário, preservando a distinção `cancelled`/`network`. Risco médio (semântica de erro).

### SEC-03 · Timestamps aceitos só pelo backend (P3, Potencial)
`frontend/src/features/analysis/timeline.ts:~59-67` × `backend/models/schemas.py:~28` (`fromisoformat`). 12 divergências em teste diferencial; em 7 o backend aceita e o frontend ignora o evento no gráfico temporal (o contador `ignored` torna a perda visível). Exemplos: `20261209T140000Z`, `2026-12-09T14Z`, `…+03`, semana ISO. As amostras usam `Z`. Recomendação: a Roberta documenta ou restringe o formato; a UI sinaliza `ignored > 0`.

### SEC-04 · Controle/bidi em `username` e `id` (P3, Potencial)
API devolve 200 para NUL, BEL, RLO e ZWSP; `" ​"` passa como "não vazio". React escapa HTML (sem XSS), mas a ordem visual pode ser invertida. Reprodução: `qa-out\seg\ingest.py`. Recomendação: frontend com `<bdi>`/`unicode-bidi: isolate` e caracteres de controle visíveis; backend rejeitar Cc/Cf só se a Roberta decidir (muda contrato).

### SEC-05 e SEC-06 · Mensagens de erro do backend (P3, Roberta; SEC-06 resolvido em `939d062`)
- SEC-05: `backend/services/validator.py:~100-115`; `{"username":"\ud800"}` → 422 com texto em inglês ("Input should be a valid string…"). Mapear `string_unicode` em `_MESSAGES`.
- SEC-06: `backend/api/errors.py:~85`; UTF-8 inválido e aninhamento extremo → 400 `HTTP_ERROR` genérico. Mapear para `INVALID_JSON` e documentar `HTTP_ERROR` em `docs/api.md`.

### SEC-07 · Dependência sem uso (P3)
`@radix-ui/react-slot` (dependência direta): 0 usos em `src/`, `tests/` e configs (conferido pelo agente principal). `npm audit` limpo. Remover com `npm uninstall` (altera `package.json` e lockfile) ou documentar o uso previsto.

### SEC-08 · Sem CSP (P3)
`frontend/index.html` com script de tema inline; sem `<meta>` CSP. Sem sinks HTML e sem recursos externos. Se publicado: CSP com hash do script inline.

### SEC-09 · Coerência interna da resposta (P3, Potencial)
`response-guards.ts` aceita `total_alerts ≠ alerts.length` e `alerts: []` com `alerts_by_rule > 0`. Não ocorre com a API real. Opcional: tratar como `invalid-response`.

### SEC-11 · Metadados do Git (P3, informativo)
Os commits carregam e-mails reais de autoria (não reproduzidos aqui). Nenhum arquivo versionado contém e-mail, caminho pessoal ou segredo. Decisão humana: usar o endereço `noreply` do GitHub nos próximos commits.

### QA-02 · Importação tardia (P3, Potencial)
`batch-selector.tsx` (`importFile`/`latestRead`): ao desmontar durante a leitura, o `await` termina e chama `onDraftReplaced`; o resultado anterior some sem aviso (com análise em andamento, `replaceDraft` a abortaria; por código). Janela de milissegundos. Recomendação: invalidar `latestRead` no cleanup do `useEffect`.

### QA-03 · Observatório em repouso (P3)
Produção, headless, contando `requestAnimationFrame`: ~120 quadros/s e 2,7–4% de CPU com movimento ligado; 60 quadros/s e 1,8% com movimento desligado; 180 quadros/s e 7,6% com nó selecionado. Outras visões: 0 quadros/s. Registro; auto-pausa quando nada muda seria o caminho (esforço médio, fora do escopo desta fase).

### QA-04 · Alvos pequenos (P3)
Cabeçalhos ordenáveis da tabela de Eventos (20 px de altura), `summary` "Ver dados do gráfico em tabela" (18 px), link de pular conteúdo (22 px). Provavelmente passam pela exceção de espaçamento de 2.5.8, mas ficam no limite. `min-h-6`.

### QA-05 · Título e URL (P3)
`document.title` fixo; navegação sem URL por visão, então "Voltar" sai do app. Atualizar o título por visão é barato; roteamento é decisão de escopo.

### QA-06 · Foco no drawer móvel (P3)
A 375 px, o Tab passa pelos itens antes dos botões do cabeçalho, que aparecem acima. Navegável, sem armadilha.

### SEC-10 · Listas grandes (falso positivo informativo)
`expected_targets.auth_003` aceita 10.000 itens (200) e rejeita 10.001 (422), dentro do limite de 2 MiB. Comportamento de limite, sem correção.

## Correções aplicadas (sprint corretiva, branch local `fix/pos-auditoria`)

Nada foi publicado: as correções estão em commits locais, à espera da revisão da Victória antes de qualquer atualização da PR #10.

| Achado | Causa confirmada | Correção | Testes de regressão | Evidência |
| --- | --- | --- | --- | --- |
| QA-07 | Um worker por núcleo (15 de 16 processadores lógicos), cada um um jsdom pesado; qualquer carga externa leva os `waitFor` de 1 s e o timeout de 5 s ao limite. Soma do tempo de testes: ~200 s com 15 workers contra ~96 s com 4 (mesmo trabalho: contenção, não código lento) | `maxWorkers = min(4, max(1, availableParallelism() − 1))` em `frontend/vite.config.ts`. Sem aumento de timeouts, sem mudança em testes existentes nem no produto | A própria suíte: 3 execuções consecutivas de `npm test`, sem flags | 3 × (69 arquivos, 1.129 testes, 0 falhas, ~59 s); sob carga simulada (8 processos ocupados): 0 falhas contra 4 do padrão; com `--maxWorkers=2`: 0 falhas, 102 s |
| SEC-01 | `JSON.stringify(body)` em `importJsonText` fora do `try` (estouro de pilha com aninhamento extremo) e `importFile` sem `catch`/`finally` (rejeição não tratada, "Lendo…" permanente). O arrastar-e-soltar usa a mesma função | `import-json.ts`: `try/catch` devolvendo falha `unsupported-shape` com mensagem em português; `batch-selector.tsx`: `try/catch/finally` que encerra "Lendo…" só se a leitura for a mais recente (`latestRead` preservado) e não chama `onDraftReplaced` em falha. Sem tipo de falha novo, sem limite novo de profundidade | `tests/ingestion-import.test.ts` (3 casos novos: 5.000 e 20.000 níveis, aninhamento moderado); `tests/ingestion-deep-import.test.tsx` (4 casos: erro + "Lendo…" encerrado + importação válida depois, arrastar-e-soltar, falha inesperada, resultado da execução anterior preservado) | Antes: 4 testes vermelhos e `RangeError` não tratado. Depois: 32/32 dos dois arquivos. Navegador: ver relatório (seção 15) |
| QA-01 | `useApiHealth` consultava só ao montar e no retry; nada ligava a falha de transporte da análise ao cabeçalho | `useApiHealth.ts`: `reportOffline()` aborta a consulta em andamento e marca offline (a resposta antiga cai na guarda de abortada); `AnalysisPage.tsx`: efeito que chama `reportOffline()` apenas para `kind: 'network'` e reconsulta a saúde quando uma análise conclui com a API tida como indisponível. Sem polling | `tests/api-health-sync.test.tsx` (8 casos: rede → offline; 422 e HTTP 500 com corpo de contrato → online; cancelamento → online; retry restabelece; análise válida restabelece; resposta antiga não sobrescreve; retry posterior) | Antes: 5 de 8 vermelhos. Depois: 8/8. Navegador com API real parada e religada: ver relatório (seção 15) |

Contagem de testes: 1.114 (`8aedcf6`) → 1.129 (+15 testes novos em 2 arquivos novos e 1 ampliado; nenhum removido ou alterado).

**Risco residual registrado, não corrigido (fora do escopo):** `features/ingestion/preview.ts:58` (`BatchPreview`) e `draftChanged` em `AnalysisPage.tsx:138-139` fazem `JSON.stringify` do corpo durante a renderização, sem `try`; um lote com aninhamento muito perto do limiar do motor poderia lançar ali. Não foi reproduzido. Candidato a P3. `reportOffline` reage só a `kind: 'network'`: um 502/503 de proxy sem corpo de contrato mantém "conectada" (comportamento pedido).

## Falsos positivos descartados

"Tabela cortada a 320 px" (é região rolável focável, com nome); razões de contraste do foco ≈1,1 (artefato: o fundo é gradiente e o cálculo lê cor sólida); "Erro" casado por regex na palavra "Falhas".
