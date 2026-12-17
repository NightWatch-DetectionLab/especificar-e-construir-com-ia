# Conformidade acadêmica

Matriz de conformidade da entrega (branch `integracao/entrega-academica`) com as fontes da disciplina e da própria dupla. **Nenhuma validação humana foi feita.** Status usados: **Atendido** (evidência verificada: arquivo, teste ou comando), **Parcialmente atendido**, **Não atendido**, **Não aplicável**, **Pendente de validação humana**.

## Fontes e o que elas são

| Sigla | Fonte | Natureza |
|---|---|---|
| FB | `feedback-aula-04.md` (revisão de 12/12, atualização de 15/12) | Do professor |
| FB07, FBL | `feedback-aula-07.md` e `feedback-laboratorio.md` (16/12), na branch do professor; chegam com o merge dela. O FBL lista os 8 entregáveis do laboratório; ver [`entregaveis.md`](entregaveis.md) | Do professor |
| README da turma | `README.md` da `main` do repositório da disciplina | Do professor |
| SPEC, PAD, CONST, PLANO | `docs/spec.md`, `docs/padroes.md`, `docs/constituicao.md` (v2.0.0), `docs/plano.md` | Da dupla (Roberta) |
| PRD, ADR-FE | `docs/prd.md`, `docs/decisoes-frontend.md` | Da dupla |

Não há enunciado do laboratório (`10_Laboratorio_miniaplicacao.md`), rubrica ou critérios completos de avaliação no repositório; só o que o feedback do laboratório resume. Exigências além das listadas podem existir (**não verificado**). Só FB e o README da turma são do professor; o restante são compromissos da própria dupla.

## Verificações executadas na integração

| Verificação | Resultado | Quem executou |
|---|---|---|
| `python -m pytest -q` (backend), clone limpo de 17/12 (`607f8b0`) | 208 passed (5,07 s) | Orquestrador |
| `python -m ruff check backend tests benchmark`; `ruff format --check .` | All checks passed; 75 arquivos formatados | Agente 03 |
| `npm run lint`, `typecheck`, `test` (1.114 testes, 67 arquivos), `build`, `format:check`, clone limpo de 17/12 | Todos ok (saída literal em `revisao.md`) | Orquestrador |
| `npx vitest run tests/alert-disclaimer.test.tsx tests/demo-start.test.tsx` | 2 arquivos, 9 testes passando | Agente 03 |
| Importação de 43 lotes gerados; respostas reais da API por guardas, reducer e modelos (33 lotes, 986 alertas) | 35 aceitos e 8 recusados corretamente; 33/33 coerentes | Frente B (testes descartáveis, não versionados) |
| API: 36 respostas, backend × branch acadêmica | SHA-256 idêntico em todas | Frente A |
| QA em navegador e desempenho integrados | 14/14 casos com interface = API; 84 combinações de largura/tema/visão sem rolagem horizontal; API indisponível tratada; Observatório a 60 fps com 10.000 eventos e 180 alertas (ver `relatorio-frontend.md`, seção 17.2). Automatizado, não é validação humana | Orquestrador |

## Matriz

