# NightWatch · Color Foundations · Baseline cromática v0.1

Versão 0.1.0 · 15 de dezembro de 2026 · Etapa 01.2 do laboratório do Design System

Este documento descreve a baseline cromática v0.1 do Design System do NightWatch. É a referência de trabalho para as próximas etapas e pode receber refinamentos. Ele é autossuficiente: não depende do histórico das conversas nem dos artefatos do laboratório.

## 1. Resumo

| Item | Baseline v0.1 |
| --- | --- |
| Tema claro | NO-C2 · Moldura noturna |
| Tema escuro | NO-E1 · Noite profunda |
| Sidebar | S3 · Orbital unificada, fundo `#131B40` nos dois temas |
| Separação no escuro | Borda `#42477D` + sombra (`1px 0 0 rgba(184,172,232,.18), 10px 0 28px rgba(4,7,24,.45)`) |
| Marcador do item ativo | Estrela de quatro pontas `#EDBBA9`, na sidebar expandida e na recolhida |
| Ação principal | `#2D377B` (claro) · `#B8ACE8` com texto `#131B40` (escuro) |
| Tokens de navegação | 19 tokens `--nav-*` independentes do conteúdo |
| Repertório | Noite Orbital, Luz Estelar e Crepúsculo Frio preservadas como primitivos |
| Fora do escopo | Logo (placeholder) e tipografia (provisória: Space Grotesk, Inter, JetBrains Mono) |


**Contraste (WCAG 2.2 AA).** Conteúdo: 25 de 26 verificações passam no claro e 25 de 26 no escuro. Navegação S3: 14 de 14 no claro e 14 de 14 no escuro. As únicas falhas são as arestas do Observatório (seção 7, proposta P4).

**Legenda de status.** *Validado v0.1*: decisão da baseline. *Proposta*: em uso ou registrada, sujeita à validação específica. *Em aberto*: sem decisão.

## 2. Princípios

- A estrutura é fria (Noite Orbital); a luz é quente e pontual (pêssego da Luz Estelar).
- A navegação é a moldura comum dos dois temas: não muda quando o tema muda, exceto pela separação no escuro.
- Funções equivalentes, não cores idênticas: a ação principal inverte a luminosidade entre os temas, mantendo a mesma família.
- Cores de segurança (severidade, feedback, resultados, execução, categorias) são independentes da marca. Forma e rótulo sempre acompanham a cor.
- Componentes apontam só para tokens semânticos; tokens semânticos apontam para primitivos ou para valores derivados em OKLCH.
- Nenhum preto ou branco puros nas superfícies; gradientes só na faixa de cabeçalho e em fundos de marca.

## 3. Arquitetura de tokens

Três camadas de tokens, mais a camada de aplicação em componentes:

1. **Primitive tokens** (`--color-{escala}-{passo}`): sete escalas OKLCH de 11 passos, do 50 ao 950. Não carregam significado.
2. **Semantic tokens** (`--bg`, `--text`, `--accent`, `--sev-crit`…): papéis por tema. Mudam entre `:root` (claro) e `.dark` (escuro).
3. **Navigation tokens** (`--nav-*`): papéis da sidebar, independentes dos semânticos de conteúdo.
4. **Component tokens** (`button.primary.bg` → `--accent`…): aplicações; apontam sempre para semânticos ou de navegação.

Exemplo: `color.night.800` (`#2D377B`) → `--accent` (claro) → `button.primary.bg`.

## 4. Primitivos · repertório das três famílias

Valores marcados com ★ são os originais do documento de identidade. Passos marcados com ● são usados diretamente pela baseline. Os demais passos foram derivados em OKLCH e são suposições de escala.

### Noite · azul · `color.night` · Noite Orbital

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#F4F6FF` | `0.974 0.012 276` |  |  |
| 100 | `#E9ECF8` | `0.944 0.016 275` |  |  |
| 200 | `#D8DDF0` | `0.899 0.027 274` |  |  |
| 300 | `#C0C9E9` | `0.839 0.046 273` |  |  |
| 400 | `#A1AFDE` | `0.760 0.069 272` |  |  |
| 500 | `#8192CF` | `0.671 0.093 272` |  |  |
| 600 | `#6375BC` | `0.580 0.111 272` |  |  |
| 700 | `#494FA1` | `0.466 0.131 277` | ★ Índigo | ● |
| 800 | `#2D377B` | `0.369 0.115 273` | ★ Azul sideral | ● |
| 900 | `#1C2468` | `0.301 0.118 272` |  |  |
| 950 | `#131B40` | `0.239 0.071 271` | ★ Azul-noite | ● |


