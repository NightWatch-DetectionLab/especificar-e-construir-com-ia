# Especificação: NightWatch Detection Lab

> Projeto acadêmico DiverseDev (Roberta e Victória). Todos os logs, IPs e contas são sintéticos.
> Atualizado em 17/12/2026 por decisão da Victória (autora do frontend), **sem aprovação do professor**: o frontend importa arquivo JSON próprio e executa, ao abrir, a amostra 04 como demonstração. O histórico anterior está no Git.
> Base: `docs/prd.md`. Esta especificação descreve **o que** o produto faz e **por quê**;
> as decisões de implementação ficam em `docs/design.md`.

## Por quê

Logs de autenticação são feitos de eventos isolados. Uma falha de login sozinha é comum e não
diz nada, mas alguns padrões merecem investigação:

- muitas falhas vindas do mesmo endereço em pouco tempo (possível força bruta);
- um login bem-sucedido logo depois de várias falhas na mesma conta (possível conta comprometida);
- um login bem-sucedido fora do horário de trabalho (acesso que foge da política).

Encontrar esses padrões lendo os registros à mão é lento e sujeito a erro, e quem está
aprendendo detecção também precisa conferir se uma regra se comporta como imagina.

O NightWatch transforma um lote de eventos de autenticação em **alertas explicáveis**: cada
alerta diz qual regra o gerou, quem é o alvo e quais eventos servem de evidência. O mesmo
recurso permite **validar cenários**: o usuário diz o que espera que cada regra detecte e
compara com o que foi detectado.

O produto aponta um **possível** comportamento suspeito. Ele não confirma invasão, não identifica
culpados e não substitui a investigação humana.

### Para quem

Estudantes de segurança, analistas SOC iniciantes e equipes de desenvolvimento que querem
experimentar regras de detecção com dados controlados.

### As regras

| Regra | Nome | O que detecta | Padrão |
|---|---|---|---|
| AUTH-001 | Possible Brute Force | N ou mais falhas do mesmo IP dentro de uma janela de tempo | 5 falhas em 300 s |
| AUTH-002 | Success After Failures | N ou mais falhas seguidas de um mesmo IP para a mesma conta, seguidas de um login bem-sucedido, dentro de uma janela de tempo | 5 falhas em 600 s |
| AUTH-003 | Out-of-Hours Login | Login bem-sucedido fora do horário permitido | das 08:00 às 18:00, horário de São Paulo |

As três regras rodam sempre, em toda análise.

### Os dados

Cada evento de autenticação tem: um identificador único no lote, a data e a hora com fuso, o
IP de origem, a conta usada e o resultado (sucesso ou falha).

Os lotes analisados são **amostras fornecidas pelo projeto** ou **arquivos JSON próprios do usuário,
sempre com dados sintéticos**. Entre as amostras há lotes propositalmente inválidos, para demonstrar
como o produto reage a dados com problema. Um arquivo importado é lido no navegador, enviado só para
a análise e mantido apenas em memória: nada é gravado.

## Jornadas do usuário

### Jornada 1 — Investigar uma amostra

Como analista SOC iniciante, quero analisar um lote de logs e ver os alertas com as evidências,
para entender que comportamento suspeito existe ali.

1. O usuário abre a tela principal. Quando a API responde, o Painel já mostra a análise de
   demonstração da amostra 04 (rotulada como dados sintéticos de demonstração, executada uma única
   vez); a execução manual continua disponível a qualquer momento.
2. Escolhe outra amostra da lista, ou importa um arquivo JSON próprio (Jornada 5), e vê quantos
   eventos o lote tem.
3. Executa a análise com os parâmetros padrão.
4. Vê o total de eventos, de falhas e de alertas.
5. Para cada alerta, vê a regra, o alvo (IP e/ou conta), uma explicação do motivo e os IDs dos
   eventos que servem de evidência.
6. Vê o aviso de que um alerta indica um possível comportamento suspeito, não uma invasão
   confirmada.
7. Se nenhuma regra foi acionada, vê uma mensagem clara de que não houve alertas.

### Jornada 2 — Ajustar os parâmetros de uma regra

Como estudante de segurança, quero mudar os limiares e as janelas das regras, para ver como cada
parâmetro afeta o que é detectado.