| Requisito | Fonte | Implementação | Evidência | Teste/procedimento | Status | Limitações |
|---|---|---|---|---|---|---|
| PR para o repositório da disciplina com base `aluno/roberta-e-victoria` (não `main`) | FB (12/12 e 15/12) | PR ainda não aberto; texto em `docs/pr-rascunho.md` | `gh` sem autenticação (HTTP 401): estado de PRs não verificado | Conferir no GitHub | Pendente de validação humana | `main` exige aprovação do professor (`CODEOWNERS`). O `origin` local é o fork `NightWatch-DetectionLab/...` |
| Mexer só no próprio branch e pasta; não versionar `.env`, `.venv`, `node_modules`, binários desnecessários | README da turma | Trabalho só em `roberta-e-victoria/`; `.gitignore` cobre `.venv`, `.env`, `node_modules`, `dist` | `.gitignore` da raiz e do frontend | `git ls-files` antes do PR | Pendente de validação humana | Não auditei a lista final de arquivos versionados |
| Backend: contrato e 3 regras (AUTH-001/002/003), limites 10.000 eventos e 2 MiB | PRD, SPEC CS-04, FB | `backend/` (inalterado pela integração) | `python -m pytest` = 208 passed; `ruff check` ok (confirmado); Frente A: nenhuma diferença de contrato entre as branches | `python -m pytest` | Atendido | Tempos medidos em Windows, não comparáveis com os do `benchmark.md` |
| Estados extremos: 1 evento, 10.000, 10.001, corpo > 2 MiB | FB | Exemplos 07 a 10; `tests/test_examples.py` | Frente A/B: 10.001 -> 422 `VALIDATION_ERROR`; corpo 2,8 MB -> 413 `PAYLOAD_TOO_LARGE`; 10.000 -> 200 | pytest; lotes derivados | Atendido | Corpo > 2 MiB não foi repetido no navegador |
| Exemplos de entrada/saída validados por teste | FB | `examples/`, `tests/test_examples.py` | pytest verde | `python -m pytest tests/test_examples.py` | Atendido | |
| Gerador de eventos sintéticos reproduzível e benchmark | `docs/benchmark.md` (o enunciado que o pediu não está no repositório) | `benchmark/gerador.py`, `executar.py`, `verificacao.py`; `tests/test_gerador.py` (31 testes) | `--eventos 5` -> erro (mínimo 60) confirmado; `--eventos 100` -> 6 alertas esperados; Frente A: seed 2026/10000 idêntica byte a byte à versionada; mesma seed -> `cmp` idêntico | `python -m benchmark.gerador`; pytest | Atendido | Escopo acadêmico do gerador indeterminado. Sem modo só-uma-regra ou sem-alertas; sem `expected_targets`; sem interface |
| Interface consome a API real e apresenta métricas, alertas e evidências | SPEC CS-30; PAD INV-09 | `features/analysis`, `alerts`, `events`; `services/api` | Frente B: 33 respostas reais pelos guardas, 986 alertas, `evidence_ids` todos resolvidos; testes `results-metrics`, `alerts-*` | `npm run test`; roteiro | Atendido | Não substitui o roteiro manual (ver checklist) |
| Jornada 1: ver instrução, escolher amostra, executar, ver métricas e alertas | SPEC Jornada 1 | Painel, seletor de cenários, cabeçalho de execução; ADR-FE-19 executa a amostra 04 na abertura | `tests/demo-start.test.tsx` (verde) | Roteiro passos 3 a 6 | Pendente de validação humana | Execução automática difere do passo "Executa a análise" da jornada. Ver "Contradições" (2) |
| Jornada 2: ajustar parâmetros; valor fora do limite não analisa e mostra o parâmetro | SPEC Jornada 2; CS-12, CS-22, CS-29 | `features/detection-rules`; erro da API no painel de falha | `tests/detection-rules-model.test.ts`; backend: `min_failures` 2..100, `window_seconds` 1..3600 | Roteiro passo 5 | Pendente de validação humana | Validação de domínio é do backend (PAD 2.2) |
| Jornada 3: alvos esperados e validação de cenário | SPEC Jornada 3; CS-34 a CS-37 | `features/scenario-validation`; `src/lib/ip.ts` | Frente B: `expected_divergente` -> `passed:false`, `expected_ok`/`vazio` -> `passed:true`, estado `completed`; `tests/scenario-validation-panel.test.tsx`; CS-37 na interface: `tests/ip-canonical.test.ts` e `tests/ip-identity-features.test.ts` (canônico igual ao `ipaddress` do Python em 3.052 casos); Edge real com lotes do gerador: "IPs distintos" = endereços reais (81/828/926), 0 nós de IP sem eventos por grafia | Roteiro passo 11 | Atendido | Identidade canônica só para comparar e agrupar (commit `c71d804`); IPv4-mapeado segue o Python 3.13 (rótulo). Validação humana não feita |
| Jornada 4: lote inválido recusado por inteiro, com evento e campo | SPEC Jornada 4; CS-01; INV-02 | `FailurePanel`; importador | Frente B: falha de importação, validação da API (422) e transporte permanecem distintas; `tests/qa-analysis-page.test.tsx` | Roteiro: importar `examples/requests/06_lote_invalido.json` | Parcialmente atendido | Catálogo local sem amostra inválida: a jornada só é demonstrável por importação (ver "Contradições" 1) |
| Mensagem explícita de ausência de alertas e de lote vazio | SPEC CS-02, CS-31 | `results-overview.tsx` | Frente B: `sem_alertas` -> `no-alerts`; `vazio` -> `empty-batch` com API real; `results-overview.test.tsx` | `npm run test` | Atendido | Texto exato a conferir visualmente |
| Aviso de que alerta é "possível comportamento suspeito, não invasão confirmada" | SPEC CS-32; PRD 5.3; CONST princípio 1; PAD INV-11 | Componente `src/components/shared/alert-disclaimer.tsx` no `app-shell.tsx` (fim de `main`): um aviso nas seis visões; o do Observatório permanece | `tests/alert-disclaimer.test.tsx`; Edge real: exatamente 1 nota dentro de `main` nas 6 visões, 2 temas, 1440 e 375 px, sem rolagem horizontal (commits `15661bc`, `dc140b2`) | `npx vitest run tests/alert-disclaimer.test.tsx` | Atendido | Texto: "Alertas indicam possíveis atividades suspeitas e não confirmam, isoladamente, um incidente de segurança." Validação humana não feita |
| Dados exibidos só como texto, nunca como HTML | PAD 5.3 | Sem `dangerouslySetInnerHTML` em `src/` | `tests/qa2-utf8-xss.test.tsx` (HTML hostil em Eventos, Alertas e Painel) | `npm run test` | Atendido | |
| Limites 10.000 eventos e 2 MiB tratados também na entrada da interface | SPEC CS-04; PRD 1.4 | `features/ingestion/limits.ts`, `import-json.ts` | Frente B: 10.001 -> `event-limit`; corpo de 2.796.792 bytes -> `body-limit`; `tests/ingestion-import.test.ts` | `npm run test` | Atendido | Mensagem da API diz "2 MB" e a interface "2 MiB" (cosmético) |
| Nada persistido; lotes, logs, resultados e evidências só em memória | CONST princípio 4; PAD 1.3 item 3, INV-13; ADR-FE-12 | Sem armazenamento do navegador | `tests/foundation-guards.test.ts`, `qa2-static-guards.test.ts` | `npm run test` | Pendente de validação humana | Guardas existem e passam, mas não os auditei linha a linha |
| Só dados sintéticos | CONST princípio 4; PAD 5.2 | Amostras e lotes do gerador usam faixas de documentação (192.0.2/24, 198.51.100/24, 203.0.113/24, 2001:db8::/32) | Frente A (descrição do gerador) | Conferir amostras | Pendente de validação humana | Não conferi cada IP das cinco amostras |
| Análise "sob demanda", um lote por vez | PAD 1.3 item 1; INV-13 | Execução automática única da amostra 04 ao abrir (ADR-FE-19); demais execuções por clique | `tests/demo-start.test.tsx`; `App.tsx` (`autoStartDemo`) | Decisão humana | Pendente de validação humana | Ver "Contradições" (2) |
| Interface só com amostras do projeto, sem arquivos próprios | SPEC "Fora do escopo"; PAD 1.3 item 11 | A interface importa JSON próprio (ADR-FE-05; PRD prevê "importar JSON") | `features/ingestion/import-json.ts` | Decisão humana | Não atendido | Contradição entre documentos da dupla (ver abaixo); funcionalidade mantida |
| Regras de negócio só no backend | PAD 2.2 | ADR-FE-01; a interface só identifica alertas e valida a forma | Frente B: respostas da API coincidem com o `.esperado.json` do gerador; nenhuma regra duplicada encontrada | Revisão de código | Pendente de validação humana | Não auditei todo o código em busca de validação de domínio duplicada |
| Regras não ligam/desligam individualmente | SPEC "Fora do escopo" | ADR-FE-14: requisições omitem `enabled`; as três regras rodam sempre | ADR-FE-14; schema do backend com `extra=forbid` | | Atendido | |
| Catálogo de amostras | PLANO (10 amostras; plano, não exigência do professor) | 5 amostras em `frontend/public/samples/` | `ls frontend/public/samples`; `SAMPLES.md` | `npm run test` (`api-examples.test.ts`) | Parcialmente atendido | Sem amostra inválida nem do gerador no catálogo (decisão pendente) |
| Testes automatizados, TypeScript strict, lint e build | AGENTS.md; PAD 4.8 | Vitest + RTL; ESLint; `tsc` | Orquestrador (clone limpo, 17/12): lint, typecheck, test (1.114 em 67 arquivos), build, format ok | `npm run lint/typecheck/test/build` | Atendido | Sem relatório de cobertura (PAD 4.8 cita 80% como suposição) |
| TDD no histórico | CONST princípio 5; FB | Backend elogiado no FB | FB | `git log` | Pendente de validação humana | Frontend não verificado |
| Protótipo visual / interface | FB 12/12 (condicional) | Frontend completo; capturas em `docs/capturas/` | `docs/capturas/README.md` | Ver capturas | Atendido | Capturas são verificação técnica de 16/12, não validação humana; não incluem a tela após o aviso CS-32 |
| README completo (tutorial do zero) | PLANO C.1/D.2 (plano) | `README.md` reestruturado, `frontend/README.md` atualizado | Comandos do backend verificados (ver `relatorio-frontend.md`, seção 17); `npm ci`/`npm run dev` conferidos só nos scripts de `package.json` | Clone limpo | Parcialmente atendido | Teste de clone limpo não feito; Linux/macOS não verificados |
| Atualizar `docs/design.md` (ainda descreve `FileReader` e upload) | PLANO C.2/D.1 | Não alterado: documento histórico da Roberta | `grep FileReader docs/design.md` | | Não atendido | Depende da decisão sobre importação |
| `docs/revisao.md` com >= 3 decisões da IA, roteiro manual e saída do pytest (vale 20% da nota, segundo `feedback-laboratorio.md`) | PAD 6.1 item 4; PLANO C.3/D.3; feedback do laboratório | [`revisao.md`](revisao.md): **rascunho** reorganizado a partir dos relatórios e ADRs | Fontes citadas por item | Autoras revisam e assinam; orquestrador cola a saída real dos testes | Parcialmente atendido | Sem assinatura; autoria de cada decisão a confirmar; evidência é marcador |
| Commits em Conventional Commits, em português | PLANO C.4; AGENTS.md | commits do frontend, merges e correções da integração seguem o padrão | `git log --oneline` | | Atendido | Os 3 commits antigos fora do padrão são da `main`/Aula 03 |
| CI com Ruff e pytest | PLANO C.5; PAD D-02 | Inexistente | Sem `.github/workflows` | | Não aplicável | Opcional; depende de autorização do professor |
| Constituição v2.0.0, padrões, SPEC e PLANO presentes na branch de entrega | CONST, PAD | Presentes na branch de integração (merge na ponta da `aluno/roberta-e-victoria`) | `ls docs` | | Atendido | Conflito do `.gitattributes` resolvido na integração |

