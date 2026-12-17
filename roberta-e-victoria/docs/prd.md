# PRD: NightWatch Detection Lab

> Projeto acadêmico. Todos os logs, IPs e contas são sintéticos.

## Dados do projeto

|                |                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------ |
| Participantes  | Roberta e Victória |
| Situação       | Implementado, em revisão final                                                             |
| Entrega-alvo   | 18/12/2026                                                                                 |
| Design técnico | `docs/design.md`                                                              |
| Especificação  | `docs/spec.md`                                                                             |
| Plano          | `docs/plano.md`                                                                            |

## Objetivos

- Entregar até 18/12 um fluxo de ponta a ponta que analisa logs de autenticação com três regras: AUTH-001, AUTH-002 e AUTH-003.
- Fazer com que todo alerta seja explicável, com a regra que o gerou e os IDs dos eventos que servem de evidência.
- Permitir que o usuário confira se uma regra se comporta como esperado, comparando o resultado esperado com o obtido.
- Cobrir cada critério de aceite deste PRD com ao menos um teste automatizado e manter a suíte pytest verde na demonstração.

## Contexto e alinhamento estratégico

Logs de autenticação são feitos de eventos isolados. Uma falha de login
sozinha é comum, mas alguns padrões merecem investigação: muitas falhas em
pouco tempo, um sucesso logo depois de várias falhas ou um acesso fora do
expediente. Analisar esses registros à mão dificulta enxergar o padrão e
conferir se uma regra de detecção funciona.

O NightWatch transforma um lote de eventos em alertas explicáveis e usa o
mesmo motor para validar cenários de teste. Assim, une a investigação
(NightWatch) e a validação de regras (DetectionLab) sem criar dois sistemas.
O público são estudantes de segurança, analistas SOC iniciantes e equipes de
desenvolvimento que querem experimentar regras com dados controlados.

O produto aponta um **possível** comportamento suspeito. Ele não confirma
invasão, não identifica culpados e não substitui a investigação humana.

| Regra    | Nome                               | O que detecta                                                                                                |
| -------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| AUTH-001 | Possible Brute Force (MITRE T1110) | N ou mais falhas do mesmo IP em uma janela móvel. Padrão: 5 falhas em 300 s                                  |
| AUTH-002 | Success After Failures             | N ou mais falhas consecutivas do mesmo IP para a mesma conta, seguidas de sucesso. Padrão: 5 falhas em 600 s |
| AUTH-003 | Out-of-Hours Login                 | Login bem-sucedido fora do horário permitido. Padrão: das 08:00 às 18:00, America/Sao_Paulo                  |

## Premissas

- Um único formato JSON (`id`, `timestamp`, `source_ip`, `username`, `status`) é suficiente para o laboratório.
- Rejeitar o lote inteiro quando há um evento inválido é melhor do que fazer uma análise parcial silenciosa.
- Lotes de até 10.000 eventos e 2 MiB, processados em memória e sem banco de dados, atendem aos cenários didáticos.
- Os limiares e as janelas têm fim didático e não são recomendações para produção. Um IP pode representar vários usuários legítimos, e ataques distribuídos escapam da AUTH-001.
- Uma política de horário igual para todos os dias, sem atravessar a meia-noite, basta para demonstrar a AUTH-003.
- Comparar conjuntos de alvos (o esperado e o obtido) por regra é suficiente para validar um cenário.
- A stack adotada é React + TypeScript + Vite no frontend e FastAPI + Pydantic + Python puro no backend.

## Histórias e critérios de aceite

> Entre parênteses estão os IDs dos critérios do Conceito Inicial v0.1 (CA01–CA10).

### História 1 — Carregar logs válidos

Como estudante de segurança, quero carregar um lote de eventos de
autenticação, para analisá-lo sabendo que os dados são válidos.

**Critério 1.1** (CA08)
Dado um lote com JSON malformado, campo ausente, IP inválido, timestamp sem fuso, status desconhecido ou ID repetido
Quando executo a análise
Então o lote inteiro é rejeitado com uma mensagem que indica o evento e o campo com problema
E nenhuma regra é executada

