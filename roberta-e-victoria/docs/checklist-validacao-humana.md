# Checklist de validação humana (Victória, antes de abrir a PR)

**Status: NÃO realizado.** Nenhum item abaixo foi feito por pessoa; marque só depois de conferir pessoalmente. Tempo estimado dos indispensáveis: **10 a 15 minutos** (estimativa, sem medição). Só dados sintéticos.

## 1. Indispensáveis antes da entrega (10 a 15 min)

**Preparação (2 min)** — API e interface no ar, como em [`../README.md`](../README.md) (Início rápido).

- [ ] `http://localhost:8000/api/health` responde `{"status":"ok", ...}` e a interface abre em `http://127.0.0.1:5173`.

**Fluxo principal na interface (5 min)**

- [ ] Painel: a amostra 04 executa sozinha e mostra métricas, linha do tempo e selo de validação de cenário.
- [ ] Alertas: abrir um alerta; ver regra, alvo, motivo e o aviso "possível comportamento suspeito, não uma invasão confirmada".
- [ ] Eventos: os eventos de evidência do alerta aparecem (amostra 01: `E01, E02, E04, E05, E07`).
- [ ] Regras de detecção: limiar da AUTH-001 = 1 retorna erro da API (a API exige 2 a 100); limiar válido reexecuta.
- [ ] Amostras e importação: importar `examples/requests/06_lote_invalido.json` e ver a recusa do lote inteiro, com evento e campo; amostra 05 mostra "sem alertas".
- [ ] Parar a API e executar de novo: a interface avisa e não inventa resultado.
- [ ] Claro e escuro, e uma largura estreita (por exemplo 375 px), sem rolagem horizontal da página.

**Testes (2 min)**

- [ ] `python -m pytest -q` e `python -m ruff check backend tests` verdes (raiz, venv ativa).
- [ ] No `frontend/`: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` verdes. Guardar a saída para colar em [`revisao.md`](revisao.md) (seção Evidência).

**Documentos e entrega (3 min)**

- [ ] [`revisao.md`](revisao.md) lida, corrigida e assinada (vale 20% da nota): cada item diz se foi a dupla ou o agente; pelo menos 3 discordâncias ou correções reais.
- [ ] Decisão sobre [`prototipo/README.md`](prototipo/README.md): basta como protótipo simples?
- [ ] Decisões pendentes de [`conformidade-academica.md`](conformidade-academica.md) lidas (importação de arquivo próprio, execução automática, IPv6) e as perguntas ao professor e à Roberta enviadas ou descartadas.
- [ ] `git ls-files` sem `.env`, `.venv`, `node_modules`, `dist` nem lotes gerados.
- [ ] PR com base `flaviocrispin/especificar-e-construir-com-ia : aluno/roberta-e-victoria` (não a `main`); `gh auth login` feito; revisão de cada commit.
- [ ] Decidir se `AGENTS.md`, `CLAUDE.md` e `.claude/` vão para a PR.

## 2. Recomendadas (se houver tempo)

- [ ] Ensaiar o [roteiro de 4 minutos](roteiro-demonstracao.md) com cronômetro, incluindo a saída dos testes ao vivo.
- [ ] Clone limpo em outra pasta ou máquina, seguindo só o `README.md` (Python 3.11+, Node 24.19.x, npm 11.17+).
- [ ] Teclado e foco em todas as visões; zoom de 200%; `prefers-reduced-motion`.
- [ ] Observatório com lote grande do gerador (10.000 eventos): aceitável para a demonstração?
- [ ] Jornadas 1 a 4 da spec percorridas, registrando o resultado.
- [ ] Amostras e lotes só com IPs de documentação (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32).
- [ ] Atualizar `docs/design.md` (cita `FileReader`) conforme a decisão sobre importação (documento da Roberta: combinar com ela).

## 3. Melhorias futuras (fora da entrega)

- Leitor de tela e contraste revisados por pessoa nos dois temas.
- IPv6 em grafias mistas: aceitar a limitação ou normalizar para agrupar.
- Amostra do gerador (100 eventos) no catálogo da interface.
- Estender o aviso de possibilidade às demais telas (ADR-FE-20).
- CI com Ruff e pytest (depende de autorização do professor).
- Verificação em Linux e macOS (hoje só Windows foi verificado).
