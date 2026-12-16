# NightWatch Detection Lab · Instruções compartilhadas

Estas instruções se aplicam a `roberta-e-victoria/` e seus subdiretórios. Trabalhe na branch `frontend` e confira a branch e o estado do Git antes de editar. O commit `9b38e06` é o marco da Etapa 07, que entregou o cliente HTTP e o estado da análise.

## Referências e precedência

- Escopo do MVP e sequência de trabalho em [PRD](docs/prd.md) e [plano do frontend](docs/frontend-plan.md). Consulte os status das decisões em [ADRs do frontend](docs/decisoes-frontend.md) e a organização das camadas em [arquitetura](docs/architecture.md).
- Para integração, consulte a [API](docs/api.md), os [schemas do backend](backend/models/schemas.py), os [tipos TypeScript](frontend/src/types/), os [exemplos versionados](examples/) e os [testes do frontend](frontend/tests/). A implementação da API e seus testes definem o contrato em caso de divergência com material histórico ou demonstrativo.
- Para marca, use o manual v1.0 e o pacote `marca-oficial` da NightWatch Knowledge Base v2. Para cor, use `NIGHTWATCH_COLOR_FOUNDATIONS.md` e os tokens v0.1 como baseline cromática. Consulte o índice do NightWatch Claude Context para localizar a seleção usada no Claude Projects. Propostas pendentes, demonstrações e mockups exigem validação antes de virar especificação.

## Responsabilidades e integração

| Agente | Responsabilidade principal |
| --- | --- |
| Codex | Engenharia funcional, integração HTTP, gerenciamento de estado, lógica de domínio no frontend, importação e validação, testes e integração. |
| Claude Code | Design System, App Shell, componentes visuais, temas, responsividade, acessibilidade, Motion Design e interfaces de análise e investigação. |

- A interface consome os tipos, estados e ações da camada funcional. O Codex define e testa essas fronteiras. O Claude Code valida como elas sustentam a apresentação, a interação e o feedback. Para alterações que cruzem a fronteira, registre os arquivos, estados e contratos afetados e alinhe a mudança antes de editar a área compartilhada.
- Ambos seguem a arquitetura e os contratos, preservam alterações locais e submetem o trabalho à revisão humana. Na entrega, indiquem os arquivos afetados, as verificações realizadas e as decisões pendentes.

## Convenções

- Use português brasileiro na interface e na documentação do projeto, inglês nos nomes de código e os identificadores exatos da API. Use `AUTH-003` para login fora do horário.
- Mantenha TypeScript strict. Centralize Fetch, cancelamento, erros e correlação HTTP em `frontend/src/services/api/`. Organize a lógica por funcionalidade em `frontend/src/features/` e mantenha os primitivos visuais em `frontend/src/components/ui/`. A API é responsável pela detecção.
- Preserve a separação entre rascunho, snapshot submetido e resultado. A UI deve vincular métricas e evidências à execução que as produziu e representar ausência de alertas e divergência de cenário como resultados válidos conforme o contrato.
- Trate JSON importado como `unknown` na entrada, use somente dados sintéticos e mantenha lotes, logs, resultados e evidências em memória. Preserve a distinção entre falhas de importação, validação da API e transporte.
- Use tokens semânticos e os primitivos existentes. Em mudanças visuais autorizadas, verifique teclado, foco, contraste, responsividade, estados em claro e escuro e `prefers-reduced-motion`. Combine cor com texto ou forma para comunicar estados.
- Para mudanças de código, siga o [guia do frontend](frontend/README.md) e rode as verificações pertinentes (`npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`). Reaproveite fixtures versionadas e, em mudanças de integração, verifique a interação com a API local quando disponível.

## Escopo da preparação multiagente

- Crie os arquivos de instruções e apresente o inventário e a estrutura visual para revisão. Aguarde aprovação humana antes de copiar ou aplicar assets.
- Preserve `backend/`, a infraestrutura funcional do frontend e os tokens existentes. A preparação exclui implementação de componentes visuais, instalação de dependências, criação de branches, commits e push.
