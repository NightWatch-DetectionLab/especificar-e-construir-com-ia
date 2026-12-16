# Situação do laboratório

**Dupla:** Roberta e Victoria · **Projeto:** NightWatch Detection Lab · **Revisão:** 16/12/2026

Este feedback compara o que está no repositório com os 8 entregáveis do laboratório final (`10_Laboratorio_miniaplicacao.md`). Ainda faltam as Aulas 08 (plano), 09 (execução) e 10 (pendências, revisão final, README e apresentação).

**Os testes não foram executados nesta revisão.** Os números vêm do que vocês registraram no repositório. Na apresentação da Aula 10, a saída dos testes é mostrada ao vivo.

Legenda: ✅ atende · ⚠️ existe, com ressalvas · ❌ não existe.

## Os 8 entregáveis

| \# | Entregável | Situação |
| :---- | :---- | :---- |
| 1 | Spec | ✅ por quê, 4 jornadas, CS-01 a CS-37 |
| 2 | Design | ✅ |
| 3 | Protótipo | ⚠️ 19 exemplos de requisição e resposta (`examples/`) e `docs/api.md`. A spec agora prevê **uma tela** com amostras, e essa tela não tem protótipo |
| 4 | Plano | ✅ com duas variações (A e B) para as amostras; **falta escolher uma** |
| 5 | Código e testes | ⚠️ backend completo, **169 testes passando** (segundo o relatório). Faltam as amostras, a tela e a integração (o próprio plano diz isso) |
| 6 | README | ✅ Diátaxis (tutorial, guias, referência, explicação), mas só do backend |
| 7 | Commits | ✅ 36 de 37 no padrão |
| 8 | Revisão | ⚠️ existe em `docs/relatorio-backend.md` e `docs/decisoes-backend.md`, mas não há `docs/revisao.md` no formato pedido |

## Quanto falta

Cerca de 30%.

## O que falta

1. **Escolher a variação do plano** e implementar as amostras, a tela e a integração (Aula 09).
2. **Protótipo da tela** (pode ser simples) em `docs/prototipo/`.
3. **`docs/revisao.md`** com rejeitado, corrigido e aceito com ressalva (dá para aproveitar as seções "Correções feitas" e "Revisão de 10/12" do relatório) e a saída do pytest.
4. Atualizar o README quando a tela existir.
5. Constituição: de 534 linhas para 3 a 5 princípios, em `docs/constituicao.md`.

## Como será a apresentação (Aula 10)

Cada dupla tem **4 minutos de apresentação e 1 minuto de perguntas**. Roteiro sugerido:

1. **Problema e funcionalidade**, com o protótipo (30 segundos).
2. **Demonstração rápida** da aplicação funcionando.
3. **Saída dos testes ao vivo** (`pytest -q` ou `npm test`).
4. **Uma decisão em que a dupla discordou do agente**, e por quê.
5. **O que fariam diferente.**

O tempo é curto: escolham antes o fluxo da demonstração, deixem a aplicação e o terminal abertos e testem tudo antes da aula. O item 4 sai direto do `docs/revisao.md`.

## Como fazer o `docs/revisao.md`

O relatório de revisão vale **20% da nota**. Ele mostra que vocês leram criticamente o que o agente produziu, em vez de aceitar tudo. O enunciado pede **pelo menos três decisões** em que vocês discordaram do agente ou corrigiram algo, mais a **saída real dos testes**.

**Como fazer:**

1. **Escrevam durante o trabalho, não no fim.** Ao revisar o diff de cada tarefa, anotem na hora o que mudaram e por quê. Reconstruir isso na Aula 10 vira um texto genérico.
2. **Organizem em quatro seções:** Rejeitado, Corrigido, Aceito com ressalva e Evidência.
3. **Cada item responde três perguntas:** o que o agente propôs, o que vocês fizeram e por quê. Quando houver, citem o teste ou o commit (por exemplo, `fix(...)`).
4. **Onde procurar decisões:**
   - código ou opção que não está na spec (fora do escopo);
   - teste cujo valor esperado foi copiado da saída da própria função, e não calculado à mão;
   - regra da spec ou da constituição que o agente ignorou;
   - dependência nova sem justificativa;
   - caso de borda que o agente esqueceu (limite exato, lista vazia, erro).
5. **Evidência:** colem a saída do comando de testes (`pytest -q` ou `npm test`), sem editar.

**Exemplo** (vocês já têm boa parte do conteúdo nas seções "Correções feitas durante o trabalho" e "Revisão de 10/12/2026" do `docs/relatorio-backend.md` e no `docs/decisoes-backend.md`. Basta reorganizar nesse formato. Os casos abaixo são ilustrativos):

```markdown
# Revisão — NightWatch Detection Lab

## Rejeitado
- O agente propôs ligar e desligar regras individualmente. Fora do escopo da spec
  (as três regras rodam sempre); removido.

## Corrigido
- IPs iguais escritos de formas diferentes (`2001:0DB8::0001` e `2001:db8::1`) eram
  tratados como alvos diferentes. Corrigido com normalização (CS-37), com teste.

## Aceito com ressalva
- Limite de 2 MB por lote, além das 10.000 linhas. Mantido como proteção da API,
  registrado no design.

## Evidência
$ pytest -q
(colem aqui a saída real)
```