### Noite · violeta · `color.violet` · Noite Orbital

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#F7F5FF` | `0.975 0.013 295` |  |  |
| 100 | `#EDEAFF` | `0.946 0.028 292` |  |  |
| 200 | `#DED8FF` | `0.899 0.053 292` |  |  |
| 300 | `#CBC1FF` | `0.840 0.086 292` |  |  |
| 400 | `#B8ACE8` | `0.776 0.085 293` | ★ Lavanda | ● |
| 500 | `#9475E5` | `0.642 0.164 294` | ★ Violeta | ● |
| 600 | `#7B5CF0` | `0.587 0.212 288` | ★ Violeta vivo | ● |
| 700 | `#643FB9` | `0.480 0.182 292` |  |  |
| 800 | `#4B2B90` | `0.391 0.157 292` |  |  |
| 900 | `#321A65` | `0.300 0.124 292` |  |  |
| 950 | `#200F44` | `0.230 0.094 292` |  |  |


### Prata (neutro frio) · `color.silver` · Noite Orbital · Crepúsculo Frio

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#F3F4F7` | `0.967 0.004 271` | ★ Branco lunar | ● |
| 100 | `#EAEDF3` | `0.946 0.009 265` |  |  |
| 200 | `#D7DCE6` | `0.894 0.015 264` | ★ Prata lunar | ● |
| 300 | `#C7CBD2` | `0.841 0.011 262` |  |  |
| 400 | `#ADB1BA` | `0.760 0.014 267` |  |  |
| 500 | `#91959F` | `0.670 0.015 268` |  |  |
| 600 | `#767A84` | `0.579 0.016 268` |  |  |
| 700 | `#5A5E66` | `0.481 0.014 264` |  |  |
| 800 | `#42454C` | `0.390 0.012 267` |  |  |
| 900 | `#2B2E33` | `0.300 0.010 261` |  |  |
| 950 | `#1B1D21` | `0.230 0.008 264` |  |  |


### Estelar · pêssego · `color.peach` · Luz Estelar

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#FFF4F0` | `0.975 0.013 41` |  |  |
| 100 | `#FFE7DD` | `0.945 0.030 44` |  |  |
| 200 | `#FFD3C0` | `0.900 0.056 45` |  |  |
| 300 | `#EDBBA9` | `0.832 0.063 41` | ★ Pêssego lunar | ● |
| 400 | `#DEA186` | `0.761 0.082 45` |  |  |
| 500 | `#CA937B` | `0.710 0.075 45` | ★ Aurora |  |
| 600 | `#A16B53` | `0.579 0.078 45` |  |  |
| 700 | `#7D523E` | `0.481 0.066 46` |  |  |
| 800 | `#5C3C2E` | `0.390 0.051 44` |  |  |
| 900 | `#3C2820` | `0.299 0.033 43` |  |  |
| 950 | `#251A16` | `0.230 0.019 41` |  |  |


### Estelar · dourado · `color.gold` · Luz Estelar

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#FFF5E8` | `0.974 0.020 75` |  |  |
| 100 | `#FAEDE0` | `0.953 0.022 68` | ★ Luz refletida |  |
| 200 | `#F3D9B5` | `0.898 0.055 76` | ★ Champanhe |  |
| 300 | `#EAC38E` | `0.839 0.082 75` |  |  |
| 400 | `#D9B77E` | `0.796 0.084 80` | ★ Dourado estelar |  |
| 500 | `#B58D55` | `0.669 0.088 75` |  |  |
| 600 | `#AC7954` | `0.619 0.082 57` | ★ Bronze |  |
| 700 | `#745831` | `0.480 0.066 74` |  |  |
| 800 | `#554125` | `0.390 0.050 75` |  |  |
| 900 | `#372C1C` | `0.301 0.031 76` |  |  |
| 950 | `#211C15` | `0.230 0.015 76` |  |  |


### Crepúsculo · azul · `color.dusk` · Crepúsculo Frio

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#F5F7FC` | `0.976 0.007 269` |  |  |
| 100 | `#EBEDF2` | `0.946 0.007 269` |  | ● |
| 200 | `#DCDEE4` | `0.901 0.008 271` |  |  |
| 300 | `#C6CAD7` | `0.840 0.019 272` |  |  |
| 400 | `#AAB1C5` | `0.761 0.030 270` |  |  |
| 500 | `#8B95AF` | `0.671 0.040 269` |  |  |
| 600 | `#6F7999` | `0.580 0.051 271` |  |  |
| 700 | `#515C7E` | `0.479 0.057 270` |  |  |
| 800 | `#3E4670` | `0.407 0.071 275` | ★ Azul |  |
| 900 | `#222A42` | `0.289 0.046 269` | ★ Profundo |  |
| 950 | `#141B35` | `0.230 0.051 271` |  |  |


### Crepúsculo · violeta · `color.mauve` · Crepúsculo Frio

| Passo | HEX | OKLCH (L C H) | Original | Em uso |
| --- | --- | --- | --- | --- |
| 50 | `#F7F5FF` | `0.975 0.013 295` |  |  |
| 100 | `#EDEAFF` | `0.946 0.028 292` |  |  |
| 200 | `#DFD9FB` | `0.901 0.047 294` |  |  |
| 300 | `#B9B4D8` | `0.786 0.051 292` | ★ Lavanda |  |
| 400 | `#A79BD0` | `0.719 0.077 295` | ★ Acento |  |
| 500 | `#968DBE` | `0.669 0.072 293` |  |  |
| 600 | `#6E6590` | `0.532 0.067 294` | ★ Violeta |  |
| 700 | `#5F5681` | `0.480 0.069 293` |  |  |
| 800 | `#463F62` | `0.390 0.059 293` |  |  |
| 900 | `#2F2943` | `0.300 0.047 294` |  |  |
| 950 | `#1D1A2C` | `0.230 0.035 291` |  |  |


