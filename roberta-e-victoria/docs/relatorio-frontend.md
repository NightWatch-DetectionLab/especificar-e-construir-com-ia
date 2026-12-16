# Relatório técnico do frontend · sprint noturna

Registro da execução autônoma de 16/12/2026. Nada foi commitado nem enviado. Nenhuma validação humana ocorreu: os itens da seção 10 ainda dependem de revisão.

## 1. Estado inicial e final

| | Inicial | Final |
|---|---|---|
| Branch / último commit | `frontend` · `8201e18` | `frontend` · `8201e18` (sem commits novos) |
| Testes do frontend | 203 | **403 em 32 arquivos**, 0 falhando, 0 ignorados |
| Visões | placeholders | 5 visões reais ligadas à `AnalysisPage` |
| Alterações não commitadas | App Shell global (aguardando validação visual) | App Shell + todas as funcionalidades abaixo |

## 2. Funcionalidades implementadas

1. **Lote** · seleção das 5 amostras oficiais (`public/samples/`), importação de JSON próprio (array ou envelope), prévia do lote, formulário das 3 regras com "Restaurar padrões". Sem liga/desliga por regra (o backend não suporta).
2. **Resultado** · métricas, distribuição por regra (com zeros explícitos), estados sem lote, pronto, executando (skeleton), com alertas, sem alertas, lote vazio, rejeitado e falhado.
3. **Alertas e evidências** · lista com busca, filtro por regra e ordenação; detalhe com os campos do contrato (nullable tratados); evidências resolvidas pelo snapshot da mesma execução, estrela pêssego, IDs ausentes e evidências compartilhadas.
4. **Eventos** · tabela completa com busca (ID, IP, conta), filtro de status, ordenação sem mutar, paginação local, coluna ID fixa, rolagem horizontal dentro da região, destaque das evidências do alerta, 10.000 eventos sem montar todas as linhas.
5. **Validação de cenário** · aprovada, divergente (resultado válido, `role="status"`), ausente e "validação indisponível" quando a execução falha (`role="alert"`).
6. **Observatório (só modelo)** · grafo derivado de snapshot e resposta, sem UI e sem dependências. Ver `docs/observatorio.md`.

Integração (`src/pages/AnalysisPage.tsx`): reutiliza `useAnalysis`, reducer e cliente HTTP, sem segundo estado de análise. A origem do lote é metadado local, fora do payload. Qualquer troca de origem passa por `replaceDraft`, que invalida a execução e descarta o resultado, então um resultado publicado sempre corresponde à origem atual. "Lote alterado" compara o rascunho atual com o snapshot enviado. Seleções de alerta e de evidência valem só para a execução que as criou (prefixo `executionId:`).

## 3. Responsabilidades dos agentes

| Onda | Agente | Responsabilidade |
|---|---|---|
| Pré-sprint | `engenharia-frontend` (A) | Ingestão e configuração das regras |
| Pré-sprint | `engenharia-frontend` (B) | Resultados e validação de cenário |
| 1 | `engenharia-frontend` (A) | Alertas e evidências |
| 1 | `engenharia-frontend` (B) | Explorador de eventos |
| 2 | Líder | Integração em `AnalysisPage`, amostras em `public/samples/`, teste de fluxo |
| 3 | `design-system` | Refino visual, primitivo `Select`, cópia na tabela |
| 3 | `qualidade` | Revisão, testes `qa-*` de concorrência e contrato |
| 4 | Líder | API real e CORS no navegador |
| 5 | `engenharia-frontend` | Modelo de grafo do Observatório |

## 4. Evidências da execução paralela

Em cada onda os dois agentes rodaram ao mesmo tempo com posse de arquivos disjunta, definida no prompt: Ingestão × Resultados; Alertas × Eventos; Design System × Qualidade (a qualidade só criou `tests/qa-*`). Nenhum arquivo foi editado por dois agentes. O contrato entre Alertas e Eventos é `EvidenceSelection` (`features/analysis/evidence-selection.ts`), definido pelo líder antes da delegação. As features não se importam entre si; a página as conecta. Máximo de dois subagentes ativos, todos em Sonnet com esforço médio.

## 5. Decisões tomadas durante a ausência

