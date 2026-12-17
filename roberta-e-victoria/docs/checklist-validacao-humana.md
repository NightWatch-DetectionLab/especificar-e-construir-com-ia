# Checklist de validação humana (Victória e Roberta)

**Status: NÃO realizado.** Nenhum item abaixo foi feito por pessoa; marque só após conferir pessoalmente. Ordenado por risco para a entrega.

## Decisões que só as autoras podem tomar

- [ ] Importação de arquivo próprio: manter, ocultar ou documentar como extensão? (`spec.md` e `padroes.md` 1.3 item 11 a excluem; PRD e ADR-FE-05 a incluem.) Depois, alinhar os documentos.
- [ ] ADR-FE-19: manter a execução automática da amostra 04 ou exigir clique? (`padroes.md` 1.3 item 1 e INV-13 dizem "sob demanda".)
- [ ] Aviso "possível, não invasão confirmada": basta em Painel (com alertas), Alertas e Observatório, ou estender a Eventos e demais telas? (ADR-FE-20)
- [ ] IPv6 em grafias mistas: aceitar a limitação ou normalizar no cliente para agrupar?
- [ ] Amostra do gerador (100 eventos) no catálogo da interface?
- [ ] Entrega: PR do fork para `flaviocrispin/especificar-e-construir-com-ia`, base `aluno/roberta-e-victoria` (não `main`); conferir se o PR rascunho existente deve ser fechado.
- [ ] Autorização do professor para CI (opcional).

## Verificações

- [ ] Clone limpo em máquina sem o ambiente atual, seguindo só o `README.md` (Python 3.11+, Node 24.19.x, npm 11.17+).
- [ ] `python -m pytest` e `python -m ruff check backend tests` verdes.
- [ ] `npm run lint`, `typecheck`, `format:check`, `test`, `build` verdes.
- [ ] Jornadas 1 a 4 da spec percorridas no navegador, registrando o resultado.
- [ ] Teclado e foco em todas as visões; leitor de tela; zoom de 200%.
- [ ] Contraste e identidade visual em claro e escuro; 320, 375 e 1440 px; `prefers-reduced-motion`.
- [ ] API parada e API voltando (mensagens corretas, nada inventado).
- [ ] Aviso CS-32 visível no Painel (com alertas) e em Alertas, em claro e escuro, sem depender só de cor.
- [ ] Observatório com lote grande (gerador, 10.000 eventos): aceitável para a demonstração?
- [ ] Amostras e lotes só com dados sintéticos (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32).
- [ ] Ensaiar o `docs/roteiro-demonstracao.md` cronometrado, incluindo o plano B.
- [ ] Redigir `docs/revisao.md` (>= 3 decisões da IA aceitas/corrigidas/rejeitadas, roteiro manual, saída do pytest).
- [ ] Atualizar `docs/design.md` (ainda cita `FileReader`) conforme a decisão sobre importação.
- [ ] Revisar `docs/pr-rascunho.md`; conferir que `.env`, `.venv`, `node_modules`, `dist` e lotes gerados não estão versionados (`git ls-files`).
- [ ] Decidir se `AGENTS.md`, `CLAUDE.md` e `.claude/` vão para o PR.