## 5. Tokens semânticos de conteúdo

OKLCH no formato `L C H`. A coluna de origem indica o primitivo quando o valor coincide com um passo de escala, ou “derivado”.

### Superfícies

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--bg` | Fundo da página | `#F2F4F8` | `0.967 0.006 265` | derivado | `#131B40` | `0.239 0.071 271` | color.night.950 |
| `--sunken` | Fundo rebaixado | `#EBEDF2` | `0.946 0.007 269` | color.dusk.100 | `#0C1331` | `0.200 0.060 270` | derivado |
| `--surface` | Superfície (cartões) | `#FEFEFF` | `0.997 0.001 286` | derivado | `#1B234C` | `0.274 0.076 272` | derivado |
| `--raised` | Superfície elevada / hover | `#F6F8FB` | `0.978 0.005 258` | derivado | `#232B5B` | `0.310 0.086 273` | derivado |
| `--inset` | Superfície interna (campos, cabeçalhos) | `#EEF0F5` | `0.955 0.007 269` | derivado | `#11183A` | `0.225 0.066 271` | derivado |
| `--band` | Faixa de horizonte | gradiente (ver CSS) |  | gradiente | gradiente (ver CSS) |  | gradiente |


### Texto

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--text` | Texto principal | `#131B40` | `0.239 0.071 271` | color.night.950 | `#F3F4F7` | `0.967 0.004 271` | color.silver.50 |
| `--text-2` | Texto secundário | `#4B5169` | `0.439 0.040 274` | derivado | `#C3C6DB` | `0.831 0.029 279` | derivado |
| `--text-3` | Texto terciário / rótulos | `#5F657A` | `0.509 0.034 273` | derivado | `#A9ABC7` | `0.749 0.040 282` | derivado |


### Bordas

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--border` | Borda | `#DBDEE5` | `0.900 0.010 267` | derivado | `#303967` | `0.361 0.080 273` | derivado |
| `--border-strong` | Borda forte (campos) | `#7A8093` | `0.601 0.030 272` | derivado | `#6D6FA2` | `0.561 0.079 282` | derivado |


### Ação e seleção

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--accent` | Ação principal | `#2D377B` | `0.369 0.115 273` | color.night.800 | `#B8ACE8` | `0.776 0.085 293` | color.violet.400 |
| `--accent-hover` | Ação principal · hover | `#202962` | `0.309 0.101 272` | derivado | `#D2CAF9` | `0.861 0.065 293` | derivado |
| `--on-accent` | Texto sobre ação | `#FFFFFF` | `1.000 0.000 0` | derivado | `#131B40` | `0.239 0.071 271` | color.night.950 |
| `--accent-soft` | Seleção suave | `#E8E9FF` | `0.940 0.030 284` | derivado | `#37306C` | `0.350 0.101 285` | derivado |
| `--accent-text` | Texto de ação / link | `#40438D` | `0.421 0.120 278` | derivado | `#B8ACE8` | `0.776 0.085 293` | color.violet.400 |
| `--focus` | Anel de foco | `#7B5CF0` | `0.587 0.212 288` | color.violet.600 | `#B8ACE8` | `0.776 0.085 293` | color.violet.400 |


### Acento quente

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--warm` | Quente gráfico (estrela em foco) | `#B97658` | `0.630 0.095 45` | derivado | `#EDBBA9` | `0.832 0.063 41` | color.peach.300 |
| `--warm-soft` | Quente suave | `#FDEDE0` | `0.955 0.025 62` | derivado | `#472E26` | `0.329 0.040 38` | derivado |
| `--warm-text` | Texto quente | `#8A5435` | `0.500 0.085 50` | derivado | `#EDBBA9` | `0.832 0.063 41` | color.peach.300 |


### Astronômicos

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--grid` | Retícula | `#DBDEE6` | `0.901 0.011 270` | derivado | `#232B4C` | `0.299 0.061 272` | derivado |
| `--orbit` | Linha orbital | `#BABADD` | `0.800 0.049 285` | derivado | `#514D85` | `0.450 0.090 285` | derivado |
| `--star` | Estrela secundária | `#494FA1` | `0.466 0.131 277` | color.night.700 | `#D7DCE6` | `0.894 0.015 264` | color.silver.200 |