1. Com uma amostra escolhida, o usuário altera a quantidade mínima de falhas ou a janela de tempo
   da AUTH-001 ou da AUTH-002, ou o horário permitido ou o fuso da AUTH-003.
2. Executa a análise e compara o resultado com o da análise anterior.
3. Se informar um valor fora dos limites, vê qual parâmetro está errado e por quê, e nenhuma
   análise é feita.

### Jornada 3 — Validar o comportamento de uma regra

Como estudante, quero dizer quais alvos espero que cada regra detecte, para conferir se a regra
se comporta como imagino.

1. Com uma amostra escolhida, o usuário informa os alvos esperados de uma ou mais regras:
   IPs para a AUTH-001, pares IP + conta para a AUTH-002 e contas para a AUTH-003.
2. Executa a análise.
3. Vê, para cada regra validada, se passou ou falhou, quais alvos esperados não foram
   detectados e quais foram detectados sem ser esperados.
4. Regras sem alvos informados são analisadas normalmente, sem resultado de validação.

### Jornada 4 — Entender por que um lote foi recusado

Como usuário, quero saber exatamente o que está errado num lote inválido, para entender as
regras de qualidade dos dados.

1. O usuário escolhe uma das amostras inválidas e executa a análise.
2. Vê que o lote inteiro foi recusado e que nenhuma regra foi executada.
3. Vê a lista de problemas, cada um com o evento e o campo afetados.

### Jornada 5 — Importar um lote próprio

Como usuário, quero analisar um arquivo JSON sintético meu, para testar as regras com outros
cenários.

1. Em "Amostras e importação", o usuário escolhe um arquivo `.json` (um array de eventos ou um
   objeto com `events`, e opcionalmente `rules` e `expected_targets`).
2. A interface confere o que consegue sem a API (JSON legível, até 10.000 eventos e 2 MiB) e mostra
   qualquer falha de leitura separada dos erros de validação da API.
3. O usuário executa a análise e vê o mesmo resultado, evidências e erros 422 das amostras.
4. O arquivo não é gravado nem enviado a nenhum outro serviço. Os critérios são cobertos pelos
   testes do frontend (`frontend/tests/`); a validação das regras de negócio continua só na API.

## Critérios de sucesso

> Os números entre parênteses remetem aos critérios do PRD (`docs/prd.md`).

### Qualidade dos dados

**CS-01 — Lote inválido é recusado por inteiro** (1.1)
Dado um lote com um evento malformado, campo ausente, IP inválido, data sem fuso, resultado
que não seja sucesso nem falha, ou ID repetido
Quando executo a análise
Então o lote inteiro é recusado com uma mensagem que indica o evento e o campo com problema
E nenhuma regra é executada

**CS-02 — Lote vazio** (1.2)
Dado um lote com zero eventos
Quando executo a análise
Então vejo 0 eventos, 0 falhas e 0 alertas, com a mensagem de que não houve alertas

**CS-03 — Ordem e fuso não mudam o resultado** (1.3)
Dado um lote com eventos fora de ordem ou com horários equivalentes em fusos diferentes
Quando executo a análise
Então o resultado é igual ao do mesmo lote em ordem cronológica, porque horários equivalentes valem o mesmo em qualquer fuso

**CS-04 — Limite de tamanho** (1.4)
Dado um lote com mais de 10.000 eventos ou acima do tamanho máximo
Quando executo a análise
Então ele é recusado com uma mensagem que informa o limite excedido

**CS-05 — Desempate de horários iguais** (1.5)
Dado dois eventos com o mesmo horário
Quando os eventos são ordenados
Então o desempate é feito pelo identificador do evento

### AUTH-001 — Possível força bruta

**CS-06 — Abaixo do limiar** (2.1)
Dado 4 falhas do mesmo IP em 5 minutos
Quando executo a análise com os padrões
Então nenhum alerta AUTH-001 é gerado

**CS-07 — No limiar** (2.2)
Dado 5 falhas do mesmo IP em 5 minutos
Quando executo a análise com os padrões
Então vejo um alerta AUTH-001 para o IP, com os cinco IDs como evidência

**CS-08 — IPs diferentes não se somam** (2.3)
Dado 5 falhas distribuídas entre IPs, sem que nenhum IP chegue a 5
Quando executo a análise
Então nenhum alerta AUTH-001 é gerado

