# NightWatch · Design System essencial e App Shell · v0.2 (aprovada em 15/12/2026)

15/12/2026 · Etapa B · Base: baseline cromática v0.1, manual v1.0, arquitetura e ADRs do frontend. Tipografia e densidade reconciliadas com o laboratório da Etapa 02.1 (seção 11).
Status: revisão aprovada por Victória em 15/12, com as decisões da seção 9. As seções 3 a 6 aguardam só a confirmação em bloco (seção 9, item A) e já valem para a implementação. Nada aqui altera marca, logo, contrato da API ou valores da baseline, exceto a P1 (foco no escuro), aplicada com a regra de offset. Handoff da fatia 1: [`docs/handoffs/claude-code-fatia-01.md`](../handoffs/claude-code-fatia-01.md).

---

## 1. Fundação técnica

- Tokens cromáticos: importar `nightwatch-colors-v0.1.css` e `nightwatch-shadcn-v0.1.css` **sem alterar valores**. Tema escuro por classe `.dark` em `<html>`.
- Novos tokens deste documento em `src/styles/tokens.css`, expostos ao Tailwind v4 com `@theme inline`.
- Componentes apontam só para tokens semânticos (`--bg`, `--surface`, `--text`…) ou variáveis shadcn. Proibido HEX em componentes.
- **Tokens dormentes** (não usar no MVP): `--sev-*`, `--cat-dev`, `--cat-app`, `--ocat-*`, `--obs-*`, `--d1…--d4`, `--chart-*`. Aprovado. Eles não são mapeados para utilitários do Tailwind, o que impede o uso acidental.
- **Colisão de nome `--accent`:** a baseline usa `--accent` para a ação principal (`#2D377B`/`#B8ACE8`); a ponte shadcn redefine `--accent` como seleção suave (= `--accent-soft`). Importada depois, a ponte prevalece. Regra: ação principal sempre por `--primary`; seleção suave por `--accent` (shadcn) ou `--accent-soft`; nunca referenciar o `--accent` da baseline em componentes. `--accent-hover`, `--accent-text` e `--on-accent` não colidem e seguem válidos. Nenhum valor muda.

## 2. Tipografia · Aprovado (famílias e os 17 papéis da 02.1, densidade Padrão)

Papéis e valores vêm da coluna **Padrão** do laboratório 02.1. Os nomes dos papéis viram tokens `--type-{papel}`. Tamanho em `rem` (base 16) e altura de linha **sem unidade**, para acompanhar ampliação de texto (WCAG 1.4.4).

| Papel | Família | px / linha | Peso | Tracking | Extra | Uso no NightWatch |
|---|---|---|---|---|---|---|
| `page-title` | Space Grotesk | 24 / 32 | 500 | −0,015em | | Título da visão |
| `section-title` | Space Grotesk | 18 / 26 | 500 | −0,01em | | Seção, painel de detalhe |
| `card-title` | Space Grotesk | 15 / 22 | 500 | −0,005em | | Card de métrica, card de regra |
| `metric` | Space Grotesk | 28 / 34 | 500 | −0,02em | `tnum` | Valores de `summary` |
| `body` | IBM Plex Sans | 14 / 20 | 400 | 0 | | Texto, `message` da API |
| `body-secondary` | IBM Plex Sans | 13 / 18 | 400 | 0 | | Descrições, metadados |
| `label` | IBM Plex Sans | 13 / 18 | 500 | 0 | | Rótulo de campo e de dado |
| `button` | IBM Plex Sans | 14 / 20 | 500 | 0 | | Botões |
| `nav` | IBM Plex Sans | 14 / 20 | 400 (ativo 600) | 0 | | Itens da sidebar |
| `nav-group` | IBM Plex Sans | 11 / 16 | 600 | +0,06em | caixa alta | Grupo da sidebar |
| `badge` | IBM Plex Sans | 12 / 16 | 600 | +0,01em | `tnum` | Badges, contador da nav |
| `th` | IBM Plex Sans | 12 / 16 | 600 | +0,01em | | Cabeçalho de tabela |
| `td` | IBM Plex Sans | 13 / 20 | 400 | 0 | `tnum` | Células de texto |
| `helper` | IBM Plex Sans | 12 / 16 | 400 | 0 | | Ajuda e erro de campo |
| `tooltip` | IBM Plex Sans | 12 / 16 | 500 | 0 | | Tooltip |
| `code` | JetBrains Mono | 13 / 20 | 400 | 0 | sem ligaduras | IP, conta, ID, timestamp, parâmetro |
| `log` | JetBrains Mono | 12,5 / 20 | 400 | 0 | sem ligaduras | JSON de evento, `details` de erro |

Regras:
- **Ligaduras da JetBrains Mono desligadas** em todo uso: `font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0;`. Sem isso, `->`, `>=`, `!=` e `&&` viram glifos únicos (achado 02.1).
- **Todo identificador técnico em mono**, inclusive em células e chips: IBM Plex Sans não diferencia `0` de `O` (achado 02.1). Prosa nunca em mono. O `message` da API é prosa (Plex); os mesmos valores aparecem em mono nos campos do detalhe.
- Menor texto da interface: 12 px. Nada abaixo disso.
- Fontes variáveis, um arquivo por família (seção 9, decisão 1). Uso restrito aos pesos da tabela (400, 500, 600). Sem itálico.
- Pilha de reserva: `ui-sans-serif, system-ui, sans-serif` e `ui-monospace, monospace`.
- Valores técnicos longos (IPv6, IDs até 128 caracteres): quebra com `overflow-wrap: anywhere` no detalhe; nas tabelas, seguir a regra do `TechValue` (seção 7).

