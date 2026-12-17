# Índice de entregáveis

> **Estado da entrega (17/12/2026):** esta PR pede uma **revisão antecipada do frontend integrado**; não é necessariamente a versão definitiva, que pode receber ajustes até sexta-feira (18/12). As decisões de escopo de 17/12 (importação de arquivo próprio, demonstração inicial, variação B) são da Victória e **não foram aprovadas pelo professor**.

Índice central da entrega: o que a disciplina exige, onde está no repositório, em que estado e o que falta. **Nenhuma validação humana foi feita**; "Estado" descreve o que existe e o que agentes verificaram. A matriz requisito a requisito está em [`conformidade-academica.md`](conformidade-academica.md) e não é repetida aqui.

## Limitações das fontes (leia primeiro)

- O **enunciado oficial** (`10_Laboratorio_miniaplicacao.md`) não está neste repositório, na `main` do professor nem na Knowledge Base. **Foi encontrada uma cópia** na branch de outra dupla do fork da turma (`aluno/adriano-e-julia`, em `docs/referencia/`), lida só para conferência. Não é a fonte oficial e pode diferir da versão do professor. Dela vêm: os 8 entregáveis (iguais aos do feedback), a **rubrica com pesos** (spec, design e protótipo 20%; testes 25%; plano e código 20%; revisão crítica 20%; documentação e histórico 15%), "protótipo da tela principal, com o link ou a exportação em `docs/prototipo/`", cobrindo "o fluxo principal e os estados de erro", e o checklist de entrega (nenhum teste afrouxado, nada fora do escopo, README rodável em menos de 5 minutos, a dupla explica qualquer trecho do código).
- A `main` do professor tem apenas o README da turma (como enviar artefatos; "mexa apenas no seu branch e na sua pasta"; não enviar `.env`, `.venv`, `node_modules` nem binários desnecessários).
- Os PDFs "Aula 1" a "Aula 6" da área de trabalho local são de **outro curso** (primeira página: "Fundamentos de JavaScript"; o "Projeto integrador" idem). Não pertinentes a este laboratório; nada foi lido além da primeira página.
- **Exigências do enunciado que este índice ainda não cobre:** (1) escrever, antes de cada execução autônoma do agente, as cinco respostas (o que é "pronto", como verificar, o que o agente pode tocar, o que o faz parar, para onde vai o resultado e quem aprova); (2) **autoavaliação individual** (3 perguntas, ao final da Aula 10). Ambas são tarefas humanas.

## Fontes da exigência

| Sigla | Arquivo | Autor |
|---|---|---|
| FB04 | [`feedback-aula-04.md`](../feedback-aula-04.md) (12/12, atualização 15/12) | Professor |
| FB07 | [`feedback-aula-07.md`](../feedback-aula-07.md) (16/12) | Professor |
| FBL | [`feedback-laboratorio.md`](../feedback-laboratorio.md) (16/12): os 8 entregáveis, a revisão (20%) e a apresentação | Professor |
| README da turma | `README.md` da `main` do repositório da disciplina | Professor |

## 1. Entregáveis obrigatórios (os 8 do laboratório, mais PR e apresentação)

Situação do professor em 16/12 (FBL): ✅ atende, ⚠️ com ressalvas, ❌ não existe. A coluna "Estado hoje" é desta branch.

