# Checklist de validação humana (pós-PR)

Para a Victória, em ordem de valor. Complementa [`../../checklist-validacao-humana.md`](../../checklist-validacao-humana.md). Nenhum item abaixo foi feito pela auditoria: ela não usou leitor de tela, dispositivo móvel real nem o Firefox/Safari. Marque só o que **você** verificou.

## Antes de tudo

- [ ] **Rodar `npm test` na sua máquina, na branch `fix/pos-auditoria`** e anotar o resultado e o número de processadores (esperado: 69 arquivos, 1.129 testes, ~1 min). Se algo falhar, anotar quais testes e se havia outra coisa pesada aberta.
- [ ] Revisar os três commits de correção (QA-07, SEC-01, QA-01) antes de decidir se entram na PR #10.

## Acessibilidade (exige pessoa)

- [ ] Leitor de tela real (NVDA ou VoiceOver): anúncio de "Analisando…", "Concluída" e dos erros; importação; seleção de nó no Observatório; abrir e fechar o menu móvel.
- [ ] Observatório só com teclado e leitor: a "Leitura alternativa" substitui o grafo em canvas?
- [ ] Tabela de Eventos com leitor: legenda, ordenação e região rolável.
- [ ] Foco visível nos **dois temas** em: "Executar análise" (faixa de gradiente), chips do Observatório, campos de busca, ordenação da tabela, botões da sidebar recolhida. A auditoria só mediu texto e bordas; o contraste do anel de foco sobre o fundo escuro **não foi medido**.
- [ ] Zoom do navegador a 200% e 400% no Painel, Alertas e Observatório.
- [ ] Alvos pequenos (QA-04) com toque real no celular: ordenação da tabela e "Ver dados do gráfico em tabela".

## Fluxos que a auditoria não percorreu por completo

- [ ] Importar arquivo → executar → abrir um alerta → "Ver eventos relacionados" → destaque da evidência → voltar ao Painel; conferir que o estado se mantém.
- [ ] Importar um arquivo legítimo perto de 2 MiB e 10.000 eventos: a aba trava?
- [ ] Parar e religar a API de verdade e olhar o cabeçalho (QA-01 foi corrigido; a verificação do agente foi automatizada no Edge headless, não humana).
- [ ] Importar, no navegador que você usa (e em Firefox/Safari, se possível), um JSON com aninhamento muito profundo (SEC-01): o Edge 159 não estoura; outros motores podem.
- [ ] Cancelar uma análise lenta de verdade (a auditoria usou atraso simulado em cima da API real).

## Desempenho e decisões

- [ ] Notebook na bateria com o Observatório aberto em repouso: ventilador e CPU (QA-03).
- [ ] Decidir: título por visão e URL por visão (QA-05)? Remover `@radix-ui/react-slot` (SEC-07)? E-mail `noreply` nos próximos commits (SEC-11)?
- [ ] Confirmar com a Roberta os itens de backend (SEC-03, SEC-04, SEC-05, SEC-06) e se alguma coisa deve entrar antes de sexta.