## 3. Espaço, raio, borda, elevação, densidade · Em uso · confirmação em bloco (9-A)

**Espaçamento:** escala padrão do Tailwind (base 4 px). Sem tokens novos. Convenções:

| Contexto | Valor |
|---|---|
| Interno de controle (gap ícone-texto) | 8 |
| Padding de card/painel | 16 |
| Gap entre cards | 14 (02.1) |
| Gap entre seções de uma visão | 24 |
| Margem da área de conteúdo | 24 (≥ 768 px) · 16 (< 768 px) |

**Raios** (geometria construída, discreta):

| Token | Valor | Uso |
|---|---|---|
| `--radius-sm` | 4 px | Badges, chips |
| `--radius` (shadcn) | 6 px | Botões, campos, itens de nav |
| `--radius-lg` | 10 px | Cards, painéis, dropdowns |

**Bordas:** 1 px `--border` para separação estrutural (decorativa, 1,3:1, sem função essencial). 1 px `--border-strong` em campos e qualquer limite que identifique um controle (≥ 3:1). Divisores de tabela: `--border`.

**Elevação:** conteúdo é **plano** (borda, sem sombra). Sombra apenas em sobreposições (popover, dropdown, sheet, tooltip):
- `--shadow-overlay` claro: `0 8px 24px rgb(19 27 64 / .12), 0 1px 2px rgb(19 27 64 / .08)`
- `--shadow-overlay` escuro: `0 8px 24px rgb(4 7 24 / .5)` + borda 1 px `--border`
- Sidebar no escuro: `--nav-shadow` (baseline).

**Densidade** (operacional):

| Elemento | Altura |
|---|---|
| Controle padrão (botão, input, select) | 36 px |
| Controle compacto (toolbar de tabela) | 32 px |
| Ação principal "Executar análise" | 40 px |
| Linha de tabela de eventos | 36 px (célula com padding 8 × 10) |
| Cabeçalho de tabela | 32 px |
| Item de lista de alertas | mínimo 64 px (2 linhas) |
| Alvo mínimo de toque/ponteiro | 24 × 24 px (WCAG 2.5.8) |

## 4. Iconografia · Em uso · confirmação em bloco (9-A)

- Lucide React, `strokeWidth={1.75}`, 16 px inline/tabela, 20 px em navegação e estados vazios. Ícone decorativo com `aria-hidden`; ícone sozinho exige `aria-label` e tooltip.
- A estrela de quatro pontas (curvatura do logo) é **grafismo da marca**, não Lucide. Usos: marcador do nav ativo (baseline), **marcador de evidência** do alerta selecionado e, por exceção aprovada (decisão 18), o realce do KPI "Alertas gerados" e a marcação de intervalos com evidência no gráfico temporal.

| Conceito | Ícone |
|---|---|
| Lote / ingestão | `FileJson` |
| Importar arquivo | `Upload` |
| Parâmetros | `SlidersHorizontal` |
| Executar / Cancelar | `Play` / `Square` |
| Painel | `LayoutDashboard` |
| Alertas | `Telescope` |
| Eventos | `Rows3` |
| Observatório | `Orbit` |
| Regras de detecção | `SlidersHorizontal` |
| Amostras e importação | `FileJson` |
| Validação de cenário (aba do Painel) | `ClipboardCheck` |
| AUTH-001 / 002 / 003 | `Layers` / `KeyRound` / `Clock` |
| Evento sucesso / falha | `CircleCheck` / `CircleX` |
| Validação aprovada / divergente | `CircleCheck` / `GitCompare` |
| Erro | `CircleAlert` |
| API ok / indisponível | `Wifi` / `WifiOff` |

## 5. Foco e estados interativos

**Foco (P1 · aprovação condicionada, verificada):**
- Implementação: `outline: 2px solid var(--focus); outline-offset: 2px` via `:focus-visible`. Usar `outline` (não `box-shadow`), que funciona em modo de alto contraste.
- Aplicar P1: `.dark { --focus: #9475E5; --ring: oklch(0.642 0.164 294); }`. `--nav-focus` permanece `#B8ACE8`.
- Contraste medido do anel `#9475E5` (escuro): `--sunken` 5,15 · `--bg` 4,72 · `--inset` 4,88 · `--surface` 4,27 · `--raised` 3,78 · `--accent-soft` 3,29 · `--warm-soft` 3,52 · `--err-bg` 3,28 · `--ok-bg` 3,21. Contra o preenchimento do botão principal (`#B8ACE8`): **1,70**.
- Claro (`#7B5CF0`, inalterado): `--surface` 4,50 · `--bg` 4,12 · `--inset` 3,98 · `--accent-soft` 3,79 · `--warm-soft` 3,97. Contra o botão principal: **2,38**.
- **Regra obrigatória:** o offset de 2 px é o que garante o contraste ≥ 3:1 nos dois temas, porque o anel fica sobre a superfície e não encostado em preenchimentos `--accent`. Proibido foco `inset` ou `offset: 0` sobre fundos `--accent`. Em linhas de tabela/lista, foco `inset` é permitido (fundos ≤ `--accent-soft`, todos ≥ 3:1).
- Foco nunca é só mudança de cor de fundo: o anel é sempre visível. Elementos não focáveis (badges, chips) não recebem anel.

**Estados (todos os componentes interativos):**

