# Protótipo da tela

> **Materiais históricos, a confirmar por Victória e Roberta** (a escolha de mantê-los como protótipo é da Victória, 17/12/2026; sem aprovação do professor). O feedback do laboratório pede um protótipo simples da tela em `docs/prototipo/` (entregável 3). Esta pasta separa três coisas que **não devem ser confundidas**: (1) materiais de prototipação **anteriores** ao código da interface, (2) estudos intermediários do Design System e (3) a interface final implementada, representada só por capturas. Nenhum material foi criado retroativamente nem alterado: as cópias preservam os bytes originais (conferidos por SHA-256).

## Resumo da precedência

| Camada | O que é | Data comprovada | Precede a interface? |
|---|---|---|---|
| 1. Protótipo anterior | Wireframe conceitual da tela principal e mockups demonstrativos | 09/12/2026 (data impressa no PDF) e 15/12/2026 (data de modificação do arquivo) | Sim, ver a nota de evidência abaixo |
| 2. Estudos intermediários | Laboratório interativo do Design System (sidebar e temas) | 15/12/2026 (data de modificação do arquivo) | Sim, mas é estudo de Design System, não protótipo da tela |
| 3. Interface final | Telas implementadas | Commits de 15 a 16/12/2026 | É a própria implementação |

**Evidência de precedência.** O primeiro commit do frontend (`8423ead`, 15/12/2026 02:46) é de documentação e o seguinte (`4419a36`, 09:55) só configura o projeto; nenhum dos dois contém interface. A primeira implementação visual do Design System é `69d88da` (15/12, 23:14), precedida por `f18e753` (22:33, incorpora recursos de identidade). O App Shell é `8201e18` (16/12, 00:18). Todos os materiais das camadas 1 e 2 têm data **anterior a 22:33 de 15/12**.

## 1. Protótipo anterior à implementação

Pasta [`anterior-a-implementacao/`](anterior-a-implementacao/).

| Arquivo | Origem | Data comprovada | Versão | Relação com a implementação | Como abrir |
|---|---|---|---|---|---|
| [`NightWatch_Conceito_Inicial.pdf`](anterior-a-implementacao/NightWatch_Conceito_Inicial.pdf) (140 KB; SHA-256 `caebbd156e05…`) | Documento de conceito da dupla; origem: `Downloads` | **09/12/2026** impressa na capa ("Versão 0.1 · 09 de dezembro de 2026"); modificação do arquivo 09/12/2026 15:42, coerente | v0.1 | Precede a interface em 6 dias. A seção 02 traz o **"Wireframe conceitual / Tela principal"** (entrada, regra AUTH-001, resultado, validação de cenário) e lista os estados que o protótipo deve ter (inicial, erro, resultado, validação). O próprio documento diz: "Não representa uma interface já implementada." | Qualquer leitor de PDF, página 3 |
| [`NightWatch_Demonstracao_Design_System.pdf`](anterior-a-implementacao/NightWatch_Demonstracao_Design_System.pdf) (1,8 MB; SHA-256 `8c2dd13e49a4…`) | Apresentação "Demonstração de progresso" do Design System; origem: `Downloads` | Impresso só "Dezembro de 2026 · Etapa 02.1"; **modificação do arquivo 15/12/2026 15:48** | Identidade v1.0, baseline cromática v0.1 | Contém mockups de **Painel, Alertas e Observatório** (rodapé: "mockups demonstrativos, não capturas"; "Observatório em exploração"). Anterior ao primeiro commit de interface (`69d88da`, 15/12 23:14) | Qualquer leitor de PDF; mockups por volta das páginas 4 a 6 (numeração não conferida visualmente) |

## 2. Estudos intermediários

Pasta [`estudos-intermediarios/`](estudos-intermediarios/).

| Arquivo | Origem | Data comprovada | Versão | Relação com a implementação | Como abrir |
|---|---|---|---|---|---|
| [`NightWatch-Lab-DS-Etapa-01.1-Sidebar-e-temas.html`](estudos-intermediarios/NightWatch-Lab-DS-Etapa-01.1-Sidebar-e-temas.html) (683 KB; SHA-256 `8ad2b43903ea…`) | "Laboratório do Design System, Etapa 01.1: Sidebar e coerência entre temas"; origem: `Downloads` (nome original: `NightWatch · Laboratório do Design System - Etapa 01.1 · Sidebar e coerência entre temas.html`) | **Modificação do arquivo 15/12/2026 08:44.** O HTML não traz data de documento; as datas `2026-12-14` que aparecem no texto são de dados de exemplo | Etapa 01.1, cores v0.1 | Estudo de sidebar e temas claro e escuro que alimentou o App Shell (`8201e18`, 16/12). Precede-o, mas estuda o Design System, não a tela de análise | Abrir o arquivo no navegador. Parece autocontido (React e fontes empacotados no manifesto do próprio arquivo); **não foi testada a abertura offline**. Contém e-mails fictícios de exemplo (`@empresa.com.br`) |

