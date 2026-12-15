# Plano incremental do frontend

A entrega acadêmica está prevista para 18/12/2026. Após a revisão humana destes documentos, a primeira entrega funcional será **amostra → análise → métricas → alerta → evidência**. A sequência abaixo descreve dependências e critérios de conclusão. As etapas 7 e 9 começam com recortes pequenos para validar esse fluxo logo após a etapa 6. A identidade visual pode avançar em paralelo à implementação. [Arquitetura](architecture.md), [Decisões aprovadas](decisoes-frontend.md)

## Pré-requisitos para integração real

- Verificar no ambiente da demonstração a disponibilidade de Python 3.11 ou superior. Os comandos `python` e `py` não apareceram no `PATH` do shell da consolidação. Confirmar o interpretador disponível antes de preparar o ambiente, inclusive o executável do ambiente virtual se já existir. [Requisito do projeto](../pyproject.toml#L1)
- Na fase de implementação, preparar o ambiente conforme o README, usando `requirements.txt` para executar a API ou `requirements-dev.txt` para incluir pytest e Ruff. A partir de `roberta-e-victoria/`, executar `python -m uvicorn backend.main:app --reload` com o Python desse ambiente. Conferir a base IANA usada pela AUTH-003, com `tzdata` previsto para Windows. [Tutorial do backend](../README.md#L18), [Dependências](../requirements.txt#L1)
- Verificar `GET /api/health` e enviar a requisição 01 para `POST /api/analyze`. Confirmar a URL-base e a origem real do Vite, incluindo a possibilidade de ler `X-Request-ID` nas respostas em que estiver presente. O backend permite, por padrão, `http://localhost:5173` e `http://127.0.0.1:5173`. Usar `NIGHTWATCH_CORS_ORIGINS` quando a origem escolhida for diferente. [Configuração](../backend/config.py#L34), [CORS](../backend/main.py#L31), [Amostra 01](../examples/requests/01_forca_bruta.json)
- Registrar resultados da execução quando esses passos forem realizados. O relatório do backend contém verificações históricas, e esta consolidação fez revisão documental. [Relatório do backend](relatorio-backend.md#L56)

## Etapas essenciais

### 1. Fundação do projeto e ferramentas

| Item | Planejamento |
|---|---|
| Objetivo | Criar a base independente do frontend após aprovação da revisão |
| Entregáveis | React, Vite, TypeScript strict, ESLint, Prettier e configuração inicial de Vitest e React Testing Library. Estrutura de entrada compatível com a arquitetura-alvo |
| Dependências | Revisão humana concluída e ambiente Node e gerenciador de pacotes disponíveis |
| Critérios de conclusão | Aplicação mínima abre, build verifica os tipos e as ferramentas têm comandos reproduzíveis. O backend permanece íntegro |
| Testes | Executar build, verificação de tipos, lint e um smoke test de renderização |

### 2. Contratos TypeScript e fixtures

| Item | Planejamento |
|---|---|
| Objetivo | Fixar a fronteira de dados para integração |
| Entregáveis | Tipos de requisição, resposta, erro, saúde, alertas, regras e cenário. Acesso reutilizável às requisições e respostas existentes como fixtures |
| Dependências | Etapa 1, schemas Pydantic, guia da API e exemplos |
| Critérios de conclusão | Tipos distinguem campos nullable, omissões, regras parciais de entrada e configurações completas de saída. JSON importado entra como `unknown`. Exemplos usados no produto mantêm os valores originais |
| Testes | Compatibilidade de fixtures 01–07, projeção de resultado e erro, expectativas omitidas, nulas, vazias e preenchidas. Usar geradores de 08–10 para fronteiras. [Testes de exemplos](../tests/test_examples.py#L13) |

### 3. Cliente HTTP e gerenciamento de estado

| Item | Planejamento |
|---|---|
| Objetivo | Executar análises sem misturar resultados entre requisições |
| Entregáveis | Cliente Fetch com URL-base por ambiente, `AbortController` e tratamento de respostas. Reducer com Analysis Draft, Submitted Snapshot e Analysis Result, associados ao identificador local da execução |
| Dependências | Etapas 1–2. Pré-requisitos Python para verificação real |
| Critérios de conclusão | Snapshot imutável reflete o payload enviado. O reducer aceita apenas a resposta da execução ativa. Troca de lote e cancelamento invalidam o envio, reenvio captura outro snapshot e edição preserva a associação do resultado publicado. Cabeçalho de diagnóstico é opcional |
| Testes | 200 com e sem alertas, 200 com cenário divergente, erros estruturados, JSON inesperado, falha de transporte, cancelamento, reenvio, resposta fora de ordem e troca de lote |

### 4. Fundação visual e App Shell

| Item | Planejamento |
|---|---|
| Objetivo | Dar suporte à tela única e às fronteiras do Design System |
| Entregáveis | App Shell responsivo, tokens semânticos em CSS custom properties, suporte a temas claro e escuro e primitivos com Tailwind CSS e shadcn/ui. Selecionar Radix UI conforme o componente, Lucide React para ícones e Motion para transições intencionais |
| Dependências | Etapa 1 e requisitos de acessibilidade. Valores da identidade dependem do Design System em desenvolvimento |
| Critérios de conclusão | Há regiões navegáveis por teclado, foco visível, estados com feedback acessível e suporte a movimento reduzido. A fundação pode receber os valores oficiais posteriormente |
| Testes | Navegação por teclado, layout em larguras diferentes, nomes acessíveis, estados nos dois temas e comportamento com `prefers-reduced-motion` |

### 5. Importação e configuração das regras

| Item | Planejamento |
|---|---|
| Objetivo | Preparar um rascunho fiel à origem, começando pela seleção da amostra 01 |
| Entregáveis | Seleção de amostras e arquivos JSON sintéticos, leitura de array e envelope, controles das três regras, restauração dos padrões e preenchimento do estado de expectativas quando presente. O editor de expectativas é concluído na etapa 8 |
| Dependências | Etapas 2–4, parâmetros do backend e fixtures de entrada |
| Critérios de conclusão | Array vira `{events: [...]}`. O envelope 04 preenche regras e expectativas. Omissões usam padrões, valores explicitamente inválidos e campos desconhecidos seguem identificáveis, e o caso 06 continua reproduzível. Validação de contagem e bytes usa o corpo JSON final |
| Testes | Array, envelope, JSON malformado, lote vazio, campos extras, `null` inválido em regra, parâmetros omitidos e restauração explícita. Exercitar exatamente 10.000 eventos e 2.097.152 bytes, e um item ou byte acima |

### 6. Execução da análise e métricas

| Item | Planejamento |
|---|---|
| Objetivo | Fechar o percurso até o resultado avaliado pela API |
| Entregáveis | Ação de executar, estados da análise, sumário por regra, mensagem da API e feedback para erros de validação, comunicação e falhas inesperadas |
| Dependências | Etapas 3–5, API local para prova real da integração |
| Critérios de conclusão | A amostra 01 devolve métricas e alerta AUTH-001. Lote com eventos sem alertas e lote vazio têm estados distintos. Erros de evento usam a posição enviada, e erros de parâmetro remetem ao controle correspondente |
| Testes | Fixtures 01, 05, 06 e 07, lote vazio, 413, 500 e falha de transporte. Diferenciar ausência de alertas de erro |

### 7. Alertas, detalhes e explorador de eventos

| Item | Planejamento |
|---|---|
| Objetivo | Explicar o resultado com evidências do lote correto |
| Entregáveis | Primeiro recorte com lista de alertas, detalhe e abertura da evidência da amostra 01. Depois, filtros por regra e tabela completa com ID, timestamp, IP, usuário, status, busca, filtros e paginação |
| Dependências | Etapas 2–3 e resultado da etapa 6 |
| Critérios de conclusão | Detalhes apresentam regra, explicação, IP, conta, intervalo e contagem quando disponíveis. Evidências são resolvidas pelo índice do snapshot, ficam acessíveis ao selecionar um alerta e são destacadas na tabela. A chave local permanece estável com filtros, os campos nullable são preservados e o fuso de apresentação fica explícito |
| Testes | A amostra 01 abre E01, E02, E04, E05 e E07. Usar 02 e 03 para casos de sucesso e campos nullable. Exercitar evidência em outra página, mesmo evento em mais de um alerta, filtro vazio, troca de alerta e troca de lote |

### 8. Validação de cenários

| Item | Planejamento |
|---|---|
| Objetivo | Comparar expectativas com a saída do motor na mesma análise |
| Entregáveis | Editor por regra e painel de resultado geral e por regra com esperados, detectados, ausentes e inesperados |
| Dependências | Etapas 2, 3, 5 e 6. AUTH-003 usa a conta no contrato vigente |
| Critérios de conclusão | Omissão ou `null`, lista vazia e lista preenchida são distinguíveis no formulário e na requisição. A interface usa a comparação calculada pela API. Controles refletem expectativas importadas no cenário 04 |
| Testes | Caso 04 com 200 e divergência na AUTH-003, cenário aprovado, lista vazia com e sem alertas, regras sem expectativas e alvos em formato de par na AUTH-002. [Testes de cenário do backend](../tests/test_scenario.py#L63) |

### 9. Integração, testes e acessibilidade

| Item | Planejamento |
|---|---|
| Objetivo | Verificar o fluxo real e a cobertura dos estados de uso |
| Entregáveis | Smoke test em navegador com backend real logo após o primeiro recorte da etapa 7. Revisão completa após a validação de cenários. Suíte de frontend, verificação de acessibilidade e registro dos resultados efetivamente observados |
| Dependências | Pré-requisitos Python e CORS para o smoke test. Para a rodada final, etapas 1–8 |
| Critérios de conclusão | Amostra → análise → métricas → alerta → evidência funciona no ambiente de demonstração. A revisão verifica navegação por teclado, foco, contraste, feedback acessível, responsividade e movimento reduzido. Confirmar que nenhum dado de análise é persistido |
| Testes | Casos de estado no Vitest e React Testing Library, verificação de tipo, lint e build, saúde e análise com API real, amostras 01 e 04, lote inválido, limites, CORS, cancelamento e troca rápida de lote |

### 10. Revisão e entrega

| Item | Planejamento |
|---|---|
| Objetivo | Preparar uma demonstração reproduzível e conferir o aceite acadêmico |
| Entregáveis | Revisão da rastreabilidade com o PRD, instruções de execução e roteiro da demonstração, com evidências dos testes que tiverem sido executados |
| Dependências | Etapa 9, revisão da dupla e confirmação dos artefatos acadêmicos exigidos |
| Critérios de conclusão | Pré-requisitos e comandos funcionam no ambiente da entrega. A demonstração cobre caso com alerta e evidência, caso sem alertas, lote inválido e comparação de cenário. Divergências remanescentes ficam registradas com seu impacto |
| Testes | Repetir a fatia vertical a partir de uma sessão nova, rodar as verificações finais e conferir a suíte backend no ambiente autorizado para a entrega. [Critérios do PRD](prd.md#L55) |

## Melhorias opcionais e dependências de alinhamento

- **Evoluções de contrato** — Habilitação individual de regras e severidade formal dependem de alinhamento entre Victória e Roberta e de critérios e schemas definidos. A configuração vigente executa as três regras e os filtros servem à apresentação dos alertas.
- **Ferramentas condicionais** — Recharts, GSAP, Playwright, Zustand, React Router, bibliotecas adicionais de formulários ou validação em runtime e i18n entram somente mediante necessidade demonstrada, conforme seus gatilhos no ADR-FE-16.
- **Otimizações condicionais** — Avaliar virtualização após medir a tabela paginada com dados representativos. Os limites de entrada existentes são critérios do produto. Metas de desempenho adicionais dependem de medição e acordo.

A implementação começa após revisão humana destes três documentos. A prioridade inicial é validar a fatia vertical com a amostra 01 e o backend já disponível.