**Critério 1.2** (CA09)
Dado um lote com zero eventos
Quando executo a análise
Então vejo 0 eventos, 0 falhas e 0 alertas, com a mensagem de que não houve alertas

**Critério 1.3** (CA06)
Dado um lote com eventos fora de ordem ou com horários equivalentes em fusos diferentes
Quando executo a análise
Então o resultado é igual ao do mesmo lote ordenado e expresso em UTC

**Critério 1.4**
Dado um lote com mais de 10.000 eventos ou com mais de 2 MiB
Quando envio o lote
Então ele é rejeitado com uma mensagem que informa o limite excedido

**Critério 1.5**
Dado dois eventos com o mesmo timestamp
Quando os eventos são ordenados
Então o desempate é feito pelo `id`

### História 2 — Detectar possível força bruta (AUTH-001)

Como analista SOC iniciante, quero ser alertado quando um IP concentra
falhas de login em pouco tempo, para investigar uma possível força bruta.

**Critério 2.1** (CA01)
Dado 4 falhas do mesmo IP em 5 minutos
Quando executo a análise com os padrões
Então nenhum alerta AUTH-001 é gerado

**Critério 2.2** (CA02)
Dado 5 falhas do mesmo IP em 5 minutos
Quando executo a análise com os padrões
Então vejo um alerta AUTH-001 para o IP, com os cinco IDs como evidência

**Critério 2.3** (CA03)
Dado 5 falhas distribuídas entre IPs, sem que nenhum IP chegue a 5
Quando executo a análise
Então nenhum alerta AUTH-001 é gerado

**Critério 2.4** (CA04)
Dado 5 falhas do mesmo IP com 301 s entre a primeira e a quinta
Quando executo a análise
Então nenhum alerta AUTH-001 é gerado

**Critério 2.5** (CA05)
Dado 5 falhas do mesmo IP com exatamente 300 s entre a primeira e a quinta
Quando executo a análise
Então vejo um alerta AUTH-001, porque o limite da janela é inclusivo

**Critério 2.6** (CA07)
Dado um IP com sucessos intercalados entre as falhas e com mais falhas depois do primeiro disparo
Quando executo a análise
Então os sucessos não entram na contagem
E vejo um único alerta AUTH-001 para o IP, com os IDs da janela que o acionou

**Critério 2.7**
Dado um limiar fora do intervalo 2–100 ou uma janela fora do intervalo 1–3.600 s
Quando executo a análise
Então vejo um erro de validação que identifica o parâmetro

### História 3 — Detectar sucesso após falhas (AUTH-002)

Como analista SOC iniciante, quero ser alertado quando uma conta tem login
bem-sucedido logo depois de várias falhas vindas do mesmo IP, para
investigar um possível comprometimento de conta.

**Critério 3.1**
Dado 5 falhas seguidas de 1 sucesso, todos do mesmo IP e da mesma conta, em até 600 s
Quando executo a análise com os padrões
Então vejo um alerta AUTH-002 para o par IP + conta, com as falhas e o sucesso como evidência

**Critério 3.2**
Dado 4 falhas seguidas de 1 sucesso, do mesmo IP e da mesma conta
Quando executo a análise
Então nenhum alerta AUTH-002 é gerado

**Critério 3.3**
Dado 5 falhas do IP X para a conta A
Quando o sucesso seguinte vem de outra conta ou de outro IP
Então nenhum alerta AUTH-002 é gerado para a sequência de X + A

**Critério 3.4**
Dado 3 falhas, 1 sucesso, mais 3 falhas e 1 sucesso, do mesmo IP e da mesma conta
Quando executo a análise
Então nenhum alerta AUTH-002 é gerado, porque o sucesso intermediário zera a sequência

**Critério 3.5**
Dado 5 falhas de X + A intercaladas com eventos de outras contas e de outros IPs, seguidas de um sucesso de X + A
Quando executo a análise
Então vejo um alerta AUTH-002 cujas evidências contêm apenas eventos de X + A

