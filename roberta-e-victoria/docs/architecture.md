# Arquitetura do NightWatch Detection Lab

O NightWatch Detection Lab é um projeto acadêmico para investigar possíveis comportamentos suspeitos em lotes de autenticação sintéticos e conferir o comportamento de regras de detecção. Roberta é responsável pelo backend e Victória pelo frontend. A entrega está prevista para 18/12/2026. A arquitetura organiza a integração em torno de uma análise por requisição, com resultados explicáveis e rastreáveis até o lote enviado. [PRD](prd.md#L15)

O backend descrito aqui já existe. O frontend é a arquitetura aprovada para implementação posterior dentro de `roberta-e-victoria/frontend/`. Os dois componentes são independentes e compartilham o repositório e o contrato HTTP. O MVP cobre importação JSON, configuração e execução das três regras, análise e exploração de alertas e eventos, e validação de cenários. A primeira entrega vertical é amostra → análise → métricas → alerta → evidência. O escopo acadêmico exclui persistência de logs, autenticação do laboratório, monitoramento em tempo real, integrações externas, resposta automática e editor genérico de regras. [Escopo do PRD](prd.md#L291), [Plano de implementação](frontend-plan.md)

## Contexto e containers

Diagrama de contexto inspirado no C4. Arquivos próprios contêm apenas dados sintéticos. As amostras vêm dos exemplos do laboratório.

```mermaid
flowchart LR
    User["Pessoa usuária · estudante ou analista SOC iniciante"]
    System["NightWatch Detection Lab · sistema"]
    User -->|"Carrega lotes sintéticos, ajusta regras e informa expectativas"| System
    System -->|"Mostra métricas, alertas, evidências e comparação de cenários"| User
```

Diagrama de containers inspirado no C4. O motor Python roda no processo do backend.

```mermaid
flowchart LR
    User["Pessoa usuária"]
    subgraph NightWatch["NightWatch Detection Lab"]
        Browser["Frontend planejado · aplicação React no navegador"]
        API["Backend existente · FastAPI, Pydantic e motor Python"]
    end
    User -->|"Importa JSON ou seleciona amostra"| Browser
    Browser -->|"GET /api/health · POST /api/analyze · JSON UTF-8"| API
    API -->|"Métricas, alertas, parâmetros e validação, ou erro"| Browser
```

## Backend existente

`backend/main.py` configura o aplicativo FastAPI, CORS, middlewares e handlers. `api/routes.py` expõe saúde e análise. Os modelos Pydantic definem entrada e saída, e os serviços orquestram validação, normalização, detecção, métricas e comparação de cenários. O lote passa pela validação de forma e pela checagem de IDs únicos. Em seguida os eventos são convertidos para UTC, têm o IP canonicalizado e são ordenados por instante e ID. O motor executa AUTH-001, AUTH-002 e AUTH-003 e ordena os alertas por início, regra e sequência de IDs de evidência. O resultado é montado em memória, por requisição. A estrutura existente do backend será preservada. [App](../backend/main.py#L21), [Rotas](../backend/api/routes.py#L18), [Serviço de análise](../backend/services/analysis.py#L14), [Normalização](../backend/services/normalizer.py#L19), [Ordem dos alertas](../backend/models/alert.py#L25)

| Regra | Configuração vigente e comportamento |
|---|---|
| AUTH-001 · Possível força bruta | `auth_001.min_failures` padrão 5, `window_seconds` padrão 300. Agrupa falhas por IP e dispara no máximo uma vez por IP por análise |
| AUTH-002 · Sucesso após falhas | `auth_002.min_failures` padrão 5, `window_seconds` padrão 600. Avalia a janela para cada sucesso do par IP + conta e encerra a sequência desse par |
| AUTH-003 · Login fora do horário | `auth_003.start_time` padrão `08:00`, `end_time` padrão `18:00`, `timezone` padrão `America/Sao_Paulo`. O horário permitido inclui o início e exclui o fim, todos os dias |

Os limiares das regras de contagem são inteiros de 2 a 100 e as janelas inclusivas são de 1 a 3.600 segundos. Para AUTH-003, os horários usam `HH:MM` com dígitos ASCII, o início deve preceder o fim, e a base do servidor valida o fuso IANA. As três regras sempre rodam. [Parâmetros](../backend/models/rules.py#L34), [Limites](../backend/config.py#L16), [Motor](../backend/detection/engine.py#L47)

## Frontend planejado

A aplicação React usa TypeScript strict e Vite. A página principal compõe as funcionalidades e encaminha dados e ações. A feature `analysis` controla a requisição e a associação entre snapshot e resultado. Componentes de apresentação recebem dados e ações por propriedades. A lógica de domínio trata formatos, transições e projeções para exibição. O cliente HTTP trata transporte.

| Feature | Responsabilidade |
|---|---|
| `ingestion` | Selecionar arquivo ou amostra, ler JSON, reconhecer array ou envelope e manter a origem e os dados importados disponíveis para edição |
| `detection-rules` | Editar parâmetros e restaurar padrões. Mostrar os valores aplicados a partir de `rules` na resposta |
| `analysis` | Capturar o snapshot, executar sob demanda, controlar cancelamento e concorrência, e disponibilizar métricas, mensagens e estado da análise |
| `alerts` | Listar e filtrar por regra. Detalhar a regra, mensagem, IP, conta, intervalo, contagem de falhas e evidências, usando os campos disponíveis |
| `events` | Exibir a tabela completa do lote submetido com ID, timestamp, IP, usuário e status. Oferecer busca, filtros, paginação e destaque das evidências selecionadas |
| `scenario-validation` | Editar expectativas e exibir o resultado geral e por regra, com alvos esperados, detectados, ausentes e inesperados |

### Diretórios e dependências

```text
frontend/
├── public/
├── src/
│   ├── app/
│   ├── pages/
│   ├── layouts/
│   ├── features/
│   │   ├── ingestion/
│   │   ├── detection-rules/
│   │   ├── analysis/
│   │   ├── alerts/
│   │   ├── events/
│   │   └── scenario-validation/
│   ├── components/
│   │   ├── ui/
│   │   └── shared/
│   ├── services/
│   │   └── api/
│   ├── types/
│   ├── lib/
│   ├── assets/
│   ├── styles/
│   └── main.tsx
└── tests/
```

| Diretório ou entrada | Responsabilidade |
|---|---|
| `src/main.tsx`, `app/` | Inicializar React e montar a aplicação e seus provedores quando necessários |
| `pages/`, `layouts/` | Compor as features da página principal e fornecer o App Shell e regiões da interface |
| `features/` | Organizar apresentação e lógica de cada funcionalidade em seus próprios módulos |
| `components/ui/`, `components/shared/` | Primitivos reutilizáveis e composições de apresentação usadas por várias áreas |
| `services/api/`, `types/` | Cliente Fetch, configuração de ambiente, interpretação de respostas e contratos TypeScript de transporte |
| `lib/` | Utilitários independentes com uso concreto, como formatação para apresentação |
| `assets/`, `styles/`, `public/` | Recursos importados, estilos globais e tokens, e arquivos servidos diretamente quando necessários |
| `tests/` | Testes de integração entre funcionalidades e acesso às fixtures de teste |

A direção principal é `main → app → pages → layouts/features`. Páginas compõem layouts e conectam as features por dados e callbacks. Features consomem `components/shared`, `components/ui`, `types` e `lib` conforme a necessidade. A comunicação da análise passa de `features/analysis` para `services/api`. O cliente depende dos contratos e utilitários independentes, e os componentes compartilhados dependem dos primitivos. Tipos de transporte, utilitários e primitivos ficam independentes das features. Evitar importações diretas entre features, inclusive entre alertas e eventos. A página passa à tabela os IDs selecionados e o lote associado. Testes podem exercitar as interfaces públicas das áreas que verificam. A árvore é um alvo e cada pasta surge quando houver código que a justifique.

### Fluxo e estado

1. A pessoa escolhe amostra ou arquivo sintético. O navegador aceita um array de eventos, que envolve em `{events: [...]}`, ou o envelope aceito pela API. Configurações e expectativas explícitas preenchem os controles. Omissões aplicam os padrões do backend. Sintaxe ilegível vira erro de importação.
2. **Analysis Draft** guarda eventos, parâmetros e expectativas em edição. Valores inválidos e campos desconhecidos permanecem identificáveis. A edição aplica alterações pontuais e preserva o restante do material importado. Para problemas sem um controle correspondente, a interface indica o campo ou a posição para correção no JSON e reimportação. Um envelope inválido como o exemplo 06 deve continuar reproduzindo seus erros se enviado sem correções. A opção explícita de restaurar padrões altera os parâmetros da regra selecionada.
3. A execução sob demanda compõe o envelope, verifica a quantidade de eventos e mede os bytes UTF-8 do JSON final com `TextEncoder`. O **Submitted Snapshot** captura uma cópia imutável dos dados enviados, preservando a ordem original. O `useReducer` acompanha o envio com uma identidade local da execução. `useState` atende a controles locais e Context fica reservado a uma necessidade real de compartilhamento.
4. Um HTTP 200 cria o **Analysis Result**, associado somente ao snapshot da mesma execução. Métricas e detalhes vêm da resposta. O lote e os resultados ficam em memória. A edição do rascunho preserva a associação do resultado já publicado e a tela identifica a qual execução ele pertence. A troca de lote limpa o resultado e invalida o envio pendente. O reenvio captura outro snapshot, cancela a requisição anterior e invalida suas respostas tardias. O cancelamento explícito retorna ao lote carregado e invalida a execução cancelada.
5. Uma resposta só altera o estado quando corresponde à execução ainda ativa. `AbortController` cancela a espera do cliente, e a verificação da identidade protege contra respostas fora de ordem. Esse cancelamento no navegador pode ocorrer enquanto o servidor ainda processa o lote.

O ciclo distingue estado inicial, lote carregado, análise em andamento, resultado com alertas, resultado com eventos sem alertas e resultado com lote vazio. Distingue também erro de importação, erro de validação, erro de comunicação e falha inesperada. O cancelamento é uma transição do usuário. Um HTTP 200 com `validation.passed: false` continua sendo um resultado válido de análise.

### Integração HTTP e contratos

- Centralizar Fetch em `services/api/` com base por ambiente. Em desenvolvimento, a API documentada usa `http://localhost:8000`. CORS permite por padrão as origens `http://localhost:5173` e `http://127.0.0.1:5173`, com ajuste via `NIGHTWATCH_CORS_ORIGINS`. Usar `GET /api/health` para diagnóstico e `POST /api/analyze` para executar. [Configuração](../backend/config.py#L34), [CORS](../backend/main.py#L31)
- Tratar `400 INVALID_JSON`, `413 PAYLOAD_TOO_LARGE`, `422 VALIDATION_ERROR`, `404 NOT_FOUND`, `405 METHOD_NOT_ALLOWED` e falhas 500. Consumir `error.code`, `error.message` e `error.details` quando presentes. Mostrar problemas de evento usando o índice de base zero no lote enviado e vincular caminhos como `rules.auth_003` aos controles pertinentes. O backend limita a 50 os detalhes de validação retornados. Tratar separadamente transporte, respostas inesperadas e cancelamento. Aproveitar `X-Request-ID` quando disponível. [Erros](../backend/api/errors.py#L19), [Localização dos problemas](../backend/services/validator.py#L79)
- Os schemas Pydantic e a saída efetiva são a fonte do contrato TypeScript. Distinguir configuração parcial na entrada de configuração preenchida na saída, campo omitido de campo nullable e dados importados ainda desconhecidos de dados tipados. O envelope de sucesso inclui `summary`, `alerts`, `message`, `validation` e `rules`. `summary` informa eventos, falhas, sucessos, alertas e contagens das três regras. [Schemas](../backend/models/schemas.py#L144), [Contagens](../backend/services/alert_service.py#L31)
- Na comparação de cenários, ausência ou `null` pula a regra, `[]` espera zero alvos e uma lista preenchida declara os alvos explicitamente. O backend compara IPs na AUTH-001, pares IP + conta na AUTH-002 e contas na AUTH-003. A apresentação usa `passed`, `expected`, `detected`, `missing` e `unexpected` fornecidos pela API. [Comparação de cenários](../backend/services/scenario.py#L26)

### Alertas, evidências e eventos

A API retorna `evidence_ids`. A feature de eventos mantém um índice por `id` do snapshot e usa a lista de IDs para resolver as evidências na ordem fornecida. A busca, os filtros e a paginação afetam a tabela de eventos, e a seleção do alerta permite inspecionar os vínculos mesmo se uma evidência estiver em outra página. Preservar os valores originais do lote e indicar o fuso aplicado na exibição. Os tempos do alerta vêm em UTC e a AUTH-003 avalia a política no fuso configurado.

Identificar alertas localmente pela posição original na resposta combinada com a identidade da execução. Filtros preservam essa posição, e a interface pode exibir o ID da regra como referência. Preservar `username: null` na AUTH-001 e `failure_count: null` na AUTH-003. Alertas indicam possível comportamento suspeito. A API atual fornece os campos do alerta sem ID próprio ou severidade. [Schema dos alertas](../backend/models/schemas.py#L165), [Decisões do backend](decisoes-backend.md#L95)

## Design System e atributos de qualidade

- **Design System.** Preparar temas claro e escuro com CSS custom properties e tokens semânticos para superfícies, texto, contraste, foco e feedback. Primitivos em `components/ui/` usam os tokens. Composições compartilhadas e componentes de domínio mantêm suas responsabilidades próprias. A identidade em refinamento fornecerá as definições visuais, incluindo cores, tipografia e versões autorizadas da logo.
- **Acessibilidade.** Layout responsivo, navegação por teclado, foco visível, nomes de controles e feedback acessíveis. Identificar status e evidências com texto ou sinais adicionais à cor. Animações são intencionais, deixam os controles utilizáveis e respeitam `prefers-reduced-motion`.
- **Segurança e privacidade.** Trabalhar exclusivamente com dados sintéticos. Tratar arquivos e campos como dados, usando `JSON.parse` e renderização textual. Manter logs, IPs, contas, resultados e evidências exclusivamente em memória, sem `localStorage`, `sessionStorage` ou IndexedDB. Excluir conteúdo dos lotes de logs, telemetria e mensagens técnicas do cliente. [Design existente](design.md#L68)
- **Desempenho.** Aplicar 10.000 eventos e 2.097.152 bytes ao corpo final. O backend valida os bytes antes do parse e mantém a palavra final. Paginar os eventos no cliente e indexar o lote submetido uma vez por snapshot. Exercitar volumes de fronteira e resultados com muitos alertas. Os números documentados no backend são medições locais. [Limites](../backend/config.py#L16), [Middleware](../backend/api/middleware.py#L16), [Medições registradas](relatorio-backend.md#L292)

## Contrato vigente e evolução

O PRD lista perguntas sobre alerta, formato de erro, alvo da AUTH-003 e habilitação. O design preliminar descreve `target`, um `model_validator` para IDs duplicados e campos de erro em português. A implementação usa `source_ip` e `username`, verifica duplicatas no serviço após a validação de forma e fornece o envelope de erro com nomes de campo em inglês. A ordenação de alertas inclui um terceiro critério, os IDs de evidência. `validation` é sempre uma chave da resposta de sucesso e vale `null` quando nenhuma regra tem alvos para comparar. A orientação de copiar `.env.example` no README não corresponde a um arquivo presente no checkout. Os padrões do backend permitem a primeira execução sem esse arquivo. [Perguntas do PRD](prd.md#L281), [Design preliminar](design.md#L36), [Serviço de validação](../backend/services/validator.py#L52), [README do backend](../README.md#L100)

Entregar a primeira fatia vertical e ampliar dentro do MVP aprovado conforme o plano. Habilitação individual e severidade formal exigem alinhamento com o backend e, se aprovadas, critérios, atualização de contrato e cobertura de integração. Bibliotecas condicionais entram por necessidade demonstrada. As decisões e seus estados constam dos ADRs. [Decisões do frontend](decisoes-frontend.md), [Plano do frontend](frontend-plan.md)