- **Amostras:** a origem passou a ser `public/samples/`, importada como JSON pelo Vite (`import.meta.glob`), sem Fetch nem cópia nova. A equivalência com `examples/requests/` continua garantida por `tests/api-examples.test.ts`.
- **Posição de evento:** a UI mostra a posição humana (1-based) e preserva o índice base zero no `title` da célula. O `StatePanel` também exibe `índice + 1` nos erros de validação.
- **Teste do SVG das órbitas:** agora é autocontido (SHA-256 da cópia versionada), sem ler a Knowledge Base.
- **Títulos:** conteúdo das visões usa `h2`/`h3` sob o `h1` do cabeçalho de execução (achado da revisão, corrigido).
- **Cópia na tabela de eventos:** botão de copiar nas 4 colunas, visível no hover/foco-dentro (sempre em ponteiro grosso), só o do ID é parada de tabulação; setas percorrem os demais.
- **`tech-value.tsx`** (`components/ui`) foi editado fora da lista de posse do agente de design, de forma aditiva (`copyTabStop`, `copyButtonClassName`, `data-slot`). Revisar.
- **Estrela de evidência** em chip `bg-nav-bg` (escuro nos dois temas): 9,76:1.
- **Drawer sem `aria-modal`** (decisão anterior, mantida).
- Corrigi um estado do App Shell: sair do modo móvel com o drawer aberto agora o fecha e ele não reabre sozinho (teste novo).

## 6. Arquivos

**Alterados (21):** documentação (`ds-essencial-v0.2.md`, `handoffs/claude-code-fatia-01.md`, `brand/README.md`); `components/shared/` (`api-status`, `brand-mark`, `run-header`, `theme-toggle`); `components/ui/tech-value.tsx`; `layouts/` (`app-shell`, `nav-drawer`, `sidebar-nav`, `use-viewport`); `pages/` (`AnalysisPage`, `FoundationPage`); `styles/` (`index.css`, `overrides.css`, `tokens.css`); testes do shell.

**Criados:** `layouts/app-header.tsx`; SVGs `nightwatch-horizontal-principal-escuro` e `orbitas-operacional-escuro`; primitivos `field`, `text-input`, `number-input`, `select`, `skeleton`, `metric-tile`; features `ingestion` (completa), `detection-rules`, `alerts`, `events`, `scenario-validation`, `observatory`; `analysis/components/`, `analysis/metrics.ts`, `analysis/evidence-selection.ts`; 18 arquivos de teste; `docs/observatorio.md` e este relatório.

**Intocados:** `backend/`, `src/types/`, `src/services/`, `package.json` e lock, tokens de baseline, reducer, `useAnalysis` e cliente HTTP.

`src/pages/view-placeholders.tsx` ficou sem uso e foi removido na consolidação (nenhuma referência restante no código).

## 7. Resultados reais das verificações

| Comando | Saída |
|---|---|
| `npm run lint` (`--max-warnings 0`) | 0 |
| `npm run typecheck` | 0 |
| `npm run format:check` | 0 |
| `npm run test` | 0 · 32 arquivos, 403 testes |
| `npm run build` | 0 |

## 8. Integração com o backend (API local já em execução, não interrompida)

Verificado em **Edge real** (headless, via protocolo CDP, sem dependências novas) com o app servido pelo Vite em `http://localhost:5173` e a API em `http://127.0.0.1:8000`:

- Requisição `POST /api/analyze` precedida de **preflight `OPTIONS`**, ambos com `Access-Control-Allow-Origin: http://localhost:5173`; `X-Request-ID` legível pelo app (exibido como "ID da requisição").
- **Amostra 01:** 7 eventos, 6 falhas, 1 sucesso, 1 alerta AUTH-001; tabela destaca exatamente E01, E02, E04, E05 e E07.
- **Amostra 04:** 3 alertas e "Cenário divergente" tratado como execução concluída (sem `role="alert"`).
- **Amostra 05:** 4 eventos, 0 alertas, "resultado válido".
- Respostas da API para 01, 04 e 05 **idênticas às fixtures oficiais** (conferido por `curl`).
- **Sem backend** (URL da API bloqueada no navegador): cabeçalho "API indisponível" e "Falha de comunicação com a API" na análise.
- `GET /api/health`: 200, status exibido como "API conectada · v0.1.0".

Não verificado: decodificação UTF-8 com texto não ASCII (as amostras oficiais são ASCII), CORS com origem `127.0.0.1:5173`, cancelamento no navegador real (só em testes com `fetch` simulado). O script de verificação ficou fora do repositório (scratchpad da sessão).

## 9. Limitações e pendências

- Observatório: só o modelo. A visualização depende de aprovar `react-force-graph-2d` e `d3-force` (nada foi instalado). Decisão em aberto: teto para nós de IP/conta em lotes com muitos IPs distintos.
- O servidor Vite do usuário estava com cache vazio de `events-table.tsx` (escrita em etapas por agente): corrigi atualizando a data do arquivo; se reaparecer tela em branco, reiniciar `npm run dev`.
- Variável `VITE_API_BASE_URL` é obrigatória (há só `.env.example`). Sem ela a aplicação mostra "API não configurada".
- `aria-live` do contador da tabela de eventos pode ser ruidoso (achado baixo, não tratado).
- Origem do lote não faz parte do snapshot; fica na página (documentado).
- Pré-existentes: o teste do SVG verifica integridade por hash, e a divergência de base do índice nos erros do `StatePanel` é só exibição.