**Critério 3.6**
Dado 5 falhas e 1 sucesso de X + A, com exatamente 600 s entre a primeira falha e o sucesso
Quando executo a análise
Então vejo um alerta AUTH-002, porque os dois extremos da janela são incluídos

**Critério 3.7**
Dado exatamente 5 falhas e 1 sucesso de X + A, com 601 s entre a primeira falha e o sucesso
Quando executo a análise
Então nenhum alerta AUTH-002 é gerado

**Critério 3.8**
Dado 6 falhas de X + A, em que só a primeira está a mais de 600 s do sucesso
Quando executo a análise
Então vejo um alerta AUTH-002 sem a primeira falha nas evidências

**Critério 3.9**
Dado duas sequências válidas de X + A (5 falhas + sucesso, duas vezes)
Quando executo a análise
Então vejo dois alertas AUTH-002, cada um com as evidências da sua própria sequência

**Critério 3.10**
Dado um limiar fora do intervalo 2–100 ou uma janela fora do intervalo 1–3.600 s
Quando executo a análise
Então vejo um erro de validação que identifica o parâmetro

### História 4 — Detectar login fora do horário (AUTH-003)

Como analista SOC iniciante, quero ser alertado sobre logins bem-sucedidos
fora do horário permitido, para investigar acessos que fogem da política.

**Critério 4.1**
Dado a política das 08:00 às 18:00 em America/Sao_Paulo e um sucesso às 23:00 no horário local
Quando executo a análise
Então vejo um alerta AUTH-003, com o ID do evento como evidência

**Critério 4.2**
Dado a mesma política e um sucesso às 10:00 no horário local
Quando executo a análise
Então nenhum alerta AUTH-003 é gerado

**Critério 4.3**
Dado a mesma política
Quando há um sucesso exatamente às 08:00:00 e outro exatamente às 18:00:00
Então só o das 18:00:00 gera alerta, porque o início é inclusivo e o fim é exclusivo

**Critério 4.4**
Dado uma falha às 23:00 no horário local
Quando executo a análise
Então nenhum alerta AUTH-003 é gerado

**Critério 4.5**
Dado um sucesso em `2026-12-10T01:00:00Z` (22:00 do dia 09 em São Paulo)
Quando executo a análise
Então vejo um alerta AUTH-003, porque a avaliação usa o horário local do fuso configurado

**Critério 4.6**
Dado três sucessos fora do horário
Quando executo a análise
Então vejo três alertas AUTH-003

**Critério 4.7**
Dado um horário inicial maior ou igual ao final (por exemplo, 22:00–06:00), um horário fora do formato HH:MM ou um fuso que não é um nome IANA válido
Quando executo a análise
Então vejo um erro de validação que identifica o parâmetro

### História 5 — Entender os resultados

Como usuário, quero ver métricas e alertas com as evidências, para entender
por que cada alerta foi gerado.

**Critério 5.1**
Dado um lote válido
Quando a análise termina
Então vejo o total de eventos, o total de falhas e o total de alertas
E cada alerta mostra a regra, o alvo (IP e/ou conta), o motivo e os IDs de evidência

**Critério 5.2**
Dado um lote válido que não aciona nenhuma regra
Quando a análise termina
Então vejo uma mensagem explícita de que não houve alertas

**Critério 5.3**
Dado um resultado com alertas
Quando ele é exibido
Então a tela deixa claro que o alerta indica um possível comportamento suspeito, e não uma invasão confirmada

**Critério 5.4**
Dado a amostra do Conceito v0.1 (E01–E07)
Quando executo a análise com os padrões
Então vejo um alerta AUTH-001 para 192.0.2.45, com as evidências E01, E02, E04, E05 e E07

### História 6 — Validar o comportamento de uma regra

Como estudante, quero informar quais alvos espero que cada regra detecte,
para conferir se a regra se comporta como imagino.

**Critério 6.1** (CA10)
Dado os IPs esperados para a AUTH-001, os pares IP + conta esperados para a AUTH-002 ou as contas esperadas para a AUTH-003
Quando executo a análise
Então a validação passa se o conjunto esperado for igual ao detectado
E, se for diferente, a validação falha e lista os alvos ausentes e os inesperados

