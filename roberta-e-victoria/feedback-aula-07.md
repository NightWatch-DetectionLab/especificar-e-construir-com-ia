# Feedback: Aula 07 (Especificação no formato SDD)

**Dupla:** Roberta e Victoria · **Projeto:** NightWatch (detecção de ataques de autenticação) · **Revisão:** 16/12/2026

Entregas pedidas: `docs/spec.md` (por quê, jornadas, critérios em Dado/Quando/Então, fora do escopo e nenhuma decisão técnica) e `docs/constituicao.md` (3 a 5 princípios).

A entrega está no fork `NightWatch-DetectionLab` e chega a este branch pelo **PR #6** (ainda aberto). O PR #8 foi fechado por vocês ("erro no pull request").

## O que foi feito

- **`docs/spec.md`** muito boa:
  - **Por quê** claro: um evento isolado não diz nada, o padrão sim, e ler os registros à mão é lento;
  - o limite do produto escrito: "aponta um possível comportamento suspeito… não substitui a investigação humana";
  - **4 jornadas** com persona (analista SOC iniciante, estudante), incluindo a de lote recusado;
  - **critérios CS-01 a CS-37** em Dado/Quando/Então, ligados aos critérios do PRD;
  - **fora do escopo** longo e preciso.
- A spec diz que as decisões de implementação ficam no `design.md`, e quase nenhuma escapou.
- Plano (`docs/plano.md`) separado.

## O que falta

1. **A constituição é grande demais.** O `constitution.md` tem 534 linhas e 6 artigos, com stack, pastas, nomenclatura e formato das respostas da API. A aula pediu **3 a 5 princípios**.
2. **Lugar e nome do arquivo:** está na raiz de `roberta-e-victoria/` e em inglês. O pedido era `docs/constituicao.md`.
3. **Pequenos vazamentos na spec:** "todos os horários em UTC" (CS-03), "mais de 2 MB" (CS-04) e os valores `success` e `failure`. Para quem usa, basta "horários equivalentes em qualquer fuso" e "acima do tamanho máximo".
4. **O PR #6 precisa ser concluído** para a entrega chegar ao branch `aluno/roberta-e-victoria`.

## Recomendações didáticas

- **Extraiam os princípios do Artigo 1 e do 2.1.** Por exemplo:
  ```
  1. Um alerta é um indício, nunca uma acusação.
  2. Todo alerta traz a regra, o alvo e os eventos de evidência.
  3. Um lote inválido é recusado por inteiro; nenhuma regra roda com dado ruim.
  4. Só dados sintéticos, em qualquer documento, teste ou exemplo.
  5. Toda regra de detecção tem teste antes do código.
  ```
  O restante pode ficar num `docs/padroes.md` ou num `CLAUDE.md`.

## Resumo

A spec é uma das melhores da turma: só o quê e o porquê, com jornadas e critérios verificáveis. Falta reduzir a constituição a 3 a 5 princípios e concluir o PR #6.
