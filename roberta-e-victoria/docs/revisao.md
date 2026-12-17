# Revisão — NightWatch Detection Lab

> **RASCUNHO. Não assinado.** Este texto reorganiza, nas quatro seções pedidas no feedback do laboratório, o que **já está documentado** no repositório (relatórios, decisões e histórico do Git) e também o que consta nos **registros das sessões de desenvolvimento com o Claude Code** (mensagens escritas por Victória). Foi montado por um agente de apoio, não por Victória nem por Roberta. Em 17/12, por instrução de Victória, as redundâncias foram consolidadas (de 43 para 23 itens), priorizando os casos mais relevantes e comprováveis. Antes da entrega, as duas precisam **ler, corrigir e assinar** cada item.
>
> Regras deste rascunho:
> - Cada item cita a **fonte** e, quando há, o commit e o teste. Nada foi acrescentado além do que a fonte diz.
> - O texto está em **terceira pessoa** e não fala em nome de Victória nem de Roberta. As citações são trechos curtos das mensagens de Victória nas sessões, com data e hora de Brasília (os registros guardam UTC; foram convertidos).
> - Cada item traz uma **origem**, para não confundir proposta do agente aceita, correção do agente e discordância humana (legenda abaixo). **Só é "discordância ou correção pela pessoa" quando existe texto dela.** Nenhuma decisão humana é atribuída sem esse texto.
> - Trechos que dependem de memória da dupla ou de discordância a reconhecer estão marcados com `⚠ CONFIRMAR:`, cada um com a pergunta específica. As confirmações específicas do backend estão marcadas como **Confirmação da Roberta**, sem atribuir autoria (o Git não separa autoria nos commits de 10/12). As decisões que Victória já tomou em 17/12 estão registradas como tais, com a frase "decisão da Victória em 17/12/2026", e deixaram de ser pendência.
> - O enunciado pede pelo menos **três decisões** em que a dupla discordou do agente ou corrigiu algo; as candidatas estão no fim, e a escolha final é da dupla.

**Legenda de origem**

| Sigla | Significado |
|---|---|
| **V** | Direção, crítica ou correção escrita por Victória (mensagem citada). |
| **V-esc** | Victória pediu alternativas ao agente e escolheu uma. Não é discordância de uma recomendação do agente. |
| **A+V** | O agente propôs ou fez; Victória aprovou por escrito. |
| **A** | Decisão ou correção do agente, sem registro de discordância humana. |
| **?** | O histórico não separa quem decidiu (caso do backend, commitado em lote em 10/12). |

## O que a dupla precisa confirmar

1. **R5 (cor das regras, `--cat-*`):** Victória e Roberta reconhecem o episódio como discordância com o agente e o motivo registrado? E se o agente já havia sinalizado a pendência semântica dos `--cat-*` antes da rejeição? O registro não permite saber.
2. **C6 (Observatório e câmera):** reconhecem o episódio como discordância, e a correção como resposta à crítica de 16/12 (19:31)?
3. **R3 (severidade):** algum agente chegou a propor severidade e foi vetado, ou a restrição de Victória foi só preventiva?
4. **R2 (grafismo descartado e tooltips desligados):** quem decidiu? Foi decisão só do agente, a revisar pelas autoras?
5. **Candidato à apresentação (item 4):** escolher entre os candidatos do fim e conferir a lacuna de cada um.
6. **Assinaturas e autoavaliação individual:** continuam em branco; cada integrante lê, corrige e escreve a sua.

**Para a Roberta: backend.** O Git não separa autoria dentro dos commits de 10/12; nada abaixo foi atribuído. Confirmações pedidas: (a) **R1**, quem propôs e quem decidiu não ligar regras individualmente; (b) **C1**, se a verificação com defeitos introduzidos foi da dupla ou do agente; (c) **C2**, quem achou cada um dos quatro defeitos de robustez e a lacuna de cobertura; (d) **C3**, quem pediu a troca AUTH-005 para AUTH-003; (e) **A3**, se concorda com as cinco premissas provisórias; (f) **A4**, o limite de 2 MB × 2 MiB e o gerador sem modo "sem alertas".

## Rejeitado