| Estado | Tratamento |
|---|---|
| Hover | Fundo `--raised` (neutros) ou `--accent-hover` (principal). Cursor pointer |
| Pressed | Mesmo fundo do hover, sem deslocamento |
| Focus-visible | Anel acima |
| Selecionado | Fundo `--accent-soft` + barra 2 px `--accent` à esquerda + `aria-selected`/`aria-current` |
| Desabilitado | Texto `--text-3`, borda `--border`, `cursor: not-allowed`, atributo `disabled`. Motivo em texto próximo quando não óbvio |
| Carregando | Rótulo muda ("Analisando…"), `aria-busy`, botão mantém largura. Sem spinner sem texto |
| Inválido | Borda `--err`, ícone `CircleAlert`, mensagem abaixo ligada por `aria-describedby`, `aria-invalid` |

## 6. Motion · Em uso · confirmação em bloco (9-A)

| Uso | Duração | Curva |
|---|---|---|
| Hover/press, troca de cor | 120 ms | `ease-out` |
| Entrada/saída de componentes (fade + 4 px) | 200 ms | `cubic-bezier(.2,0,0,1)` |
| Troca de visão / painel de detalhe | 240 ms (fade) | `cubic-bezier(.2,0,0,1)` |
| Destaque ao navegar até evidência | 600 ms (fundo esmaecendo) | `ease-out` |
| Transição de tema | 550 ms (baseline) | linear |

- Processamento: barra indeterminada de 2 px sob o RunHeader + rótulo de texto. Nunca percentual simulado (a API não informa progresso).
- Métricas aparecem com o valor final. **Sem contagem animada.**
- `prefers-reduced-motion: reduce`: sem deslocamento, sem destaque animado (destaque fica estático), troca de tema instantânea, barra indeterminada vira texto "Analisando…".
- Nenhuma animação bloqueia interação nem atrasa a disponibilidade de controles.

## 7. Componentes mínimos

Primitivos shadcn (`components/ui/`): Button, Input, Label, Select, Tabs, Table, Badge, Card, Alert, Tooltip, Separator, ScrollArea, Skeleton, Sheet. Adicionar outros só quando um componente abaixo exigir.

| Componente | Camada | Variantes / estados | Fatia |
|---|---|---|---|
| `AppShell` | layouts | cabeçalho global (68); sidebar expandida (228) / recolhida (64) / drawer (< 768) | 2 |
| `AppHeader`, `BrandMark` | layouts / shared | cabeçalho global; marca em 4 variantes por largura (principal 34, principal 28, compacta 26, símbolo); botão de recolher / ☰ ↔ ✕ | 2 |
| `SidebarNav`, `NavItem` | layouts | padrão, hover, ativo (estrela), foco, contador | 2 |
| `ApiStatus` | shared | verificando, conectada, indisponível (com "Tentar novamente"); compacto: botão de ícone + painel | 2 |
| `ThemeToggle` | shared | claro / escuro; compacto: botão de ícone | 2 |
| `RunHeader` | shared | sem lote, lote pronto, analisando, concluída, erro, cancelada, lote alterado após execução | 2–3 |
| `Button` | ui | primary, secondary (borda), ghost, destructive-outline (Cancelar); sm/md/lg; loading | 1 |
| `TechValue` | shared | IP, ID, timestamp, parâmetro; papel `code`. Na tabela, valor inteiro (coluna ajustada ao conteúdo); só acima de 32 caracteres trunca no meio (`2001:db8:…:7334`), com botão "Copiar" focável e valor completo no `title`/nome acessível. No detalhe, valor sempre inteiro | 1 |
| `RuleBadge` | shared | AUTH-001/002/003, ícone + ID; neutro (fundo `--inset`) | 1 |
| `EventStatusBadge` | shared | sucesso (`--ok`/`--ok-bg`), falha (`--err`/`--err-bg`); ícone + texto sempre | 1 |
| `EvidenceMarker` | shared | estrela `--warm` + texto acessível "Evidência do alerta selecionado" | 3 |
| `StatePanel` | shared | vazio, sem alertas, erro de importação, erro de validação (lista de `details`), comunicação, inesperado, cancelado | 1–3 |
| `SampleSelector` | ingestion | lista das amostras com descrição e resultado esperado; selecionada | 3 |
| `BatchSummary` | ingestion | eventos / 10.000, bytes / 2 MiB, origem | 3 |
| `FileImport` | ingestion | ocioso, arrastando, lendo, erro | 4 |
| `RuleParamsForm` | detection-rules | por regra; padrão/alterado; inválido (por `details.field`); "Restaurar padrões" | 4 |
| `MetricsStrip`, `MetricCard` | analysis | 4 totais + contagem por regra; zero explícito | 3 |
| `ApiMessage` | analysis | `message` da API em `Alert` informativo, sempre visível no resultado | 3 |
| `AlertList`, `AlertListItem` | alerts | padrão, hover, selecionado, foco; filtro por regra; lista vazia | 3 |
| `AlertDetail` | alerts | AUTH-001 (sem conta), AUTH-002, AUTH-003 (sem contagem); campos nulos ocultos com explicação | 3 |
| `EvidenceTable` | events | linhas resolvidas por `evidence_ids`, na ordem da API | 3 |
| `EventsTable` + toolbar | events | busca, filtro status, "só evidências", paginação, sem resultados | 5 |
| `ScenarioSummary`, `RuleValidationCard` | scenario-validation | ausente, aprovada, divergente; listas de esperados/detectados/ausentes/inesperados; pares na AUTH-002 | 6 |
| `ExpectationsEditor` | scenario-validation | omitido / lista vazia / preenchido | 6 |
| `EvidenceTimeline` | alerts | opcional, pós-fatia 5 | — |
| Observatório (grafo) | — | **extensão experimental**, só depois do fluxo principal completo (fatias 1–7); sem tokens `--obs-*` até lá, exceto para resolver a P4 | — |