### Dados da marca

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--d1` | Série 1 | `#2D377B` | `0.369 0.115 273` | color.night.800 | `#7B94E2` | `0.680 0.119 270` | derivado |
| `--d2` | Série 2 | `#8169DD` | `0.600 0.170 290` | derivado | `#9475E5` | `0.642 0.164 294` | color.violet.500 |
| `--d3` | Série 3 | `#B9B9E4` | `0.800 0.061 285` | derivado | `#D7DCE6` | `0.894 0.015 264` | color.silver.200 |
| `--d4` | Série 4 (quente) | `#B97658` | `0.630 0.095 45` | derivado | `#EDBBA9` | `0.832 0.063 41` | color.peach.300 |


### Observatório

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--obs-bg` | Fundo do grafo | `#131B40` | `0.239 0.071 271` | color.night.950 | `#080E2C` | `0.180 0.061 270` | derivado |
| `--obs-grid` | Retícula do grafo | `#273056` | `0.321 0.069 272` | derivado | `#1C2346` | `0.270 0.065 273` | derivado |
| `--obs-text` | Rótulos | `#C7C7E4` | `0.839 0.040 286` | derivado | `#C3C6DB` | `0.831 0.029 279` | derivado |
| `--obs-edge` | Arestas | `#5A5E90` | `0.500 0.080 280` | derivado | `#56588A` | `0.481 0.080 281` | derivado |


### Severidade de alertas · funcional, validação pendente

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--sev-crit` | Crítico | `#B42335` | `0.504 0.179 21` | derivado | `#FF8A8A` | `0.761 0.142 21` | derivado |
| `--sev-crit-bg` | Crítico · fundo | `#FBEEEF` | `0.960 0.014 12` | derivado | `#3A3457` | `0.348 0.060 291` | derivado |
| `--sev-high` | Alta | `#A54C07` | `0.521 0.136 49` | derivado | `#F59E5B` | `0.774 0.133 57` | derivado |
| `--sev-high-bg` | Alta · fundo | `#F8F0ED` | `0.961 0.010 42` | derivado | `#383653` | `0.348 0.050 287` | derivado |
| `--sev-med` | Média | `#7F6200` | `0.511 0.104 88` | derivado | `#E8C552` | `0.833 0.138 92` | derivado |
| `--sev-med-bg` | Média · fundo | `#F4F2ED` | `0.961 0.007 89` | derivado | `#343B54` | `0.357 0.045 272` | derivado |
| `--sev-low` | Baixa | `#55606E` | `0.485 0.026 255` | derivado | `#A9B4C2` | `0.766 0.024 254` | derivado |
| `--sev-low-bg` | Baixa · fundo | `#F0F1F3` | `0.958 0.003 265` | derivado | `#2D375D` | `0.347 0.068 271` | derivado |


### Feedback de operações · funcional, validação pendente

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--ok` | Sucesso | `#2D6E4E` | `0.487 0.085 159` | derivado | `#6FCF97` | `0.781 0.123 156` | derivado |
| `--ok-bg` | Sucesso · fundo | `#EEF3F1` | `0.960 0.006 170` | derivado | `#253B59` | `0.349 0.060 256` | derivado |
| `--warn` | Atenção | `#7F6200` | `0.511 0.104 88` | derivado | `#E8C552` | `0.833 0.138 92` | derivado |
| `--warn-bg` | Atenção · fundo | `#F4F2ED` | `0.961 0.007 89` | derivado | `#343B54` | `0.357 0.045 272` | derivado |
| `--err` | Erro | `#B42335` | `0.504 0.179 21` | derivado | `#FF8A8A` | `0.761 0.142 21` | derivado |
| `--err-bg` | Erro · fundo | `#FBEEEF` | `0.960 0.014 12` | derivado | `#3A3457` | `0.348 0.060 291` | derivado |


### Categorias de entidades · funcional, validação pendente

| Token | Função | Claro | OKLCH | Origem | Escuro | OKLCH | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `--cat-user` | Usuário | `#2F5FC4` | `0.510 0.167 263` | derivado | `#8DB1F7` | `0.761 0.109 263` | derivado |
| `--cat-ip` | Endereço IP | `#0B7871` | `0.517 0.088 188` | derivado | `#4FD1C5` | `0.786 0.114 187` | derivado |
| `--cat-dev` | Dispositivo | `#5B7A14` | `0.536 0.128 126` | derivado | `#B5D96E` | `0.836 0.141 125` | derivado |
| `--cat-app` | Aplicação | `#A13A84` | `0.518 0.160 340` | derivado | `#F28CCF` | `0.769 0.147 341` | derivado |
| `--ocat-user` | Usuário · Observatório | `#8DB1F7` | `0.761 0.109 263` | derivado | `#8DB1F7` | `0.761 0.109 263` | derivado |
| `--ocat-ip` | IP · Observatório | `#4FD1C5` | `0.786 0.114 187` | derivado | `#4FD1C5` | `0.786 0.114 187` | derivado |
| `--ocat-dev` | Dispositivo · Observatório | `#B5D96E` | `0.836 0.141 125` | derivado | `#B5D96E` | `0.836 0.141 125` | derivado |
| `--ocat-app` | Aplicação · Observatório | `#F28CCF` | `0.769 0.147 341` | derivado | `#F28CCF` | `0.769 0.147 341` | derivado |