| # | Proposta (e de quem veio) | O que foi decidido e por quê | Evidência | Origem |
|---|---|---|---|---|
| R1 | Ligar e desligar regras individualmente (pergunta em aberto do PRD) | Não adotado: as três regras rodam sempre; o contrato rejeita campos extras e o frontend omite `enabled`. "Fora do escopo" da spec | [`decisoes-backend.md`](decisoes-backend.md) (pergunta 3), [ADR-FE-14](decisoes-frontend.md), [`spec.md`](spec.md) | **?** **Confirmação da Roberta**: quem propôs e quem decidiu |
| R2 | (a) Grafismo de correlação do acervo visual no estado vazio do Observatório (agente, ao pesquisar o acervo). (b) Tooltips HTML da biblioteca do grafo | (a) Descartado: traz rótulos `auth/vpn/idp/endpoint` que sugerem fontes inexistentes no contrato; usam-se as órbitas oficiais. (b) Desligados por risco de XSS; o canvas desenha só com `fillText` | [`relatorio-frontend.md`](relatorio-frontend.md) 13.3; [ADR-FE-12](decisoes-frontend.md); teste `frontend/tests/qa2-utf8-xss.test.tsx`. Convém notar que [`observatorio.md`](observatorio.md) ainda chama o grafismo de "candidato principal" | **A** ⚠ CONFIRMAR: quem decidiu (a) e (b)? As autoras viram e aprovaram, ou foi só do agente? |
| R3 | Severidade formal para os alertas | Não adotada: sem semântica acordada seria arbitrária. Victória restringiu nos pedidos do Painel: "Não adicionar métricas fictícias, severidades, tendências históricas" (16/12, 14:18), com restrições semelhantes às 14:58 e 15:34 | [ADR-FE-15](decisoes-frontend.md); `decisoes-backend.md` (pergunta 2) | **V** (restrição) ⚠ CONFIRMAR: algum agente propôs severidade e foi vetado, ou a restrição foi só preventiva? |
| R4 | Mover `evidence`, `state`, `submission` e `failure-panel` para `lib/` ou `components/shared` | Adiado: risco sem ganho funcional; arestas travadas por `frontend/tests/qa2-static-guards.test.ts`. Victória aprovou adiar: "Adiar posicionamento incremental, Web Worker, reorganização arquitetural e otimizações adicionais" (16/12, 23:41) | [ADR-FE-18](decisoes-frontend.md) | **A+V** |
| R5 | **Cor das regras no Painel.** Distribuição por regra com `--cat-user/ip/app` (primeira versão do agente, `relatorio-frontend.md` 14) | **Rejeitado por Victória**: "Não aprovo a reutilização dos tokens --cat-* para representar regras de detecção." (16/12, 15:34). Motivo no mesmo pedido: preservar esses tokens para as entidades do universo visual. O agente trocou por uma cor de visualização única (`--d2`). Ressalva do agente: `--d2` é a série "Falhas" do gráfico ao lado e, no escuro, `--d1` e `--d2` ficam a 1,21:1; a alternativa neutra `bg-fg-3` (5,74:1) fica à mão em `rule-display.ts`. **Mantida a cor atual (`--d2`): decisão da Victória em 17/12/2026**; a ressalva técnica segue registrada. Nuance de registro: o texto não permite saber se o agente já havia sinalizado a pendência semântica dos `--cat-*` antes da rejeição (um hand-back de subagente, entregue depois da mensagem das 15:34, listava essa pendência); nada aqui afirma o contrário | Commit `dad217d`; DS v0.2 itens 18 a 20; `relatorio-frontend.md` 14.1; testes `results-overview.test.tsx` | **V** (rejeição e manutenção), **A** (ressalva) ⚠ CONFIRMAR: lembram como discordância, e o motivo registrado é o que valeu na época? O agente havia sinalizado a pendência dos `--cat-*` antes? |

## Corrigido