Regras de conteúdo:
- Rótulos das regras em português, com o ID: "AUTH-001 · Possível força bruta", "AUTH-002 · Sucesso após falhas", "AUTH-003 · Login fora do horário". `rule_name` da API aparece no detalhe como referência.
- Alertas são diferenciados por **regra** (ícone + ID + rótulo), sem cor por regra e sem severidade.
- Toda tela de resultado com alertas exibe o `message` da API (aviso de "possível comportamento suspeito").
- Validação divergente usa `--warn` + `GitCompare` + texto "Divergente", nunca `--err`: não é falha de execução.

## 8. App Shell e navegação interna · Aprovado

Página única, sem router. Estado `activeView` no nível da página (useState), com resultado, snapshot e alerta selecionado preservados ao trocar de visão. As visões ficam montadas ou têm estado elevado; trocar de visão não reexecuta nada.

```
┌─────────────────────────────────────────────────────────────────────┐
│ ▣  [assinatura NightWatch]                    API ● conectada · Tema │ 68 px · --nav-bg
├────────────┬────────────────────────────────────────────────────────┤
│ ANÁLISE    │ RunHeader (56 px): título · Execução #n · estado ·     │
│ Lote       │ [lote alterado] · [Executar análise]                   │
│ Resultado  ├────────────────────────────────────────────────────────┤
│ INVESTIG.│                                                    │
│ Alertas ③  │                 Visão ativa                            │
│ Eventos  │                                                    │
│ VERIFIC. │                                                    │
│ Validação│                                                    │
│  ·  ˙ ◦    │                                                        │
│ (universo) │                                                        │
└────────────┴────────────────────────────────────────────────────────┘
 228 px (64 recolhida)
```

- **Cabeçalho global (`AppHeader`, `<header>` = landmark `banner`):** largura total, 68 px (`--app-header-h`), fundo orbital `--nav-bg` (`#131B40`) nos dois temas, divisória inferior `--nav-divider`, tokens `--nav-*`; sticky no topo e independente da sidebar. Da esquerda para a direita: botão de recolher/expandir (32 px, centro em x = 32 px, o mesmo eixo dos ícones da sidebar recolhida), assinatura horizontal oficial e, à direita, `ApiStatus` e `ThemeToggle`. A assinatura é a única identificação (nome acessível "NightWatch", uma vez, no contêiner `role="img"`; não é link, pois não há rota) e permanece visível com a sidebar recolhida. Sem perfil, notificações ou qualquer elemento fictício.
- **Variantes da marca** (só CSS, `container-type: inline-size` no cabeçalho, limiares em rem que escalam com a ampliação de texto; só uma variante fica no DOM visível, as demais com `display: none`): principal 34 px (≥ 22,5 rem = 360 px), principal 28 px (20 a 22,5 rem), compacta 26 px (18,5 a 20 rem) e símbolo essencial (< 18,5 rem). Contas no item 15 das decisões.
- **Sidebar (`SidebarNav`):** abaixo do cabeçalho, só navegação: grupos Análise (Painel, Eventos), Investigação (Alertas; Observatório só quando operacional) e Laboratório (Regras de detecção, Amostras e importação), com contador de alertas, estrela pêssego no item ativo, tooltips na recolhida e "Aprovada"/"Divergente" (validação de cenário) em texto no item Painel. Ver ADR-FE-17. Largura expandida 228 px, recolhida 64 px; altura = viewport − cabeçalho (`sticky`, o conteúdo rola e a sidebar não; rolagem interna só se a navegação não couber). Sem marca, botão de recolher, `ApiStatus` ou `ThemeToggle`, sem perfil, sem configurações, sem "em breve".
- **Universo visual:** composição discreta (órbitas operacionais, ver item 17 das decisões) na região inferior da sidebar expandida, só em desktop.
- Itens **não ficam desabilitados** antes da análise: abrem um `StatePanel` explicando o que falta (mantém foco e leitura por teclado).
- **RunHeader (56 px, `--header-h`, dentro da área de conteúdo):** sticky logo abaixo do cabeçalho global (`top: var(--app-header-h)`); identidade da execução vinda do snapshot; ação principal sempre alcançável (Executar ↔ Cancelar); aviso "O lote ou os parâmetros mudaram desde a execução #n" quando o rascunho diverge do snapshot. Pode quebrar linha (`min-h`, `flex-wrap`) sem esconder ações: a 320 px, "Executar análise" passa para a segunda linha. É um `div` dentro de `<main>`, não um segundo `banner`. `X-Request-ID` em detalhe de erro, com copiar. Faixa `--band` só atrás do RunHeader. `scroll-padding-top` (`--app-header-h` + `--header-h`) evita que o foco programático fique sob os cabeçalhos sticky.
- **Após executar com sucesso:** vai para o Painel (aba Resumo). Com alertas, o Painel oferece "Ver alertas".