| # | Entregável | Fonte da exigência | Localização | Situação em 16/12 (FBL) | Estado hoje | Evidência de conclusão | Pendência | Prioridade |
|---|---|---|---|---|---|---|---|---|
| 1 | Spec | FBL tabela, linha 1; FB07 ("muito boa") | [`spec.md`](spec.md) | ✅ | Atualizada em 17/12 (decisão da Victória, sem aprovação do professor): Jornada 5 (importar lote próprio), demonstração inicial na Jornada 1 e "Fora do escopo" ajustado. Histórico no Git | FB07: 4 jornadas, CS-01 a CS-37 | Professor pode discordar da importação (basta ocultá-la) | Alta |
| 2 | Design | FBL linha 2 | [`design.md`](design.md) | ✅ | Atualizado em 17/12: Frontend descreve a variação B, a importação local e a demonstração inicial; alternativas históricas preservadas | FBL | Nenhuma | Média |
| 3 | Protótipo da tela | FBL linha 3 e "O que falta" 2: "pode ser simples", em `docs/prototipo/`; enunciado (cópia): fluxo principal e estados de erro | [`prototipo/README.md`](prototipo/README.md) | ⚠️ (só 19 exemplos de requisição/resposta e `api.md`) | **Recuperado e separado em três camadas.** (1) Anterior ao código, comprovável: PDF "Conceito Inicial" (capa de 09/12, com wireframe conceitual da tela principal) e PDF de mockups do Design System (Painel, Alertas, Observatório; data de arquivo 15/12, antes das primeiras telas, commits `f18e753` e `69d88da`). (2) Estudo intermediário: lab HTML da sidebar. (3) Interface final: capturas, incluindo agora os **estados de erro** ([`capturas/estados/`](capturas/estados/)). Nenhum protótipo foi criado retroativamente. Datas dos PDFs de mockups e do lab são de arquivo no sistema, não de criação comprovada | [`prototipo/README.md`](prototipo/README.md), [`capturas/`](capturas/README.md) | Victória e Roberta confirmam que o material basta e a autoria; não existe protótipo clicável nem wireframe dedicado de Alertas/Observatório | Alta |
| 4 | Plano | FBL linha 4: "falta escolher" A ou B | [`plano.md`](plano.md) | ✅ (falta escolher) | **Variação B confirmada** (decisão da Victória, 17/12), registrada em "Decisões" do plano e na [ADR-FE-22](decisoes-frontend.md); a A segue como alternativa considerada; desvios em relação ao plano registrados na ADR | `plano.md`; [ADR-FE-22](decisoes-frontend.md) | O professor pode confirmar que a escolha vale | Média |
| 5 | Código e testes | FBL linha 5; FB04 | `../backend/`, `../frontend/`, `../tests/`, `../benchmark/` | ⚠️ (faltavam amostras, tela e integração) | Amostras (5), tela e integração existem (13 commits do frontend, merge e integração). Resultados reais: [`relatorio-frontend.md`](relatorio-frontend.md) seção 17.2 | Testes automatizados (contagens atuais no relatório e no clone limpo da PR) | Saída ao vivo dos testes na apresentação; validação humana não feita | Alta |
| 6 | README | FBL linha 6: "só do backend"; item 4: atualizar quando a tela existir | [`../README.md`](../README.md), [`../frontend/README.md`](../frontend/README.md) | ✅ (só backend) | Atualizado: início rápido de API e interface, escopo, limitações; seção Backend (Diátaxis) preservada | Comandos do backend verificados; clone limpo a cargo do orquestrador | Linux/macOS não verificados | Alta |
| 7 | Commits | FBL linha 7 | `git log` | ✅ (36 de 37 no padrão) | Conventional Commits em português; ver [`conformidade-academica.md`](conformidade-academica.md) | `git log --oneline` | Nenhuma | Baixa |
| 8 | Revisão (`docs/revisao.md`, vale **20%**) | FBL linha 8 e seção "Como fazer o `docs/revisao.md`" | [`revisao.md`](revisao.md) | ⚠️ (só relatório/decisões do backend) | **Proposta completa, não assinada.** Quatro seções (Rejeitado, Corrigido, Aceito com ressalva, Evidência), com origem de cada item (Victória escreveu / Victória escolheu entre alternativas / agente propôs e Victória aprovou / agente / não separável), commits, testes e citações curtas das mensagens de Victória. Evidência: saída real do `pytest -q` e do `npm test`, sem edição | [`revisao.md`](revisao.md) | Cada `⚠ CONFIRMAR:` precisa de resposta da dupla; revisar, corrigir e assinar; escolher a decisão da apresentação (candidatos no fim do documento) | **Máxima** |
| 9 | Pull request para o repositório da disciplina | FB04 (12/12 e 15/12); README da turma | [`pr-rascunho.md`](pr-rascunho.md) | FB07: PR #6 mergeado em 16/12 (backend/spec); PR #8 fechado pela dupla | PR da integração **não aberto** | [`pr-rascunho.md`](pr-rascunho.md) | Abrir com base `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria`, nunca a `main` | Máxima |
| 10 | Apresentação (Aula 10): 4 min + 1 min de perguntas | FBL "Como será a apresentação" | [`roteiro-demonstracao.md`](roteiro-demonstracao.md) (versão de 4 min) | n/a | Roteiro escrito; **não ensaiado** | | Ensaiar cronometrado; escolher a decisão em que discordaram do agente (item 4) a partir da revisão | Alta |