**CS-09 — Fora da janela** (2.4)
Dado 5 falhas do mesmo IP com 301 s entre a primeira e a quinta
Quando executo a análise
Então nenhum alerta AUTH-001 é gerado

**CS-10 — Limite da janela incluído** (2.5)
Dado 5 falhas do mesmo IP com exatamente 300 s entre a primeira e a quinta
Quando executo a análise
Então vejo um alerta AUTH-001

**CS-11 — Um alerta por IP** (2.6)
Dado um IP com sucessos intercalados entre as falhas e com mais falhas depois do primeiro disparo
Quando executo a análise
Então os sucessos não entram na contagem
E vejo um único alerta AUTH-001 para o IP, com os IDs das falhas que o acionaram

**CS-12 — Parâmetros fora dos limites** (2.7)
Dado um limiar fora do intervalo de 2 a 100 falhas ou uma janela fora do intervalo de 1 a 3.600 s
Quando executo a análise
Então vejo um erro que identifica o parâmetro e nenhuma análise é feita

### AUTH-002 — Possível comprometimento de conta

**CS-13 — Falhas seguidas de sucesso** (3.1)
Dado 5 falhas seguidas de 1 sucesso, todos do mesmo IP e da mesma conta, em até 600 s
Quando executo a análise com os padrões
Então vejo um alerta AUTH-002 para o par IP + conta, com as falhas e o sucesso como evidência

**CS-14 — Falhas insuficientes** (3.2)
Dado 4 falhas seguidas de 1 sucesso, do mesmo IP e da mesma conta
Quando executo a análise
Então nenhum alerta AUTH-002 é gerado

**CS-15 — Sucesso de outra conta ou de outro IP** (3.3)
Dado 5 falhas do IP X para a conta A
Quando o sucesso seguinte vem de outra conta ou de outro IP
Então nenhum alerta AUTH-002 é gerado para a sequência de X + A
E a sequência de X + A continua aberta

**CS-16 — Sucesso intermediário zera a sequência** (3.4)
Dado 3 falhas, 1 sucesso, mais 3 falhas e 1 sucesso, do mesmo IP e da mesma conta
Quando executo a análise
Então nenhum alerta AUTH-002 é gerado

**CS-17 — Eventos de outros pares não interferem** (3.5)
Dado 5 falhas de X + A intercaladas com eventos de outras contas e de outros IPs, seguidas de um sucesso de X + A
Quando executo a análise
Então vejo um alerta AUTH-002 cujas evidências contêm apenas eventos de X + A

**CS-18 — Limite da janela incluído** (3.6)
Dado 5 falhas e 1 sucesso de X + A, com exatamente 600 s entre a primeira falha e o sucesso
Quando executo a análise
Então vejo um alerta AUTH-002

**CS-19 — Fora da janela** (3.7)
Dado exatamente 5 falhas e 1 sucesso de X + A, com 601 s entre a primeira falha e o sucesso
Quando executo a análise
Então nenhum alerta AUTH-002 é gerado

**CS-20 — Falha antiga sai das evidências** (3.8)
Dado 6 falhas de X + A, em que só a primeira está a mais de 600 s do sucesso
Quando executo a análise
Então vejo um alerta AUTH-002 sem a primeira falha nas evidências

**CS-21 — Duas sequências, dois alertas** (3.9)
Dado duas sequências válidas de X + A (5 falhas + sucesso, duas vezes)
Quando executo a análise
Então vejo dois alertas AUTH-002, cada um com as evidências da sua própria sequência

**CS-22 — Parâmetros fora dos limites** (3.10)
Dado um limiar fora do intervalo de 2 a 100 falhas ou uma janela fora do intervalo de 1 a 3.600 s
Quando executo a análise
Então vejo um erro que identifica o parâmetro e nenhuma análise é feita

### AUTH-003 — Login fora do horário

**CS-23 — Fora do horário** (4.1)
Dado a política das 08:00 às 18:00 no horário de São Paulo e um sucesso às 23:00 no horário local
Quando executo a análise
Então vejo um alerta AUTH-003, com o ID do evento como evidência

**CS-24 — Dentro do horário** (4.2)
Dado a mesma política e um sucesso às 10:00 no horário local
Quando executo a análise
Então nenhum alerta AUTH-003 é gerado