Faixa de horizonte (`--band`): claro `linear-gradient(180deg, #E6E8F2 0%, rgba(230,232,242,0) 100%)`; escuro `linear-gradient(180deg, #1A2350 0%, rgba(26,35,80,0) 100%)`. Uso restrito ao topo das páginas.

## 6. Tokens de navegação · S3 Orbital unificada

| Token | Função | Claro | Escuro | Entre temas |
| --- | --- | --- | --- | --- |
| `--nav-bg` | Fundo | `#131B40` | `#131B40` | igual |
| `--nav-raised` | Fundo elevado (perfil, cabeçalho) | `#1A224B` | `#1A224B` | igual |
| `--nav-edge` | Separação nav × conteúdo | `#232C58` | `#42477D` | varia |
| `--nav-divider` | Divisor de grupos | `#232C58` | `#232C58` | igual |
| `--nav-text` | Texto padrão | `#F3F4F7` | `#F3F4F7` | igual |
| `--nav-text-2` | Rótulo de grupo / secundário | `#B8ACE8` | `#B8ACE8` | igual |
| `--nav-icon` | Ícone padrão | `#B8BBDB` | `#B8BBDB` | igual |
| `--nav-icon-active` | Ícone ativo | `#FFFFFF` | `#FFFFFF` | igual |
| `--nav-hover-bg` | Hover · fundo | `#1E2655` | `#1E2655` | igual |
| `--nav-hover-text` | Hover · texto | `#FFFFFF` | `#FFFFFF` | igual |
| `--nav-active-bg` | Ativo · fundo | `#2D377B` | `#2D377B` | igual |
| `--nav-active-text` | Ativo · texto | `#FFFFFF` | `#FFFFFF` | igual |
| `--nav-marker` | Marcador ativo (pêssego) | `#EDBBA9` | `#EDBBA9` | igual |
| `--nav-focus` | Anel de foco da navegação | `#B8ACE8` | `#B8ACE8` | igual |
| `--nav-disabled` | Desabilitado | `#747895` | `#747895` | igual |
| `--nav-badge-bg` | Contador · fundo | `#393A76` | `#393A76` | igual |
| `--nav-badge-text` | Contador · texto | `#F3F4F7` | `#F3F4F7` | igual |
| `--nav-tooltip-bg` | Tooltip (recolhida) · fundo | `#F3F4F7` | `#F3F4F7` | igual |
| `--nav-tooltip-text` | Tooltip · texto | `#131B40` | `#131B40` | igual |
| `--nav-shadow` | Sombra de separação | `none` | `1px 0 0 rgba(184,172,232,.18), 10px 0 28px rgba(4,7,24,.45)` | varia |


**Estados e regras da navegação**

- Padrão: texto `--nav-text`, ícone `--nav-icon`.
- Hover: fundo `--nav-hover-bg`, texto e ícone `--nav-hover-text`.
- Ativo: fundo `--nav-active-bg` (`#2D377B`), texto `--nav-active-text`, estrela `--nav-marker` (`#EDBBA9`) à direita do rótulo; na sidebar recolhida, a estrela fica no canto superior direito do ícone.
- Foco: anel duplo `0 0 0 2px var(--nav-bg), 0 0 0 4px var(--nav-focus)`; `--nav-focus` é `#B8ACE8`, independente do foco do conteúdo.
- Desabilitado: `--nav-disabled`, sem fundo e com o selo “em breve”. Não há requisito de contraste para controles desabilitados.
- Agrupamento: rótulo de grupo em `--nav-text-2`, caixa alta, 10,5 px; divisor `--nav-divider` entre grupos.
- Recolhida (64 px): só ícones; o rótulo aparece em tooltip (`--nav-tooltip-bg` / `--nav-tooltip-text`).
- Rodapé: Configurações, seletor de tema Claro/Escuro e perfil sobre `--nav-raised`.
- Transição de tema: a sidebar não muda; só a separação no escuro aparece. Cores do conteúdo transitam em cerca de 550 ms, sem transição com movimento reduzido.

**Contraste da navegação**

