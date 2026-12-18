# Revisão — NightWatch Detection Lab

**Dupla:** Roberta e Victória

Esta revisão registra o que rejeitamos, corrigimos ou aceitamos com ressalva do que os agentes de
IA propuseram ou fizeram ao longo do projeto. O backend, a primeira versão da spec, o plano, a
constituição e o benchmark foram feitos pela Roberta; o frontend, pela Victória. Usamos o Claude
Code e outras ferramentas de Inteligência Artificial ao longo do processo, como orientado nas aulas.

## Rejeitado

| # | O que foi proposto | O que decidimos e por quê | Evidência |
|---|---|---|---|
| R1 | Ligar e desligar regras individualmente | Não adotamos. O agente deixou a questão em aberto; ao escrever a spec, decidimos que as três regras rodam sempre. | [`decisoes-backend.md`](decisoes-backend.md) (pergunta 3); [`spec.md`](spec.md); [ADR-FE-14](decisoes-frontend.md) |
| R2 | Grafismo decorativo no Observatório vazio e tooltips HTML da biblioteca do grafo | Descartamos os dois. O grafismo trazia rótulos (`vpn`, `idp`, `endpoint`) de fontes de dados que o projeto não tem, e os tooltips HTML abriam risco de XSS. | [`relatorio-frontend.md`](relatorio-frontend.md) 13.3; [ADR-FE-12](decisoes-frontend.md); `qa2-utf8-xss.test.tsx` |
| R3 | Severidade formal para os alertas | Não adotamos na interface. Sem um critério combinado, a severidade seria arbitrária. | [ADR-FE-15](decisoes-frontend.md) |
| R4 | Reorganizar pastas do frontend (`evidence`, `state`, `submission`, `failure-panel`) | Adiamos. A mudança trazia risco sem ganho para o usuário; um teste trava as dependências entre pastas enquanto isso. | [ADR-FE-18](decisoes-frontend.md); `qa2-static-guards.test.ts` |

## Corrigido

| # | Problema | O que fizemos | Evidência |
|---|---|---|---|
| C1 | Nenhum teste da AUTH-001 falhava se a regra "um alerta por IP" fosse removida | Com ajuda da IA, introduzimos defeitos de propósito nas regras para ver quais testes falhavam. Assim encontramos a lacuna e criamos o teste que faltava. | [`relatorio-backend.md`](relatorio-backend.md) "Correções feitas" 1; `230e5de`; `test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta` em `tests/test_auth_001.py` |
| C2 | Defeitos de robustez no backend gerado pelo agente | Revisando o código, encontramos quatro problemas que os testes do agente não pegavam: erro 500 com datas extremas, fuso com espaço aceito no Windows, dígitos de outros alfabetos aceitos no horário e valores-limite sem teste. Corrigimos todos com teste, sem afrouxar nenhum teste existente. | `relatorio-backend.md` "Revisão de 10/12/2026"; `3e37ffa`; `backend/models/schemas.py`, `backend/models/rules.py`; `test_timestamp_nos_limites_do_calendario_e_rejeitado` e `test_parametros_invalidos_identificam_o_parametro` em `tests/test_validator.py` |
| C3 | Aviso "possível comportamento suspeito, não uma invasão confirmada" em só duas telas | O agente colocou o aviso apenas no Painel e em Alertas. Corrigimos para que ele apareça em todas as telas, como pede a constituição. | `relatorio-frontend.md` 17.3 e 18; [ADR-FE-20](decisoes-frontend.md); `alert-disclaimer.test.tsx` |
| C4 | Painel fora do estilo do projeto | Correção de composição e aparência do resultado visual do projeto. Em primeiro momento, o resultado visual estava similar a um relatório de execução, quando desejávamos um dashboard de análise de segurança. | ADR-FE-19; DS v0.2 itens 18 a 20; `dad217d`; `timeline-chart.test.tsx` |
| C5 | Observatório confuso: grafo fora do enquadramento, nós amontoados, rótulos sobrepostos | Em vez de só ajustar o zoom, mudamos a forma de posicionar os nós e desligamos o arraste, para que o grafo fique legível e estável. | `4b67cdb`, `f93006f`, `4aaacf7`; `relatorio-frontend.md` 15; `observatory-layout.test.ts` |
| C6 | Observatório travava com 10.000 eventos (91 s para montar o grafo) | Revisando o código, refizemos o cálculo do layout. O mesmo grafo passou a ser montado em menos de 1 s. | `4b67cdb`; `relatorio-frontend.md` 16.1 a 16.5; `observatory-layout.test.ts` |
| C7 | O agente aumentou os timeouts de todos os testes para a suíte parar de falhar | Não aceitamos esconder o problema. Tiramos os limites globais, investigamos as falhas intermitentes e só alguns testes lentos ganharam timeout próprio. | `relatorio-frontend.md` 16.3; `a2c55b9` |
| C8 | Pequenos defeitos de interface (rolagem horizontal na barra lateral, títulos fora de ordem, painel que reabria, READMEs desatualizados) | A rolagem da barra lateral encontramos na revisão; os demais vieram da QA dos agentes. Todos foram corrigidos com teste. | `relatorio-frontend.md` 5, 13.2, 16.3 e 17.3; `nav-tooltip.test.tsx` |
| C9 | A mensagem de erro dizia "2 MB", mas o limite é 2 MiB, como a interface já mostrava | Descuido do agente no backend. Corrigimos a mensagem, a documentação e os exemplos, escrevendo o teste antes. | `backend/api/errors.py`; `test_corpo_acima_de_2_mb_retorna_413`; `frontend/tests/api-examples.test.ts` |