## 10. Checklist de validação humana (nada abaixo foi feito por pessoa)

- [ ] App Shell com cabeçalho global: temas claro e escuro, 320/375/768/1024/1280/1440 px, texto a 200%, drawer, painel da API por toque.
- [ ] Fluxo completo no navegador: amostra → prévia → regras → executar → resultado → alerta → eventos destacados → validação → editar → reexecutar.
- [ ] Importação de arquivo real e área de soltar; erro de JSON malformado e arquivo vazio.
- [ ] Tabela de eventos: foco, setas entre botões de copiar, rolagem horizontal contida, coluna ID fixa, 10.000 eventos no desempenho percebido.
- [ ] Contraste e foco nos dois temas; `prefers-reduced-motion`.
- [ ] Revisar `tech-value.tsx` e a posição "1-based" dos erros.
- [ ] Aprovar ou recusar as dependências do Observatório.
- [ ] Rodar o fluxo com a API real em CORS pelo `127.0.0.1:5173`.

## 11. Consolidação pós-sprint

- **BUG-001** (rolagem horizontal na sidebar recolhida): o balão do `NavTooltip` era `absolute` dentro da `<nav>` com `overflow-y: auto`; o `overflow-x` passa a `auto` e o balão criava a barra. Correção: portal em `document.body` com `position: fixed`. Verificado no Edge (hover e Tab, 5 itens, claro e escuro, 900 e 420 px de altura): `scrollWidth == clientWidth`, sem corte. Testes em `tests/nav-tooltip.test.tsx`.
- **TechValue**: a revisão achou que, em linha sem ID, nenhum botão de copiar ficava na ordem de Tab. Agora, sem ID, os botões voltam a ser parada de tabulação; com ID, só o do ID é, e as setas percorrem os demais. Dois testes novos em `tests/events-explorer.test.tsx`.
- `view-placeholders.tsx` removido (sem referências).

## 12. Commits (plano consolidado e aprovado)

Cada commit termina com `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. A ordem segue as dependências reais: cada commit foi simulado, de forma cumulativa, sobre uma cópia do HEAD (`tsc --noEmit` e `vitest run`) e compila.

| # | Mensagem | Responsabilidade | Testes ao final |
| --- | --- | --- | --- |
| 1 | `feat: reorganiza cabeçalho global e navegação` | Cabeçalho global, sidebar, drawer, assinatura visual, tokens e documentação do DS | 203 |
| 2 | `fix: posiciona tooltips da sidebar recolhida por portal (BUG-001)` | `NavTooltip` por portal com `position: fixed` | 209 |
| 3 | `feat: implementa ingestão de lotes e configuração das regras` | `ingestion`, `detection-rules`, primitivos de formulário | 258 |
| 4 | `feat: implementa resultados e validação de cenário` | `analysis/components`, `metrics`, `scenario-validation`, `skeleton`, `metric-tile` | 289 |
| 5 | `feat: implementa alertas e evidências` | `alerts`, `evidence-selection`, `select` | 315 |
| 6 | `feat: implementa explorador de eventos` | `events`, `tech-value` (cópia acessível por teclado) | 351 |
| 7 | `feat: adiciona modelo de dados do observatório` | `observatory` (somente modelo, sem bibliotecas de grafo) e `docs/observatorio.md` | 365 |
| 8 | `feat: integra as cinco visões à página de análise` | `AnalysisPage`, remoção de `view-placeholders.tsx`, testes de fluxo e QA, este relatório | 403 |

Sem push. Nenhuma dependência foi instalada.

### Validações humanas ainda pendentes (nada abaixo foi feito por pessoa)

- [ ] App Shell em 320, 375, 768, 1024, 1280 e 1440 px, claro e escuro, texto a 200%, drawer móvel e painel da API por toque.
- [ ] BUG-001 na máquina da pessoa revisora (a causa foi deduzida da regra de overflow do CSS; não foi reproduzida antes da correção).
- [ ] Fluxo completo no navegador, com importação de arquivo real.
- [ ] Tabela de eventos: foco, setas entre os botões de copiar e rolagem contida.
- [ ] CORS pela origem `127.0.0.1:5173`, cancelamento no navegador real e UTF-8 com texto não ASCII.
- [ ] Contraste, foco, teclado e `prefers-reduced-motion` reais.
- [ ] Decisão sobre instalar `react-force-graph-2d` e `d3-force` (Observatório).