| # | Problema | Correção e teste | Fonte e commit | Origem |
|---|---|---|---|---|
| C1 | Nenhum teste da AUTH-001 falhava ao remover o limite de "um alerta por IP" | Novo teste `test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta` | [`relatorio-backend.md`](relatorio-backend.md) "Correções feitas" 1; `230e5de` | **?** **Confirmação da Roberta**: a verificação com defeitos introduzidos foi da dupla ou do agente? |
| C2 | Defeitos de robustez do backend na revisão de 10/12. (a) HTTP 500 com timestamp nos limites do calendário (`0001-01-01T00:00:00+01:00`, `9999-12-31T23:00:00Z`). (b) Fuso inválido (`"America/Sao_Paulo "`) aceito no Windows. (c) `\d` aceitava dígitos de outros alfabetos em `HH:MM`. (d) Lacunas de cobertura: "nenhuma regra é executada" só pela mensagem; limites exatos de 10.000 eventos e 2 MB; limites de `min_failures` e janela | (a) Intervalo aceito restrito; lote vira 422 com evento e campo; teste escrito antes, segundo o relatório (`backend/models/schemas.py`). (b) Nome comparado com `zoneinfo.available_timezones()` (`backend/models/rules.py`). (c) Expressão trocada por `[0-9]`. (d) Testes acrescentados (espião no motor, valores-limite); nenhum teste existente foi removido ou afrouxado | `relatorio-backend.md` "Revisão de 10/12/2026", defeitos 1 a 3 e "Testes acrescentados"; `3e37ffa` (o histórico não separa teste e correção) | **?** **Confirmação da Roberta**: quem achou cada defeito (a) a (d)? |
| C3 | (a) Cliente HTTP dos testes marcado como obsoleto pelo Starlette. (b) Regra de login fora do horário chamada AUTH-005 no guia de backend | (a) Dependência de desenvolvimento trocada para `httpx2` (`b19fc6f`). (b) Padronizada como AUTH-003 (PRD e design) | `relatorio-backend.md` "Correções feitas" 2; [`decisoes-backend.md`](decisoes-backend.md) "Nomenclatura" (troca "pedida explicitamente") | **?** **Confirmação da Roberta**: quem pediu a troca para AUTH-003? |
| C4 | **Aviso CS-32** ("possível comportamento suspeito, não uma invasão confirmada") ausente no Painel e em Alertas, achado na verificação de conformidade da sprint de integração. Na primeira versão não foi adotado em todas as telas, por escopo | Primeira versão: `AlertDisclaimer` no Painel e em Alertas, com `alert-disclaimer.test.tsx` (`15661bc`). O agente listou como pendência humana ("a constituição diz toda tela") e manteve o escopo. Victória determinou: "O aviso deve estar acessível em todas as telas exigidas pela constituição." e preferiu componente compartilhado no App Shell (17/12, 00:37). **Um único componente no App Shell**, nas seis visões; avisos inline removidos; o do Observatório permanece. Teste: `alert-disclaimer.test.tsx` (seis visões, 1440/375/320 px). Verificado no Edge (uma nota em `main`, 2 temas) | `relatorio-frontend.md` 17.3 (achado C) e 18; [ADR-FE-20](decisoes-frontend.md); `15661bc`, `dc140b2` | **A** (primeira versão, "decisão técnica do orquestrador, a revisar pelas autoras"), **V** (decisão sobre pendência levantada pelo agente, 17/12) |
| C5 | **Painel: composição equilibrada e gráfico linear.** Victória criticou a primeira versão: "o resultado visual ainda se parece mais com um relatório de execução do que com um dashboard de análise de segurança" (16/12, 14:18). Depois, a linguagem dos gráficos: "Recuperar a delicadeza da curva" e comparar "segmentos lineares [...] e a representação em degraus", sem "suavização que invente valores" (15:34). Pontos menores: legenda e seletor que deslocavam ao trocar de modo; marcadores permanentes; listras intensas; barras de altura positiva para zero; contorno lavanda; borda forte no KPI de alertas | **Composição:** Victória pediu duas alternativas: "Uma alternativa deve priorizar densidade operacional; a outra, equilíbrio entre análise e identidade visual." O agente entregou `dense` e `balanced` e **não recomendou nenhuma**. Victória escolheu: "A alternativa equilibrada foi escolhida como base definitiva do Painel." (14:58); a densa e a prop `variant` foram removidas. **Gráfico:** o agente adotou **linear só entre pontos observados** como padrão (legibilidade e delicadeza), com o degrau como opção (`geometry="step"`, sem controle na UI), e renomeou Linhas/Barras para Evolução/Volume. Ressalva: o linear pode sugerir valores entre intervalos; contido a vértices reais, sem suavização. Em 19:31 Victória declarou o Painel "visualmente aceito por enquanto". **Mantidos a composição equilibrada, o gráfico linear e as cores atuais: decisão da Victória em 17/12/2026.** Contorno lavanda era `tabindex=0` fixo no tabpanel (DS item 19); borda do KPI substituída (14:58) | ADR-FE-19 (contexto); DS v0.2 itens 18 a 20; `relatorio-frontend.md` 14 e 14.1; `dad217d`; testes `timeline-chart.test.tsx`, `timeline-geometry.test.ts`, `panel-timeline-evidence.test.tsx` | **V** (crítica e direção), **V-esc** (composição; não é discordância de recomendação, pois o agente não recomendou), **A** (implementação do gráfico) |
| C6 | **Observatório e câmera.** Grafo fora do enquadramento, entidades aglomeradas, rótulos sobrepostos, nós arrastáveis. Victória: "A implementação atual está funcional em termos de dados, mas não corresponde ao conceito de investigação espacial" (16/12, 19:31). A biblioteca permitia arrastar nós e a seleção desorganizava a constelação | O agente diagnosticou as causas (simulação d3 movendo nós por 4 s, `zoomToFit` antes da medida real, fallback 640×448, arraste ligado) e substituiu por layout determinístico, física desligada, enquadramento só com medida real. Victória exigiu: "Não mascarar os problemas apenas alterando o zoom inicial." e definiu a câmera: "Desabilitar o arraste individual de nós." e "O grafo deve funcionar como espaço de investigação, não como ferramenta de edição." (19:31). Pan pelo fundo, zoom, ajustar, centralizar; o agente não apresentou alternativa, foi instrução direta. Depois, a pedido de Victória, três fundos para comparação (instrumental, estelar, atmosférico) e seletor `?fundo=`; ela consolidou: "Fundo híbrido estelar e atmosférico." e "Remover o seletor temporário de fundos" (20:34). O seletor foi removido | `4b67cdb`, `f93006f`, `4aaacf7`; `relatorio-frontend.md` 15; `observatorio.md`; DS v0.2 item 21; testes `observatory-layout.test.ts`, `observatory-camera.test.tsx`, `observatory-canvas-integration.test.tsx`, `observatory-canvas-backdrops.test.ts` | **V** (observação no navegador, exigência e escolha entre alternativas) e correção do **A** ⚠ CONFIRMAR: lembram como discordância com o agente? A origem do arraste foi o padrão da biblioteca |
| C7 | **Desempenho do Observatório.** `computeLayout` era superlinear: 1,4 s com 1,5 mil nós, 14 s com 4,3 mil, **91 s com 11 mil nós** (a aba congelava com 10.000 eventos). Causa: empacotamento com varredura linear e `isFree` com `every`. Também: queda para cerca de 8 fps com ~11 mil nós (9.267 eventos, 3.327 alertas) | Surgiu na validação em produção pedida por Victória ("Corrigir apenas problemas comprovados e relevantes", 16/12, 21:27). O agente mediu e corrigiu em `layout.ts` (anéis cheios, faixas cobertas, grade espacial): **0,5 a 0,75 s para 11 mil nós**, posições **idênticas** (300+ entradas, amostras 01 a 05 e três lotes); abertura de 75 s para 1,6 s; testes com limites absolutos (200 ms e 600 ms). **Não otimizado além disso:** "Não realizar otimizações especulativas" (21:27). Adiados como melhoria futura, com aprovação de Victória: posicionamento incremental de "Mostrar mais", Web Worker, reorganização arquitetural ("Adiar o posicionamento incremental de 'Mostrar mais', registrando-o como melhoria futura.", 21:27; lista completa em 23:41). Limitação registrada a pedido: "Registrar a queda de desempenho em grafos de alta densidade como limitação conhecida." (23:41). Com lotes do gerador (até 180 alertas), 59 a 60 fps | `4b67cdb` (o histórico guarda só a versão final; antes e depois em `relatorio-frontend.md` 16.1, 16.2 e 16.5; ver também 17.2); `observatory-layout.test.ts`; DS item 21 | **A** (achou e corrigiu), a pedido de **V**; adiamentos e limitação: **A+V** |
| C8 | **Timeouts globais e teste de razão.** Para estabilizar a suíte o agente tinha fixado `asyncUtilTimeout` de 5 s e `testTimeout` de 20 s (`relatorio-frontend.md` 14) | Victória: "Revisar os timeouts dos testes e identificar eventuais falhas intermitentes, sem simplesmente aumentar os limites." (21:27) e, depois, "Não remover asserções, ignorar testes ou aumentar timeouts globais" (17/12, 00:37). Os limites globais foram **removidos**; só quatro testes falhavam sob carga (timeout próprio neles; canvas pré-carregado em `beforeAll`). Um teste de razão entre tempos do layout oscilou (12,4 contra 12) e foi trocado por limite absoluto. 4 execuções seguidas, 0 falhas | `relatorio-frontend.md` 16.3; `a2c55b9`; `observatory-layout.test.ts`. Os limites globais nunca foram commitados | **A** (corrigiu) por instrução de **V** |
| C9 | **IPv6 em grafias diferentes.** A API canonicaliza os IPs dos alertas, mas as evidências citam os eventos com a grafia original; o frontend podia duplicar nós e inflar "IPs distintos" (33 de 120 alertas do lote seed 2026) | Sequência real: em 17/12 (00:31) o agente (orquestrador) aceitou e documentou a grafia como limitação e deixou a decisão como pendência humana (o cliente duplicaria uma regra da API; backend não autorizado). Às 00:37 Victória autorizou: "É autorizada uma correção no frontend que utilize uma identidade canônica exclusivamente para comparação, agrupamento e representação de entidades.", com a alternativa de preservar os dados e documentar se não fosse possível garantir uma solução segura. O agente implementou em `c71d804`: `lib/ip.ts` (`canonicalIp`/`sameIp`), igual a `ipaddress` em 3.052 casos; valor original, payload e snapshot intactos. No Edge, "IPs distintos" 81/828/926, e não 90/1.057/1.169. Limitação: IPv4-mapeado segue o Python 3.13. Divergências entre frontend e backend ficaram no cliente: o backend não foi alterado em nenhuma etapa (restrição repetida por Victória). Na integração: 5 amostras idênticas a `examples/responses/`, 33 lotes pela API real coerentes, 36 respostas com SHA-256 idêntico, 14 de 14 casos em que os indicadores da interface igualam a API | `c71d804`; [ADR-FE-21](decisoes-frontend.md); `relatorio-frontend.md` 13.6, 17.2, 17.3 e 18; testes `ip-canonical.test.ts`, `ip-identity-features.test.ts` | **V**: decisão da Victória sobre pendência levantada pelo agente (não é discordância); implementação do **A** |
| C10 | **Correções menores de QA.** (a) **BUG-001**: rolagem horizontal na sidebar recolhida, tooltips cortados. (b) Títulos das visões fora de hierarquia; drawer que reabria ao sair do modo móvel; teste do SVG dependia da Knowledge Base; achados de ThemeToggle e `useApiHealth`. (c) README e `frontend/README.md` defasados; menção a `.env.example` inexistente no backend. (d) Painel a 320 e 375 px: legenda e seletor (`shrink-0`) forçavam rolagem horizontal | (a) Victória encontrou o bug na validação humana e pediu: "Não utilize overflow-x: hidden globalmente apenas para mascarar o problema." (16/12, 07:52); correção por portal (`3a9d1dc`, `nav-tooltip.test.tsx`). (b) Corrigidos com testes; Victória mandou corrigir os achados ("Corrija os dois achados", 16/12, 00:06); `a2c55b9` dá timeout próprio ao teste das seis visões. (c) Reescritos; texto original do backend preservado (`322cded`). (d) Trocado por `max-w-full`; verificação nos 3 tamanhos pequenos, 6 visões, 2 temas (`dad217d`) | `relatorio-frontend.md` 5, 13.2, 16.3 e 17.3 | (a) **V** (bug achado por ela); (b) **A** (achados da QA), aprovados por **V**; (c) e (d) **A** |