| Verificação | Claro | Escuro | Critério |
| --- | --- | --- | --- |
| Texto padrão / fundo | 15,17:1 ✓ | 15,17:1 ✓ | 4,5:1 |
| Rótulo de grupo / fundo | 8,03:1 ✓ | 8,03:1 ✓ | 4,5:1 |
| Ícone padrão / fundo (3:1) | 8,87:1 ✓ | 8,87:1 ✓ | 3:1 |
| Hover · texto / fundo | 14,35:1 ✓ | 14,35:1 ✓ | 4,5:1 |
| Ativo · texto / fundo | 10,80:1 ✓ | 10,80:1 ✓ | 4,5:1 |
| Ativo · ícone / fundo (3:1) | 10,80:1 ✓ | 10,80:1 ✓ | 3:1 |
| Marcador pêssego / item ativo (3:1) | 6,32:1 ✓ | 6,32:1 ✓ | 3:1 |
| Marcador pêssego / fundo (3:1) | 9,76:1 ✓ | 9,76:1 ✓ | 3:1 |
| Foco / fundo (3:1) | 8,03:1 ✓ | 8,03:1 ✓ | 3:1 |
| Foco / item ativo (3:1) | 5,20:1 ✓ | 5,20:1 ✓ | 3:1 |
| Contador · texto / fundo | 9,36:1 ✓ | 9,36:1 ✓ | 4,5:1 |
| Perfil · texto / fundo elevado | 13,89:1 ✓ | 13,89:1 ✓ | 4,5:1 |
| Perfil · secundário / fundo elevado | 7,35:1 ✓ | 7,35:1 ✓ | 4,5:1 |
| Tooltip · texto / fundo | 15,17:1 ✓ | 15,17:1 ✓ | 4,5:1 |
| Desabilitado / fundo (informativo) | 3,86:1 | 3,86:1 | — |
| Separação nav × página (informativo) | 15,15:1 | 1,00:1 | — |
| Borda de separação × página (informativo) | 12,13:1 | 1,93:1 | — |


## 7. Contraste do conteúdo

| Verificação | Claro | Escuro | Critério |
| --- | --- | --- | --- |
| Texto / página | 15,15:1 ✓ | 15,17:1 ✓ | 4,5:1 |
| Texto / cartão | 16,56:1 ✓ | 13,72:1 ✓ | 4,5:1 |
| Texto secundário / cartão | 7,77:1 ✓ | 8,93:1 ✓ | 4,5:1 |
| Texto terciário / cartão | 5,74:1 ✓ | 6,71:1 ✓ | 4,5:1 |
| Texto sobre ação principal | 10,80:1 ✓ | 8,03:1 ✓ | 4,5:1 |
| Texto sobre ação · hover | 13,51:1 ✓ | 10,77:1 ✓ | 4,5:1 |
| Texto de ação / cartão | 8,66:1 ✓ | 7,26:1 ✓ | 4,5:1 |
| Texto / seleção | 13,93:1 ✓ | 10,60:1 ✓ | 4,5:1 |
| Foco / página (3:1) | 4,12:1 ✓ | 8,03:1 ✓ | 3:1 |
| Foco / cartão (3:1) | 4,50:1 ✓ | 7,26:1 ✓ | 3:1 |
| Borda forte / cartão (3:1) | 3,90:1 ✓ | 3,20:1 ✓ | 3:1 |
| Ação / cartão (3:1) | 10,72:1 ✓ | 7,26:1 ✓ | 3:1 |
| Série 1 / cartão (3:1) | 10,72:1 ✓ | 5,16:1 ✓ | 3:1 |
| Série 2 / cartão (3:1) | 4,17:1 ✓ | 4,27:1 ✓ | 3:1 |
| Anomalia / cartão (3:1) | 3,60:1 ✓ | 8,83:1 ✓ | 3:1 |
| Crítico / badge | 5,75:1 ✓ | 5,12:1 ✓ | 4,5:1 |
| Alta / badge | 5,14:1 ✓ | 5,45:1 ✓ | 4,5:1 |
| Média / badge | 5,14:1 ✓ | 6,60:1 ✓ | 4,5:1 |
| Baixa / badge | 5,66:1 ✓ | 5,50:1 ✓ | 4,5:1 |
| Observatório · rótulos | 10,11:1 ✓ | 11,20:1 ✓ | 4,5:1 |
| Observatório · arestas (3:1) | 2,73:1 ✕ | 2,85:1 ✕ | 3:1 |
| Observatório · caminho/foco (3:1) | 3,68:1 ✓ | 9,11:1 ✓ | 3:1 |
| Observatório · usuário (3:1) | 7,76:1 ✓ | 8,80:1 ✓ | 3:1 |
| Observatório · IP (3:1) | 8,95:1 ✓ | 10,15:1 ✓ | 3:1 |
| Observatório · dispositivo (3:1) | 10,42:1 ✓ | 11,82:1 ✓ | 3:1 |
| Observatório · aplicação (3:1) | 7,49:1 ✓ | 8,50:1 ✓ | 3:1 |


Falhas conhecidas: arestas do Observatório (`#5A5E90` sobre `#131B40`, 2,73:1; `#56588A` sobre `#080E2C`, 2,85:1). Correção registrada como proposta P4.

## 8. Mapeamento para shadcn/ui

O shadcn/ui é base técnica, não referência estética. As variáveis abaixo apontam para tokens do NightWatch. Severidade, resultados, execução, categorias, Observatório e o marcador estrela ficam fora do shadcn, em tokens próprios.