**Visões:**
1. **Painel** (visão inicial) · abas "Resumo" (métricas, gráfico temporal, alertas por regra, resumo dos alertas, dados da execução) e "Validação de cenário" (resumo geral + um card por regra). Sem lote, oferece carregar amostra ou importar arquivo.
2. **Amostras e importação** (Laboratório) · amostras oficiais e importação de arquivo, com prévia do lote. Erros de importação e 422 da API aparecem aqui ou no Painel, conforme a origem.
3. **Regras de detecção** (Laboratório) · parâmetros das três regras; sem habilitação individual (a API não oferece).
4. **Alertas** (núcleo da investigação), mestre-detalhe:
   - ≥ 1280: lista de alertas (360 px, filtro por regra) | detalhe do alerta com `EvidenceTable` abaixo dos campos.
   - Cada evidência tem "Ver no lote", que abre **Eventos** na página que contém o evento, com a linha focada e destacada, e um botão "Voltar ao alerta" que restaura seleção e rolagem.
   - Navegação por teclado: setas na lista (roving tabindex), Enter abre detalhe; seleção atualiza o painel sem mover o foco.
   - < 1024: lista → detalhe em sequência, com "Voltar".
5. **Eventos** · tabela completa do snapshot. Se houver alerta selecionado, chip persistente "Evidências de AUTH-001 · 192.0.2.45" com filtro "só evidências" e `EvidenceMarker` nas linhas.
6. **Observatório** (Investigação) · fora da navegação até estar operacional.

Responsivo: < 768 a sidebar vira drawer; ≥ 768 recolhida por padrão até 1280; ≥ 1280 expandida (conteúdo útil de 1052 px). O recolhimento manual vale só para a sessão.

**Móvel (< 768 px):** o cabeçalho global continua visível, com ☰ à esquerda (vira ✕ com o drawer aberto; `aria-expanded`, `aria-controls`, nome "Abrir/Fechar navegação"), a marca escolhida por container query e, à direita, API e tema compactos: `ThemeToggle` em um botão de ícone ("Usar tema escuro/claro") e `ApiStatus` como botão de ícone ("Status da API", estado por forma: Wifi, WifiOff, LoaderCircle) que abre um painel com o texto do estado e "Tentar novamente"; o painel fecha com Esc, clique fora ou Tab para outro controle, sem tooltip e sem dependência nova. O mesmo modo compacto vale com texto ampliado: o cabeçalho passa a compacto abaixo de 48 rem de largura (em media query, `rem` segue a fonte padrão do navegador). O drawer abre **abaixo** do cabeçalho (`top: var(--app-header-h)`), com 228 px (`max-w-[85vw]`) e scrim também abaixo do cabeçalho, sem arte do universo visual. O conteúdo fica `inert` e o foco entra no item ativo. O diálogo é **não modal** (sem `aria-modal`): o ✕ do cabeçalho global precisa continuar operável, então o cabeçalho fica fora do escopo do diálogo; como todo o resto está `inert`, o Tab circula só entre o cabeçalho e o drawer. Esc, ✕, toque no fundo e escolha de item fecham e devolvem o foco ao botão do cabeçalho (ou ao `<h1>` da nova visão). A animação respeita `prefers-reduced-motion`. A página não rola na horizontal a 320, 375 e 768 px.

Tabelas (achado 02.1: o padrão do laboratório escondia a coluna Conta entre 481 e 720 px): **nenhuma coluna é ocultada por largura**. A tabela fica dentro de uma região própria com rolagem horizontal (`overflow-x: auto`, `role="region"`, `aria-label`, `tabindex="0"`), com a coluna ID fixa à esquerda. A página nunca rola na horizontal.

## 9. Decisões

**Aprovadas em 15/12:**
1. **Fontes locais:** `woff2` variáveis latinos originais (`@fontsource-variable` 5.3.x, os mesmos da 02.1) em `src/assets/fonts`, com as licenças OFL junto, declarados por `@font-face`. Arquivos não modificados nem subconjuntados. Sem CDN.
2. **Fuso de exibição: UTC como padrão**, sempre rotulado ("UTC"). No detalhe da AUTH-003, também o horário local no fuso da política aplicada (`rules.auth_003.timezone` da resposta), rotulado com o nome IANA. O valor original do lote continua preservado e consultável no detalhe do evento.
3. **Tema:** segue `prefers-color-scheme` na primeira visita; ao escolher manualmente, só a preferência visual (`light`/`dark`) fica em `localStorage`. Nenhum dado de análise é persistido.
4. **Badges de regra neutros**, sem cor por regra e sem sugerir severidade.
5. **Estrela pêssego como marcador de evidência**, sempre com texto acessível.
6. **Densidade Padrão** como única no MVP.
7. **Ligaduras desligadas** em todo dado técnico.
8. **Tabelas:** geometria Padrão e rolagem própria, sem ocultar colunas. Valores truncados podem ser lidos por inteiro e copiados por teclado, toque e leitor de tela.
9. **Logo:** só os SVG oficiais do manual v1.0.
10. **Observatório em grafo:** extensão experimental, depois do fluxo principal.

