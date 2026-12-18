# Relatório de auditoria pós-PR: segurança, QA e engenharia

> **Atualização de contexto (17/12/2026, tarde):** esta auditoria foi escrita com a PR #10 em revisão. Desde então a PR foi **mesclada pelo professor** em `aluno/roberta-e-victoria` (`06c6ac9`) e a Roberta acrescentou commits (backend, documentos e `revisao.md`); o estado integrado está descrito na seção 16 do [relatório](relatorio-auditoria.md). O texto abaixo preserva o que era verdade em `8aedcf6`.

Base: `integracao/entrega-academica` @ `8aedcf6700b13cbd78fa2098c97f96ab6f642736` (PR acadêmica #10, em revisão) · branch local `qa/pos-pr`, em worktree isolada · 17/12/2026 · fase 1: auditoria, sem alteração no produto; fase 2 (sprint corretiva, seções 14 e 15): correção local de três achados, **sem publicação**.

Documentos irmãos: [threat model](threat-model.md) · [matriz de achados](matriz-achados.md) · [plano de correções](plano-correcoes.md) · [checklist humano](checklist-humano.md). Relatórios anteriores, não repetidos aqui: [`../../revisao.md`](../../revisao.md), [`../../relatorio-frontend.md`](../../relatorio-frontend.md), [`../../relatorio-backend.md`](../../relatorio-backend.md).

## 1. Resumo executivo

- **Nenhum problema P0.** O produto integrado se comportou de forma consistente em ~90 requisições hostis ao backend real, em testes exploratórios de navegador e em varreduras estáticas. Nenhum 500, vazamento, XSS, persistência indevida ou requisição externa.
- **Um P1 (QA-07):** a suíte do frontend **falha com a paralelização padrão** do Vitest nesta máquina (16 processadores lógicos): 5, 6 e 6 testes vermelhos em três rodadas, todos por tempo esgotado. Com `--maxWorkers=4`, 1.114/1.114 passam; os arquivos que falharam passam isolados. É problema de carga dos testes, não do produto (a execução padrão também passou em máquina ociosa, ver QA-07 na matriz), mas afeta a evidência de "1.114 testes passam" se o professor rodar em máquina com muitos núcleos.
- **Dois P2** (importação de JSON muito aninhado trava o "Lendo…"; cabeçalho "API conectada" desatualizado após queda) e **quatorze P3** (melhorias e evoluções). 18 achados no total.
- `npm audit`: 0 vulnerabilidades. Backend: 208 testes passam; `ruff check` e `ruff format --check` limpos.
- **CI:** viável e de baixo custo; proposta abaixo, não adicionada ao repositório acadêmico (exige arquivo na raiz, fora da pasta das alunas).
- Lacunas relevantes: sem leitor de tela, sem contraste do anel de foco no escuro, sem scanner de CVE Python, sem Linux/macOS. Ver seção 8.

## 2. Escopo

Dentro: threat model; ingestão; XSS; privacidade; dependências; contratos; seis visões; corridas e cancelamento; acessibilidade (WCAG 2.2 AA como **referência**, sem declarar conformidade); responsividade; desempenho; proposta de CI.
Fora: implementação de correções, mudança de contratos, backend da Roberta, redesign, novas funcionalidades, instalação de dependências, testes volumétricos, validação humana.

## 3. Metodologia

| Frente | Quem | Como |
| --- | --- | --- |
| Segurança e robustez | Agente 01 (subagente `integracao`) | Leitura de código; ~90 requisições ao backend real em 8421 (Python/curl); 3 testes Vitest exploratórios; `npm audit`; varreduras estáticas; comparação de `canonicalIp` com `ipaddress` do Python em 6.017 casos (0 divergências). |
| QA, acessibilidade, desempenho | Agente 02 (subagente `qualidade`) | Edge headless + CDP; API real em 8411 e Vite em 5181; interceptação de requisições para atrasos (respostas reais retidas); AX tree, contraste calculado, alvos, reflow, movimento reduzido; build de produção e `vite preview` para medições. |
| Orquestração | Agente principal | Onda 0; verificação de achados (SEC-01, SEC-07, QA-01 por leitura de código); reprodução do QA-07 (3 rodadas + isolamento + `--maxWorkers=4`); proposta de CI; consolidação. |

Os agentes foram instruídos a não modificar arquivos versionados; os testes exploratórios não versionados foram movidos para fora da worktree depois da auditoria.

## 4. Ambiente

Windows 11 Home; Node 24.19.0; npm 11.17.0; Python 3.13.17 (venv em `scratchpad\clone-limpo`, só uso); Git 2.55.0; Edge headless. Worktree `…\scratchpad\qa` na branch `qa/pos-pr` (derivada de `integracao/entrega-academica`); `frontend/node_modules` por junção ao do repositório principal (sem instalação). Portas: API 8411/8421, Vite 5181/5191, CDP 9333 (todas encerradas por PID); os servidores da usuária (8000 e 5173) não foram tocados. Versões de dependências: as de `package-lock.json` e `requirements*.txt` do commit.

## 5. Verificações realizadas e resultados

| Verificação | Resultado |
| --- | --- |
| Remoto após a abertura da PR | Inalterado: `integracao/entrega-academica` = `8aedcf6`; `aluno/roberta-e-victoria` 664e317, `backend` 62beb9e, `frontend` a2c55b9, `main` c9adc13 |
| `pytest` (worktree) | 208 passaram |
| `ruff check` / `ruff format --check` | limpos / 85 arquivos formatados |
| `npm run build` (typecheck + vite) | passou |
| `npm run lint` (`eslint . --max-warnings 0`) | passou (código 0; reexecutado pelo agente principal, sem os testes exploratórios na worktree) |
| `vitest run`, paralelização padrão (16 núcleos) | **falhou 3 de 3** (5, 6, 6 testes; ver QA-07) |
| `vitest run --maxWorkers=4` | 67 arquivos, 1.114 testes passam (110 s) |
| 5 arquivos que falharam, isolados | 69/69 passam |
| `npm audit` e `--omit=dev` | 0 vulnerabilidades |
| Limites de corpo e eventos (2 MiB, 10.000) | coerentes entre frontend e backend; 413/422 corretos |
| IP canônico (frontend × Python 3.13) | 0 divergências em 6.017 casos |
| XSS (código + nome de arquivo malicioso no navegador) | sem sinks; nada executou |
| Contraste de texto (233 elementos no Painel e 21–112 nas demais, claro/escuro, 5 larguras) | menor razão 5,12:1 |
| Teclado nas seis visões | 4–24 paradas de Tab, sem armadilha; drawer e popover com Esc e foco devolvido |
| Reflow 320 px, 375, 705 (≈200%), 768, 1440 | sem rolagem horizontal do documento |
| Movimento reduzido | desliga o movimento do fundo |
| Heap após 5/10/15 ciclos | 5,71 → 6,04 → 6,42 → 6,50 MB; DOM e listeners constantes |

### Testes exploratórios no navegador

| Cenário | API | Resultado |
| --- | --- | --- |
| Demonstração automática (amostra 04) | real | 12 eventos, 3 alertas, "Divergente" (esperado) |
| Cancelar análise em andamento; cancelar e rodar de novo | real (resposta retida) | OK |
| Cancelar, trocar de amostra, rodar, liberar a antiga | real | OK: a resposta antiga nunca chegou à UI |
| Trocar de amostra durante a análise | real | bloqueado por design (controles desabilitados) |
| Navegar pelas seis visões durante a requisição; trocar o tema | real | OK; resultado da execução correta |
| Falha de rede, 500 em texto, 200 incompatível | **simulada** | `role=alert` com "Tentar novamente" |
| 422 real (lote 06 importado e executado) | real | erros por posição e campo, ID da requisição |
| API parada ao abrir; API religada; API cai com a UI aberta | real | aviso correto; religar exige "Tentar novamente"; cabeçalho desatualizado (QA-01) |
| Requisição retida 12 s | real | continua "Analisando…"; cancelar funciona; sem timeout (SEC-02) |
| Importação vazia, só espaços, malformada, forma inválida, `[]` | — | alertas claros |
| Nome de arquivo com HTML e 150 caracteres | — | sem XSS |
| 10.001 eventos | — | rejeitado com mensagem |
| Importar e navegar no mesmo instante | — | QA-02 |

Respostas **fora de ordem**: não foi possível provocar pela interface, porque cancelar aborta a requisição no navegador. A proteção (`active.current !== execution` e `executionId` no reducer) foi confirmada **por leitura de código**, não por reprodução.

## 6. Achados confirmados

Detalhes, reprodução e recomendação na [matriz](matriz-achados.md).

**Contagem por prioridade:** P0 = 0 · P1 = 1 · P2 = 2 · P3 = 14 · informativo/falso positivo = 1.

- **Segurança (confirmados):** nenhuma vulnerabilidade explorável. Confirmados: SEC-01 (robustez da importação, P2). Potenciais/melhorias: SEC-03, SEC-04, SEC-09 (potenciais); SEC-02, SEC-05, SEC-06, SEC-07, SEC-08 (melhorias); SEC-11 (informativo).
- **Acessibilidade (confirmados):** nenhum bloqueio. Melhorias: QA-04 (alvos), QA-05 (título), QA-06 (ordem de foco).
- **Robustez e corridas:** SEC-01, QA-01 (confirmados); QA-02 (potencial). Cancelamento, troca de tema e navegação durante a análise: sem defeito encontrado.
- **Qualidade de testes:** QA-07 (P1, confirmado).
- **Desempenho:** QA-03; bundle principal 552 kB (171 kB gzip).

### Desempenho (números)

JS `index` 551,87 kB (170,8 kB gzip; único chunk acima de 500 kB); `graph-canvas-inner` 258 kB (90 kB gzip, lazy); `observatory` 61 kB (lazy); CSS 53 kB (11,8 kB gzip); fontes 22–46 kB. Carga sem cache: FCP/LCP 920 ms; CLS 0,037; 4 tarefas longas (67–95 ms). Observatório em repouso: ~120 quadros/s e 2,7–4% de CPU (headless); demais visões, 0. Oportunidades (sem reescrita): dividir o chunk `index`; pausar o desenho quando nada muda.

## 7. Recomendações

1. Estabilizar ou documentar a execução dos testes (QA-07) antes de sexta; é a única ação que protege a evidência principal da entrega.
2. Corrigir SEC-01 e QA-01 se a Victória autorizar (pequenos, baixo risco).
3. Tratar o restante como melhorias pós-entrega; priorizar as que dependem da Roberta (mensagens e contratos de erro).
4. Levar a proposta de CI ao repositório `core`.
5. Fazer a [validação humana](checklist-humano.md), principalmente leitor de tela e foco no tema escuro.

Plano completo em [plano-correcoes.md](plano-correcoes.md).

## 8. Limitações e o que não foi investigado

- **Sem leitor de tela**, sem dispositivo móvel real, sem Firefox/Safari; Edge headless apenas.
- **Contraste do anel de foco no escuro** não medido (o fundo é gradiente); no claro, só inspeção visual de captura. Texto sobre canvas, `:hover`, desabilitados e placeholders fora da medição de contraste.
- **Zoom 200%** verificado como largura equivalente (≈720 px), não como zoom real do navegador; tooltips da sidebar recolhida não conclusivos; persistência da sidebar recolhida não confirmada.
- **Python:** sem `pip-audit` (não instalado); transitivas sem lockfile; CORS testado com origem configurada para a porta de teste, o padrão só por leitura.
- **Não percorrido:** importação de 2 MiB/10.000 eventos válidos (só 10.001, rejeitado), tempo de congelamento da aba nessa importação, respostas lentas além de 12 s, o fluxo "Ver eventos relacionados" completo, tela de validação da divergência, concorrência no backend, Slowloris, HTTP smuggling, memória sob carga.
- **Linux e macOS:** não testados; o CI proposto seria a primeira verificação em Linux.
- **Resposta fora de ordem:** só por leitura de código (seção 5).
- **Docs:** o Agente 01 não leu `docs/api.md`, `decisoes-*` e `revisao.md` de ponta a ponta; pode haver achados já conhecidos da revisão crítica anterior.
- O QA-07 só foi caracterizado nesta máquina (16 núcleos); o limiar em outras máquinas é desconhecido.

## 9. Evidências

Fora do repositório, na pasta `qa-out\` do scratchpad da sessão: `seg\` (scripts `ingest*.py`, `edge.py`, `ipgen.py`, `tsgen.py`; saídas `vitest-out*.txt`; testes exploratórios em `seg\tests-explore\`; `flaky-run1..3.txt`) e `qa\` (scripts `e*.mjs`, `p*.mjs`, `aud-*.json`, capturas PNG, `dist\`). Esses arquivos são temporários e **não foram versionados**.

## 10. Decisões tomadas autonomamente

- Usei os subagentes `integracao` (segurança, só leitura de código e Bash) e `qualidade` (QA), ambos em Sonnet, por serem os do AGENTS.md que mais se aproximam do papel.
- Usei junção para `node_modules` em vez de `npm ci`, e o venv já existente em `clone-limpo`, para não instalar dependências.
- Reclassifiquei o antigo SEC-12 (flakiness) como QA-07 e subi de P2 para **P1** depois de reproduzi-lo 3 de 3; é config de testes, não defeito de produto.
- Movi os testes exploratórios para fora da worktree e rodei a suíte completa, que o Agente 01 não havia caracterizado.
- Não incluí e-mails nem caminhos pessoais nos documentos.
- Não abri nem consultei a PR #10 no GitHub (`gh` sem autenticação); o estado do remoto foi conferido por `git ls-remote`.

## 11. Dependem da Roberta

SEC-03 (formato de data aceito), SEC-04 (rejeitar controle/bidi?), SEC-05 (mensagem 422 em português), SEC-06 (400 genérico e `HTTP_ERROR` documentado), `requirements.lock` e `pip-audit` (opcionais), `/docs` ativo (aceitável local). Nada disso bloqueia a entrega.

## 12. Estado da PR e das branches

Nenhum commit, push, merge ou atualização foi feito; `integracao/entrega-academica` (`8aedcf6`) e as demais branches permanecem como estavam; a PR #10 não foi tocada. Esta auditoria existe apenas como arquivos não versionados em `docs/qa/pos-pr/` na worktree `qa/pos-pr`.


## 13. Proposta de integração contínua (GitHub Actions) — não adicionada ao repositório

### Fatos do repositório (verificados na worktree, commit 8aedcf6)
- Raiz do repositório acadêmico: `.github/CODEOWNERS` (`* @flaviocrispin`), `.gitignore`, `README.md` e a pasta `roberta-e-victoria/`. Não existe `.github/workflows/`.
- GitHub Actions só lê workflows de `.github/workflows/` **na raiz do repositório**. Adicionar um workflow ali altera arquivos fora de `roberta-e-victoria/`, que é a pasta das alunas (README da raiz: cada aluno sobe artefatos na própria pasta). Isso exige aval do professor; por isso a proposta **não** foi criada no repositório acadêmico.
- Backend: Python >= 3.11 (verificado com 3.13), `requirements-dev.txt` com versões exatas, `ruff` (linha 100) e `pytest` configurados em `pyproject.toml`.
- Frontend: `engines` exige Node `>=24.19.0 <25` e npm `>=11.17.0 <12`; `.nvmrc` presente; scripts `lint` (`--max-warnings 0`), `typecheck`, `format:check` (`--end-of-line auto`), `test`, `build`. `.prettierrc.json` usa `endOfLine: lf`, mas o script usa `--end-of-line auto` por causa do `core.autocrlf` no Windows; em runner Linux o `auto` é inócuo.
- `.gitattributes` já fixa LF nas amostras sintéticas (comparadas byte a byte com o gerador), o que é necessário para o teste de amostras passar em Linux e Windows.

### Esboço do workflow (para o futuro repositório `NightWatch-DetectionLab/core`; no acadêmico, só com aval do professor)
```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read            # permissão mínima; nenhum segredo é usado
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
jobs:
  backend:
    strategy:
      fail-fast: false
      matrix: { os: [ubuntu-latest, windows-latest] }   # macos-latest: opcional, futuro
    runs-on: ${{ matrix.os }}
    timeout-minutes: 15
    defaults: { run: { working-directory: roberta-e-victoria } }   # no core: remover
    steps:
      - uses: actions/checkout@<SHA fixado>
      - uses: actions/setup-python@<SHA fixado>
        with: { python-version: '3.13', cache: pip, cache-dependency-path: roberta-e-victoria/requirements-dev.txt }
      - run: python -m pip install -r requirements-dev.txt
      - run: python -m ruff check .
      - run: python -m ruff format --check .
      - run: python -m pytest
  frontend:
    strategy:
      fail-fast: false
      matrix: { os: [ubuntu-latest, windows-latest] }
    runs-on: ${{ matrix.os }}
    timeout-minutes: 20
    defaults: { run: { working-directory: roberta-e-victoria/frontend } }
    steps:
      - uses: actions/checkout@<SHA fixado>
      - uses: actions/setup-node@<SHA fixado>
        with: { node-version-file: roberta-e-victoria/frontend/.nvmrc, cache: npm, cache-dependency-path: roberta-e-victoria/frontend/package-lock.json }
      - run: npm ci --ignore-scripts
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run format:check
      - run: npm test
      - run: npm run build
  seguranca:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@<SHA fixado>
      - name: npm audit (somente produção, informativo no início)
        working-directory: roberta-e-victoria/frontend
        run: npm audit --omit=dev --audit-level=high
        continue-on-error: true
      - name: Arquivos sensíveis versionados
        run: |
          ! git ls-files | grep -E '(^|/)\.env($|\.local|\.production)|\.pem$|\.key$|credentials.*\.json$'
```

### Decisões e riscos da proposta
- **Permissões mínimas:** `contents: read` no topo; sem `pull_request_target`; sem segredos; ações fixadas por SHA de commit (a validar na hora de criar, não inventar SHAs agora).
- **Custo/disponibilidade:** repositório público tem minutos gratuitos nos runners Linux e Windows; em repositório privado, Windows consome 2× e macOS 10× o tempo cobrado. Sugestão: Linux obrigatório, Windows por matriz (a equipe desenvolve em Windows), macOS apenas manual (`workflow_dispatch`) quando houver necessidade. Ausência de macOS não é bloqueio acadêmico.
- **Cache:** `setup-python` (pip) e `setup-node` (npm) com chave nos lockfiles.
- **Linux vs. Windows:** o README declara Linux/macOS "não verificado"; o job em `ubuntu-latest` é a primeira verificação real em Linux (risco principal: fim de linha, caixa de nomes de arquivo, caminhos, fuso `tzdata`). Previsão: falhas iniciais possíveis; tratar como descoberta, não como regressão.
- **`--ignore-scripts` no `npm ci`:** reduz risco de cadeia de suprimentos; precisa ser confirmado que nenhuma dependência exige script de instalação (a auditoria de dependências verifica isso).
- **`npm audit`:** começar informativo (`continue-on-error`), depois tornar bloqueante só para severidade alta em dependências de produção. Alertas de ferramentas de build/teste não se aplicam ao navegador do usuário final.
- **No repositório independente `core`:** remover `working-directory`/`cache-dependency-path` com o prefixo `roberta-e-victoria/`, acrescentar `dependabot.yml` (npm, pip, github-actions), `CODEOWNERS` próprio, proteção de branch exigindo o status `ci`, e (opcional) CodeQL e varredura de segredos.
- **Não incluído de propósito:** testes de navegador (Playwright) e axe em CI. Seriam evolução do `core`, pois exigem dependência nova.

## 14. Sprint corretiva (fase 2)

Autorizada pela Victória exclusivamente para QA-07, SEC-01 e QA-01. Branch local `fix/pos-auditoria` (a partir de `8aedcf6`, worktree isolada). Nenhum P3 implementado; backend, contratos, identidade visual e dependências intactos; nada publicado. Relação achado → causa → correção → testes na [matriz](matriz-achados.md#correções-aplicadas-sprint-corretiva-branch-local-fixpos-auditoria).

### Execução completa do frontend após as correções (`npm test`, sem flags, máquina sem outra carga do agente)

16 processadores lógicos; `maxWorkers` efetivo = 4.

| Rodada | Arquivos | Testes | Falhas | Duração |
| --- | --- | --- | --- | --- |
| 1 | 69 | 1.129 | 0 | 59,26 s |
| 2 | 69 | 1.129 | 0 | 59,21 s |
| 3 | 69 | 1.129 | 0 | 59,41 s |

Complementos medidos pelo Agente 02: sob 8 processos ocupados, 0 falhas (padrão antigo: 4); com `--maxWorkers=2` (CI pequena simulada), 0 falhas em 102 s; `pool=threads` foi pior (12 falhas) e descartado. Custo: ~60 s com a máquina livre, contra ~37–40 s do padrão antigo ocioso.

Também: `npm run lint` (0 avisos), `npm run typecheck`, `npm run format:check` e `npm run build` com saída 0 (JS principal 552,56 kB, 171,04 kB gzip, sem mudança relevante). Backend não reexecutado (não houve alteração).

### Antes e depois

- **SEC-01:** antes, 4 testes vermelhos e `RangeError: Maximum call stack size exceeded` em `import-json.ts:73` e rejeição não tratada em `batch-selector.tsx:123`; depois, 32/32 nos dois arquivos de importação.
- **QA-01:** antes, 5 de 8 testes novos vermelhos; depois, 8/8.
- **QA-07:** antes, 5, 6 e 6 falhas em 3 rodadas (auditoria); depois, 0, 0, 0.
- Arquivos alterados: `frontend/vite.config.ts`, `src/features/ingestion/import-json.ts`, `src/features/ingestion/components/batch-selector.tsx`, `src/features/health/useApiHealth.ts`, `src/pages/AnalysisPage.tsx` (fora do escopo direto: é o ponto de ligação entre `useAnalysis` e `useApiHealth`, 15 linhas), `tests/ingestion-import.test.ts` (ampliado); criados `tests/ingestion-deep-import.test.tsx` e `tests/api-health-sync.test.tsx`.

## 15. Validação no navegador (Edge 159 headless via CDP; Vite 5201 e API real 8431, só do agente)

| Cenário | API | Resultado |
| --- | --- | --- |
| Importação profunda (20.000, 100.000 e 400.000 níveis) | real | **Não reproduz o estouro no Edge**: importa como "0 eventos", sem erro nem "Lendo…" preso |
| Caminho de erro do SEC-01 com `RangeError` **simulado** (wrapper de `JSON.stringify` injetado só para esse arquivo) | real | Mensagem "Formato não reconhecido. O arquivo tem estrutura aninhada demais…", sem "Lendo…"; importação válida seguinte ("01_forca_bruta.json importado: 7 eventos.") funciona |
| API no ar → parada → "Executar análise" | real (API parada de verdade) | Cabeçalho vai para "API indisponível", com "Tentar novamente" |
| API religada → "Tentar novamente" | real | Volta a "API conectada · v0.1.0" |
| API offline → religada → análise válida, sem retry | real | Cabeçalho restabelecido; Execução #4 |
| 422 real (lote 06) | real | "A API rejeitou o lote… VALIDATION_ERROR, HTTP 422"; cabeçalho **continua conectado** |
| Cancelamento (requisição retida por interceptação) | real | Cabeçalho continua conectado; sem alerta de erro |

Capturas: `qa-out\fix\*.png` (temporárias, não versionadas). **Não repetidos** nesta sprint, por não terem relação com as mudanças: demonstração automática (coberta por `demo-start` e `analysis-page` na suíte), navegação pelas seis visões e alternância de temas, benchmarks e auditoria de acessibilidade.

**Limites desta validação:** o estouro de pilha do SEC-01 só foi reproduzido em Node/jsdom; no navegador o caminho de erro foi exercitado por simulação do `RangeError`, não por um arquivo real que o provocasse. Nenhuma validação humana foi feita.

## 16. Integração após o merge da PR #10

Em 17/12/2026, depois das seções anteriores, a PR #10 foi mesclada pelo professor (`06c6ac9`, em `aluno/roberta-e-victoria` do repositório dele) e o feedback do laboratório foi atualizado. O fork e o repositório do professor estão na mesma ponta (`349abfe`, depois de quatro commits de organização de arquivos da Roberta, que removeram seis documentos auxiliares e acrescentaram um protótipo HTML desktop); não há divergência. As correções foram incorporadas à branch local `integracao/correcoes-finais`, criada a partir de `349abfe`, **sem publicação**.

### Estado das branches (conferido com `git fetch` e `git ls-remote`)

| Referência | Commit | Observação |
| --- | --- | --- |
| `aluno/roberta-e-victoria` (professor) | `349abfe` | ponta atual |
| `aluno/roberta-e-victoria` (fork) | `349abfe` | igual à do professor |
| `integracao/entrega-academica` (fork) | `8aedcf6` | cabeça da PR #10; ancestral de `349abfe`; inalterada |
| `integracao/correcoes-finais` (local) | ver `git log` | `349abfe` + 6 commits desta sprint |
| `fix/pos-auditoria`, `qa/pos-pr` (locais) | `3cdf93f`, `8aedcf6` | preservadas |

### Commits da Roberta depois do merge (`06c6ac9`..`b7549e2`, preservados)

`4cc1c7d` limite do corpo em MiB · `939d062` erro 500 com CORS e `X-Request-ID`, CORS para o preview (porta 4173) e `INVALID_JSON` para corpo fora de UTF-8 · `e1c7297`/`8b5e745`/`a0399c0` `revisao.md` consolidada em 23 itens · `c48b5b4` e `b7549e2` atualização de spec, padrões, PRD, design e plano. O professor acrescentou `9d4a061` e `c3d8f1f` (`feedback-laboratorio.md`). Alterações fora de `docs/`: `backend/api/{errors,middleware,routes}.py`, `backend/config.py`, `tests/test_api.py`, um exemplo de resposta e o teste `frontend/tests/api-examples.test.ts` (texto "MiB"). Nenhum arquivo dessa lista foi tocado pela integração.

### Efeito sobre os achados

- **SEC-06 (400 `HTTP_ERROR` genérico):** **resolvido pela Roberta** em `939d062`. Reverificado em 17/12 contra o backend integrado (API real, porta própria): UTF-8 inválido e aninhamento de 100.000 níveis retornam 400 `INVALID_JSON`.
- **SEC-05 (mensagem 422 em inglês para surrogate isolado):** **continua aberto** (o 422 de `{"username":"\ud800"}` ainda traz "Input should be…").
- **QA-01:** o 500 do backend agora passa pelo CORS (`939d062`), de modo que o navegador o lê como erro HTTP (cabeçalho continua conectado) e não como falha de comunicação. Isso é coerente com a correção do QA-01.
- **Preview (porta 4173):** a origem do `vite preview` agora é aceita por padrão; os testes desta auditoria usaram `NIGHTWATCH_CORS_ORIGINS` explícito e não são afetados.

### Validação do estado integrado (`integracao/correcoes-finais`, números reais desta execução)

| Verificação | Resultado |
| --- | --- |
| `pytest -q` (backend) | **213 passed** (4,48 s) |
| `ruff check` / `ruff format --check` | limpos / 85 arquivos formatados |
| `npm run lint`, `typecheck`, `format:check` | saída 0 |
| `npm test`, sem flags (3 rodadas consecutivas) | 69 arquivos, **1.129 testes**, 0 falhas; 80,24 s, 80,08 s, 78,36 s |
| `npm run build` | saída 0 |
| Escopo do diff sobre `349abfe` | só `frontend/` (8 arquivos) e `docs/qa/pos-pr/`; nada em `backend/`, `examples/`, contratos, `feedback-laboratorio.md` ou `revisao.md` |

As rodadas levaram ~80 s, contra ~59 s na worktree anterior; a diferença é compatível com carga residual da máquina e não afetou o resultado (0 falhas). Não foram refeitas as verificações de navegador desta sprint: o código das três correções é idêntico ao validado (cherry-pick sem conflitos), e nada nas mudanças da Roberta toca o frontend além de um texto de teste.

### Totais de testes em documentos existentes

Os documentos acadêmicos citam totais de épocas diferentes: 208 (pytest) e 1.114 (Vitest) para `607f8b0`/`8aedcf6`, e 213 em `docs/revisao.md` e `docs/plano.md` (backend em `b7549e2`). São **evidências históricas e não foram alteradas**. Totais do estado integrado: **213 e 1.129**. O `feedback-laboratorio.md` do professor diz expressamente que ele não executou os testes e lê os números dos registros.

### Registro separado

**Novas evidências técnicas:** seção 16 acima; números das três rodadas e do backend; reverificação de SEC-06.
**Correções pós-auditoria:** QA-07, SEC-01, QA-01 (ver matriz).
**Pendências acadêmicas que exigem participação humana** (não resolvidas por agentes, conforme o feedback do professor): a revisão crítica (`docs/revisao.md`) precisa ser lida, respondida nos marcadores "⚠ CONFIRMAR", ter ao menos 3 decisões de discordância do agente escolhidas, e ser assinada pelas autoras; autoavaliações; ensaio da apresentação (4 min + 1 min) com saída dos testes ao vivo; escolha do fluxo da demonstração; conferir se a tela de análise aparece no protótipo (item 3 do feedback).
**Alinhamento com a Roberta:** confirmações do backend (R1, C1–C3, A3, A4); SEC-03 (formato de data), SEC-04 (caracteres de controle), SEC-05 (mensagem 422); se `docs/revisao.md` deve citar os totais 213/1.129 depois que ela terminar de editá-lo (arquivo dela, não alterado aqui); `docs/decisoes-backend.md` e `docs/api.md` já foram atualizados por ela para `INVALID_JSON`.
