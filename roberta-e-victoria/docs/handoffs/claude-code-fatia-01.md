# Handoff · Claude Code · Fatia 1 · Design System essencial e App Shell

15/12/2026 · Fonte: [`docs/design-system/ds-essencial-v0.2.md`](../design-system/ds-essencial-v0.2.md) (aprovada). Em caso de dúvida, prevalecem: contrato da API e código existente → decisões aprovadas → este handoff.

Escopo: **1a** fundação visual e componentes-base · **1b** App Shell com navegação interna. Entregar 1a primeiro, num PR próprio. Esta fatia não integra a API; a primeira fatia funcional (amostra 01 → evidências) vem depois, com o Codex.

---

## 0. Antes de escrever código

1. Ler `frontend/`: `index.html`, `src/main.tsx`, `src/app/`, `src/pages/` (`FoundationPage`), CSS global, `components.json` (shadcn), `src/components/ui/` existentes, `vite.config`, configuração de testes. Registrar no PR o que já existia e foi reaproveitado.
2. **Não alterar:** `src/types/`, `src/services/`, reducer, hooks e testes de lógica em `src/features/*/` (área do Codex), nem nada fora de `frontend/`.
3. **Não adicionar dependências npm** sem aprovação. Componentes shadcn copiados pelo CLI e suas dependências Radix já previstas no ADR-FE-02 são permitidos; listar no PR cada componente adicionado.
4. Branch: `interface-design-system` (1a) e `interface-app-shell` (1b), em `git worktree` separado do Codex. Commits em português com prefixo convencional (ex.: `feat: adiciona tokens e papéis tipográficos`).

## 1. Recursos necessários

| Recurso | Origem | Destino | Status |
|---|---|---|---|
| Tokens de cor | `04-design-system--nightwatch-colors-v0.1.css` | `src/styles/tokens/nightwatch-colors-v0.1.css` (arquivo versionado, intocado; sem cópia) | Já no repositório |
| Ponte shadcn | `04-design-system--nightwatch-shadcn-v0.1.css` | `src/styles/tokens/nightwatch-shadcn-v0.1.css` (arquivo versionado, intocado; sem cópia) | Já no repositório |
| Space Grotesk | `@fontsource-variable/space-grotesk` 5.3.x · `space-grotesk-latin-wght-normal.woff2` + licença | `src/assets/fonts/space-grotesk/` | Obter com `npm pack` (sem instalar) |
| IBM Plex Sans | `@fontsource-variable/ibm-plex-sans` 5.3.x · `ibm-plex-sans-latin-wght-normal.woff2` + licença | `src/assets/fonts/ibm-plex-sans/` | Idem |
| JetBrains Mono | `@fontsource-variable/jetbrains-mono` 5.3.x · `jetbrains-mono-latin-wght-normal.woff2` + licença | `src/assets/fonts/jetbrains-mono/` | Idem |
| Assinatura horizontal compacta (escura) e símbolo essencial (escuro) | `NightWatch-marca-oficial.zip` (manual v1.0) | `src/assets/brand/` | **Victória entrega** (bloqueia só a logo em 1b) |
| Estrela avulsa `currentColor` | `NightWatch-universo-visual.zip/03-estrelas` | `src/assets/brand/` | **Victória entrega** (bloqueia só o marcador) |

Fontes: arquivos e licenças **sem modificação** (nada de subconjunto ou renomeação de arquivo; o nome "Plex" é reservado para versões modificadas). Sem CDN. Enquanto os SVG da marca não chegarem: componente `BrandMark` com slot vazio de dimensões corretas e `aria-label="NightWatch"`. **Nunca** recriar a logo nem digitar o lettering. Para o marcador, usar a estrela oficial; não desenhar substituto.

## 2. Tokens e camada CSS

Ordem de importação em `src/styles/index.css`:

```
@import "tailwindcss";
@import "./fonts.css";
@import "./tokens/nightwatch-colors-v0.1.css";   /* baseline v0.1, intocada */
@import "./tokens/nightwatch-shadcn-v0.1.css";   /* ponte, intocada; vem depois */
@import "./tokens.css";              /* deste handoff */
@custom-variant dark (&:where(.dark, .dark *));
```

**`tokens.css` contém:**

a) **P1** (única alteração de cor aprovada):
```
.dark { --focus: #9475E5; --ring: oklch(0.642 0.164 294); }
```

b) **Tokens novos:**
```
:root {
  --radius-sm: 0.25rem;  --radius: 0.375rem;  --radius-lg: 0.625rem;
  --shadow-overlay: 0 8px 24px rgb(19 27 64 / .12), 0 1px 2px rgb(19 27 64 / .08);
  --sidebar-w: 228px; --sidebar-w-collapsed: 64px; --header-h: 56px;
  --dur-fast: 120ms; --dur-base: 200ms; --dur-view: 240ms; --dur-highlight: 600ms; --dur-theme: 550ms;
  --ease-out-std: cubic-bezier(.2,0,0,1);
}
.dark { --shadow-overlay: 0 8px 24px rgb(4 7 24 / .5); }
```

c) **Mapeamento para o Tailwind (`@theme inline`)**: mapear só o que o MVP usa. Tokens dormentes ficam de fora de propósito.
- shadcn padrão: `background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `border`, `input`, `ring`, `sidebar-*`.
- NightWatch: `sunken`, `surface`, `raised`, `inset`, `fg` (`--text`), `fg-2` (`--text-2`), `fg-3` (`--text-3`), `border-strong`, `accent-hover`, `accent-text`, `accent-soft`, `on-accent`, `focus`, `warm`, `warm-soft`, `warm-text`, `ok`, `ok-bg`, `warn`, `warn-bg`, `err`, `err-bg`, `cat-user`, `cat-user-bg`, `cat-ip`, `cat-ip-bg` e os 19 `nav-*`.
- Fontes: `--font-display` (Space Grotesk), `--font-sans` (IBM Plex Sans), `--font-mono` (JetBrains Mono).
- Raios: `--radius-sm`, `--radius-md` (= `--radius`), `--radius-lg`.

d) **Regra de nomes (colisão `--accent`)**: ação principal = `bg-primary`/`text-primary-foreground`; seleção suave = `bg-accent` (shadcn, igual a `--accent-soft`). **Nunca** `var(--accent)` da baseline em componente. Não usar HEX em componentes.

## 3. Tipografia

`fonts.css`: três `@font-face` com nomes próprios (`"NW Space Grotesk"`, `"NW IBM Plex Sans"`, `"NW JetBrains Mono"`), `font-weight` com a faixa do arquivo variável, `font-style: normal`, `font-display: swap`. Pilhas: `"NW Space Grotesk", ui-sans-serif, system-ui, sans-serif` · `"NW IBM Plex Sans", ui-sans-serif, system-ui, sans-serif` · `"NW JetBrains Mono", ui-monospace, monospace`.

`body`: `font-sans`, papel `body`, cor `--text`, fundo `--bg`.

Um `@utility type-{papel}` por papel (família, tamanho, altura de linha, peso, tracking e recursos). Tamanho em `rem`, altura de linha sem unidade:

| Utilitário | Família | rem / altura | Peso | Tracking | Recursos |
|---|---|---|---|---|---|
| `type-page-title` | display | 1.5 / 1.3333 | 500 | −0.015em | |
| `type-section-title` | display | 1.125 / 1.4444 | 500 | −0.01em | |
| `type-card-title` | display | 0.9375 / 1.4667 | 500 | −0.005em | |
| `type-metric` | display | 1.75 / 1.2143 | 500 | −0.02em | `tabular-nums` |
| `type-body` | sans | 0.875 / 1.4286 | 400 | 0 | |
| `type-body-secondary` | sans | 0.8125 / 1.3846 | 400 | 0 | |
| `type-label` | sans | 0.8125 / 1.3846 | 500 | 0 | |
| `type-button` | sans | 0.875 / 1.4286 | 500 | 0 | |
| `type-nav` | sans | 0.875 / 1.4286 | 400 (ativo 600) | 0 | |
| `type-nav-group` | sans | 0.6875 / 1.4545 | 600 | 0.06em | `uppercase` |
| `type-badge` | sans | 0.75 / 1.3333 | 600 | 0.01em | `tabular-nums` |
| `type-th` | sans | 0.75 / 1.3333 | 600 | 0.01em | |
| `type-td` | sans | 0.8125 / 1.5385 | 400 | 0 | `tabular-nums` |
| `type-helper` | sans | 0.75 / 1.3333 | 400 | 0 | |
| `type-tooltip` | sans | 0.75 / 1.3333 | 500 | 0 | |
| `type-code` | mono | 0.8125 / 1.5385 | 400 | 0 | sem ligaduras |
| `type-log` | mono | 0.78125 / 1.6 | 400 | 0 | sem ligaduras |

Sem ligaduras = `font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0;`, aplicado também ao `font-mono` global.

Regras: títulos de visão são `<h1>` com `type-page-title`; nada abaixo de 12 px; sem itálico; todo IP, conta, ID de evento, timestamp e parâmetro em `type-code`, inclusive em células e chips; o `message` da API em `type-body`.

## 4. Temas claro e escuro

- Classe `.dark` em `<html>`. Script inline mínimo em `index.html`, antes do bundle, que aplica a classe sem piscar: lê `localStorage["nightwatch-theme"]` (`"light"`/`"dark"`, leitura em `try/catch`); se ausente, usa `matchMedia("(prefers-color-scheme: dark)")`.
- Sem escolha manual salva, acompanhar mudanças do sistema (`change` do `matchMedia`). Com escolha salva, ela prevalece.
- `ThemeToggle`: controle segmentado "Claro" / "Escuro" (`role="radiogroup"`, dois `role="radio"`, setas alternam). Ao escolher, grava só `"light"`/`"dark"`. Nenhuma outra chave em armazenamento do navegador.
- Transição de tema: durante a troca, adicionar por `--dur-theme` uma classe que transiciona `background-color`, `color` e `border-color` no conteúdo. A sidebar não muda de cor. Sem transição na primeira carga e com movimento reduzido.
- Todo componente verificado nos dois temas. Só os pares de cor já medidos na baseline e na v0.2; qualquer par novo exige medição registrada no PR.

## 5. Foco, estados e motion (comum a tudo)

- Foco de conteúdo: `:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }`. Foco na sidebar: igual, com `var(--nav-focus)`. Proibido `outline: none` sem substituto e proibido offset 0 sobre fundo `primary`. Em linhas de lista/tabela, `outline-offset: -2px`.
- Estados:

| Estado | Regra |
|---|---|
| Hover | neutros `bg-raised`; principal `bg-accent-hover` |
| Pressed | igual ao hover, sem deslocamento |
| Selecionado | `bg-accent` + barra 2 px `primary` à esquerda + `aria-selected`/`aria-current` |
| Desabilitado | `text-fg-3`, borda `border`, `cursor-not-allowed`, `disabled` |
| Carregando | rótulo troca (prop), `aria-busy="true"`, largura mantida, ação bloqueada |
| Inválido | borda `err`, ícone `CircleAlert`, mensagem `type-helper` em `err` ligada por `aria-describedby`, `aria-invalid` |

- Motion: hover e cores em `--dur-fast`; entrada e saída de painéis em `--dur-base` (opacidade + 4 px); troca de visão em `--dur-view` (só opacidade). Use Motion só onde houver entrada ou saída; transições de cor em CSS. Com `prefers-reduced-motion: reduce`: sem deslocamento, sem transição de tema e sem animação de destaque. Nenhuma animação atrasa a disponibilidade de um controle. Sem contagem animada de números.
- Ícones: Lucide, `strokeWidth={1.75}`, 16 px (inline) ou 20 px (navegação e estados vazios); decorativos com `aria-hidden`; botão só com ícone exige `aria-label` e tooltip.

## 6. Componentes · fatia 1a

Local: primitivos em `src/components/ui/` (shadcn ajustado aos tokens), composições em `src/components/shared/`. Cada um com testes RTL ao lado.

**`Button`** (shadcn `button` estendido)
- Props: `variant: "primary" | "secondary" | "ghost" | "danger-outline"`, `size: "sm" | "md" | "lg"` (32/36/40 px; padding horizontal 12/14/16; gap 8), `loading?: boolean`, `loadingLabel?: string`, ícone opcional à esquerda (16 px).
- `primary`: `bg-primary text-primary-foreground`, hover `bg-accent-hover`. `secondary`: `bg-surface border border-border-strong text-fg`, hover `bg-raised`. `ghost`: transparente, hover `bg-raised`. `danger-outline` (Cancelar): borda e texto `err`, hover `bg-err-bg`.
- Raio `radius-md`, papel `type-button`.

**`TechValue`**
- Props: `value: string`, `kind: "ip" | "username" | "event-id" | "timestamp" | "param"`, `context: "table" | "detail"`, `copyable?: boolean` (padrão `true` em `detail`), `suffix?: string` (ex.: `"UTC"`, em `type-helper` `text-fg-2`).
- `detail`: valor inteiro, `overflow-wrap: anywhere`.
- `table`: valor inteiro até 32 caracteres. Acima disso, mostra os 16 primeiros + `…` + os 12 últimos (o trecho visível com `aria-hidden`, o valor completo em `sr-only`), mais um botão de ícone `Copy` sempre focável. O tooltip do botão mostra o valor completo em `type-code`, ao passar o mouse **e** ao focar. Clique, Enter ou Espaço copiam.
- Cópia com `navigator.clipboard.writeText`; resultado anunciado numa região `aria-live="polite"` ("Valor copiado" / "Não foi possível copiar"). Na falha, o tooltip mantém o valor selecionável.
- Nome acessível do botão: `Copiar {rótulo do tipo} {valor}` (rótulos: "IP", "conta", "ID do evento", "horário", "parâmetro").
- Não formata datas: recebe a string pronta. As funções de formatação UTC e de fuso ficam em `src/lib/time.ts`, a cargo do Codex na fatia seguinte.

**`RuleBadge`**
- Props: `ruleId: "AUTH-001" | "AUTH-002" | "AUTH-003"` (importar `RuleId` de `src/types`, só leitura), `showName?: boolean`.
- Visual neutro igual para as três regras: `bg-inset`, borda `border`, texto `fg`, `type-badge`, raio `radius-sm`, altura 22 px, padding 2 × 8, ícone 14 px (`Layers` / `KeyRound` / `Clock`).
- Texto: ID (`type-code` no ID) e, com `showName`, "Possível força bruta" / "Sucesso após falhas" / "Login fora do horário".
- Não é focável. Proibido cor por regra e qualquer token `--sev-*`.

**`EventStatusBadge`**
- Props: `status: "success" | "failure"`.
- Visual: "Sucesso" com `CircleCheck`, `text-ok bg-ok-bg`; "Falha" com `CircleX`, `text-err bg-err-bg`. Texto sempre visível, `type-badge`, raio `radius-sm`.

**`StatePanel`**
- Props: `variant: "empty" | "no-alerts" | "import-error" | "validation-error" | "communication-error" | "unexpected-error" | "cancelled"`, `title`, `description`, `actions?: ReactNode`, `details?: { index: number | null; event_id: string | null; field: string | null; message: string }[]`, `requestId?: string`, `headingLevel?: 2 | 3`.
- Ícone 20 px por variante: `empty` usa o ícone da visão; `no-alerts` `CircleCheck` neutro; erros `CircleAlert` em `err`; `cancelled` `Square`.
- Variantes de erro com `role="alert"`; as demais com `role="status"`.
- `details` em lista: com `index`, "Posição {index + 1} · {event_id ou "sem ID"} · {field}: {message}" (ID e campo em `type-code`); com `index` nulo, "{field ou "Corpo da requisição"}: {message}".
- `requestId`: `TechValue kind="param"` com o rótulo "ID da requisição".
- Copy de `no-alerts` nunca sugere monitoramento contínuo.

**Página de verificação** (substitui ou estende `FoundationPage`, só em desenvolvimento): todos os componentes, variantes e estados, lado a lado nos dois temas, com o `ThemeToggle`, e dados sintéticos das amostras oficiais (ex.: `192.0.2.45`, `E01`, `usuario1`, `2001:db8:85a3::8a2e:370:7334`). Marcar visualmente como "Dados demonstrativos".

## 7. App Shell · fatia 1b

> Atualizado em 16/12/2026: a estrutura final está no DS Essencial, seção 8 (cabeçalho global de 68 px com marca, recolher, API e tema; sidebar de 228/64 px só com navegação; RunHeader de 56 px dentro do conteúdo; drawer abaixo do cabeçalho). Onde esta seção diverge, vale a seção 8 do DS Essencial.

**Estrutura** (`src/layouts/AppShell.tsx`):
- Link "Pular para o conteúdo" (primeiro foco) → `AppHeader` (`<header>`, banner, 68 px, largura total) → `SidebarNav` (`<nav aria-label="Navegação principal">`) → coluna com `<main id="conteudo" tabindex="-1">`, que contém o `RunHeader` (sticky, 56 px, `--header-h`) e a visão.
- Página única: `AppShell` recebe `activeView`, `onViewChange` e `children`. Sem router.
- Visões: `"batch" | "result" | "alerts" | "events" | "validation"`, com os títulos "Lote", "Resultado", "Alertas e evidências", "Eventos" e "Validação de cenário".
- Trocar de visão não desmonta estado da execução (o estado fica acima do shell). Ao trocar, o foco vai para o `<h1>` da visão.

**Sidebar expandida (228 px):**
- Sem topo: a marca e o botão `PanelLeftClose` "Recolher navegação" (`aria-expanded`, `aria-controls`) estão no cabeçalho global. Na região inferior, composição decorativa do universo visual (órbitas), quando sobra espaço.
- Grupos com rótulo `type-nav-group` `text-nav-text-2` e divisor `nav-divider`: **Análise** (Lote `FileJson`, Resultado `Gauge`) · **Investigação** (Alertas e evidências `Telescope`, Eventos `Rows3`) · **Verificação** (Validação de cenário `ClipboardCheck`).
- Item: `<button>`, altura 36, raio `radius-md`, padding 0 10, gap 10, ícone 20, `type-nav`.
  - Padrão: `text-nav-text`, ícone `nav-icon`.
  - Hover: `bg-nav-hover-bg text-nav-hover-text`.
  - Ativo: `bg-nav-active-bg text-nav-active-text`, peso 600, `aria-current="page"`, estrela oficial `nav-marker` de 10 px à direita do rótulo (`aria-hidden`).
  - Foco: `outline` `nav-focus` com offset 2 px.
- Contador opcional (`count?: number`) em `nav-badge-bg`/`nav-badge-text`, `type-badge`, com rótulo acessível ("3 alertas").
- Status de validação opcional como texto ("Aprovada"/"Divergente"), nunca só cor.
- Sem rodapé: `ApiStatus` e `ThemeToggle` ficam no cabeçalho global.
- **Sem** perfil, configurações, busca ou "em breve".
- No escuro: borda direita `nav-edge` + `--nav-shadow`. No claro: borda `nav-edge`.

**Sidebar recolhida (64 px):**
- Sem topo: a assinatura permanece no cabeçalho global, com o botão `PanelLeftOpen` "Expandir navegação".
- Itens só com ícone (alvo 40 × 40), rótulo em tooltip (`nav-tooltip-bg`/`nav-tooltip-text`, `type-tooltip`) exibido no hover **e** no foco. Nome acessível = rótulo.
- Ativo: estrela no canto superior direito do ícone. Contador vira ponto com o número no nome acessível.
- Rótulos de grupo ocultos; divisores mantidos.
- Sem rodapé nem universo visual. `ApiStatus` e `ThemeToggle` ficam no cabeçalho (botões de ícone quando ele é estreito).

**Larguras:**
- `< 768`: sidebar fora da tela; o cabeçalho global tem o botão `Menu` "Abrir navegação" (vira ✕ "Fechar navegação") que abre o drawer à esquerda, abaixo do cabeçalho, com a sidebar expandida. Fecha ao escolher item, com Esc, ✕ ou toque no fundo, devolvendo o foco ao botão.
- `768–1279`: recolhida por padrão, expansível (empurra o conteúdo).
- `≥ 1280`: expandida por padrão.
- O estado recolhido é só da sessão; nada em armazenamento.
- A página nunca rola na horizontal.

**`RunHeader`** (só apresentação; o Codex conecta):
- Props: `viewTitle`, `runState: "idle" | "ready" | "running" | "done" | "error" | "cancelled"`, `run?: { number: number; sourceLabel: string; eventCount: number; finishedAtLabel: string }`, `draftChanged: boolean`, `canRun: boolean`, `onRun`, `onCancel` (o botão de menu migrou para o cabeçalho global).
- Esquerda: `<h1 class="type-page-title">` com `viewTitle`.
- Centro (`type-body-secondary`, `text-fg-2`): "Execução #{number} · {sourceLabel} · {eventCount} eventos · {finishedAtLabel}", mais um chip de estado com texto: Rascunho / Pronto para análise / Analisando… / Concluída / Erro / Cancelada.
- Com `draftChanged`: aviso `text-warn` com `CircleAlert` ("O lote ou os parâmetros mudaram desde a execução #{number}").
- Direita: `Button primary lg` "Executar análise" (`Play`); com `running`, vira `Button danger-outline lg` "Cancelar" (`Square`). Sob o header, barra indeterminada de 2 px (`bg-primary`) com texto visível "Analisando…"; com movimento reduzido, só o texto.
- Região `aria-live="polite"` anuncia mudanças de `runState`.
- Fundo: `--band` só atrás do header.

**`ApiStatus`** (apresentação):
- Props: `status: "checking" | "online" | "offline"`, `version?`, `onRetry`, `compact?` (botão de ícone com painel), `tone?`.
- Visual: "Verificando API…", "API conectada · v{version}" (`Wifi`, `ok`), "API indisponível" (`WifiOff`, `err`, botão "Tentar novamente").
- O hook de saúde (`GET /api/health`) é do Codex. Na página de verificação, usar props estáticas.

**Conteúdo inicial das visões** (`StatePanel variant="empty"`, até o Codex conectar):

| Visão | Título | Descrição |
|---|---|---|
| Lote | Nenhum lote carregado | Escolha uma amostra oficial para começar a análise. |
| Resultado | Nenhuma análise executada | Carregue um lote e execute a análise para ver métricas e alertas. |
| Alertas e evidências | Nenhuma análise executada | Os alertas e as evidências aparecem após a execução. |
| Eventos | Nenhuma análise executada | A tabela mostra o lote enviado na última análise. |
| Validação de cenário | Sem validação de cenário | Esta execução não informou alvos esperados para nenhuma regra. |

## 8. Limites de responsabilidade

| Área | Claude Code | Codex |
|---|---|---|
| `src/styles/`, `src/assets/`, `index.html` (script de tema) | Dono | Não altera |
| `src/components/ui/`, `src/components/shared/`, `src/layouts/` | Dono | Consome por props |
| `src/features/*/components/` | Dono (apresentação pura, sem fetch nem reducer) | Consome |
| `src/features/*/` fora de `components/`, `src/services/`, `src/types/`, `src/lib/time.ts` | Só leitura (pode importar tipos) | Dono |
| `src/pages/`, `src/app/` | Dono **nesta fatia** (montar `AppShell` com props estáticas e a página de verificação) | Dono a partir da fatia funcional, após o merge desta |
| Testes | De componentes e layout (RTL) | De lógica, estado e integração |

Sem edição concorrente: merge de 1a e 1b antes de o Codex assumir `src/pages/`. Mudanças em props de componentes depois do merge passam por PR do Claude Code, com aviso ao Codex.

## 9. Critérios de aceite

**1a · Fundação e componentes**
- [ ] Arquivos de cor da baseline e da ponte copiados byte a byte; só P1 e os tokens da seção 2 adicionados em `tokens.css`.
- [ ] Nenhum HEX ou `var(--accent)` da baseline em componentes; tokens dormentes sem mapeamento no Tailwind.
- [ ] Três fontes locais carregadas (verificar `document.fonts` e a aba Rede: nenhum pedido externo); licenças no repositório; arquivos idênticos aos do pacote.
- [ ] Os 17 utilitários `type-*` disponíveis; mono sem ligaduras (`->`, `>=`, `!=`, `&&` aparecem como digitados).
- [ ] `Button`, `TechValue`, `RuleBadge`, `EventStatusBadge` e `StatePanel` com todas as variantes e estados da seção 5, nos dois temas, na página de verificação.
- [ ] `TechValue` em tabela: o IPv6 de exemplo trunca no meio, o valor completo aparece no tooltip ao focar o botão e é copiado por teclado; o leitor de tela recebe o valor completo e o anúncio da cópia.
- [ ] Tema: primeira visita segue o sistema; escolha manual persiste após recarregar; nenhuma outra chave em `localStorage`/`sessionStorage`; sem piscar o tema errado na carga.
- [ ] Teclado: tudo alcançável por Tab, anel visível com offset 2 px em ambos os temas, inclusive sobre o botão principal.
- [ ] Movimento reduzido: sem deslocamentos nem transição de tema.
- [ ] Testes RTL: nomes acessíveis, `role` dos `StatePanel`, `aria-busy` no loading, texto dos badges, cópia do `TechValue` (clipboard simulado). Suíte existente (68) continua verde; `tsc`, lint e build sem erros.

**1b · App Shell**
- [ ] Cinco itens, três grupos, sem perfil, configurações ou "em breve"; `aria-current` no ativo; estrela oficial no ativo (expandida e recolhida) ou slot pendente, se o SVG não tiver chegado.
- [ ] Expandida 228 px, recolhida 64 px, drawer abaixo de 768 px; tooltips da recolhida no hover e no foco; Esc fecha o drawer e devolve o foco.
- [ ] Troca de visão por clique e teclado, com o foco no `<h1>` da visão; estado preservado ao alternar (verificar com um estado fictício na página).
- [ ] `RunHeader` exibe os seis `runState` e o aviso de rascunho alterado, alimentado por props na página de verificação; Executar ↔ Cancelar sem mudar a largura do layout.
- [ ] `ApiStatus` com os três estados via props.
- [ ] Larguras de 320, 768, 1024, 1280 e 1440 px sem rolagem horizontal da página; zoom de 200% sem conteúdo cortado.
- [ ] Logo só a partir dos SVG oficiais, nos tamanhos de 30 e 24 px (ou slot vazio sinalizado no PR).
- [ ] Nenhuma dependência nova além dos componentes shadcn listados no PR.

**Fora desta fatia:** chamadas HTTP, reducer, formatação de datas, conteúdo real das visões, `EventsTable`, Observatório.

## 10. Próximo passo (preparação para o Codex)

Com 1a e 1b integradas, a fatia funcional conecta `AnalysisPage` ao reducer existente: amostra 01 → Executar → Resultado → Alertas → detalhe → evidências E01, E02, E04, E05 e E07. A verificação de CORS no navegador (origem do Vite, `GET /api/health`, leitura de `X-Request-ID`) é o primeiro item dessa fatia.