| shadcn/ui | Token NightWatch | Claro | Escuro | Observação |
| --- | --- | --- | --- | --- |
| `--background` | `--bg` | `#F2F4F8` | `#131B40` |  |
| `--foreground` | `--text` | `#131B40` | `#F3F4F7` |  |
| `--card` | `--surface` | `#FEFEFF` | `#1B234C` |  |
| `--card-foreground` | `--text` | `#131B40` | `#F3F4F7` |  |
| `--popover` | `--raised` | `#F6F8FB` | `#232B5B` | Superfície elevada. |
| `--popover-foreground` | `--text` | `#131B40` | `#F3F4F7` |  |
| `--primary` | `--accent` | `#2D377B` | `#B8ACE8` |  |
| `--primary-foreground` | `--on-accent` | `#FFFFFF` | `#131B40` |  |
| `--secondary` | `--inset` | `#EEF0F5` | `#11183A` |  |
| `--secondary-foreground` | `--text` | `#131B40` | `#F3F4F7` |  |
| `--muted` | `--inset` | `#EEF0F5` | `#11183A` |  |
| `--muted-foreground` | `--text-2` | `#4B5169` | `#C3C6DB` | Texto terciário (--text-3) fica fora do shadcn. |
| `--accent` | `--accent-soft` | `#E8E9FF` | `#37306C` | No shadcn/ui, “accent” é hover/seleção, não a ação da marca. |
| `--accent-foreground` | `--text` | `#131B40` | `#F3F4F7` |  |
| `--destructive` | `--err` | `#B42335` | `#FF8A8A` | Erro de operação; severidade nunca usa esta variável. |
| `--border` | `--border` | `#DBDEE5` | `#303967` |  |
| `--input` | `--border-strong` | `#7A8093` | `#6D6FA2` | Borda de campos, 3:1. |
| `--ring` | `--focus` | `#7B5CF0` | `#B8ACE8` | Foco do conteúdo; a navegação usa --nav-focus. |
| `--chart-1` | `--d1` | `#2D377B` | `#7B94E2` |  |
| `--chart-2` | `--d2` | `#8169DD` | `#9475E5` |  |
| `--chart-3` | `--d3` | `#B9B9E4` | `#D7DCE6` |  |
| `--chart-4` | `--d4` | `#B97658` | `#EDBBA9` |  |
| `--chart-5` | `--warm` | `#B97658` | `#EDBBA9` | Anomalia (quente). |
| `--sidebar` | `--nav-bg` | `#131B40` | `#131B40` |  |
| `--sidebar-foreground` | `--nav-text` | `#F3F4F7` | `#F3F4F7` |  |
| `--sidebar-primary` | `--nav-active-bg` | `#2D377B` | `#2D377B` | Item ativo; a estrela usa --nav-marker, sem equivalente. |
| `--sidebar-primary-foreground` | `--nav-active-text` | `#FFFFFF` | `#FFFFFF` |  |
| `--sidebar-accent` | `--nav-hover-bg` | `#1E2655` | `#1E2655` |  |
| `--sidebar-accent-foreground` | `--nav-hover-text` | `#FFFFFF` | `#FFFFFF` |  |
| `--sidebar-border` | `--nav-edge` | `#232C58` | `#42477D` |  |
| `--sidebar-ring` | `--nav-focus` | `#B8ACE8` | `#B8ACE8` |  |


O arquivo `nightwatch-shadcn-v0.1.css` traz essas variáveis em OKLCH para `:root` e `.dark` (Tailwind v4).

## 9. Decisões da v0.1

| ID | Decisão | Justificativa | Status |
| --- | --- | --- | --- |
| D01 | Tema claro: NO-C2 Moldura noturna | A identidade escura emoldura o conteúdo claro: a personalidade do escuro chega ao claro sem tingir as superfícies de dados. | Validado v0.1 |
| D02 | Tema escuro: NO-E1 Noite profunda | Versão direta da Noite Orbital; continuidade com o logotipo principal (versão escura) e alto contraste de texto. | Validado v0.1 |
| D03 | Sidebar S3 Orbital unificada, fundo #131B40 nos dois temas | A cor-assinatura da marca vira a moldura comum dos temas; a navegação não muda quando o tema muda. | Validado v0.1 |
| D04 | Separação S3 no escuro: borda #42477D e sombra | Navegação e página têm o mesmo fundo #131B40 no escuro; a separação vem da borda lavanda translúcida e de uma sombra. | Validado v0.1 |
| D05 | Marcador ativo: estrela de quatro pontas #EDBBA9 | Único acento quente da navegação; aparece na sidebar expandida e na recolhida (5,9:1 sobre o item ativo #2D377B). | Validado v0.1 |
| D06 | Ação principal: #2D377B no claro, #B8ACE8 no escuro | Mesma função com luminosidade invertida: tinta sideral no claro, par luminoso com texto azul-noite no escuro (8:1). | Validado v0.1 |
| D07 | Tokens de navegação independentes do conteúdo | 19 tokens --nav-* com hover, foco, desabilitado, contador e tooltip próprios. | Validado v0.1 |
| D08 | Três famílias preservadas como repertório | Noite Orbital, Luz Estelar e Crepúsculo Frio permanecem como primitivos; a baseline usa principalmente a Noite Orbital e o pêssego da Luz Estelar. | Validado v0.1 |
| D09 | Cores de segurança independentes da marca | Severidade, feedback, resultados, execução e categorias não usam cores da marca; forma e rótulo acompanham a cor. | Validado (princípio) |
| D10 | Logo e tipografia fora desta etapa | Marca representada por placeholder; Space Grotesk, Inter e JetBrains Mono seguem provisórias. | Validado v0.1 |