**Critério 6.2**
Dado que não informei alvos esperados para uma regra
Quando executo a análise
Então a regra é analisada normalmente, sem resultado de validação

**Critério 6.3**
Dado uma lista vazia de alvos esperados para uma regra
Quando a regra gera algum alerta
Então a validação dessa regra falha, e os alvos detectados aparecem como inesperados

**Critério 6.4**
Dado um IP esperado escrito de forma diferente do IP detectado, mas que representa o mesmo endereço (por exemplo, `2001:0DB8::0001` e `2001:db8::1`)
Quando executo a análise
Então os dois são tratados como o mesmo alvo e a validação passa

## Interação e design

O fluxo principal é importar ou escolher um lote → configurar regras → executar análise → inspecionar resultado. A interface tem seis telas: Painel (métricas, resultado e validação de cenário), Eventos, Alertas, Observatório, Regras de detecção e Amostras e importação. O estado da análise passa por inicial, em execução, resultado, lote recusado e falha de comunicação. Eventos e Observatório (experimental) não têm critérios de aceite neste PRD. O wireframe conceitual está no Conceito Inicial v0.1; os materiais de protótipo, históricos, estão em `docs/prototipo/` (ver o índice).

## Perguntas em aberto

- ~~Quais campos cada alerta terá, além de regra, IP, conta e evidências? Entram mensagem, severidade, início/fim e contagem? Como os alertas são identificados e ordenados?~~ **Resolvida em 17/12/2026:** cada alerta traz `rule_id`, `rule_name`, `message`, `source_ip`, `username` (nulo na AUTH-001), `start_time`, `end_time`, `failure_count` (nulo na AUTH-003) e `evidence_ids`, ordenados por início da primeira evidência, regra e evidências (`docs/api.md`).
- ~~Os alertas devem ter severidade e um identificador próprio?~~ A mudança exige uma nova especificação e fica para uma próxima versão.
- ~~O usuário poderá enviar arquivos JSON próprios ou só usar as amostras do projeto?~~ **Resolvida em 17/12/2026:** o frontend importa arquivo JSON sintético, local e em memória (`docs/spec.md`, Jornada 5).
- ~~As regras podem ser ligadas e desligadas individualmente, ou as três rodam sempre?~~ **Resolvida em 15/12/2026 (na spec):** as três rodam sempre (`docs/spec.md`, "Fora do escopo").
- ~~Qual é o alvo da validação de cenário na AUTH-003: a conta, o par IP + conta ou o ID do evento?~~ **Resolvida em 15/12/2026 (na spec):** a conta.
- ~~Quais são os campos exatos da requisição e da resposta de `POST /api/analyze`, incluindo o formato de erro e os códigos HTTP?~~ **Resolvida:** o contrato está em `docs/api.md`. Todo erro usa o formato `{"error": {"code", "message", "details"}}`.
- ~~Que métricas aparecem além de eventos, falhas e alertas? Há uma meta de tempo de resposta para 10.000 eventos?~~ **Resolvida em 17/12/2026:** a resposta traz também os eventos com sucesso e os alertas por regra. Não há meta de tempo como critério de aceite; a medição está em `docs/benchmark.md` (cerca de 105 ms para 10.000 eventos, numa máquina Linux de 2 núcleos).
- ~~Os IDs de evidência serão só listados ou também destacados na tabela de eventos?~~ **Resolvida em 17/12/2026:** são listados em cada alerta e destacados na tela de Eventos, que tem uma coluna "Evidência".

## Fora do escopo

- Monitoramento em tempo real.
- Integração com SIEM/EDR ou outros serviços externos.
- Banco de dados ou qualquer persistência de logs.
- Login de usuários no próprio NightWatch.
- Bloqueio automático de IPs ou outras ações de resposta.
- Formatos de log diferentes do JSON definido.
- Editor genérico de regras e regras além de AUTH-001, AUTH-002 e AUTH-003.
- IA para classificar ameaças.
- Políticas de horário que atravessam a meia-noite ou variam por dia da semana.