**Aprovadas em 16/12 (validação do App Shell, 01b):**
11. **Paleta do tema escuro "C" (camadas).** A sidebar (`--nav-bg` `#131B40`, igual nos dois temas) é a superfície mais escura e o conteúdo fica relativamente mais claro nos dois temas. A baseline v0.1 tinha `--bg` = `--nav-bg` no escuro (decisão D03 da baseline), e a separação dependia só da borda e da sombra. Override semântico em [`frontend/src/styles/overrides.css`](../../frontend/src/styles/overrides.css), importado depois da baseline, da ponte shadcn e de `tokens.css`; os arquivos da baseline e da ponte permanecem intactos. A ponte repete as cores em oklch com outros nomes, então cada token é espelhado nos dois conjuntos. O tema claro não muda. Todas as cores vêm do repertório oficial:

    | Token (escuro) | Baseline v0.1 | Alternativa C | Origem |
    | --- | --- | --- | --- |
    | `--bg` / `--background` | `#131B40` | `#1B234C` | `--surface` da baseline |
    | `--sunken` | `#0C1331` | `#131B40` | `--bg` da baseline |
    | `--surface` / `--card` | `#1B234C` | `#232B5B` | `--raised` da baseline |
    | `--raised` / `--popover` | `#232B5B` | `#303967` | `--border` da baseline |
    | `--inset` / `--secondary` / `--muted` | `#11183A` | `#11183A` | inalterado |
    | `--border` | `#303967` | `#42477D` | `--nav-edge` da baseline |
    | `--border-strong` / `--input` | `#6D6FA2` | `#8B95AF` | `dusk-500`, para manter 3:1 sobre as superfícies mais claras |
    | `--band` (topo) | `#1A2350` | `#232B5B` | `--raised` da baseline |

    Contraste medido (WCAG): texto 13,72 sobre o fundo, 12,18 sobre o card e 10,01 sobre a superfície elevada; `--text-3` 6,71, 5,95 e 4,90; foco 7,26, 6,44 e 5,30; `--border-strong` 5,04, 4,47 e 3,68 (mínimo 3:1). A separação entre camadas é de 1,11 (sidebar e fundo), 1,13 (fundo e card) e 1,22 (card e elevada); a legibilidade das camadas depende também das bordas (`--border`, 1,75 sobre o fundo).

12. **Cabeçalho global e tokens de navegação.** O cabeçalho global usa `--nav-bg` e a divisória `--nav-divider` (tokens `--nav-*` existentes) nos dois temas; ele é o mesmo azul orbital da sidebar, formando uma moldura em L com ela. Os tokens `--nav-header-bg` e `--nav-header-edge`, criados para o cabeçalho interno da sidebar, foram removidos de `overrides.css`. Nenhum outro token ou estado de navegação mudou.
13. **ThemeToggle no cabeçalho global.** A opção selecionada ganha ícone de verificação (`--nav-marker`) e peso 600, além do fundo `--nav-active-bg`, que tem só 1,54:1 sobre o cabeçalho (WCAG 1.4.11). No modo compacto vira um botão de ícone que alterna o tema.
14. **Assinatura da marca no App Shell: exceção de tamanho da principal.** A assinatura horizontal **principal** (4 estrelas) é a variante prioritária sempre que o espaço e a legibilidade permitirem. O manual v1.0 recomenda 48 px de desenho ou mais para ela; **no App Shell a principal é usada com 34 px de desenho** (≥ 360 px de largura de cabeçalho, desktop incluído) e **28 px entre 320 e 359 px**, uma exceção restrita ao cabeçalho global. Se nem 28 px couber (abaixo de 320 px, ou com texto ampliado), a **compacta** oficial (desenho de 26 px) e, em último caso, o **símbolo essencial** (24 px). Legibilidade avaliada nas prévias de 16/12/2026 (1×, 2× e vetorial; 16 e 12 px de referência): lettering e estrela pêssego `#EDBBA9` permanecem legíveis e as três estrelas secundárias medem 1,6–2,3 px de diâmetro a 34 px (1,3–1,9 px a 28 px), discretas em telas de densidade comum e nítidas em HiDPI. A área de proteção do manual (x = altura das maiúsculas) é respeitada em todos os lados: 16,19 px (34 px), 13,33 px (28 px) e 12,38 px (compacta). Os SVG oficiais não são alterados. Em superfícies amplas (por exemplo, uma tela de abertura, fora do escopo da 01b) a principal deve seguir os 48 px do manual.
15. **Dimensões derivadas e escolha da variante.** Tokens em [`frontend/src/styles/tokens.css`](../../frontend/src/styles/tokens.css), com as contas em comentário: `--app-header-h: 68px` (34 + 2 × 16,19 = 66,4 px, arredondado), `--sidebar-w: 228px`, `--sidebar-w-collapsed: 64px`, `--header-h: 56px` (RunHeader, fixo) e `--brand-signature-w/h` (180,69 × 45,33 px), `--brand-signature-sm-w/h` (148,81 × 37,33 px), `--brand-compact-w/h` (138,18 × 34,67 px) e `--brand-symbol` (24 px). A largura útil a partir de 1280 px é 1052 px (1280 − 228). O botão de recolher tem centro em x = 32 px (padding 16 + 32/2), igual ao eixo da sidebar recolhida (64/2), e a distância da sua borda (48 px) ao desenho da principal é 12 + 5,67 = 17,67 px ≥ 16,19 px. A variante da marca é escolhida só por CSS (container query no cabeçalho, limiares em rem). Conta no cabeçalho móvel, com os controles em rem na fonte padrão de 16 px: parte fixa 12 (padding) + 32 (botão) + 12 (folga) + 80 (API 32 + 4 + tema 32 + 12 de padding) = 136 px = 8,5 rem, mais o elemento da marca e a proteção à direita (proteção − margem interna do arquivo):

 | Largura do cabeçalho | Variante | Necessário | Folga no limiar |
 | --- | --- | --- | --- |
 | ≥ 22,5 rem (360 px) | principal 34 px | 136 + 180,69 + (16,19 − 5,67) = 327,2 px | 32,8 px |
 | 20 a < 22,5 rem (320–359 px) | principal 28 px | 136 + 148,81 + (13,33 − 4,67) = 293,5 px | 26,5 px |
 | 18,5 a < 20 rem (296–319 px) | compacta 26 px | 136 + 138,18 + (12,38 − 4,33) = 282,2 px | 13,8 px |
 | < 18,5 rem | símbolo essencial 24 px | 136 + 24 = 160 px | — |

    Ampliação de texto: os controles crescem com a fonte raiz e a marca (px) não, por isso os limiares em rem são calculados para 16 px e ficam conservadores com fontes maiores. Exemplo: texto a 200 % (raiz de 32 px) com viewport de 320 px dá um cabeçalho de 10 rem, que cai no símbolo (8,5 rem × 32 = 272 px + 24 px = 296 px ≤ 320 px). O modo compacto de API e tema também usa 48 rem (768 px com a fonte padrão). Impacto frente à primeira versão da 01b: o conteúdo ganha 32 px de largura (1020 → 1052 px) e perde 56 px de altura útil (68 + 56 px de cabeçalhos), mas a navegação ganha 104 px de altura por não ter mais rodapé.
