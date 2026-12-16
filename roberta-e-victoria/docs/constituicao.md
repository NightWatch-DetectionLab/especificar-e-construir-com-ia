# Constituição do NightWatch

> Versão 2.0.0 · 16/12/2026 · Roberta e Victória

Estes são os princípios que nenhuma especificação, plano, código ou revisão do NightWatch pode
contrariar, seja o trabalho feito por pessoas ou por agentes de IA. As regras de engenharia que os
colocam em prática (escopo, arquitetura, stack, padrões de código e testes) estão em
[`padroes.md`](padroes.md).

## Princípios

**1. Um alerta é um indício, nunca uma acusação.**
O NightWatch aponta um possível comportamento suspeito. Ele não confirma invasão, não aponta
culpados e não substitui a investigação humana, e toda tela e mensagem precisa deixar isso claro.

**2. Todo alerta traz a regra, o alvo e os eventos de evidência.**
Quem lê um alerta precisa conseguir conferi-lo nos eventos originais. Sem uma condição de
detecção satisfeita e sem evidências que a sustentem, não há alerta.

**3. Um lote inválido é recusado por inteiro; nenhuma regra roda com dado ruim.**
Uma análise parcial poderia esconder justamente o evento que geraria o alerta. Por isso basta um
problema para recusar o lote, e a resposta aponta todos os problemas encontrados.

**4. Só dados sintéticos, em qualquer documento, teste ou exemplo.**
Endereços IP e nomes de conta podem identificar pessoas. Nenhum log real entra no projeto, e os
dados recebidos não são guardados depois da análise.

**5. Toda regra de detecção tem teste antes do código.**
Uma regra só entra quando um teste escrito antes dela falhou e depois passou. Nenhum teste é
afrouxado ou apagado para fazer o código passar.

## Como mudar esta constituição

Uma mudança nestes princípios é feita num pull request só para este arquivo, com o motivo e o
impacto da mudança, e precisa da aprovação das duas responsáveis. Cada mudança entra no histórico
abaixo. Se um código contraria um princípio, quem muda é o código; o princípio só muda quando
está errado.

## Histórico

| Versão | Data | Mudança |
|---|---|---|
| 1.0.0 | 15/12/2026 | Versão inicial, em `constitution.md`, com seis artigos. |
| 2.0.0 | 16/12/2026 | Reduzida a cinco princípios e movida para `docs/constituicao.md`. O restante foi para `docs/padroes.md`. |