### Existem, mas não foram copiados

Para manter a pasta enxuta, os arquivos abaixo ficam apenas referenciados. Todos estão em `%USERPROFILE%\Downloads` (arquivos da própria dupla; a data é a de modificação no sistema).

| Material | Tamanho | Modificado em | Observação |
|---|---|---|---|
| `NightWatch · Laboratório do Design System - Etapa 01 · Laboratório cromático.html` | 857 KB | 15/12/2026 02:44 | Estudo cromático (15 alternativas). Precede a v0.1 |
| `NightWatch · Laboratório do Design System - Etapa 02 · Fundamentos tipográficos.html` | 482 KB | 15/12/2026 09:59 | Estudo tipográfico; menciona "15 de dezembro de 2026" |
| `NightWatch · Laboratório do Design System - Etapa 02.1 · Refinamento e comparação tipográfica.html` | 709 KB | 15/12/2026 14:48 | Há uma cópia idêntica `(1)` de 20:17 (comparação byte a byte) |
| `nightwatch-lab.html`, `nightwatch-lab-v2.html` ("Olhar Orbital") | 9 KB cada | 11/12/2026 03:25 e 07:57 | Estudos de logotipo, não da tela |
| `NightWatch · Exploração de identidade visual.pdf` e `-selection.pdf` | 14 e 15 MB | 11/12/2026 | Exploração de identidade; grande demais para o repositório |
| `NIGHTWATCH_COLOR_FOUNDATIONS.md`, `nightwatch-colors-v0.1.*`, `NightWatch-manual-de-identidade-visual.pdf` | 31 KB a 805 KB | 15/12/2026 09:01 a 09:06 | Já consolidados no repositório (`../design-system/`, `../brand/`) |

Também em `%USERPROFILE%\Desktop` há `NightWatch-Claude-Context`, `NightWatch-Claude-Upload` e `NightWatch-Knowledge-Base` (todos de 15/12/2026, 18:25 a 19:10): são **pacotes de contexto** (PRD, API, DS, marca) e **não contêm mockups, wireframes nem HTMLs de protótipo**. Foram verificados e não geraram cópias.

## 3. Interface final implementada

As imagens abaixo **não são protótipo anterior ao código**: são capturas da tela já implementada (Edge headless, amostra oficial 04, dados sintéticos, 16/12/2026), verificação técnica e não validação humana. Nenhuma imagem foi copiada: os links apontam para [`../capturas/`](../capturas/README.md).

| Estado | Claro | Escuro |
|---|---|---|
| Resultado: Painel (métricas, linha do tempo, volume por regra, selo de validação) | [1440 px](../capturas/painel/painel-light-1440-completo.png), [520 px](../capturas/painel/painel-light-520-completo.png) | [1440 px](../capturas/painel/painel-dark-1440-completo.png), [520 px](../capturas/painel/painel-dark-520-completo.png) |
| Alertas (lista e detalhe) | [1440 px](../capturas/alerts-light-1440.png) | [1440 px](../capturas/alerts-dark-1440.png) |
| Evidências: Eventos | [1440 px](../capturas/events-light-1440.png) | [1440 px](../capturas/events-dark-1440.png), [520 px](../capturas/events-dark-520.png) |
| Configuração: Regras de detecção | [1440 px](../capturas/rules-light-1440.png) | [1440 px](../capturas/rules-dark-1440.png) |
| Estado inicial: Amostras e importação | [1440 px](../capturas/samples-light-1440.png) | [1440 px](../capturas/samples-dark-1440.png) |
| Observatório | [abrir](../capturas/observatorio/obs-abrir-light.png), [seleção](../capturas/observatorio/obs-selecao-light.png), [filtros](../capturas/observatorio/obs-filtros-light.png) | [abrir](../capturas/observatorio/obs-abrir-dark.png), [seleção](../capturas/observatorio/obs-selecao-dark.png), [filtros](../capturas/observatorio/obs-filtros-dark.png), [1366×768](../capturas/observatorio/obs-1366-dark.png) |
| Telas estreitas (320 e 375 px) | [pasta](../capturas/pequenas/README.md) | idem |

