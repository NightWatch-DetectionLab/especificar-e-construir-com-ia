# NightWatch Detection Lab · Instruções compartilhadas

> **Nota de contexto (17/12/2026).** Este arquivo foi escrito na fase de preparação do desenvolvimento multiagente do frontend e é mantido como registro do processo. Algumas frases refletem aquele momento ("Trabalhe na branch `frontend`", "A Fatia 01a só começa após aprovação humana", "A preparação cobre… Não inclui implementação"). A implementação foi concluída e integrada na branch `integracao/entrega-academica`. O estado atual está em `docs/relatorio-frontend.md`, `docs/decisoes-frontend.md` e `docs/entregaveis.md`. Em caso de conflito, prevalecem o contrato da API e o código existente.

Estas instruções se aplicam a `roberta-e-victoria/` e seus subdiretórios. Trabalhe na branch `frontend` e confira a branch e o estado do Git antes de editar. O commit `9b38e06` é o marco da Etapa 07, que entregou o cliente HTTP e o estado da análise.

## Referências e precedência

- Escopo do MVP e sequência de trabalho em [PRD](docs/prd.md) e [plano do frontend](docs/frontend-plan.md). Consulte os status das decisões em [ADRs do frontend](docs/decisoes-frontend.md) e a organização das camadas em [arquitetura](docs/architecture.md).
- Para integração, consulte a [API](docs/api.md), os [schemas do backend](backend/models/schemas.py), os [tipos TypeScript](frontend/src/types/), os [exemplos versionados](examples/) e os [testes do frontend](frontend/tests/). A implementação da API e seus testes definem o contrato em caso de divergência com material histórico ou demonstrativo.
- Para o Design System da interface, use o [DS Essencial v0.2](docs/design-system/ds-essencial-v0.2.md). O handoff da primeira fatia está em [docs/handoffs/claude-code-fatia-01.md](docs/handoffs/claude-code-fatia-01.md). Em caso de dúvida, prevalecem o contrato da API e o código existente, depois as decisões aprovadas, depois o handoff.
- Para marca, use o manual v1.0 e o pacote `marca-oficial` da NightWatch Knowledge Base v2. Para cor, use `NIGHTWATCH_COLOR_FOUNDATIONS.md` e os tokens v0.1 como baseline cromática. Consulte o índice do NightWatch Claude Context para localizar a seleção usada no Claude Projects. Propostas pendentes, demonstrações e mockups exigem validação antes de virar especificação.

## Responsabilidades e integração

O Claude Code é o principal responsável pela implementação do frontend, visual e funcional. O Codex fica reservado para revisões técnicas pontuais.

| Agente | Responsabilidade principal |
| --- | --- |
| Claude Code (agente principal) | Coordena as tarefas, integra os resultados e implementa o frontend: Design System, App Shell, componentes, temas, responsividade, acessibilidade, Motion Design, funcionalidades, importação, integração HTTP, estado, resultados, evidências e testes. |
| Codex | Revisões técnicas pontuais, quando solicitadas. |

### Subagentes especializados

Definidos em [`.claude/agents/`](.claude/agents/). Cada um consulta somente a documentação necessária à sua tarefa.

| Subagente | Responsabilidade | Modelo |
| --- | --- | --- |
| `design-system` | Tokens, temas, tipografia, componentes, responsividade, Motion Design e identidade visual. | Sonnet |
| `engenharia-frontend` | Funcionalidades, importação de arquivos, regras de detecção no frontend, integração HTTP, estado, resultados e evidências. | Sonnet |
| `qualidade` | Revisão de código, testes, acessibilidade, regressões e critérios de aceite. | Haiku (verificações simples) ou Sonnet |
| `integracao` | Dependências entre funcionalidades, consistência dos contratos, integração de componentes e compatibilidade entre entregas. | Sonnet |

### Política de colaboração

- O agente principal coordena as tarefas e integra os resultados.
- No máximo dois subagentes ativos simultaneamente.
- Agentes diferentes não editam os mesmos arquivos ao mesmo tempo. Use isolamento por worktree quando houver risco de conflito entre implementações paralelas.
- Preserve a arquitetura feature-based e use o modelo mais econômico que resolva a tarefa.
- Não invente funcionalidades ausentes no contrato da API. Alterações que cruzem a fronteira entre interface e camada funcional registram os arquivos, estados e contratos afetados antes da edição.
- Interface, documentação, branches e commits em português, com identificadores de código em inglês.
- Preserve alterações locais. A revisão humana precede cada commit. Na entrega, indique os arquivos afetados, as verificações realizadas e as decisões pendentes.

## Convenções

- Use português brasileiro na interface e na documentação do projeto, inglês nos nomes de código e os identificadores exatos da API. Use `AUTH-003` para login fora do horário.
- Mantenha TypeScript strict. Centralize Fetch, cancelamento, erros e correlação HTTP em `frontend/src/services/api/`. Organize a lógica por funcionalidade em `frontend/src/features/` e mantenha os primitivos visuais em `frontend/src/components/ui/`. A API é responsável pela detecção.
- Preserve a separação entre rascunho, snapshot submetido e resultado. A UI deve vincular métricas e evidências à execução que as produziu e representar ausência de alertas e divergência de cenário como resultados válidos conforme o contrato.
- Trate JSON importado como `unknown` na entrada, use somente dados sintéticos e mantenha lotes, logs, resultados e evidências em memória. Preserve a distinção entre falhas de importação, validação da API e transporte.
- Use tokens semânticos e os primitivos existentes. Em mudanças visuais autorizadas, verifique teclado, foco, contraste, responsividade, estados em claro e escuro e `prefers-reduced-motion`. Combine cor com texto ou forma para comunicar estados.
- Para mudanças de código, siga o [guia do frontend](frontend/README.md) e rode as verificações pertinentes (`npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`). Reaproveite fixtures versionadas e, em mudanças de integração, verifique a interação com a API local quando disponível.

## Escopo da preparação multiagente

- A preparação cobre a organização da documentação e as definições de agentes. Não inclui implementação de componentes visuais, alterações em `backend/`, instalação de dependências, commits nem push.
- Preserve `backend/`, a infraestrutura funcional do frontend e os tokens existentes. A Fatia 01a só começa após aprovação humana.