### Variação A ou B do plano

- **Escolha definitiva: Variação B** (17/12/2026, decisão da Victória; ADR-FE-22). Não há rotas `GET /api/samples` nem `POST /api/samples/{id}/analyze` em [`../backend/api/routes.py`](../backend/api/routes.py); as amostras estão em [`../frontend/public/samples/`](../frontend/public/samples/) e a tela envia o lote para o `POST /api/analyze` existente. O `plano.md` mantém a A como alternativa considerada.
- Desvios em relação ao plano B, documentados: 5 amostras (o plano falava em 10), catálogo em `features/ingestion/samples.ts` (sem `index.json`), estrutura por funcionalidade (`src/features/`) e importação de arquivo próprio, incorporada à spec e ao plano em 17/12.
- Falta apenas o professor confirmar que a escolha vale (o FBL ainda lê "falta escolher").

## 2. Recomendados

| Entregável | Fonte | Localização | Estado | Pendência | Prioridade |
|---|---|---|---|---|---|
| Constituição com 3 a 5 princípios, em `docs/constituicao.md` | FB07, "O que falta" 1 e 2; FBL "O que falta" 5 | [`constituicao.md`](constituicao.md) (cinco princípios); detalhes técnicos em [`padroes.md`](padroes.md) | Atendido em 16/12 (commit `7f11b94`, da Roberta) | Nenhuma | Média |
| Exemplos de "muitos dados" e limites | FB04 "O que falta" 2 e atualização de 15/12 | [`../examples/`](../examples/), `../tests/test_examples.py` | FB04 (15/12) registra como atendido | Nenhuma | Média |
| Dupla alinhada sobre as decisões de escopo | [`conformidade-academica.md`](conformidade-academica.md) | mesmo | Decisões de 17/12 documentadas; Roberta ainda não viu | Roberta ler as mudanças em spec, `padroes.md`, PRD, design e plano | Alta |
| Roteiro e checklist de validação | Decisão da integração | [`roteiro-demonstracao.md`](roteiro-demonstracao.md), [`checklist-validacao-humana.md`](checklist-validacao-humana.md) | Escritos, não executados por pessoa | Executar antes da PR | Alta |

## 3. Evidências complementares

| Evidência | Localização | Nota |
|---|---|---|
| Matriz de conformidade e contradições | [`conformidade-academica.md`](conformidade-academica.md) | Não duplicada aqui |
| Relatórios | [`relatorio-backend.md`](relatorio-backend.md), [`relatorio-frontend.md`](relatorio-frontend.md) | Históricos; não substituídos |
| Decisões | [`decisoes-backend.md`](decisoes-backend.md), [`decisoes-frontend.md`](decisoes-frontend.md) | ADR-FE-01 a 22 |
| Contrato da API | [`api.md`](api.md), [`architecture.md`](architecture.md), [`frontend-plan.md`](frontend-plan.md) | |
| Gerador e benchmark | [`gerador-e-amostras.md`](gerador-e-amostras.md), [`benchmark.md`](benchmark.md), `../benchmark/` | |
| Capturas de tela (verificação técnica de 16/12) | [`capturas/`](capturas/README.md) | Edge headless, amostra 04; não são validação humana |
| Observatório | [`observatorio.md`](observatorio.md) | |