16. **Estrutura final do App Shell: cabeçalho global.** Substitui o arranjo anterior (marca, recolher, API e tema dentro da sidebar de 260 px, com `--sidebar-header-h` e `--header-h` alinhados por `@media`). Agora o cabeçalho de 68 px ocupa a largura total, acima da sidebar (só navegação) e do conteúdo; o RunHeader (56 px) vive dentro do conteúdo. A API e o tema deixam o rodapé da sidebar e passam ao cabeçalho, sem funcionalidades novas. Não há `--sidebar-header-h` nem `@media` em `--header-h`.
17. **Universo visual na sidebar.** Composição discreta na região inferior da sidebar expandida: **só** `orbitas-operacional-escuro.svg` (acervo `03-identidade-visual/assets/universo-visual/02-trajetorias/`, copiado sem alterações para `frontend/src/assets/illustrations/`), nível operacional (linhas de 1 px, sem gradiente nem grão), órbitas a 22,5° e um único acento pêssego. Variante `-escuro` porque a sidebar é escura nos dois temas. Opacidade 0,5 por CSS (o arquivo não é editado), `aria-hidden`, `alt=""`, `pointer-events: none`, `user-select: none`, sem foco. Regras de ocultação: não existe na sidebar recolhida nem no drawer; na expandida, o bloco decorativo é um contêiner de tamanho (`flex: 1 1 0; min-height: 0; overflow: hidden`) que recebe só o espaço que sobra depois da navegação, e a imagem só é exibida com 8,75 rem (140 px) ou mais de altura útil (`@container (min-height: 8.75rem)`); nunca cria rolagem nem toca nos itens. Oculto também em `forced-colors`. Medido no Edge a 1400 px de largura: aparece com altura de janela a partir de cerca de 550 px e some abaixo disso (a navegação ocupa ≈ 317 px abaixo do cabeçalho).

18. **Painel: alternativa equilibrada e Data Visualization (aprovado para revisão visual).** A composição "equilibrada" é a base definitiva do Painel (a "densa" foi descartada). **Exceção à regra da estrela:** a estrela pêssego pode realçar o KPI "Alertas gerados" (com tratamento discreto, sem borda enfatizada) e marcar, no gráfico temporal, intervalos que contêm eventos de evidência de alertas reais (derivados dos `evidence_ids` da API; nunca classificação de anomalia). Linguagem de visualização, recuperada dos mockups de baseline do PDF de demonstração (só como referência de visualização): **curva de trânsito**, com sucessos em linha contínua azul (`--d1`) e preenchimento translúcido discreto, falhas em linha lavanda tracejada (`--d2`), grade fina de instrumentação horizontal e vertical, legenda integrada ao cabeçalho do gráfico, fidelidade aos intervalos reais (sem suavização/interpolação enganosa; intervalos vazios visíveis), barras como alternativa e tabela acessível. Distribuição por regra em barras horizontais finas com cor categórica do repertório validado (`--cat-*`; a cor nunca é o único sinal), com o identificador em JetBrains Mono separado do nome descritivo em IBM Plex Sans. Os tokens `--d*` e `--cat-*` seguem dormentes no Tailwind e entram por `var()`.
19. **Abas e tabulação do painel.** Um `tabindex=0` fixo no `tabpanel` desenhava o anel de foco (lavanda) em volta de toda a visão. Agora o painel só recebe `tabindex=0` quando não tem nenhum controle focável (conteúdo só de leitura); com controles, o foco vai direto a eles.
20. **Gráfico temporal refinado (aprovado para revisão; pendências abaixo).** Modos "Evolução" (padrão) e "Volume"; cabeçalho e legenda estáveis ("Sucessos", "Falhas", "Evidências"); Evolução com segmentos lineares só entre pontos observados (sem suavização) e marcadores apenas em hover/foco/seleção; Volume com barras agrupadas (sucessos sólidos `--d1`, falhas com preenchimento translúcido e contorno `--d2`, sem listras; zero não desenha barra); estrela oficial numa faixa de evidências acima da plotagem, um marcador por intervalo; tooltip por mouse, teclado e toque. Distribuição por regra com cor de visualização única (`--d2`); os `--cat-*` ficam reservados às entidades. **Pendentes:** linear × degraus (a linear é padrão; `?geometria=degraus` para comparar); cor das regras (`--d2` colide semanticamente com "Falhas"; alternativa neutra `bg-fg-3`); intervalos vazios no Volume sem marca.