## Aceito com ressalva

| # | O que foi aceito e a ressalva | Fonte | Origem |
|---|---|---|---|
| A1 | **Execução automática da amostra 04 ao abrir o Painel (ADR-FE-19) e importação de arquivo JSON próprio (ADR-FE-05).** A execução automática veio de Victória: "Execução automática inicial pela API real, quando disponível." (16/12, 14:18); mantida em 14:58 e 23:41. Ressalva histórica: `padroes.md` e `spec.md` diziam "sob demanda" e excluíam a importação de arquivo próprio. Victória: "Não remover automaticamente a funcionalidade." (17/12, 00:37). **Ambas mantidas: decisão da Victória em 17/12/2026**, com a documentação atualizada (spec, `padroes.md`, PRD, design e plano). A `spec.md` registra que a mudança foi feita **sem aprovação do professor**. A execução automática continua desligável removendo `autoStartDemo` em `frontend/src/app/App.tsx`. Teste: `demo-start.test.tsx` | ADR-FE-19; ADR-FE-05; [`spec.md`](spec.md); [`conformidade-academica.md`](conformidade-academica.md); `relatorio-frontend.md` 17.4 | **V**: decisão de produto da Victória, documentada na spec e na ADR |
| A2 | **Variação B do plano de amostras e protótipos recuperados.** A Variação B (amostras em `frontend/public/samples/`, backend sem mudanças) está confirmada. Os protótipos recuperados foram mantidos como materiais históricos, separados dos estudos intermediários e da interface final | [ADR-FE-22](decisoes-frontend.md); [`prototipo/README.md`](prototipo/README.md) | **V**: decisão da Victória em 17/12/2026 |
| A3 | Alvo da AUTH-003 na validação de cenário = a conta; sem severidade nem ID de alerta; `username` sensível a maiúsculas; formato de erro único. Cinco premissas provisórias | `decisoes-backend.md` (Perguntas em aberto) | **?** **Confirmação da Roberta**: cada premissa |
| A4 | Pendências menores de backend e gerador: (a) limite de 2 MB (mensagem da API) e 2 MiB (interface), unidade inconsistente, cosmético; (b) gerador de eventos sem modo "sem alertas" ou "uma regra", sem `expected_targets`, sem interface; (c) amostra do gerador fora do catálogo (um 6º botão alteraria o seletor), opcional | `conformidade-academica.md`, "Contradições" 5; [`gerador-e-amostras.md`](gerador-e-amostras.md); ADR "Decisões pendentes" | (a) e (b) **?** **Confirmação da Roberta**; (c) **A** |
| A5 | `tech-value.tsx` editado fora da lista de posse do agente de design. Alteração aditiva, "Revisar": revisão humana ainda não feita | `relatorio-frontend.md` 5 | **A** |
| A6 | **Estrela pêssego como exceção do DS** (KPI "Alertas gerados" e intervalos com evidência), sem classificar anomalia. Victória: "Aprovar a estrela pêssego no KPI de alertas como exceção documentada." (14:58). A estrela só marca `evidence_ids` reais | DS v0.2 item 18; `observatory-ui-colors.test.tsx` | **V** |
| A7 | **Decisões do Design System.** (a) Tema escuro "alternativa C": escolha de Victória entre alternativas do agente ("Escolhi a alternativa C.", 16/12, 00:06) (**V-esc**). (b) Assinatura principal com 4 estrelas e botão de recolher: "Escolhi a alternativa A" (00:30); exceção de 34 px registrada no DS item 14 (**V-esc**). (c) Cabeçalho global: proposta da própria Victória (01:11), com prévia do agente e aprovação (01:23) (**V**). (d) Baselines intocáveis: "Mantenha os arquivos originais da baseline intactos" (15/12, 22:48); `overrides.css` sobrepõe sem alterar; P1 (foco no escuro) só com aprovação condicionada (**V**). (e) Tokens `--d1..--d4` eram "dormentes"; foram ativados só por pedido (14:58 e 15:34), `--d1/--d2` nos gráficos (**V**) | DS v0.2 itens 1, 11 a 21; `foundation-guards.test.ts`, `overrides.test.tsx` | **V-esc** / **V** |
| A8 | Dependência `react-force-graph-2d@1.29.3` (MIT, 0 vulnerabilidades). Instalação autorizada explicitamente por Victória em 16/12, 12:55 (somente essa e, se necessário, `d3-force`); `d3-force` não foi instalado | `relatorio-frontend.md` 13.4; `b953b41` | **V** (autorização), **A** (verificação de licenças) |