## Aceito com ressalva

| # | O que aceitamos | Ressalva | Evidência |
|---|---|---|---|
| A1 | Execução automática de uma amostra ao abrir o Painel e importação de arquivo JSON próprio | A spec inicial previa só as amostras do projeto. Mantivemos as duas funções e atualizamos a documentação. A execução automática pode ser desligada removendo `autoStartDemo` em `App.tsx`. | ADR-FE-19; ADR-FE-05; [`spec.md`](spec.md); `demo-start.test.tsx` |
| A2 | Amostras guardadas junto da interface, sem mudar o backend (Variação B do plano) | O agente recomendou essa opção e nós a escolhemos. Ela deixa de fora algumas peças do plano original, registradas no ADR. | [ADR-FE-22](decisoes-frontend.md); [`plano.md`](plano.md); [`prototipo/README.md`](prototipo/README.md) |
| A3 | Premissas que o agente adotou no backend quando a especificação não respondia | Concordamos com o formato único de erro e decidimos que o alvo da AUTH-003 é a conta. Alertas sem severidade e sem ID, e `username` diferenciando maiúsculas, ficam como estão nesta entrega: mudar exige uma spec nova. | [`decisoes-backend.md`](decisoes-backend.md) "Perguntas em aberto"; [`padroes.md`](padroes.md) Anexo B |
| A4 | Gerador de eventos sintéticos e benchmark | Funcionam, mas os tempos foram medidos numa máquina Linux e mudam no Windows; o gerador não cria lotes para uma regra só nem alvos esperados; e a amostra gerada não aparece na interface. | [`benchmark.md`](benchmark.md); [`gerador-e-amostras.md`](gerador-e-amostras.md); `tests/test_gerador.py` |
| A5 | Decisões do Design System | Temas e componentes foram sugeridos pelo agente; avaliamos, alteramos e só então aplicamos. | DS v0.2 itens 1 e 11 a 21; `foundation-guards.test.ts`, `overrides.test.tsx` |

## Decisões em que discordamos do agente ou o corrigimos

| # | O que o agente fez | Como discordamos ou corrigimos | Evidência |
|---|---|---|---|
| D1 | Gerou um backend com defeitos de robustez que os próprios testes não pegavam | Revisamos o código, encontramos quatro problemas e os corrigimos com teste. | [C2](#corrigido) |
| D2 | Escreveu "2 MB" na mensagem de erro, para um limite de 2 MiB | O agente apontou a divergência e decidimos corrigir: primeiro o teste, depois a mensagem e a documentação. | [C9](#corrigido) |
| D3 | Aumentou os timeouts de todos os testes para a suíte passar | Não aceitamos aumentar os limites. Pedimos para revisar os timeouts dos testes e identificar eventuais falhas intermitentes, sem simplesmente aumentar os limites. | [C7](#corrigido) |
| D4 | Colocou o aviso de "possível comportamento suspeito" em só duas telas | Corrigimos para que o aviso fique acessível em todas as telas exigidas pela constituição . | [C3](#corrigido) |
| D5 | Entregou o Observatório com o grafo desorganizado: fora do enquadramento e com nós amontoados | Exigimos corrigir a causa, e não só a aparência, não mascarar os problemas apenas alterando o zoom inicial. | [C5](#corrigido) |

## Evidência

Execução de 18/12/2026 em ambiente Linux, sobre a ponta da branch (`855a290`). Os tempos mudam de uma máquina para outra.

`python -m pytest -q` (na raiz, com a `.venv` ativa):

```text
........................................................................ [ 33%]
........................................................................ [ 67%]
.....................................................................    [100%]
213 passed in 2.01s
```

Os testes citados nesta revisão para C1, C2 e C9 (`python -m pytest -v`, um resumo por teste; 29 passed no total):

```text
tests/test_auth_001.py::test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta PASSED
tests/test_api.py::test_corpo_acima_de_2_mb_retorna_413 PASSED
tests/test_validator.py::test_timestamp_nos_limites_do_calendario_e_rejeitado (4 casos) PASSED
tests/test_validator.py::test_timestamp_no_limite_suportado_e_analisado_em_qualquer_fuso (2 casos) PASSED
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro (21 casos, com `0٨:00`, `18:0８` e `America/Sao_Paulo `) PASSED
```

Para conferir C1, removemos na cópia a regra "um alerta por IP" de `backend/detection/auth_001.py`: o único teste que falhou foi `test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta` (1 failed, 212 passed). Com a regra de volta, a suíte passa inteira.

`npm test` (em `frontend/`, resumo final; os 73 avisos do jsdom "Not implemented: HTMLCanvasElement's getContext() method" saem em stderr e não são falhas):

```text
 Test Files  69 passed (69)
      Tests  1129 passed (1129)
   Start at  15:21:30
   Duration  96.26s (transform 1.81s, setup 5.90s, import 9.15s, tests 48.32s, environment 26.76s)
```
