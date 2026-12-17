# Índice de entregáveis

Índice central da entrega: o que a disciplina exige, onde está no repositório, em que estado e o que falta. **Nenhuma validação humana foi feita**; "Estado" descreve o que existe e o que agentes verificaram. A matriz requisito a requisito está em [`conformidade-academica.md`](conformidade-academica.md) e não é repetida aqui.

## Limitações das fontes (leia primeiro)

- O **enunciado do laboratório (`10_Laboratorio_miniaplicacao.md`) não está** neste repositório, na `main` do professor, nas branches da dupla nem na Knowledge Base de desenvolvimento. Ele só é citado em [`feedback-laboratorio.md`](../feedback-laboratorio.md) e em [`relatorio-backend.md`](relatorio-backend.md). As exigências abaixo vêm desses feedbacks; **rubrica e pesos completos não foram encontrados** (só é dito que a revisão vale 20% da nota).
- A `main` do professor tem apenas o README da turma (como enviar artefatos; "mexa apenas no seu branch e na sua pasta"; não enviar `.env`, `.venv`, `node_modules` nem binários desnecessários).
- Existem na área de trabalho local PDFs "Aula 1" a "Aula 6" que **não foram abertos** nesta auditoria (fora do material autorizado). Se algum trouxer exigência de entrega ou de declaração de uso de IA, ela não está refletida aqui.
- Os feedbacks `feedback-aula-07.md` e `feedback-laboratorio.md` estão na branch do professor (`3304e1e`, 16/12) e entram nesta branch com o merge dela; até lá, os links para eles abaixo ficam quebrados.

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
| 1 | Spec | FBL tabela, linha 1; FB07 ("muito boa") | [`spec.md`](spec.md) | ✅ | Presente, sem alteração | FB07: 4 jornadas, CS-01 a CS-37 | Nenhuma. Texto de "Fora do escopo" diverge da importação de arquivo (ver [conflitos](#conflitos-entre-documentos)) | Alta |
| 2 | Design | FBL linha 2 | [`design.md`](design.md) | ✅ | Presente; ainda descreve upload `multipart` e `FileReader` como alternativas (documento histórico) | FBL | Atualizar conforme a decisão sobre importação (plano C.2/D.1) | Média |
| 3 | Protótipo da tela | FBL linha 3 e "O que falta" 2: "pode ser simples", em `docs/prototipo/` | [`prototipo/README.md`](prototipo/README.md) (índice com as capturas existentes) | ⚠️ (só 19 exemplos de requisição/resposta e `api.md`) | **Pendente de decisão.** A tela agora existe e roda; `docs/prototipo/README.md` reúne as capturas reais (`docs/capturas/`). É captura da tela implementada, não um protótipo anterior ao código | [`capturas/`](capturas/README.md), [`../examples/`](../examples/) | Victória e Roberta decidem se isso basta como "protótipo simples"; a captura do estado após o aviso CS-32 e das telas de erro/sem alertas não foi feita | Alta |
| 4 | Plano | FBL linha 4: "falta escolher" A ou B | [`plano.md`](plano.md) | ✅ (falta escolher) | O próprio `plano.md` já registra "Decisões: Variação B" (seção "Decisões") e a implementação segue a B (ver [A ou B](#variação-a-ou-b-do-plano)) | `plano.md` linhas "Recomendação: Variação B" e "Decisões" | **Confirmar com o professor/dupla** que isso vale como escolha | Alta |
| 5 | Código e testes | FBL linha 5; FB04 | `../backend/`, `../frontend/`, `../tests/`, `../benchmark/` | ⚠️ (faltavam amostras, tela e integração) | Amostras (5), tela e integração existem (13 commits do frontend, merge e integração). Resultados reais: [`relatorio-frontend.md`](relatorio-frontend.md) seção 17.2 | Testes automatizados (contagens atuais no relatório e no clone limpo da PR) | Saída ao vivo dos testes na apresentação; validação humana não feita | Alta |
| 6 | README | FBL linha 6: "só do backend"; item 4: atualizar quando a tela existir | [`../README.md`](../README.md), [`../frontend/README.md`](../frontend/README.md) | ✅ (só backend) | Atualizado: início rápido de API e interface, escopo, limitações; seção Backend (Diátaxis) preservada | Comandos do backend verificados; clone limpo a cargo do orquestrador | Linux/macOS não verificados | Alta |
| 7 | Commits | FBL linha 7 | `git log` | ✅ (36 de 37 no padrão) | Conventional Commits em português; ver [`conformidade-academica.md`](conformidade-academica.md) | `git log --oneline` | Nenhuma | Baixa |
| 8 | Revisão (`docs/revisao.md`, vale **20%**) | FBL linha 8 e seção "Como fazer o `docs/revisao.md`" | [`revisao.md`](revisao.md) | ⚠️ (só relatório/decisões do backend) | **Rascunho** criado a partir do que já está documentado, sem assinatura | [`revisao.md`](revisao.md) | Revisão e assinatura de Victória e Roberta; colar a saída real de `pytest -q` e `npm test`; confirmar quem tomou cada decisão | **Máxima** |
| 9 | Pull request para o repositório da disciplina | FB04 (12/12 e 15/12); README da turma | [`pr-rascunho.md`](pr-rascunho.md) | FB07: PR #6 mergeado em 16/12 (backend/spec); PR #8 fechado pela dupla | PR da integração **não aberto** | [`pr-rascunho.md`](pr-rascunho.md) | Abrir com base `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria`, nunca a `main` | Máxima |
| 10 | Apresentação (Aula 10): 4 min + 1 min de perguntas | FBL "Como será a apresentação" | [`roteiro-demonstracao.md`](roteiro-demonstracao.md) (versão de 4 min) | n/a | Roteiro escrito; **não ensaiado** | | Ensaiar cronometrado; escolher a decisão em que discordaram do agente (item 4) a partir da revisão | Alta |

### Variação A ou B do plano

- O código atual implementa a **Variação B**: não há rotas `GET /api/samples` nem `POST /api/samples/{id}/analyze` em [`../backend/api/routes.py`](../backend/api/routes.py); as amostras estão em [`../frontend/public/samples/`](../frontend/public/samples/) (cópias de `examples/requests/01` a `05`, conferidas por `frontend/tests/api-examples.test.ts`); backend sem mudança de contrato.
- Porém o catálogo é só uma parte: o plano B prevê "sem upload", e a interface também **importa arquivo JSON próprio** (ADR-FE-05). Além disso, a estrutura do frontend é por funcionalidade (`src/features/`), e não a `src/api` + `src/components` do plano.
- Decisão humana a confirmar: tratar a B como escolhida (o `plano.md` já a declara) e dizer isso ao professor, pois FBL ainda lê "falta escolher". `plano.md` não foi editado (documento da Roberta).

## 2. Recomendados

| Entregável | Fonte | Localização | Estado | Pendência | Prioridade |
|---|---|---|---|---|---|
| Constituição com 3 a 5 princípios, em `docs/constituicao.md` | FB07, "O que falta" 1 e 2; FBL "O que falta" 5 | [`constituicao.md`](constituicao.md) (cinco princípios); detalhes técnicos em [`padroes.md`](padroes.md) | Atendido em 16/12 (commit `7f11b94`, da Roberta) | Nenhuma | Média |
| Exemplos de "muitos dados" e limites | FB04 "O que falta" 2 e atualização de 15/12 | [`../examples/`](../examples/), `../tests/test_examples.py` | FB04 (15/12) registra como atendido | Nenhuma | Média |
| Dupla alinhada sobre as decisões pendentes | [`conformidade-academica.md`](conformidade-academica.md) | mesmo | Pendente | Responder as perguntas da seção de decisões | Alta |
| Roteiro e checklist de validação | Decisão da integração | [`roteiro-demonstracao.md`](roteiro-demonstracao.md), [`checklist-validacao-humana.md`](checklist-validacao-humana.md) | Escritos, não executados por pessoa | Executar antes da PR | Alta |

## 3. Evidências complementares

| Evidência | Localização | Nota |
|---|---|---|
| Matriz de conformidade e contradições | [`conformidade-academica.md`](conformidade-academica.md) | Não duplicada aqui |
| Relatórios | [`relatorio-backend.md`](relatorio-backend.md), [`relatorio-frontend.md`](relatorio-frontend.md) | Históricos; não substituídos |
| Decisões | [`decisoes-backend.md`](decisoes-backend.md), [`decisoes-frontend.md`](decisoes-frontend.md) | ADR-FE-01 a 20 |
| Contrato da API | [`api.md`](api.md), [`architecture.md`](architecture.md), [`frontend-plan.md`](frontend-plan.md) | |
| Gerador e benchmark | [`gerador-e-amostras.md`](gerador-e-amostras.md), [`benchmark.md`](benchmark.md), `../benchmark/` | |
| Capturas de tela (verificação técnica de 16/12) | [`capturas/`](capturas/README.md) | Edge headless, amostra 04; não são validação humana |
| Observatório | [`observatorio.md`](observatorio.md) | |

## 4. Melhorias de portfólio (fora da avaliação)

Design System ([`design-system/ds-essencial-v0.2.md`](design-system/ds-essencial-v0.2.md), [`brand/`](brand/README.md), [`handoffs/`](handoffs/)), Observatório, temas claro e escuro, testes de acessibilidade e a infraestrutura de agentes (`../AGENTS.md`, `../CLAUDE.md`, `../.claude/agents/`). Úteis, mas nada indica que a disciplina os peça.

## Documentos originais

Presentes e acessíveis: [`prd.md`](prd.md), [`design.md`](design.md), [`spec.md`](spec.md), [`constituicao.md`](constituicao.md), [`padroes.md`](padroes.md), [`plano.md`](plano.md), [`api.md`](api.md), [`benchmark.md`](benchmark.md), [`decisoes-backend.md`](decisoes-backend.md), [`relatorio-backend.md`](relatorio-backend.md) e [`../feedback-aula-04.md`](../feedback-aula-04.md). Todos referenciados no [`README`](../README.md) (tabela "Documentação"). Nenhum foi alterado ou substituído pelos documentos novos.

## Uso de IA

- **Exigência explícita de declarar o uso de IA:** não encontrada nas fontes disponíveis (README da turma, FB04, FB07, FBL, Knowledge Base). O que existe é a exigência de **revisão crítica do que o agente produziu**, via `revisao.md` (FBL), e a regra de `padroes.md` 6.1 de registrar o que foi proposto por agentes. O enunciado e as aulas 1 a 6 não foram lidos (ver limitações), então não se pode afirmar que não exista.
- Por isso **não foi criado um `uso-de-ia.md`**, para não duplicar. A transparência está em [`../AGENTS.md`](../AGENTS.md) e [`../CLAUDE.md`](../CLAUDE.md) (papéis do agente principal e dos subagentes, política de colaboração, "a revisão humana precede cada commit"), em [`relatorio-frontend.md`](relatorio-frontend.md) (seção 3, responsabilidades dos agentes) e em [`revisao.md`](revisao.md).

## Conflitos entre documentos

Evidências e perguntas em [`conformidade-academica.md`](conformidade-academica.md), seção "Importação de arquivo próprio: investigação". Resumo da classificação: **divergência não resolvida** (nem requisito obrigatório do professor, nem proibição inequívoca do professor); a importação permanece. "Sob demanda" × execução automática (ADR-FE-19): divergência de interpretação, mesma seção.

## Links

Todos os links relativos deste documento foram conferidos por script contra a árvore de arquivos, exceto `feedback-aula-07.md` e `feedback-laboratorio.md` (chegam com o merge da branch do professor).