**CS-25 — Limites do horário** (4.3)
Dado a mesma política
Quando há um sucesso exatamente às 08:00:00 e outro exatamente às 18:00:00
Então só o das 18:00:00 gera alerta, porque o início é incluído e o fim não

**CS-26 — Falhas não contam** (4.4)
Dado uma falha às 23:00 no horário local
Quando executo a análise
Então nenhum alerta AUTH-003 é gerado

**CS-27 — Vale o horário da política** (4.5)
Dado um sucesso registrado em outro fuso à 01:00 do dia 10, que corresponde às 22:00 do dia 09 em São Paulo
Quando executo a análise
Então vejo um alerta AUTH-003, porque a avaliação usa o horário local do fuso da política

**CS-28 — Um alerta por login** (4.6)
Dado três sucessos fora do horário
Quando executo a análise
Então vejo três alertas AUTH-003

**CS-29 — Política inválida** (4.7)
Dado um horário inicial maior ou igual ao final (por exemplo, 22:00 às 06:00), um horário fora do formato HH:MM ou um fuso que não é um nome de fuso reconhecido
Quando executo a análise
Então vejo um erro que identifica o parâmetro e nenhuma análise é feita

### Resultados

**CS-30 — Métricas e alertas explicáveis** (5.1)
Dado um lote válido
Quando a análise termina
Então vejo o total de eventos, o total de falhas e o total de alertas
E cada alerta mostra a regra, o alvo (IP e/ou conta), o motivo e os IDs de evidência

**CS-31 — Ausência de alertas** (5.2)
Dado um lote válido que não aciona nenhuma regra
Quando a análise termina
Então vejo uma mensagem explícita de que não houve alertas

**CS-32 — Alerta é uma possibilidade** (5.3)
Dado um resultado com alertas
Quando ele é exibido
Então fica claro que o alerta indica um possível comportamento suspeito, e não uma invasão confirmada

**CS-33 — Amostra de referência** (5.4)
Dado a amostra do Conceito v0.1 (E01 a E07)
Quando executo a análise com os padrões
Então vejo um alerta AUTH-001 para 192.0.2.45, com as evidências E01, E02, E04, E05 e E07

### Validação de cenário

**CS-34 — Esperado igual ou diferente do detectado** (6.1)
Dado os IPs esperados para a AUTH-001, os pares IP + conta esperados para a AUTH-002 ou as
contas esperadas para a AUTH-003
Quando executo a análise
Então a validação da regra passa se o conjunto esperado for igual ao detectado
E, se for diferente, a validação falha e lista os alvos ausentes e os inesperados

**CS-35 — Regra sem alvos informados** (6.2)
Dado que não informei alvos esperados para uma regra
Quando executo a análise
Então a regra é analisada normalmente, sem resultado de validação

**CS-36 — Lista vazia de alvos** (6.3)
Dado uma lista vazia de alvos esperados para uma regra
Quando a regra gera algum alerta
Então a validação dessa regra falha, e os alvos detectados aparecem como inesperados

**CS-37 — Mesmo IP escrito de formas diferentes** (novo)
Dado um IP esperado escrito de forma diferente do IP detectado, mas que representa o mesmo endereço
(por exemplo, `2001:0DB8::0001` e `2001:db8::1`)
Quando executo a análise
Então os dois são tratados como o mesmo alvo e a validação passa

## Fora do escopo

- Guardar ou enviar a terceiros arquivos de log do usuário: a importação é local, em memória, e só
  aceita dados sintéticos.
- Ligar e desligar regras individualmente: as três regras rodam sempre.
- Regras além de AUTH-001, AUTH-002 e AUTH-003, e um editor genérico de regras.
- Formatos de log diferentes do formato definido para o projeto.
- Políticas de horário que atravessam a meia-noite ou variam por dia da semana.
- Monitoramento em tempo real.
- Integração com SIEM, EDR ou outros serviços externos.
- Guardar logs ou resultados entre análises.
- Login de usuários no próprio NightWatch.
- Bloqueio automático de IPs ou qualquer outra ação de resposta.
- IA para classificar ameaças.
- Detecção de ataques distribuídos entre muitos IPs (a AUTH-001 olha um IP de cada vez).