## Contradições entre fontes

1. **Importação de arquivo próprio.** *Resolvida em 17/12/2026 (decisão da Victória, **sem aprovação do professor**).* O PRD e a ADR-FE-05 a previam e a spec e o `padroes.md` a excluíam. A importação foi mantida e `spec.md` (Jornada 5 e "Fora do escopo"), `padroes.md` (1.3 itens 3 e 11), PRD, design e plano foram atualizados. Nenhum feedback do professor a exige ou proíbe; se ele a considerar fora do escopo, basta ocultar a seção de importação.
2. **Execução automática da amostra 04 × "sob demanda".** *Resolvida em 17/12/2026 (mesma decisão).* Documentada como demonstração inicial única (spec, Jornada 1; `padroes.md` 1.3 item 1 e INV-13; ADR-FE-19); a execução manual sob demanda continua. Reversão: remover `autoStartDemo` em `src/app/App.tsx`.
3. **Escopo do aviso (CONST "toda tela" × implementação).** Resolvido: o aviso é um componente único no App Shell e aparece nas seis visões (`dc140b2`); o do Observatório permanece.
4. **Documentos defasados.** `docs/design.md` e `docs/plano.md` foram atualizados em 17/12/2026 quanto à importação, à demonstração inicial e à variação B (ADR-FE-22). O texto do plano que afirma que a tela não tem testes automatizados é histórico (a tela tem 1.114 testes).
5. **Unidade do limite.** API: "2 MB" na mensagem de 413; interface e código: 2 MiB (2.097.152 bytes).

