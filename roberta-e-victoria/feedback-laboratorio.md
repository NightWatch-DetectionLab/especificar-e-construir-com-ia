# Situação do laboratório (atualização)

**Dupla:** Roberta e Victoria · **Projeto:** NightWatch Detection Lab · **Revisão:** 17/12/2026

Este feedback atualiza o de 16/12 com o que entrou no repositório até 17/12. Ele compara o projeto com os 8 entregáveis do laboratório final (`10_Laboratorio_miniaplicacao.md`). **Concluído em 16/12: ~70%. Agora: ~80%.**

**Os testes não foram executados nesta revisão.** Os números vêm do que vocês registraram no repositório. Na apresentação da Aula 10, a saída dos testes é mostrada ao vivo.

**Onde está:** o frontend está no **PR #10** (`NightWatch-DetectionLab:integracao/entrega-academica`), aberto, sem conflito e ainda não mergeado. A tabela considera o conteúdo do PR.

Legenda: ✅ atende · ⚠️ existe, com ressalvas · ❌ não existe.

## Os 8 entregáveis

| \# | Entregável | Situação |
| :---- | :---- | :---- |
| 1 | Spec | ✅ atualizada com o escopo atual |
| 2 | Design | ✅ |
| 3 | Protótipo | ⚠️ `docs/prototipo/` reúne PDFs do conceito e estudos do design system; confiram se a tela de análise aparece ali antes da implementação |
| 4 | Plano | ✅ com a variação escolhida |
| 5 | Código e testes | ✅ backend e frontend integrados; **208 (pytest) e 1.114 (Vitest) testes passando**, segundo o `revisao.md` |
| 6 | README | ✅ com o tutorial, os guias e a referência |
| 7 | Commits | ✅ 85 de 86 no padrão |
| 8 | Revisão | ⚠️ existe o `docs/revisao.md`, mas é um **"RASCUNHO. Não assinado."**, montado por um agente, com 6 pontos "⚠ CONFIRMAR" e as assinaturas em branco |

## Quanto falta

Cerca de 20%.

## O que falta

1. **A revisão precisa ser das autoras.** O próprio arquivo diz que foi escrito por um agente "não por Victória nem por Roberta". A revisão crítica vale 20% e é justamente a parte que não pode ser delegada: leiam, respondam os "⚠ CONFIRMAR", escolham pelo menos 3 decisões em que discordaram do agente e assinem.
2. **Pedir o merge do PR #10** quando a revisão estiver fechada (ou avisar que a entrega é pelo PR).
3. **Escopo:** design system próprio, Observatório com grafo e 1.114 testes de frontend vão muito além de "uma funcionalidade principal". Na apresentação, mostrem o fluxo central: enviar um lote, ver os alertas e a evidência.
4. **Participação no backend:** a revisão registra que o Git não separa autoria nos commits de 10/12. A Roberta deve responder as confirmações do backend (R1, C1 a C3, A3 e A4).

## Como será a apresentação (Aula 10)

Cada dupla tem **4 minutos de apresentação e 1 minuto de perguntas**. Roteiro sugerido:

1. **Problema e funcionalidade**, com o protótipo (30 segundos).
2. **Demonstração rápida** da aplicação funcionando.
3. **Saída dos testes ao vivo** (`pytest -q` ou `npm test`).
4. **Uma decisão em que a dupla discordou do agente**, e por quê.
5. **O que fariam diferente.**

O tempo é curto: escolham antes o fluxo da demonstração, deixem a aplicação e o terminal abertos e testem tudo antes da aula. O item 4 sai direto do `docs/revisao.md`.