## Problema e tela

Quem investiga logs de autenticação precisa ver, num lugar só, quais padrões suspeitos apareceram, por quê (regra, alvo) e quais eventos os sustentam. A tela principal segue o fluxo do PRD e da spec: escolher uma amostra (ou importar JSON), configurar as regras, executar a análise e inspecionar o resultado, com os estados inicial, carregando, erro, resultado e validação de cenário. O wireframe do Conceito Inicial (camada 1) mostra essa mesma sequência em versão reduzida: uma regra (AUTH-001), um alerta e a validação de cenário.

## Contratos que a tela consome

Exemplos reais de requisição e resposta em [`../../examples/`](../../examples/) (inclui sem alertas, lote inválido e limites) e o contrato em [`../api.md`](../api.md).

## O que não se pôde comprovar

- **Datas são de arquivo, não de autoria.** Exceto a capa do Conceito Inicial (09/12/2026, impressa no documento), as datas acima são a data de modificação no sistema de arquivos (pasta `Downloads`). Elas indicam quando o arquivo foi salvo ou baixado, não necessariamente quando foi criado, e podem ser alteradas por cópia ou novo download. Nenhum dos três arquivos traz data interna de criação nos metadados lidos.
- **A demonstração do Design System não tem data impressa**, só "Etapa 02.1". A ordem em relação ao código vem da data do arquivo (15/12/2026 15:48) contra a dos commits (22:33 e 23:14 do mesmo dia).
- **Datas de commit não são prova independente.** Vários commits de 16/12 compartilham o horário 12:48 e 23:42, sinal de histórico reorganizado ou datado em lote. A precedência de 15/12 apoia-se nos commits `f18e753` e `69d88da`, que têm horários distintos e ordem coerente.
- **Não existe protótipo clicável nem wireframe dedicado à tela.** O único wireframe da tela principal é o conceitual do Conceito Inicial. Os mockups de Painel, Alertas e Observatório são demonstrativos do Design System, não um protótipo de fluxo.
- **O HTML copiado não foi aberto em navegador** nesta verificação; a autonomia offline é inferida pela estrutura do arquivo.
- A relação entre estes arquivos e a interface final é de inspiração e continuidade, **sem comparação quadro a quadro**; a interface mudou depois (por exemplo, o Observatório foi refinado em 16/12).
- Autoria e validação humana: não verificadas. A dupla confirma se estes materiais bastam como entregável 3.

## Estados de erro e do fluxo (capturas da interface implementada)

O enunciado espera que o protótipo cubra "o fluxo principal e os estados de erro". Estas capturas são da **interface final** (Edge headless, clone limpo no commit `607f8b0`, 17/12/2026, dados sintéticos), **não** de protótipo anterior ao código. Verificação técnica, não validação humana.

| Estado | Captura |
|---|---|
| API indisponível (nenhuma análise executada, "Tentar novamente") | [`01`](../capturas/estados/01-api-indisponivel-painel.png) |
| Lote recusado pela API (422, `06_lote_invalido.json`, problemas por posição e campo, ID da requisição) | [`02`](../capturas/estados/02-lote-recusado-pela-api-422.png) |
| Sem alertas (amostra 05): resultado válido | [`03`](../capturas/estados/03-sem-alertas-amostra-05.png) |
| Validação de cenário divergente (amostra 04): resultado válido, não falha | [`04`](../capturas/estados/04-validacao-de-cenario-divergente.png) |
| Aviso "alertas indicam possíveis atividades suspeitas..." (CS-32) em Alertas, tema escuro | [`05`](../capturas/estados/05-aviso-alerta-e-possibilidade-alertas-escuro.png) |

Ainda sem captura própria: estado de carregamento ("Analisando") e 413 (corpo acima de 2 MiB).

## Verificações feitas nesta pasta

Cópias conferidas por SHA-256 contra os originais; busca por e-mail, token, senha e caminhos pessoais nos PDFs (texto extraído) e no HTML: nenhum dado pessoal ou credencial (somente e-mails fictícios `@empresa.com.br` nos dados de exemplo do HTML e o nome "Victória & Roberta" na capa da demonstração). Total copiado: 2,6 MB em três arquivos.