## Importação de arquivo próprio: investigação

**Pergunta:** o professor ou a disciplina exigem, permitem ou proíbem a interface receber um arquivo JSON do usuário?

| Fonte | Data do commit | Autoria | O que diz |
|---|---|---|---|
| `docs/prd.md` (Interação) | 10/12 (`5aed13c`, `2729c7d`) | Roberta | "importar JSON -> configurar regras -> executar -> inspecionar". Em "Perguntas em aberto": "O usuário poderá enviar arquivos JSON próprios ou só usar as amostras do projeto?" (**não respondida** no PRD) |
| `docs/spec.md` | 15/12 (`0bcdce3`), editada em 16/12 (`7f11b94`) | Roberta | Fora do escopo: "Envio de arquivos de log próprios do usuário: só as amostras do projeto são analisadas" |
| `docs/padroes.md` 1.3 item 11 | 15/12 (`f5c5084`, como `constitution.md`), 16/12 (`7f11b94`) | Roberta | "Receber arquivos de log próprios pela interface" fora; cita "decisão registrada em `docs/spec.md`" |
| `docs/decisoes-frontend.md` ADR-FE-05 | 15/12 02:46 (`8423ead`), antes da spec (15/12 16:07) | Victória | "Aceitar arquivo JSON próprio sintético ou amostra" |
| `feedback-aula-04.md`, `feedback-aula-07.md`, `feedback-laboratorio.md` | 12/12 a 16/12 | Professor | **Não mencionam** importação nem a proíbem. FB04 sugere usar os JSON de `examples/responses/` como dados da tela; FB07 elogia o "fora do escopo" da spec sem tratar desse item |
| `README.md` da turma | | Professor | Nada sobre o produto |

