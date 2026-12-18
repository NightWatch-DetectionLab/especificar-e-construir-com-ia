# Decisões do frontend

Registro da consolidação da arquitetura do NightWatch Detection Lab. **Aceita** identifica uma decisão da fundação ou do escopo do MVP. **Proposta** identifica um detalhamento sujeito à revisão. **Pendente de alinhamento** depende de acordo entre frontend e backend. **Decidida** registra um alinhamento que já foi resolvido na spec. **Adiada** indica uma opção condicionada a necessidade futura. As decisões aceitas orientam a implementação após a revisão humana. [Arquitetura](architecture.md), [Plano de implementação](frontend-plan.md)

## ADR-FE-01 — Arquitetura cliente-servidor e organização por funcionalidades

- **Status** — Aceita.
- **Contexto** — O motor Python já funciona atrás de uma API e o produto tem seis responsabilidades de interface identificadas.
- **Decisão** — Manter clientes e servidor independentes no mesmo repositório, com a estrutura existente do backend preservada. Organizar o frontend em ingestion, detection rules, analysis, alerts, events e scenario validation. A página compõe as features e `analysis` coordena a requisição.
- **Justificativa** — Limites por funcionalidade aproximam regras de apresentação, testes e código que muda junto. Separar transporte, estado e apresentação concentra a autoridade de detecção na API.
- **Alternativas consideradas** — Organização apenas por tipo de arquivo, mais rápida para começar e menos localizada à medida que o fluxo cresce. Motor no navegador, com benefício offline e custo de duplicação do domínio.
- **Consequências** — Dependências apontam para contratos, primitivos e serviços comuns conforme a responsabilidade. A composição na página evita dependências circulares entre features. Pastas surgem com suas primeiras responsabilidades reais. [Design técnico](design.md#L49)

## ADR-FE-02 — Stack da fundação

- **Status** — Aceita.
- **Contexto** — O PRD define React, TypeScript e Vite. A revisão aprovou as ferramentas de interface, qualidade e teste.
- **Decisão** — Usar React, TypeScript strict, Vite, Tailwind CSS, shadcn/ui, Lucide React, Motion (Framer Motion), ESLint, Prettier, Vitest e React Testing Library. Usar Radix UI conforme os componentes de shadcn/ui selecionados.
- **Justificativa** — A stack combina os requisitos do PRD com ferramentas de desenvolvimento, interface e teste apropriadas ao escopo de uma página.
- **Alternativas consideradas** — Componentes feitos inteiramente à mão, com menos dependências e mais trabalho de interação e acessibilidade. Adotar uma suíte ampla de UI, com mais componentes prontos e maior custo de adaptação à identidade.
- **Consequências** — Incorporar os componentes da fundação conforme o trabalho previsto no plano. A escolha de componentes e seus comportamentos acessíveis passa por validação no navegador. [Stack no PRD](prd.md#L45)

## ADR-FE-03 — Estado da análise e consistência entre execuções

- **Status** — Aceita.
- **Contexto** — Usuários podem editar configuração, trocar o lote, cancelar ou reenviar enquanto uma análise está pendente.
- **Decisão** — Usar `useReducer` no ciclo de análise e `useState` para estado local. Introduzir Context quando houver compartilhamento real. Separar **Analysis Draft**, **Submitted Snapshot** imutável e **Analysis Result** associado à execução que o produziu.
- **Justificativa** — A associação explícita protege métricas e evidências de alterações posteriores ao envio. Transições do reducer permitem testar a concorrência com ações determinísticas.
- **Alternativas consideradas** — Vários estados locais independentes, simples para um formulário estático e mais suscetíveis a combinações inválidas. Store global imediata, com maior custo para o fluxo atual.
- **Consequências** — Troca de lote, cancelamento e reenvio invalidam a execução anterior. Respostas só são aplicadas à execução ativa. Um resultado já publicado permanece associado ao seu snapshot ao editar o rascunho.

## ADR-FE-04 — Comunicação HTTP centralizada

- **Status** — Aceita.
- **Contexto** — A API usa JSON, respostas de erro estruturadas e CORS por origem. O navegador precisa lidar também com falhas fora do formato da aplicação.
- **Decisão** — Usar Fetch API e `AbortController`, com URL-base por ambiente. Distinguir status HTTP, payload inesperado, falha de transporte e cancelamento. Usar `X-Request-ID` quando disponível e verificar a identidade ativa antes de aplicar a resposta.
- **Justificativa** — Fetch atende ao contrato atual e o cancelamento nativo reduz a espera do cliente. A proteção por identidade resolve a condição de corrida mesmo com respostas tardias.
- **Alternativas consideradas** — Axios, que oferece interceptadores e adicionaria uma dependência. Chamadas dispersas em componentes, com custo de repetir configuração e tratamento de erros.
- **Consequências** — Um cliente concentra detalhes de transporte. HTTP 200 com divergência de cenário e HTTP 200 sem alertas são resultados válidos. [Rotas](../backend/api/routes.py#L18), [Erros](../backend/api/errors.py#L19)

## ADR-FE-05 — Importação de amostras, arrays e envelopes

- **Status** — Aceita. Em 17/12/2026 decidiu-se manter a importação de arquivo próprio e atualizar `spec.md`, `padroes.md`, PRD, design e plano (Jornada 5 da spec). Decisão de projeto.
- **Contexto** — O backend exige um objeto com `events`. O laboratório fornece envelopes, alguns com expectativas, regras customizadas e erros intencionais.
- **Decisão** — Aceitar arquivo JSON próprio sintético ou amostra. Envolver arrays em `{events: [...]}` no frontend e aceitar o envelope com `events`, `rules` e `expected_targets`. Preencher controles a partir dos campos explícitos e aplicar padrões somente nas omissões. Preservar dados inválidos, campos extras e posição dos eventos durante a edição. Verificar até 10.000 eventos e 2.097.152 bytes do corpo JSON final em UTF-8.
- **Justificativa** — O array facilita a ingestão de lotes simples e o envelope permite reproduzir cenários da API. Preservar a entrada torna os erros rastreáveis à origem.
- **Alternativas consideradas** — Aceitar apenas envelopes, com menor adaptação e menos flexibilidade. Corrigir e filtrar o JSON automaticamente, com risco de esconder erros ou alterar a análise.
- **Consequências** — Diferenciar sintaxe ilegível, erro de limite e 422 de schema ou domínio. O envelope 06 sem edições continua produzindo erros de eventos e parâmetro. [Entrada](../backend/models/schemas.py#L144), [Fixture inválida](../examples/requests/06_lote_invalido.json)

## ADR-FE-06 — Identidade local de alertas e resolução de evidências

- **Status** — Aceita.
- **Contexto** — Alertas trazem `rule_id` e `evidence_ids`. A API não retorna os eventos ou um ID persistente de alerta.
- **Decisão** — Usar posição original do alerta combinada com a identidade da execução. Indexar os eventos do snapshot por ID e resolver as evidências na ordem fornecida. Preservar os campos nullable e explicitar o fuso da apresentação.
- **Justificativa** — A posição original é determinística na resposta e permanece estável durante filtros. O índice permite localizar os eventos corretos sem alterar o lote.
- **Alternativas consideradas** — Chave composta de regra e evidências, válida se sua unicidade for garantida no resultado. Buscar linearmente em cada seleção, de implementação direta e com trabalho repetido em lotes grandes.
- **Consequências** — A chave é interna à tela e à execução. A posição na lista filtrada fica reservada à apresentação. Um mesmo evento pode servir de evidência para mais de um alerta. [Alertas](../backend/models/schemas.py#L165), [Ordenação](../backend/models/alert.py#L25)

## ADR-FE-07 — Busca, filtros e paginação de eventos

- **Status** — Aceita.
- **Contexto** — A tabela completa deve permitir inspecionar até 10.000 eventos do snapshot em memória.
- **Decisão** — Filtrar e buscar sobre o lote completo no cliente e paginar a lista resultante. Manter identificação e acesso a evidências do alerta selecionado entre páginas.
- **Justificativa** — A paginação limita o trabalho de renderização e mantém busca e filtros coerentes com todos os dados da execução.
- **Alternativas consideradas** — Renderizar todas as linhas, com código inicial curto e custo maior no navegador. Virtualização, com renderização eficiente e mais complexidade de foco e navegação.
- **Consequências** — Ajustar a página quando os filtros reduzirem a lista. Cobrir navegação por teclado, estado sem resultados e evidências fora da página atual. [Limite de eventos](../backend/config.py#L16)

## ADR-FE-08 — Temas e fronteiras do Design System

- **Status** — Aceita.
- **Contexto** — A identidade visual está em desenvolvimento paralelo.
- **Decisão** — Preparar temas claro e escuro com tokens semânticos em CSS custom properties. Separar primitivos, componentes compartilhados e componentes de domínio.
- **Justificativa** — Os componentes podem ser construídos e verificados enquanto os valores oficiais são refinados.
- **Alternativas consideradas** — Classes com cores específicas por tela, de aplicação inicial simples e alta dispersão de valores. Adiar toda a fundação visual até a identidade final, com impacto na integração.
- **Consequências** — Valores cromáticos, tipografia e logo virão do Design System aprovado. Verificar responsividade, contraste, teclado, foco visível e estados nos dois temas.

## ADR-FE-09 — Animações e preferência de movimento

- **Status** — Aceita.
- **Contexto** — A interface precisa comunicar mudança de estado sem prejudicar uso por teclado ou leitura.
- **Decisão** — Usar Motion quando a animação tiver função na interação. Respeitar `prefers-reduced-motion` e manter ações e feedback operáveis durante as transições.
- **Justificativa** — A comunicação do estado continua acessível com movimento reduzido e sem espera por uma animação.
- **Alternativas consideradas** — CSS para transições simples. Animações mais elaboradas com ferramenta adicional, sujeitas a necessidade.
- **Consequências** — Testar estado final, disponibilidade dos controles e comportamento com movimento reduzido. GSAP permanece condicionado ao ADR-FE-16.

## ADR-FE-10 — Contratos TypeScript orientados pela implementação

- **Status** — Aceita.
- **Contexto** — PRD, design preliminar e documentação de referência contêm descrições com níveis diferentes de atualização.
- **Decisão** — Usar schemas Pydantic e comportamento implementado como fonte de verdade. Espelhar os campos em TypeScript strict e conferir os tipos com OpenAPI e fixtures. Tratar o JSON importado inicialmente como `unknown` e distinguir entrada parcial de resposta preenchida.
- **Justificativa** — A fronteira tipada explicita campos opcionais e nullable sem descartar entradas inválidas durante a importação.
- **Alternativas consideradas** — Geração de tipos por OpenAPI, útil se a frequência de mudanças justificar a automação. Copiar apenas os tipos publicados no guia, com risco de seguir uma descrição desatualizada.
- **Consequências** — Mudanças de contrato exigem rever os tipos e casos de teste. `validation: null` e a semântica de expectativas omitidas, nulas e vazias devem ser verificadas. [Schemas](../backend/models/schemas.py#L125), [Tipos documentados](api.md#L225)

## ADR-FE-11 — Testes de fluxo e fixtures compartilhadas

- **Status** — Aceita.
- **Contexto** — O backend possui requisições e respostas versionadas e testes de correspondência.
- **Decisão** — Usar Vitest e React Testing Library para funções, transições e fluxos de interface. Reaproveitar exemplos existentes e complementar com casos de transporte, cancelamento e respostas fora de ordem. Exercitar a fatia vertical no navegador contra a API local.
- **Justificativa** — Fixtures do repositório cobrem formas reais do contrato e testes de interface exercitam erros específicos do cliente.
- **Alternativas consideradas** — Mocks inteiramente sintéticos, rápidos para criar e mais sujeitos a divergência. Automatizar toda a integração com Playwright desde o início, com custo adicional de setup.
- **Consequências** — Respostas de referência ficam no contexto de testes. Lotes extremos são gerados para testes de limite. A integração real depende do ambiente Python e da origem do navegador configurados. [Testes de exemplos](../tests/test_examples.py#L13), [Lotes extremos](../examples/lotes_extremos.py#L30)

## ADR-FE-12 — Privacidade e retenção em memória

- **Status** — Aceita.
- **Contexto** — O PRD limita o laboratório a dados sintéticos. Eventos carregam IPs, contas e IDs.
- **Decisão** — Manter lotes, logs, resultados e evidências somente em memória. Excluir conteúdo de armazenamento do navegador, logs e telemetria. Renderizar valores importados como texto.
- **Justificativa** — A análise é efêmera e a retenção local aumenta a exposição de dados sem apoiar o fluxo acadêmico.
- **Alternativas consideradas** — Restaurar lotes via localStorage ou sessionStorage, com retenção do conteúdo. Persistir histórico em IndexedDB, com maior complexidade e escopo.
- **Consequências** — Recarregar a página descarta o estado de análise. Diagnóstico de requisições usa status e o ID de correlação disponível. [Privacidade no design](design.md#L78)

## ADR-FE-13 — Idioma e convenções

- **Status** — Aceita.
- **Contexto** — A aplicação e a documentação se destinam ao público brasileiro, e o contrato usa identificadores técnicos em inglês.
- **Decisão** — Usar português brasileiro na interface e documentação. Nomear diretórios, componentes, funções e variáveis em inglês. Preservar identificadores da API e manter textos de apresentação separados da lógica quando apropriado.
- **Justificativa** — Facilita a leitura pelo público e a correspondência entre código e contrato.
- **Alternativas consideradas** — Interface em inglês, mais próxima de parte da terminologia do backend e menos alinhada ao público. Infraestrutura de internacionalização imediata, com esforço adicional.
- **Consequências** — Os rótulos apresentados podem ser em português, com `AUTH-00x` preservado. Internacionalização fica condicionada a demanda futura.

## ADR-FE-14 — Habilitação individual das regras

- **Status** — Decidida: as três regras sempre rodam, conforme a spec (15/12/2026).
- **Contexto** — O motor atual executa todas as regras e o schema rejeita campos extras.
- **Decisão** — O MVP configura parâmetros e executa as três regras. Uma eventual extensão requer suporte formal no backend e acordo sobre métricas e validação para regras desabilitadas.
- **Justificativa** — O comportamento exibido deve corresponder às regras que o servidor realmente executou.
- **Alternativas consideradas** — Executar sempre as três, como no contrato atual. Evoluir o contrato para permitir seleção explícita. Ocultar resultados de uma regra seria apenas um filtro de apresentação.
- **Consequências** — Requisições do MVP omitem `enabled`. O filtro de alertas preserva os resultados da análise. [Registro de regras](../backend/detection/engine.py#L26), [Parâmetros aceitos](../backend/models/rules.py#L120)

## ADR-FE-15 — Severidade formal dos alertas

- **Status** — Decidida para esta entrega: sem severidade e sem identificador próprio de alerta. Incluir exige uma nova especificação.
- **Contexto** — O contrato descreve indicadores de comportamento suspeito sem severidade explícita.
- **Decisão** — Exibir regra, explicação e evidências na entrega inicial. Avaliar severidade formal com critérios documentados e alinhamento com o backend.
- **Justificativa** — Uma classificação só é interpretável se houver semântica acordada e verificável.
- **Alternativas consideradas** — Manter a apresentação baseada em regra e evidência. Acrescentar severidade ao contrato com critérios, exemplos e testes.
- **Consequências** — O frontend apresenta os alertas sem classificação arbitrária. Uma evolução futura afeta contrato, cópia, acessibilidade e testes. [Decisões sobre alertas](decisoes-backend.md#L100)

## ADR-FE-16 — Dependências condicionais

- **Status** — Adiada.
- **Contexto** — O fluxo de uma página tem requisitos suficientes com a fundação aprovada.
- **Decisão** — Reavaliar Recharts se houver necessidade de visualização, GSAP para animação elaborada, Playwright para automação ponta a ponta, Zustand quando o estado compartilhado justificar, React Router quando houver navegação entre páginas, bibliotecas de formulários e validação em runtime diante de complexidade concreta, e i18n para mais idiomas.
- **Justificativa** — A inclusão deve resolver uma necessidade observada e justificar seu custo de manutenção.
- **Alternativas consideradas** — Adotar utilitários nativos e a stack aprovada no MVP. Selecionar bibliotecas específicas ao surgir um requisito que exceda essa fundação.
- **Consequências** — Cada inclusão futura pede justificativa, critério de adoção e verificação no fluxo afetado.

## ADR-FE-17 — Arquitetura de informação do produto

- **Status** — Aceita (sprint de refinamento; aguarda validação humana).
- **Contexto** — Com as cinco visões do MVP integradas, a navegação por etapas técnicas (Lote, Resultado, Validação) não refletia o uso: configurar e importar são atividades de laboratório; o resultado é a visão principal.
- **Decisão** — Três grupos: **Análise** (Painel, Eventos), **Investigação** (Alertas; Observatório quando estiver operacional) e **Laboratório** (Regras de detecção, Amostras e importação). "Resultado" passa a ser **Painel**, visão inicial, com ação para carregar amostra ou importar arquivo quando não há lote; a **validação de cenário** é uma aba contextual do Painel; **Lote** passa a **Amostras e importação**; as regras têm visão própria; **Alertas** preserva a investigação de evidências. O Observatório fica fora do menu até estar operacional (`OBSERVATORY_OPERATIONAL` em `layouts/views.ts`). O selo "Aprovada/Divergente" da validação aparece no item Painel, com texto "cenário aprovado/divergente" para leitores de tela.
- **Justificativa** — Mantém a "tela principal" do PRD (importar → configurar → executar → inspecionar) e os quatro estados (inicial, erro, resultado, validação), com a validação como parte do resultado. O estado das regras continua único (rascunho de `useAnalysis`); as visões só o apresentam.
- **Alternativas consideradas** — Manter as cinco visões lineares. Introduzir um roteador (continua adiado, ADR-FE-16).
- **Consequências** — Sem mudança de contrato, estado ou snapshots. Testes e documentação do App Shell passam a usar os novos nomes.

## ADR-FE-18 — `features/analysis` como núcleo compartilhado

- **Status** — Aceita (registrada na sprint de refinamento; aguarda revisão humana).
- **Contexto** — A QA e a verificação de integração mostraram que `alerts`, `events`, `observatory`, `scenario-validation`, `ingestion` e `detection-rules` importam de `features/analysis` (estado, `identifyAlerts`/evidências, `EvidenceSelection`, `FailurePanel`), e que `analysis/submission.ts` importa `ingestion/limits` (ciclo de módulos sem efeito em execução). `detection-rules` também importa de `ingestion`.
- **Decisão** — `features/analysis` é o núcleo: dono do estado da análise, do snapshot e da identidade de alertas e evidências; as demais features podem importá-lo, e `detection-rules` pode importar `ingestion`. Entre as demais, a regra continua: features não se importam entre si; quem as conecta é a página. O conjunto atual de arestas está travado por `tests/qa2-static-guards.test.ts`: uma aresta nova reprova o teste e exige revisar este ADR.
- **Justificativa** — Mover esses módulos agora aumentaria o risco sem ganho funcional; o acoplamento é unidirecional em torno do snapshot, que é a fonte de verdade.
- **Alternativas consideradas** — Mover `evidence`, `state`, `submission` e `failure-panel` para `lib/` ou `components/shared` (reorganização possível na próxima etapa, junto com a quebra do ciclo `analysis` ↔ `ingestion`).
- **Consequências** — Reorganização estrutural fica como pendência explícita, não como dívida escondida.

## ADR-FE-19 — Experiência inicial com cenário demonstrativo

- **Status** — Aprovada como decisão de produto (implementada) e mantida em 17/12/2026, como **demonstração inicial**; a execução manual sob demanda continua. `spec.md` (Jornada 1) e `padroes.md` (1.3 item 1 e INV-13) foram atualizados. Segue desligável (remover `autoStartDemo` em `app/App.tsx`) caso a primeira análise deva depender de um clique. A execução manual após trocar de cenário e o catálogo em Amostras e importação permanecem.
- **Contexto** — Hoje a pessoa precisa ir a Amostras e importação, escolher um lote e executar antes de ver o Painel. A decisão de Product Design é que o Painel seja a porta de entrada, utilizável sem esse pré-requisito.
- **Decisão** — O Painel é a visão inicial e, com `AnalysisPage autoStartDemo` (ligado em `app/App.tsx`): (1) o rascunho do estado de análise existente (`useAnalysis`) recebe a amostra oficial 04 como cenário demonstrativo; (2) quando `GET /api/health` responde, a análise roda **uma única vez**, pela API real; (3) o Painel mostra "Dados sintéticos de demonstração" e um seletor rápido de cenários (os cinco lotes oficiais); (4) a execução manual continua no cabeçalho de execução; (5) a execução é a mesma para todos os módulos, pois a fonte de verdade é o `useAnalysis`, sem segunda cópia. Trocar de cenário só carrega o lote e descarta o resultado anterior (invalidação já existente); executar é sempre ação explícita. Trocar de visão ou de tema nunca reexecuta. Com a API indisponível, nada é executado nem inventado: o Painel avisa, mantém o lote carregado e a execução automática acontece quando a API responder, se a pessoa ainda não tiver trocado de lote nem executado.
- **Justificativa** — Mostra valor imediato e reduz atrito, sem tocar em contrato, reducer ou serviços; a origem do lote continua metadado local.
- **Compatibilidade acadêmica** — A jornada prevista (`docs/architecture.md`: "A pessoa escolhe amostra ou arquivo…"; PRD: importar → configurar → executar → inspecionar; primeira entrega vertical "amostra → análise → métricas → alerta → evidência") continua inteira: o catálogo detalhado e a importação seguem em Laboratório → Amostras e importação, e o seletor rápido do Painel é a mesma escolha de amostra em outro lugar. **Diferença registrada:** a análise inicial é disparada sem clique, o que difere de "a pessoa executa a análise" (documentada como exceção de demonstração). Se o critério de aceite exigir a escolha e o clique explícitos na demonstração, basta remover `autoStartDemo` em `App.tsx` (uma linha): o Painel passa a abrir vazio, com a ação "Carregar amostra ou importar arquivo", e nada mais muda.
- **Alternativas consideradas** — Carregar o cenário sem executar (exige clique, mas o Painel abre sem resultado); executar também ao trocar de cenário no seletor (mais fluido, porém é uma execução disparada por seleção; fica para decisão da pessoa responsável).
- **Consequências** — Testes em `tests/demo-start.test.tsx` (uma execução, sem reexecução por navegação/tema, API indisponível, troca de cenário). Dados e resultados continuam só em memória.


## ADR-FE-20 — Aviso "alerta é possibilidade" (App Shell, seis visões)

- **Status** — Aprovada e implementada pela sprint de integração, dentro do escopo de conformidade. Decisão técnica do orquestrador, a revisar pelas autoras.
- **Contexto** — SPEC CS-32, constituição (princípio 1) e PAD INV-11 exigem deixar claro que um alerta indica um possível comportamento suspeito, não uma invasão confirmada. A verificação de conformidade (grep em `src/`) mostrou o aviso só no Observatório.
- **Decisão** — Criar `AlertDisclaimer` (`src/components/shared/alert-disclaimer.tsx`): nota (`role="note"`) de texto fixo ("possível comportamento suspeito, não uma invasão confirmada. A conclusão depende da investigação humana."), com ícone e sem depender de cor. Exibi-lo no Painel (`results-overview.tsx`) quando há alertas e em Alertas (`alerts-view.tsx`). Sem alertas, o Painel não mostra o aviso (resultado válido). Teste: `tests/alert-disclaimer.test.tsx`.
- **Justificativa** — Atende o requisito onde o analista lê alertas, sem mexer em contrato, reducer ou serviços.
- **Alternativas consideradas** — Aviso em todas as telas (a constituição diz "toda tela e mensagem"); aviso no cabeçalho global. Não adotadas por escopo; Eventos, Amostras e Regras ficam sem o aviso.
- **Consequências** — Conformidade com CS-32 marcada como "Parcialmente atendido" até a confirmação humana do escopo. [Matriz](conformidade-academica.md)
- **Atualização (17/12, `dc140b2`)** — O aviso passou a ser **um único componente no App Shell** (`alert-disclaimer.tsx` em `app-shell.tsx`, no fim de `main`), nas seis visões; os avisos inline do Painel e de Alertas foram removidos; o aviso específico do Observatório permanece. Texto: "Alertas indicam possíveis atividades suspeitas e não confirmam, isoladamente, um incidente de segurança." Verificado no Edge real: exatamente uma nota dentro de `main` nas seis visões, em dois temas, a 1440 e 375 px, sem rolagem horizontal. A decisão anterior (só Painel e Alertas) fica como histórico; a alternativa "aviso em todas as telas" foi adotada de fato. Teste: `tests/alert-disclaimer.test.tsx`.

## ADR-FE-21 — Identidade canônica de IP no cliente

- **Status** — Aprovada e implementada (decisão de 17/12/2026, 00:37). Sequência real: na sprint anterior, às 00:31 do mesmo dia, o agente (Claude Code) aceitou e documentou a grafia como limitação e deixou a escolha como pendência humana, por duplicar no cliente uma regra da API; foi então autorizada uma correção apenas no frontend, com a alternativa de preservar os dados e documentar se não fosse segura.
- **Contexto** — A API canonicaliza os IPs dos alertas (`2001:0DB8::0001` vira `2001:db8::1`), mas as evidências citam os eventos com a grafia original. Com o IP tratado como texto, o mesmo endereço aparecia em dois nós do Observatório e "IPs distintos" contava grafias (33 de 120 alertas do lote seed 2026 com 10.000 eventos tinham evidências em grafia diferente).
- **Decisão** — Criar `frontend/src/lib/ip.ts` (`canonicalIp`, `sameIp`), equivalente ao `ipaddress` do Python (igual em 3.052 casos). Usar **somente para comparar, agrupar e chavear**: IPs distintos do Painel e da prévia, entidades dos alertas, nós e arestas do Observatório, busca em Alertas e Eventos. O valor original do evento, o payload e o snapshot permanecem intactos; entradas inválidas não são convertidas; o escopo IPv6 (`%eth0`) é preservado como veio. O rótulo do nó do Observatório mostra o valor canônico.
- **Justificativa** — Elimina nós duplicados e contagens infladas sem tocar no contrato nem no backend.
- **Alternativas consideradas** — Aceitar e documentar a limitação (adotada provisoriamente pelo agente até a decisão). Alterar o backend (não autorizado).
- **Consequências** — A interface passa a conter uma regra de equivalência de IP que duplica a da API; por isso há teste de paridade com o Python. Verificado no Edge contra lotes do gerador: "IPs distintos" = endereços reais (81, 828 e 926, e não 90, 1.057 e 1.169), sem nós de IP com 0 eventos por causa de grafia. Testes: `tests/ip-canonical.test.ts`, `tests/ip-identity-features.test.ts`. Commit `c71d804`.
- **Limitação** — A forma do IPv4-mapeado (`::ffff:1.2.3.4`) segue o Python 3.13; em 3.11 ou 3.12 a API devolveria `::ffff:102:304`. Só afeta o rótulo exibido; a identidade interna é consistente.

## ADR-FE-22 — Variação B do plano de amostras (registro da escolha)

- **Status** — Escolha confirmada em 17/12/2026. O `docs/plano.md` (Roberta) já trazia "Recomendação: Variação B" e, em "Decisões", "Variação B (amostras em `frontend/public/samples/`, backend sem mudanças)"; o feedback do laboratório de 16/12 leu o plano como "falta escolher". O plano foi atualizado para registrar a escolha definitiva.
- **Contexto** — O plano comparava a Variação A (catálogo de amostras no backend, com módulo e duas rotas novas e mudança de contrato) e a Variação B (amostras estáticas junto da tela, backend como está). O backend já estava completo e testado quando a interface começou.
- **Decisão** — Variação B. As amostras ficam em `frontend/public/samples/` e a interface envia os eventos para o `POST /api/analyze` existente. O backend não foi alterado pela integração (verificado: `backend/`, `tests/`, `docs/api.md` idênticos aos da branch acadêmica).
- **Justificativa** — A do próprio plano: a B entrega todas as jornadas sem mexer no que funciona, não muda o contrato da API e mantém as amostras cobertas por pytest e por teste do frontend (`tests/api-examples.test.ts`, que confere as amostras publicadas contra `examples/requests/`).
- **Alternativas consideradas** — Variação A: garantiria "só amostras" no servidor, ao custo de rotas novas, mudança de contrato e cerca de 30 testes de API afetados se `/api/analyze` fosse removida. Preservada no `plano.md` como alternativa considerada; não foi implementada.
- **Desvios em relação ao plano B (registrados, não corrigidos aqui)** — (1) O plano previa 10 amostras e o código publica 5 (`01` a `05`), mais a execução inicial automática da 04 (ADR-FE-19). (2) O plano previa um `index.json`; o catálogo é declarado em `frontend/src/features/ingestion/samples.ts`. (3) O plano B dizia "sem upload", e a interface também importa um arquivo JSON próprio (ADR-FE-05); a spec, o `padroes.md`, o PRD, o design e o plano foram atualizados em 17/12/2026. (4) A estrutura do frontend segue `src/features/` e não a árvore sugerida no plano.
- **Consequências** — A regra "só dados sintéticos" depende da tela, não do servidor. A importação de arquivo próprio foi mantida e incorporada à spec em 17/12/2026 (ADR-FE-05).

## Decisões pendentes

Resolvidas em 17/12/2026 (documentação atualizada): importação de arquivo próprio (ADR-FE-05, spec Jornada 5), execução inicial de demonstração (ADR-FE-19), variação B (ADR-FE-22), IPv6 (ADR-FE-21), escopo do aviso CS-32 (ADR-FE-20), regras sempre ativas (ADR-FE-14) e alertas sem severidade (ADR-FE-15).

Ainda aberta:

- **Amostra do gerador no catálogo.** Incluir `sinteticos_00100.json` (100 eventos, seed 2026) como `g01_...` exige novo literal em `OfficialSampleId`, entrada em `samples.ts`, ajuste de três testes e um sexto botão (mudança visual). Opcional.
