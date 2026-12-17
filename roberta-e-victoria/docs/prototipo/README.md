# Protótipo da tela

O entregável 3 pede um protótipo da tela (ou exemplos de uso) que cubra o fluxo principal e os estados de erro. Esta pasta reúne quatro materiais:

1. o **protótipo clicável** da tela de análise;
1. o wireframe conceitual da tela principal, no Conceito Inicial v0.1;
2. os mockups de Painel, Alertas e Observatório do Design System;
3. um estudo de sidebar e temas do Design System


## Protótipo clicável

Arquivo: [`claude-design/NightWatch-prototipo-desktop.html`](claude-design/NightWatch-prototipo-desktop.html)

| # | Prancheta | O que mostra | Cobre |
|---|---|---|---|
| 1 | Vazio (inicial), clicável | "Nenhuma análise ainda", lista de amostras e área para enviar um arquivo JSON | Estado inicial; passo 1 |
| 2 | Passos 1–3 | Amostra carregada ("7 eventos válidos"), regra AUTH-001 com falhas mínimas 5 e janela 300 s, validação de cenário opcional com o IP esperado 192.0.2.45, botão "Executar análise" | Passos 1 a 3 |
| 3 | Carregando (analisando) | "Analisando 7 eventos", etapas de validação, normalização e execução, métricas ainda em branco e botão desabilitado | Estado de carregamento; passo 3 |
| 4 | Resultado com alerta e validação | Eventos 7, Falhas 6, Alertas 1; alerta "POSSÍVEL FORÇA BRUTA" para 192.0.2.45, com 5 falhas em 4 minutos e as evidências E01, E02, E04, E05 e E07; validação "Passou"; tabela de eventos do lote com as evidências destacadas | Resultado e validação; passo 4 |
| 5 | Erro: arquivo JSON inválido | Lote recusado por inteiro, com os problemas por posição e campo; nenhuma regra executada e nenhum resultado parcial | Estado de erro |
| 6 | Erro: parâmetros fora dos limites | Falhas mínimas fora de 2 a 100 e janela fora de 1 a 3.600 segundos, com mensagem específica por campo | Estado de erro |
| 7 | Sem alertas | "Nenhum alerta gerado" com 4 falhas do mesmo IP em 5 minutos, abaixo do limiar | Resultado sem alertas |
| 8 | Validação divergente | Validação de cenário que não passou: o IP esperado é diferente do detectado | Validação com divergência |
| 9 | Alternativa A | Entrada só com amostras prontas, escolhidas numa lista | Alternativa de entrada de dados |
| 10 | Alternativa B | Entrada com amostras prontas ou arquivo JSON próprio | Alternativa de entrada de dados |


## Resumo da precedência

| Camada | O que é |
|---|---|
| 1. Protótipo anterior | Wireframe conceitual da tela principal e mockups demonstrativos |
| 2. Estudos intermediários | Laboratório interativo do Design System (sidebar e temas) |
| 3. Interface final | Telas implementadas |
| 4. Protótipo clicável | Dez pranchetas com o fluxo, os estados e duas alternativas de entrada |


## 1. Protótipo anterior à implementação

Pasta [`anterior-a-implementacao/`](anterior-a-implementacao/).

| Arquivo | Relação com a implementação |
|---|---|
| [`NightWatch_Conceito_Inicial.pdf`](anterior-a-implementacao/NightWatch_Conceito_Inicial.pdf) | **Wireframe conceitual / Tela principal"** (entrada, regra AUTH-001, resultado, validação de cenário) e estados que o protótipo deve ter (inicial, erro, resultado, validação). Não representa uma interface já implementada. |
| [`NightWatch_Demonstracao_Design_System.pdf`](anterior-a-implementacao/NightWatch_Demonstracao_Design_System.pdf) | Contém mockups de **Painel, Alertas e Observatório** .  |

## 2. Estudos intermediários

Pasta [`estudos-intermediarios/`](estudos-intermediarios/).

| Arquivo | Relação com a implementação |
|---|---|
| [`NightWatch-Lab-DS-Etapa-01.1-Sidebar-e-temas.html`](estudos-intermediarios/NightWatch-Lab-DS-Etapa-01.1-Sidebar-e-temas.html) (683 KB; SHA-256 `8ad2b43903ea…`) | Estudo de sidebar e temas claro e escuro |


## 3. Interface final implementada

As imagens abaixo **não são protótipo anterior ao código**: são capturas da tela já implementada (Edge headless, amostra oficial 04, dados sintéticos), verificação técnica e não validação humana. 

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

## Estados de erro e do fluxo (capturas da interface implementada)

Capturas da **interface final**.

| Estado | Captura |
|---|---|
| API indisponível (nenhuma análise executada, "Tentar novamente") | [`01`](../capturas/estados/01-api-indisponivel-painel.png) |
| Lote recusado pela API (422, `06_lote_invalido.json`, problemas por posição e campo, ID da requisição) | [`02`](../capturas/estados/02-lote-recusado-pela-api-422.png) |
| Sem alertas (amostra 05): resultado válido | [`03`](../capturas/estados/03-sem-alertas-amostra-05.png) |
| Validação de cenário divergente (amostra 04): resultado válido, não falha | [`04`](../capturas/estados/04-validacao-de-cenario-divergente.png) |
| Aviso "alertas indicam possíveis atividades suspeitas..." (CS-32) em Alertas, tema escuro | [`05`](../capturas/estados/05-aviso-alerta-e-possibilidade-alertas-escuro.png) |