21. **Observatório: carta celeste interativa (direção aprovada; consolidação em revisão).** Layout determinístico por constelações (sem física visível), câmera separada das entidades (sem arraste de nós; pan pelo fundo, zoom, ajustar, centralizar), legenda compacta e barra de ferramentas sobre o canvas, filtros em uma faixa, painel contextual, leitura alternativa expansível, aviso compacto com texto integral. **Decisões consolidadas:** fundo híbrido estelar + atmosférico em camada independente, com deriva ambiente lenta e parallax sutil, desligável (botão "Movimento do fundo", reduced motion); seleção em lavanda; estrela pêssego só em eventos de evidência; entidades compartilhadas únicas; relações entre agrupamentos atenuadas; órbita de seleção discreta e condicionada ao movimento. Motion e medidas em `docs/observatorio.md`. **Pendente:** posição dos nós já visíveis ao usar "Mostrar mais" (o layout do universo é recalculado).

**A confirmar:**
- **A · Confirmação em bloco das seções 3 a 6:** espaçamento, raios, bordas, elevação, alturas de controle, ícones Lucide e mapa de ícones, estados interativos e durações de motion. São valores de implementação, não de identidade. Ficam centralizados em tokens e utilitários, por isso ajustes posteriores custam pouco. A proposta é aprová-los como pacote; a implementação já começa com eles.
- **B · Entrega dos arquivos da marca ao Claude Code** antes da fatia 2: assinatura horizontal compacta e símbolo essencial (versões escuras) do `NightWatch-marca-oficial.zip`, e a estrela avulsa (`03-estrelas`, `currentColor`) do `NightWatch-universo-visual.zip`. Nenhum deles está no Project.

## 10. Divisão de trabalho e critérios para iniciar

**Delimitação de arquivos** (árvores de trabalho separadas, por exemplo `git worktree`; branches como `interface-design-system` e `funcional-ingestao`):
- **Claude Code:** `src/styles/`, `src/assets/fonts/`, `src/components/ui/`, `src/components/shared/`, `src/layouts/`, e componentes de apresentação em `src/features/*/components/` (recebem dados e callbacks por props).
- **Codex:** `src/types/`, `src/services/`, hooks, reducer, domínio e testes de lógica em `src/features/*/` (fora de `components/`).
- **Ponto de integração:** `src/pages/` e `src/app/`. Um dono por vez, combinado a cada fatia. Antes de criar arquivos, Claude Code inspeciona o repositório (`FoundationPage`, tokens e componentes existentes) e não reescreve infraestrutura de estado ou HTTP.

**Fatia 1 · Design System essencial (Claude Code), pronto quando:**
- Tokens da baseline importados sem alteração de valores; P1 aplicada; tokens da seção 3 expostos ao Tailwind.
- Três famílias carregadas só nos pesos listados; escala da seção 2 disponível como utilitários.
- `Button`, `TechValue`, `RuleBadge`, `EventStatusBadge` e `StatePanel` implementados com todos os estados da seção 5, nos dois temas.
- Página de verificação interna (substituindo ou estendendo `FoundationPage`) mostrando os componentes nos dois temas.
- Teclado: todos alcançáveis por Tab, anel visível com offset 2 px. Testes RTL de nome acessível e estados.
- `prefers-reduced-motion` respeitado.

**Fatia 2 · App Shell, pronto quando:**

- Sidebar S3 com os 5 itens, estados da baseline, recolhida e drawer móvel; `aria-current` no ativo.
- `RunHeader` com estados de execução, recebendo dados por props (Codex conecta).
- `ApiStatus` consulta `/api/health` ao carregar e sob demanda: **primeira verificação de CORS no navegador** (origem do Vite, leitura de `X-Request-ID`).
- Troca de visão preserva estado; nenhuma dependência nova.

**Fatia 3 · Primeira fatia funcional (Claude Code visual + Codex integração):** amostra 01 → Executar → Resultado → Alertas → detalhe → evidências E01, E02, E04, E05, E07 → "Ver no lote". Verificar no navegador também 05 (sem alertas) e 06 (422 com eventos e parâmetro).

## 11. Referência da Etapa 02.1

Usada só para tipografia, hierarquia, densidade e experimentação de componentes. Prevalecem o manual v1.0 (marca), a baseline v0.1 (cor), o contrato da API (dados) e as decisões aprovadas em 15/12.

**Incorporado:** escala de papéis na densidade Padrão; geometria Padrão (controle 36, linha 36, cabeçalho 32, padding 16, gap 14); tipografia da navegação (item 400/ativo 600, grupo 11 px caixa alta, contador `tnum`, tooltip 500); foco em `outline` 2 px com offset 2 px; ligaduras da mono desligadas; identificadores em mono; tamanhos da logo na sidebar (30 e 24 px); arquivos variáveis locais sem CDN; correção do padrão de tabela responsiva.

**Não incorporado (fora do contrato ou do escopo):** severidade ("Crítico"), ID de alerta (`ALR-0192`), identificadores de regra no formato `auth.impossible_travel`, fontes (VPN, IdP, MFA), geolocalização, resultados "Bloqueado" e "Desafio MFA", coluna Risco, nome de exibição, status de alerta (abertos, em investigação, responsável, atribuir), editor e publicação de regras, ativar regra, notificação, simulação, busca global, período "Últimas 24 h", exportar CSV, consultas salvas, grafo do Observatório, perfil, Configurações, itens "em breve" e as fontes não escolhidas (Inter, Source Sans 3, IBM Plex Mono, Source Code Pro).

**Ainda não verificado (vem da 02.1):** leitores de tela, zoom real do navegador, renderização no Windows e contraste remedido por tamanho de texto. Entram na revisão da fatia 7.
