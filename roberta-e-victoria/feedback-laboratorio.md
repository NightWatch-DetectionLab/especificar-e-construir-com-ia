# Situação do laboratório (atualização de 18/12)

**Dupla:** Roberta e Victória · **Projeto:** NightWatch Detection Lab · **Revisão:** 18/12/2026

Este feedback atualiza o de 17/12 com o que entrou no repositório até a manhã de 18/12. Ele compara o projeto com os 8 entregáveis do laboratório final (`10_Laboratorio_miniaplicacao.md`). **Concluído em 17/12: ~80%. Agora: ~93%.**

**Os testes não foram executados nesta revisão.** Os números vêm do que vocês registraram no repositório. Na apresentação da Aula 10, a saída dos testes é mostrada ao vivo.

Legenda: ✅ atende · ⚠️ existe, com ressalvas · ❌ não existe.

## Os 8 entregáveis

| \# | Entregável | Situação |
| :---- | :---- | :---- |
| 1 | Spec | ✅ |
| 2 | Design | ✅ decisões do backend e ADRs FE-14 e FE-15 atualizadas |
| 3 | Protótipo | ✅ `docs/prototipo/claude-design/` com o protótipo de desktop, separado dos estudos anteriores |
| 4 | Plano | ✅ |
| 5 | Código e testes | ✅ **213 (pytest) e 1.129 (Vitest) testes passando**, segundo o PR #12 |
| 6 | README | ✅ |
| 7 | Commits | ✅ 103 de 104 no padrão |
| 8 | Revisão | ✅ **reescrita pela dupla**: não há mais "RASCUNHO" nem "⚠ CONFIRMAR", e o texto diz quem fez o quê |

## O que mudou desde 17/12

A revisão deixou de ser rascunho de agente; o PR #12 (Victória) estabilizou a suíte do frontend, corrigiu a importação de JSON e o indicador da API e trouxe 15 testes de regressão.

## O que falta

1. **Atualizar a evidência do `revisao.md`:** ela mostra 1.114 testes do Vitest; depois do PR #12, são 1.129.
2. **Escopo na apresentação:** mostrem o fluxo central (enviar um lote, ver os alertas e a evidência), não o design system.

## Como será a apresentação (Aula 10)

Cada dupla tem **4 minutos de apresentação e 1 minuto de perguntas**. Roteiro sugerido:

1. **Problema e funcionalidade**, com o protótipo (30 segundos).
2. **Demonstração rápida** da aplicação funcionando.
3. **Saída dos testes ao vivo** (`pytest -q` ou `npm test`).
4. **Uma decisão em que a dupla discordou do agente**, e por quê.
5. **O que fariam diferente.**

O tempo é curto: escolham antes o fluxo da demonstração, deixem a aplicação e o terminal abertos e testem tudo antes da aula. O item 4 sai direto do `docs/revisao.md`. No minuto de perguntas, qualquer pessoa do grupo pode ser chamada a explicar qualquer trecho.