## 10. Propostas sujeitas à validação

Vêm do conteúdo refinado da Etapa 01.1 e das cores funcionais. P1–P5 **não** estão aplicadas na baseline; P6 e P7 estão em uso como proposta e precisam de validação específica.

### P1 · Foco violeta no tema escuro · não aplicada

Com a ação principal em lavanda #B8ACE8, o foco também lavanda deixa de se distinguir da ação. O refinamento propõe violeta #9475E5 (4,7:1 sobre #131B40).

- `Escuro · --focus: #B8ACE8 → #9475E5`

### P2 · Seleção suave mais violeta · não aplicada

Alinha a seleção ao foco violeta nos dois temas.

- `Claro · --accent-soft: #E8E9FF → #EAE8FF`
- `Escuro · --accent-soft: #37306C → #392F6B`

### P3 · Texto de ação mais claro no escuro · não aplicada

Diferencia o link (#C9BFF5) do fundo do botão principal (#B8ACE8).

- `Escuro · --accent-text: #B8ACE8 → #C9BFF5`

### P4 · Arestas do Observatório a 3:1 · não aplicada

As arestas da baseline ficam em 2,7:1 (claro) e 2,9:1 (escuro), abaixo do critério 1.4.11 para elementos gráficos essenciais. No escuro, o fundo do grafo passaria a #0C1331.

- `Claro · --obs-edge: #5A5E90 → #7F83AA`
- `Claro · --obs-text: #C7C7E4 → #CECEE8`
- `Escuro · --obs-edge: #56588A → #787CAA`
- `Escuro · --obs-bg: #080E2C → #0C1331`

### P5 · Série 2 do claro mais saturada · não aplicada

Aproxima a série 2 do claro da série 2 do escuro em matiz e croma.

- `Claro · --d2: #8169DD → #7454D6`

### P6 · Severidades Alta e Média escurecidas no claro · em uso, validar

Os valores do brief (#B4530A e #8A6A00) ficam entre 4,1:1 e 4,2:1 dentro do badge tingido. A baseline usa os derivados #A54C07 e #7F6200; a validação específica das cores funcionais continua pendente.

- `Claro · --sev-high: #B4530A (brief) → #A54C07 (baseline)`
- `Claro · --sev-med: #8A6A00 (brief) → #7F6200 (baseline)`

### P7 · Escalas funcionais propostas · em uso, validar

Informativo sem cor, resultados de eventos (sucesso, falha, bloqueado, desafio MFA), estados de execução (na fila, em execução, concluída, falhou, cancelada) e categorias de entidades (usuário, IP, dispositivo, aplicação, localização). Usados na baseline como proposta, sem validação específica.


Com P1–P5 aplicadas, o conteúdo passa em 26 de 26 (claro) e 26 de 26 (escuro).

## 11. Questões em aberto

- P1 a P7: propostas do conteúdo refinado e das cores funcionais, pendentes de validação específica.
- Arestas do Observatório abaixo de 3:1 na baseline (2,7:1 no claro, 2,9:1 no escuro): requer decisão (P4).
- Foco no escuro igual à cor da ação principal (#B8ACE8): requer decisão (P1).
- Papel futuro de Luz Estelar e Crepúsculo Frio no produto (ilustração, marketing, intensidade moderada).
- Escala de categorias de entidades: verde-oliva próximo do verde de sucesso.
- Tom quente para texto em fundo claro.
- Tipografia definitiva e geometria da logo, em etapas próprias.

## 12. Repertório fora da baseline

As 15 alternativas da Etapa 01 (cinco por família) e as quatro variantes de sidebar da Etapa 01.1 continuam disponíveis no laboratório como histórico. Luz Estelar e Crepúsculo Frio permanecem como repertório: pêssego, dourado e aurora para luz e anomalias; as intensidades do Crepúsculo Frio (L1–L4) como possível voz moderada do produto. O papel definitivo dessas famílias está em aberto.

## 13. Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `NIGHTWATCH_COLOR_FOUNDATIONS.md` | Este documento |
| `nightwatch-colors-v0.1.css` | Primitivos em OKLCH; semânticos e navegação em `:root` (claro) e `.dark` (escuro) |
| `nightwatch-colors-v0.1.json` | Tokens no formato W3C DTCG, com OKLCH, primitivo de origem e propostas pendentes à parte |
| `nightwatch-shadcn-v0.1.css` | Ponte para shadcn/ui em OKLCH |


## 14. Próximas etapas do laboratório

Tipografia, geometria, espaçamento, iconografia, motion, componentes e visualização de dados. A baseline v0.1 será a referência cromática dessas etapas.