**Cronologia:** a ideia de importar vem do PRD (10/12); o ADR do frontend (15/12, de madrugada) a acolheu; a spec, escrita depois (15/12 à tarde), fechou a pergunta em aberto do PRD no sentido contrário, e os padrões repetiram a exclusão. **Autoridade:** as duas posições são de documentos da própria dupla (a exclusão escrita por Roberta, a inclusão registrada por Victória). O professor não a exige nem a proíbe em nenhum texto disponível; o enunciado do laboratório não foi encontrado (ver [`entregaveis.md`](entregaveis.md)). **Finalidade:** a spec exclui para restringir o escopo a amostras controladas e dados sintéticos; a importação aceita apenas JSON sintético, em memória, com os mesmos limites.

**Classificação original (16/12): divergência entre documentos da dupla; resolvida em 17/12 por decisão da Victória (ver acima).** Texto histórico da investigação: Não é requisito obrigatório nem está proibida de forma inequívoca por quem avalia. Se a exclusão da spec for lida como compromisso da dupla, a importação é uma extensão fora da própria spec; por isso permanece, descrita como funcionalidade complementar, até decisão humana. Nenhum código foi removido.

**Pergunta ao professor:** "Professor, a spec da dupla exclui o envio de logs próprios (só amostras), mas a interface também aceita importar um JSON sintético do próprio usuário, e o PRD previa isso. Para a avaliação do laboratório, a importação deve ser considerada funcionalidade extra permitida ou deve ser removida por contrariar a spec?"

**Pergunta à Roberta:** "Ao escrever 'só as amostras do projeto' na spec e no item 11 dos padrões, você pretendia proibir a importação de arquivo (revertendo o 'importar JSON' do PRD) ou apenas dizer que o produto não precisa dela? Prefere atualizar a spec para permitir a importação sintética ou ocultá-la na interface?"

**"Sob demanda" × execução automática (ADR-FE-19):** `padroes.md` 1.3 item 1 e INV-13 dizem que a análise é "sob demanda"; spec e plano descrevem o estado inicial como "instrução para escolher uma amostra", e a Jornada 1 tem o passo "Executa a análise". Nenhum feedback do professor trata disso. Classificação: divergência de interpretação, a decidir pela dupla (manter a execução única automática da amostra 04 ou exigir clique?).

## Decisões e pendências

1. ~~Importação de arquivo próprio~~ **Decidida em 17/12/2026 (Victória): mantida; documentos atualizados.** Sem aprovação do professor; a pergunta ao professor abaixo continua útil, como confirmação.
2. ~~ADR-FE-19~~ **Decidida: mantida como demonstração, com execução manual preservada.**
3. ~~Grafia de IPv6~~ **Resolvida**: identidade canônica de IP no cliente, só para comparar e agrupar (ADR-FE-21, `c71d804`).
4. Amostra do gerador no catálogo (um 6º botão altera o seletor); opcional.
5. ~~Escopo do aviso CS-32~~ **Resolvida**: aviso no App Shell, nas seis visões (ADR-FE-20, `dc140b2`).
6. Entrega: PR do fork para `flaviocrispin/especificar-e-construir-com-ia:aluno/roberta-e-victoria`; estado do PR existente não verificado.
7. Revisar e assinar `docs/revisao.md` (proposta, não assinada; confirmações do backend ficam com a Roberta). Decidir se `docs/prototipo/README.md` basta como protótipo (materiais históricos; ver `entregaveis.md`).
8. CI (opcional, exige autorização do professor).