## Evidência

Saída real, sem edição, gerada em 17/12/2026 no **clone limpo** do commit `607f8b0` (Windows 11, Python 3.13.17, Node 24.19.0, npm 11.17.0), com os comandos `python -m pytest -q` (raiz, venv ativa) e `npm test` (em `frontend/`).

`python -m pytest -q`:

```text
........................................................................ [ 34%]
........................................................................ [ 69%]
................................................................         [100%]
208 passed in 5.07s
```

`npm test` (apenas o resumo final, das linhas "Test Files" a "Duration"). **Foram omitidas deste bloco as 73 linhas de aviso do jsdom em stderr** ("Not implemented: HTMLCanvasElement's getContext() method"), que não são falhas; o arquivo completo com a saída inteira foi gerado em 17/12/2026 no clone limpo (`npm-test-completo.txt`, na pasta de evidências da sprint, fora do repositório):

```text
 Test Files  67 passed (67)
      Tests  1114 passed (1114)
   Start at  01:00:14
   Duration  34.90s (transform 19.73s, setup 32.62s, import 58.50s, tests 186.86s, environment 166.70s)
```

Registros anteriores, **de execuções de agentes e que não substituem a saída acima**: lint, typecheck, build e `format:check` também passaram no clone limpo (ver [`conformidade-academica.md`](conformidade-academica.md) e [`relatorio-frontend.md`](relatorio-frontend.md) seção 18). Nenhuma delas é validação humana.