## 4. Melhorias de portfólio (fora da avaliação)

Design System ([`design-system/ds-essencial-v0.2.md`](design-system/ds-essencial-v0.2.md), [`brand/`](brand/README.md), [`handoffs/`](handoffs/)), Observatório, temas claro e escuro, testes de acessibilidade e a infraestrutura de agentes (`../AGENTS.md`, `../CLAUDE.md`, `../.claude/agents/`). Úteis, mas nada indica que a disciplina os peça.

## Documentos originais

Presentes e acessíveis: [`prd.md`](prd.md), [`design.md`](design.md), [`spec.md`](spec.md), [`constituicao.md`](constituicao.md), [`padroes.md`](padroes.md), [`plano.md`](plano.md), [`api.md`](api.md), [`benchmark.md`](benchmark.md), [`decisoes-backend.md`](decisoes-backend.md), [`relatorio-backend.md`](relatorio-backend.md) e [`../feedback-aula-04.md`](../feedback-aula-04.md). Todos referenciados no [`README`](../README.md) (tabela "Documentação"). Nenhum foi alterado ou substituído pelos documentos novos.

## Uso de IA

- **Exigência explícita de declarar o uso de IA:** não encontrada nas fontes disponíveis (README da turma, FB04, FB07, FBL, Knowledge Base). O que existe é a exigência de **revisão crítica do que o agente produziu**, via `revisao.md` (FBL), e a regra de `padroes.md` 6.1 de registrar o que foi proposto por agentes. A cópia do enunciado (ver limitações) também não pede declaração formal do uso de IA; as Aulas 1 a 6 da área de trabalho são de outro curso. Não há prova de que o enunciado oficial seja idêntico a essa cópia.
- Por isso **não foi criado um `uso-de-ia.md`**, para não duplicar. A transparência está em [`../AGENTS.md`](../AGENTS.md) e [`../CLAUDE.md`](../CLAUDE.md) (papéis do agente principal e dos subagentes, política de colaboração, "a revisão humana precede cada commit"), em [`relatorio-frontend.md`](relatorio-frontend.md) (seção 3, responsabilidades dos agentes) e em [`revisao.md`](revisao.md).

## Conflitos entre documentos

Resolvidos em 17/12/2026 por decisão da Victória, com os documentos vigentes atualizados (spec, `padroes.md`, PRD, design, plano e ADRs): **importação de arquivo próprio** mantida (spec, Jornada 5) e **execução inicial da amostra 04** mantida como demonstração, com a execução manual preservada. Não há aprovação do professor; as evidências da investigação continuam em [`conformidade-academica.md`](conformidade-academica.md). Nenhuma exigência obrigatória do professor foi alterada.

## Pendências restantes (até sexta-feira)

1. **Revisão crítica** ([`revisao.md`](revisao.md)): dupla confirmar os marcadores `⚠ CONFIRMAR`, a Roberta responder os do backend, escolher a decisão da apresentação, revisar e assinar. Autoavaliações individuais, a escrever por cada integrante.
2. **Apresentação** (4 min + 1): ensaiar com [`roteiro-demonstracao.md`](roteiro-demonstracao.md).
3. **Validação humana** dos checklists ([`checklist-validacao-humana.md`](checklist-validacao-humana.md)).
4. **Feedback do professor** sobre esta PR: importação, demonstração inicial, variação B, protótipo.
5. Enunciado: as cinco respostas "antes de deixar o agente trabalhar sozinho" e a autoavaliação individual são tarefas humanas.
6. Verificação em Linux e macOS (não feita).

## Links

Todos os links relativos deste documento foram conferidos por script contra a árvore de arquivos, exceto `feedback-aula-07.md` e `feedback-laboratorio.md` (chegam com o merge da branch do professor).