## Candidatos para a apresentação (item 4: "uma decisão em que a dupla discordou do agente")

Ranqueados pela força da evidência textual (mensagem de Victória, commit e teste), na ordem sugerida. **A escolha final é da dupla**: só use um deles se Victória e Roberta confirmarem que foi uma discordância real e souberem explicá-la. As lacunas estão em cada linha.

| Ordem | Item | Por que é forte | Lacuna |
|---|---|---|---|
| 1 | **R5** (cor das regras, `--cat-*`) | Rejeição escrita e inequívoca, com motivo no mesmo texto; trocada por cor única (`dad217d`), efeito visível no Painel; cor atual mantida em 17/12 | O registro não diz se o agente já havia sinalizado a pendência dos `--cat-*` antes da rejeição; o agente apontou colisão semântica de `--d2` com "Falhas": a dupla pode dizer o que faria diferente |
| 2 | **C6** (Observatório e câmera) | Crítica escrita ao resultado do agente, exigência de não mascarar com zoom, diagnóstico de causas pelo agente, testes e commits (`4b67cdb`) | Origem do arraste foi o padrão da biblioteca; não houve alternativa proposta |
| 3 | **C9** (IPv6) | O agente aceitou e documentou a limitação e deixou a decisão como pendência; Victória autorizou a correção no cliente, com limites; prova de paridade (3.052 casos) e efeito medido (90 para 81 IPs, 1.057 para 828) | Decisão da Victória sobre pendência levantada pelo agente, não discordância: o texto não diz "discordo" |
| 4 | **C4** (aviso CS-32 em todas as telas) | O agente manteve escopo parcial e listou a pendência; Victória exigiu o aviso em todas as telas, no App Shell; teste nas seis visões | Decisão curta, de conformidade com a constituição; também é decisão sobre pendência levantada pelo agente |
| 5 | **C8** (timeouts globais e teste flaky) | O agente tinha afrouxado os limites; a instrução foi não aumentar e investigar; resultado: limites removidos, 4 execuções sem falha | Os limites afrouxados nunca foram commitados; a evidência é o relatório e as sessões |

Não use C2 como "discordância" sem a dupla separar quem achou cada defeito: o Git não distingue autoria nos commits de 10/12.

## Assinaturas

- [ ] Revisado e corrigido por Victória: data ______
- [ ] Revisado e corrigido por Roberta: data ______

Autoavaliação individual: a ser escrita por cada integrante.

## Correspondência de ids (antigos para novos)

| Antigos | Novo |
|---|---|
| R1 | R1 |
| R2, R3 | R2 |
| R4 | R3 |
| R6 | R4 |
| R7, A10 | R5 |
| C1 | C1 |
| C2, C3, C4, C5 | C2 |
| C6, C7 | C3 |
| R5, C8, C12 | C4 |
| R8, C16, A11 | C5 |
| R9, C14, C15 | C6 |
| C17, A4, A5 | C7 |
| C18 | C8 |
| C13, A15 | C9 |
| C9, C10, C11, C19 | C10 |
| A1, A2 | A1 |
| (novo: ADR-FE-22 e protótipos) | A2 |
| A3 | A3 |
| A6, A8, A9 | A4 |
| A7 | A5 |
| A12 | A6 |
| A13 | A7 |
| A14 | A8 |
