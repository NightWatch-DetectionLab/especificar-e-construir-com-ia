# Plano técnico: NightWatch Detection Lab

> Base: `docs/spec.md` (critérios CS-01 a CS-37), `docs/prd.md` e `docs/design.md`.
>
> As tarefas abaixo estão como foram planejadas, com os números e caminhos da época. O que mudou na execução está em "Registro de execução", logo antes da lista de tarefas.

## Direção técnica

- Python 3 (3.11 ou superior, como o backend já exige).
- Armazenamento em arquivos JSON.
- Nenhuma dependência nova no backend.
- Testes com pytest.
- Tela em React + TypeScript + Vite, como definido no PRD e no design.

### Como a direção foi aplicada ao projeto

| Direção | Interpretação neste plano | Por quê |
|---|---|---|
| Armazenamento em JSON | Os arquivos JSON guardam **as amostras do projeto**, somente para leitura. Nenhum resultado, log enviado ou estado é gravado; arquivos importados pelo usuário ficam só em memória. | A spec põe "guardar logs ou resultados entre análises" fora do escopo. |
| Sem novas dependências | Vale para o backend Python: nada além do que já está em `requirements.txt` e `requirements-dev.txt` (FastAPI, Pydantic, pydantic-settings, uvicorn, tzdata; pytest, httpx2, ruff). Leitura dos JSON com `json` e `pathlib`, da biblioteca padrão. | O backend já está pronto com essas dependências. |
| Python 3 + pytest | Toda regra de negócio continua no backend Python, e cada tarefa termina com teste pytest. | Mantém o pytest como evidência de entrega, como pede o laboratório. |
| React + TypeScript + Vite | A tela fica em `frontend/`, com os pacotes npm que essa stack exige. A regra de "sem novas dependências" não se aplica a ela. | Stack do PRD e do design. |

**Ajuste no design (atualizado em 17/12/2026):** o `docs/design.md` descreve o frontend lendo um
arquivo do usuário com `FileReader`. O plano original previa "sem upload"; a decisão de
17/12 mantém a importação local de arquivo JSON sintético, e a spec,
o `padroes.md` e o design foram atualizados (spec, Jornada 5).

## Situação atual

- O backend está completo e integrado ao branch de entrega, `aluno/roberta-e-victoria`
  (PR #6, de 16/12): validação, normalização, motor, AUTH-001, AUTH-002, AUTH-003, alertas,
  validação de cenário, erros e 213 testes pytest.
- A interface está integrada ao mesmo branch (PR #10, de 17/12): seis telas e 1.114 testes
  automatizados (Vitest).
- Há também um gerador de eventos sintéticos com benchmark (`benchmark/`).
- Os critérios CS-01 a CS-37 da spec têm teste no backend, porque correspondem aos critérios
  do PRD. O CS-37 é coberto pelo teste de grafias diferentes do mesmo IP.
- **Falta:** a revisão final (`docs/revisao.md`), com as saídas dos testes, e a conferência da
  documentação. Ver `docs/entregaveis.md`.

As duas variações abaixo foram escritas antes da implementação e diferem em **onde ficam as
amostras e quem as lê**. O motor de detecção não muda em nenhuma delas. A escolhida foi a
Variação B (ver "Decisões").

## Fase 0 — comum às duas variações

| Tarefa | O que fazer | Pronto quando |
|---|---|---|
| 0.1 | Juntar `backend` em `aluno/roberta-e-victoria` (pull request ou merge). | O branch de entrega tem `backend/`, `tests/` e `README.md`. |
| 0.2 | Recriar o ambiente e rodar a suíte. | `python -m pytest` mostra 169 testes passando. |
| 0.3 | Atualizar o cabeçalho do PRD (spec e design produzidos) e marcar como decididas as três perguntas respondidas na spec. | O PRD não lista mais como abertas as questões resolvidas. |

## Formato das amostras — comum às duas variações

Cada amostra é um arquivo JSON com metadados e o lote:

```json
{
  "id": "01_conceito",
  "titulo": "Amostra do Conceito v0.1",
  "descricao": "Sete eventos; um IP chega a cinco falhas em quatro minutos.",
  "criterios": ["CS-33", "CS-11"],
  "events": [ ... ],
  "expected_targets_sugeridos": { "auth_001": ["192.0.2.45"] },
  "esperado": {
    "status": 200,
    "alertas": [{ "rule_id": "AUTH-001", "evidence_ids": ["E01", "E02", "E04", "E05", "E07"] }]
  }
}
```

- `events` usa exatamente o formato de evento que o backend já valida.
- `expected_targets_sugeridos` é opcional e serve à jornada 3, como ponto de partida que o
  usuário pode editar.
- `esperado` diz o resultado que a amostra deve produzir com os parâmetros padrão: o status e
  os alertas (regra e evidências). Nas amostras inválidas, traz `"status": 422` e a lista de
  problemas (`event_id` e `field`). Na amostra de cenário, traz também `validacao`, com o
  `passed` de cada regra ao usar os alvos sugeridos. É o que os testes pytest conferem.
- Todo arquivo é JSON válido. As amostras inválidas têm **eventos** com problema (campo
  ausente, IP inválido, data sem fuso, status desconhecido, ID repetido), e não JSON quebrado.

Catálogo inicial (os seis exemplos de `examples/requests/` servem de base):

| Arquivo | Critérios demonstrados |
|---|---|
| `01_conceito.json` | CS-33, CS-11 |
| `02_forca_bruta.json` | CS-07, CS-08 |
| `03_sucesso_apos_falhas.json` | CS-13, CS-15, CS-17 |
| `04_fora_do_horario.json` | CS-23, CS-25, CS-26, CS-27 |
| `05_ordem_e_fusos.json` | CS-03, CS-05 |
| `06_cenario_completo.json` | CS-34, CS-36, CS-37 (com alvos sugeridos) |
| `07_sem_alertas.json` | CS-31 |
| `08_lote_vazio.json` | CS-02 |
| `09_invalido_campos.json` | CS-01 (campo ausente, IP, data sem fuso, status) |
| `10_invalido_id_repetido.json` | CS-01 (ID repetido) |

Os limites de 10.000 eventos e 2 MiB (CS-04) e os parâmetros fora dos limites (CS-12, CS-22,
CS-29) não precisam de amostra: os testes do backend já os cobrem, e os parâmetros são digitados
pelo usuário na tela.

---

## Variação A — Catálogo de amostras no backend

As amostras ficam em `samples/` na raiz do projeto. O backend lista as amostras e analisa uma
amostra pelo `id`. A tela nunca manipula eventos: escolhe a amostra, envia parâmetros e alvos e
mostra o resultado.

```
samples/*.json                     # catálogo (somente leitura)
backend/services/samples.py        # lista e carrega amostras (json + pathlib)
backend/api/routes.py              # + GET /api/samples e POST /api/samples/{id}/analyze
tests/test_samples.py              # catálogo, carga, segurança e resultado de cada amostra
```

| Tarefa | O que fazer | Teste (escrito antes) | Pronto quando |
|---|---|---|---|
| A.1 | Criar os 10 arquivos de `samples/`. | — | Os arquivos existem e são JSON válido. |
| A.2 | `samples.py`: `list_samples()` devolve id, título, descrição e nº de eventos, em ordem. | Lista tem 10 itens ordenados; ignora arquivos que não são `.json`. | Teste verde. |
| A.3 | `samples.py`: `load_sample(id)` só aceita ids do catálogo. | id inexistente, `../prd`, `samples/../x` e id vazio são recusados. | Teste verde; nenhum caminho fora de `samples/` é lido. |
| A.4 | Amostra com metadado faltando ou JSON quebrado no disco gera erro claro ao listar. | Arquivo temporário malformado num diretório de teste. | Erro aponta o arquivo, sem derrubar a API. |
| A.5 | `GET /api/samples` devolve o catálogo. | Status 200 e 10 itens. | Teste verde. |
| A.6 | `POST /api/samples/{id}/analyze` recebe `rules` e `expected_targets` e reusa `analyze()`. | Amostra 01 gera o alerta do CS-33; id inexistente dá 404 no formato padrão de erro. | Teste verde. |
| A.7 | Amostras inválidas passam pelo mesmo validador do lote. | Amostras 09 e 10 dão 422 com evento e campo; nenhuma regra roda (espião no motor). | CS-01 coberto pela rota nova. |
| A.8 | Teste de catálogo: cada amostra produz o resultado descrito no seu `criterios`. | Parametrizado pelos arquivos de `samples/`. | Teste falha se alguém editar uma amostra e mudar o resultado. |
| A.9 | Tela: tarefas T.1 a T.8, com a lista vinda de `GET /api/samples` e a análise por `POST /api/samples/{id}/analyze`. | Roteiro manual das jornadas 1 a 4. | As quatro jornadas funcionam. |
| A.10 | Atualizar `docs/api.md` com as duas rotas novas. | `tests/test_examples.py` com um exemplo da rota nova. | Contrato documentado e testado. |

**Prós**
- O servidor garante a regra "só amostras do projeto": a tela não tem como enviar outro lote.
- As amostras são lidas por Python e testadas com pytest de ponta a ponta, da leitura do
  arquivo ao alerta. É o uso mais direto de "armazenamento em JSON" com a direção dada.
- A tela fica mais simples: não lê nem monta eventos.

**Contras**
- Mais trabalho no backend: um módulo, duas rotas e cerca de 15 testes novos.
- Muda o contrato da API já documentado; quem faz a tela precisa usar as rotas novas.
- Exige cuidado de segurança na leitura de arquivos (tarefa A.3).
- A rota `POST /api/analyze` continua aceitando qualquer lote. Ela pode ficar como uso interno e
  de testes ou ser removida, o que quebraria cerca de 30 testes de API.

---

## Variação B — Amostras estáticas, backend como está

As amostras ficam junto da tela, em `frontend/public/samples/`, com um `index.json` que lista os
arquivos. A tela carrega a amostra escolhida e envia os eventos para `POST /api/analyze`, que já
existe e está testado.

```
frontend/public/samples/index.json # lista: id, título, descrição, arquivo
frontend/public/samples/*.json     # catálogo (somente leitura)
tests/test_samples.py              # pytest lê as amostras e confere o resultado de cada uma
```

| Tarefa | O que fazer | Teste (escrito antes) | Pronto quando |
|---|---|---|---|
| B.1 | Criar os 10 arquivos e o `index.json`. | — | Os arquivos existem e são JSON válido. |
| B.2 | Teste de consistência: todo arquivo do `index.json` existe, todo arquivo tem metadados completos e os ids são únicos. | `tests/test_samples.py`, só com `json` e `pathlib`. | Teste verde. |
| B.3 | Teste de catálogo: cada amostra válida, enviada a `/api/analyze`, produz o resultado descrito em `criterios`. | Parametrizado pelos arquivos. | Teste falha se uma amostra mudar de resultado. |
| B.4 | Teste das amostras inválidas: 09 e 10 dão 422 com evento e campo. | Mesmo arquivo de teste. | CS-01 coberto pelas amostras reais. |
| B.5 | Tela: tarefas T.1 a T.8, com a lista lida de `public/samples/index.json` e a análise por `POST /api/analyze`. | Roteiro manual das jornadas 1 a 4. | As quatro jornadas funcionam. |
| B.6 | Atualizar `docs/api.md` e `docs/design.md`: a tela envia o lote de uma amostra ou de um arquivo importado, sem upload ao servidor. | — | Documentação coerente com a spec. |

**Prós**
- Nenhuma mudança no backend nem no contrato da API, que já tem 169 testes passando.
- Menos tarefas e menos código novo.
- Segue o que o `docs/design.md` já previa (`public/samples/*.json`).
- As amostras continuam testadas com pytest (B.2 a B.4).

**Contras**
- A regra "só amostras" é garantida só pela tela; a API aceita qualquer lote. Para o laboratório
  isso basta, porque a spec descreve o produto como o usuário o usa.
- Os testes Python leem arquivos que ficam dentro da pasta do frontend.
- A tela monta a requisição com os eventos, então tem um pouco mais de código.

---

## Comparação

| | Variação A | Variação B |
|---|---|---|
| Mudança no backend | Módulo + 2 rotas | Nenhuma |
| Testes novos (estimativa) | ~15 | ~14 (parametrizados) |
| "Só amostras" garantido por | Servidor | Tela |
| Contrato da API | Muda (rotas novas) | Igual |
| Esforço | Médio | Baixo |
| Dependências novas em Python | Nenhuma | Nenhuma |

**Recomendação: Variação B.** A tela ainda não começou e o backend já está testado. A Variação B entrega todas as jornadas sem mexer no que funciona, e as amostras
continuam cobertas por pytest. A Variação A só compensa se a dupla quiser que o servidor
garanta a regra "só amostras".

## Tela — comum às duas variações

```
frontend/
  public/samples/      # só na Variação B
  src/api/types.ts     # tipos do contrato (copiados de docs/api.md)
  src/api/client.ts    # chamadas à API
  src/App.tsx          # estados: inicial → carregando → erro | resultado
  src/components/      # seleção de amostra, parâmetros, alvos, alertas, validação, erros
```

| Tarefa | O que fazer | Pronto quando |
|---|---|---|
| T.1 | Criar o projeto com Vite (template React + TypeScript). | `npm run dev` abre a página em `http://localhost:5173`, origem que o backend já libera no CORS. |
| T.2 | Copiar os tipos TypeScript de `docs/api.md` para `src/api/types.ts`. | `npm run build` compila sem erros de tipo. |
| T.3 | Seleção de amostra e estado inicial (jornada 1, passos 1 e 2). | A lista de amostras aparece com título e descrição. |
| T.4 | Parâmetros das três regras, com os valores padrão (jornada 2). | Mudar um parâmetro altera a análise seguinte. |
| T.5 | Alvos esperados, preenchidos com os sugeridos da amostra (jornada 3). | Os alvos podem ser editados e enviados. |
| T.6 | Resultado: métricas, alertas com regra, alvo, motivo e evidências, aviso de "possível" e mensagem sem alertas (jornada 1). | Roteiro abaixo, passo 1. |
| T.7 | Validação de cenário: passou ou falhou, ausentes e inesperados por regra. | Roteiro abaixo, passo 3. |
| T.8 | Erros: lista com evento e campo, sem resultado (jornada 4). | Roteiro abaixo, passo 4. |

`username` e `id` são exibidos só como texto, sem `dangerouslySetInnerHTML`, como pede o design.
Toda regra de negócio continua no backend; a tela não valida nem detecta nada.

## Verificação da tela (as duas variações)

Roteiro manual, feito na demonstração e registrado em `docs/revisao.md`:

1. **Jornada 1:** escolher `01_conceito` e analisar. Aparece 1 alerta AUTH-001 com E01, E02,
   E04, E05, E07 e o aviso de "possível". Com `07_sem_alertas`, aparece a mensagem de que não
   houve alertas.
2. **Jornada 2:** com `01_conceito`, mudar o limiar da AUTH-001 para 6. O alerta some. Com
   limiar 1, aparece o erro que identifica o parâmetro.
3. **Jornada 3:** com `06_cenario_completo`, usar os alvos sugeridos. A AUTH-001 passa; trocar
   um IP mostra ausentes e inesperados.
4. **Jornada 4:** com `09_invalido_campos`, aparece a lista de problemas com evento e campo,
   e nenhum resultado.

## Fase final — comum às duas variações

| Tarefa | O que fazer | Pronto quando |
|---|---|---|
| C.1 | `README.md` nas quatro formas do Diátaxis, cobrindo backend e tela. | Uma pessoa de fora roda o projeto em menos de cinco minutos. |
| C.2 | Atualizar `docs/design.md`: catálogo de amostras, importação local e a variação escolhida. | Design coerente com a spec. |
| C.3 | `docs/revisao.md` com pelo menos três decisões reais da dupla e a saída do `pytest`. | Checklist do laboratório atendido. |
| C.4 | Conferir os commits no padrão Conventional Commits. | Histórico legível. |
| C.5 (opcional) | GitHub Actions com Ruff e pytest, previsto no design. | CI verde no branch de entrega. |

## Rastreabilidade

| Critérios da spec | Onde é verificado |
|---|---|
| CS-01 a CS-37 | Testes já existentes do backend (`tests/`) |
| CS-01, CS-02, CS-03, CS-07, CS-11, CS-13, CS-23, CS-31, CS-33, CS-34 | Também pelo teste de catálogo das amostras (A.8 ou B.3/B.4) |
| Jornadas 1 a 4 | Roteiro manual da tela |

## Decisões

- **Variação B**, escolha definitiva (amostras em `frontend/public/samples/`, backend sem mudanças); a Variação A permanece neste plano como alternativa considerada. Registro e desvios em relação ao plano: ADR-FE-22 em `docs/decisoes-frontend.md`.
- **Importação de arquivo JSON próprio** mantida (17/12/2026, ADR-FE-05).
- **Execução inicial de demonstração** da amostra 04 mantida, com a execução manual preservada (ADR-FE-19).
- Tela em **React + TypeScript + Vite**.

## Registro de execução

Resumo do que aconteceu com as tarefas abaixo. Os detalhes das escolhas da interface estão em
`docs/decisoes-frontend.md` (ADR-FE-22 lista os desvios em relação ao plano B).

| Tarefas | Situação | O que mudou em relação ao plano |
|---|---|---|
| 0.1 | Feita | O backend entrou no branch de entrega pelo PR #6 (16/12). A suíte tem hoje 213 testes, e não 169. |
| 0.2 | Parcial | Só a pergunta sobre arquivos próprios foi marcada como resolvida no PRD. O cabeçalho ainda diz "Em especificação", com a spec "a produzir", e as perguntas sobre regras ligadas e desligadas, alvo da AUTH-003 e contrato da API seguem listadas como abertas. |
| S.1 a S.11 | Alterada | Em vez de 10 amostras com metadados, há 5 (`01_forca_bruta` a `05_sem_alertas`), idênticas às de `examples/requests/`. O catálogo fica em `frontend/src/features/ingestion/samples.ts`, sem `index.json`. Não existe `tests/test_samples.py`: as amostras são conferidas por `tests/test_examples.py` e por `frontend/tests/api-examples.test.ts`. As amostras inválidas e o lote vazio não entraram no catálogo; o lote inválido vem do arquivo `examples/requests/06_lote_invalido.json`, importado pelo usuário. |
| F.1 a F.10 | Feitas, com outra estrutura | Código em `frontend/src/features/` e `services/api/`, e não em `src/api/` e `src/components/`. A interface tem seis telas (Painel, Eventos, Alertas, Observatório, Regras de detecção e Amostras e importação), e não uma página única. A tela tem testes automatizados com Vitest, ao contrário do que o plano previa. |
| D.1 | Feita | `docs/design.md` atualizado em 17/12 e revisado de novo para refletir o código atual. |
| D.2 | Feita | `README.md` atualizado com a tela e as amostras. |
| D.3 | Em andamento | `docs/revisao.md` em revisão pela dupla. |
| D.4 | Não feita | Não há workflow de integração contínua no repositório. |

Além do plano, foram feitos: importação de arquivo JSON próprio (ADR-FE-05), execução inicial de
demonstração (ADR-FE-19), Observatório (experimental), gerador de eventos e benchmark.

## Tarefas de implementação (Variação B)

Cada tarefa é pequena o bastante para ser revisada em até 5 minutos. A ordem respeita as
dependências: Fase 0 → amostras (S) → tela (F) → documentação (D).

Convenções:
- **Teste que falha antes**: o que é executado antes de mexer no código e precisa falhar. Nas
  tarefas de backend e de amostras é um teste pytest. A tela não tem ferramenta de testes
  automatizados (nenhuma foi adicionada); nela, o "teste" é a checagem de tipos do TypeScript
  (`npm run build`) ou um passo do roteiro manual, e a tarefa diz qual.
- Nas tarefas com TDD há dois commits: primeiro o `test`, depois o `feat`.
- Comandos Python rodam na pasta `roberta-e-victoria`; comandos npm, em `roberta-e-victoria/frontend`.

### Fase 0 — preparação

#### 0.1 Juntar o backend ao branch de entrega
- **Arquivos:** todos os do branch `backend` (`backend/`, `tests/`, `examples/`, `docs/api.md`,
  `docs/decisoes-backend.md`, `docs/relatorio-backend.md`, `README.md`, `requirements*.txt`,
  `pyproject.toml`, `.env.example`, `.gitignore`).
- **Teste que falha antes:** `python -m pytest` no branch `aluno/roberta-e-victoria` não encontra
  testes (código de saída 5).
- **Como verificar:** `python -m pytest` mostra 169 testes passando; `git log` mostra os commits
  do backend.
- **Commit:** `chore: integra o backend ao branch de entrega` (commit de merge).

#### 0.2 Atualizar o PRD com as decisões da spec
- **Arquivos:** `docs/prd.md`.
- **Teste que falha antes:** `grep -n "a produzir" docs/prd.md` encontra a linha da especificação;
  a seção "Perguntas em aberto" ainda lista origem dos logs, ligar/desligar regras e alvo da AUTH-003.
- **Como verificar:** o cabeçalho aponta `docs/spec.md` e `docs/plano.md`; as três perguntas
  aparecem como decididas, com a resposta.
- **Commit:** `docs(prd): registra as decisões tomadas na especificação`

### Amostras (S)

O formato de cada arquivo é o da seção "Formato das amostras", com o campo `esperado`.

#### S.1 Teste de consistência do catálogo + primeira amostra
- **Arquivos:** `tests/test_samples.py`, `frontend/public/samples/index.json`,
  `frontend/public/samples/01_conceito.json`.
- **Teste que falha antes:** `test_indice_existe_e_aponta_arquivos_validos` falha porque o
  `index.json` não existe. O teste confere: cada entrada aponta um arquivo existente; ids únicos;
  `id`, `titulo` e `descricao` iguais no índice e no arquivo; campos obrigatórios presentes.
- **Como verificar:** `python -m pytest tests/test_samples.py` passa.
- **Commits:** `test(samples): verifica a consistência do catálogo de amostras` e
  `feat(samples): adiciona a amostra do Conceito v0.1`

#### S.2 Teste de resultado de cada amostra
- **Arquivos:** `tests/test_samples.py`, `frontend/public/samples/01_conceito.json` (campo `esperado`).
- **Teste que falha antes:** `test_amostra_produz_o_resultado_esperado[01_conceito]` falha
  enquanto a amostra não tem `esperado`. O teste envia os eventos a `POST /api/analyze` e compara
  o status e a lista de alertas (`rule_id` e `evidence_ids`) com `esperado`.
- **Como verificar:** o teste passa com 1 alerta AUTH-001 e evidências E01, E02, E04, E05, E07 (CS-33).
- **Commits:** `test(samples): confere o resultado declarado de cada amostra` e
  `feat(samples): declara o resultado esperado da amostra do Conceito`

#### S.3 Teste de cobertura dos critérios
- **Arquivos:** `tests/test_samples.py`.
- **Teste que falha antes:** `test_catalogo_cobre_os_criterios_planejados` falha listando os
  critérios ainda sem amostra (o conjunto planejado é o da tabela "Catálogo inicial").
- **Como verificar:** a mensagem de falha mostra exatamente os critérios que faltam; ela vai
  diminuindo nas tarefas S.4 a S.10, até o teste passar.
- **Commit:** `test(samples): exige amostras para os critérios planejados`

#### S.4 Amostra de força bruta
- **Arquivos:** `frontend/public/samples/02_forca_bruta.json`, `index.json`.
- **Teste que falha antes:** S.3 aponta CS-07 e CS-08 como faltando.
- **Como verificar:** S.2 passa para `02_forca_bruta` (alerta só para o IP que chega a 5 falhas;
  o outro IP, com falhas abaixo do limiar, não gera alerta); S.3 deixa de citar CS-07 e CS-08.
- **Commit:** `feat(samples): adiciona amostra de força bruta`

#### S.5 Amostra de sucesso após falhas
- **Arquivos:** `frontend/public/samples/03_sucesso_apos_falhas.json`, `index.json`.
- **Teste que falha antes:** S.3 aponta CS-13, CS-15 e CS-17 como faltando.
- **Como verificar:** S.2 passa (1 alerta AUTH-002 só com eventos do par, mesmo com sucesso de
  outro par no meio); S.3 deixa de citar esses critérios.
- **Commit:** `feat(samples): adiciona amostra de sucesso após falhas`

#### S.6 Amostra de login fora do horário
- **Arquivos:** `frontend/public/samples/04_fora_do_horario.json`, `index.json`.
- **Teste que falha antes:** S.3 aponta CS-23, CS-25, CS-26 e CS-27 como faltando.
- **Como verificar:** S.2 passa (08:00:00 sem alerta, 18:00:00 com alerta, falha noturna sem
  alerta, sucesso às 01:00Z com alerta); S.3 deixa de citar esses critérios.
- **Commit:** `feat(samples): adiciona amostra de login fora do horário`

#### S.7 Amostra de ordem e fusos
- **Arquivos:** `frontend/public/samples/05_ordem_e_fusos.json`, `index.json`.
- **Teste que falha antes:** S.3 aponta CS-03 e CS-05 como faltando.
- **Como verificar:** S.2 passa com os eventos fora de ordem e com fusos diferentes produzindo o
  mesmo alerta da amostra do Conceito; S.3 deixa de citar esses critérios.
- **Commit:** `feat(samples): adiciona amostra com eventos fora de ordem e fusos variados`

#### S.8 Amostra de validação de cenário
- **Arquivos:** `tests/test_samples.py`, `frontend/public/samples/06_cenario_completo.json`, `index.json`.
- **Teste que falha antes:** novo `test_alvos_sugeridos_produzem_a_validacao_esperada[06_cenario_completo]`
  falha porque a amostra não existe; S.3 aponta CS-34, CS-36 e CS-37. O teste envia os eventos com
  `expected_targets_sugeridos` e compara `passed` de cada regra com `esperado.validacao`.
- **Como verificar:** AUTH-001 e AUTH-002 passam (uma delas com IP escrito de outra forma,
  CS-37); AUTH-003 com lista vazia falha mostrando a conta como inesperada (CS-36).
- **Commits:** `test(samples): confere a validação de cenário das amostras` e
  `feat(samples): adiciona amostra de validação de cenário`

#### S.9 Amostras sem alertas e lote vazio
- **Arquivos:** `frontend/public/samples/07_sem_alertas.json`, `08_lote_vazio.json`, `index.json`.
- **Teste que falha antes:** S.3 aponta CS-02 e CS-31 como faltando.
- **Como verificar:** S.2 passa com zero alertas nas duas; o lote vazio tem `"events": []`.
- **Commit:** `feat(samples): adiciona amostras sem alertas e de lote vazio`

#### S.10 Amostra inválida por campos
- **Arquivos:** `tests/test_samples.py`, `frontend/public/samples/09_invalido_campos.json`, `index.json`.
- **Teste que falha antes:** S.2 ainda não trata `esperado.status = 422`; o caso
  `09_invalido_campos` falha. O teste passa a comparar, nas amostras inválidas, os pares
  (`event_id`, `field`) dos problemas devolvidos.
- **Como verificar:** 422 com quatro problemas: campo ausente, IP inválido, data sem fuso e
  status desconhecido, cada um com evento e campo (CS-01).
- **Commits:** `test(samples): confere os problemas das amostras inválidas` e
  `feat(samples): adiciona amostra com eventos inválidos`

#### S.11 Amostra inválida por ID repetido
- **Arquivos:** `frontend/public/samples/10_invalido_id_repetido.json`, `index.json`.
- **Teste que falha antes:** S.3 ainda aponta o ID repetido de CS-01 como faltando (o conjunto
  planejado distingue `CS-01-campos` e `CS-01-id`).
- **Como verificar:** S.2 passa com 422 apontando o segundo evento com o `id` repetido; S.3 passa
  por completo; `python -m pytest` inteiro passa.
- **Commit:** `feat(samples): adiciona amostra com ID repetido`

### Tela (F)

Pré-requisito para os passos manuais: API rodando com `python -m uvicorn backend.main:app`
(porta 8000) e tela com `npm run dev` (porta 5173).

#### F.1 Criar o projeto Vite
- **Arquivos:** `frontend/` gerado com `npm create vite@latest frontend -- --template react-ts`;
  remover o conteúdo de exemplo (logos, contador, CSS de demonstração).
- **Teste que falha antes:** `npm run build` em `frontend/` falha (o projeto não existe).
- **Como verificar:** `npm run build` passa; `npm run dev` abre uma página com o título
  "NightWatch Detection Lab"; `node_modules/` não aparece no `git status`.
- **Commit:** `chore(frontend): cria projeto React + TypeScript com Vite`

#### F.2 Tipos do contrato e das amostras
- **Arquivos:** `frontend/src/api/types.ts` (tipos de `docs/api.md` + `SampleIndexEntry` e
  `SampleFile`), `frontend/src/api/types.check.ts`.
- **Teste que falha antes:** `npm run build` falha: `types.check.ts` importa
  `public/samples/01_conceito.json` e o declara com `satisfies SampleFile`, tipo que ainda não existe.
- **Como verificar:** `npm run build` passa; trocar `"status": "failure"` por outro valor no
  `types.check.ts` faz o build falhar.
- **Commit:** `feat(frontend): adiciona os tipos do contrato da API e das amostras`

#### F.3 Cliente da API
- **Arquivos:** `frontend/src/api/client.ts`, `frontend/.env.example` (`VITE_API_URL=http://localhost:8000`).
- **Teste que falha antes:** `npm run build` falha: `App.tsx` passa a importar `loadSampleIndex`,
  `loadSample` e `analyze`, que ainda não existem.
- **Como verificar:** com a API no ar, a página mostra provisoriamente "10 amostras
  carregadas"; com a API parada, a análise devolve um erro tratado em vez de quebrar a página.
- **Commit:** `feat(frontend): adiciona cliente da API e leitura do catálogo`

#### F.4 Seleção de amostra (jornada 1, passos 1 e 2)
- **Arquivos:** `frontend/src/components/SampleSelector.tsx`, `frontend/src/App.tsx`.
- **Teste que falha antes:** roteiro, passo 1: a instrução para escolher uma amostra e a lista
  ainda não aparecem.
- **Como verificar:** a lista mostra título e descrição das 10 amostras; ao escolher uma,
  aparece a quantidade de eventos.
- **Commit:** `feat(frontend): permite escolher uma amostra do catálogo`

#### F.5 Fluxo de análise e métricas (CS-30)
- **Arquivos:** `frontend/src/App.tsx`, `frontend/src/components/Summary.tsx`.
- **Teste que falha antes:** roteiro, passo 1: o botão de análise ainda não existe.
- **Como verificar:** estados inicial → carregando → resultado; com `01_conceito`, aparecem
  7 eventos, 6 falhas e 1 alerta; o botão fica desabilitado sem amostra escolhida.
- **Commit:** `feat(frontend): executa a análise e mostra as métricas`

#### F.6 Lista de alertas (CS-30 a CS-33)
- **Arquivos:** `frontend/src/components/AlertList.tsx`.
- **Teste que falha antes:** roteiro, passo 1: os alertas ainda não aparecem.
- **Como verificar:** com `01_conceito`, 1 alerta AUTH-001 com IP, motivo e evidências E01, E02,
  E04, E05, E07, e o aviso de "possível"; com `07_sem_alertas`, a mensagem de que não houve alertas.
  Nenhum texto vindo da amostra é inserido como HTML.
- **Commit:** `feat(frontend): mostra os alertas com as evidências`

#### F.7 Painel de erros (jornada 4, CS-01)
- **Arquivos:** `frontend/src/components/ErrorPanel.tsx`, `frontend/src/App.tsx`.
- **Teste que falha antes:** roteiro, passo 4: com `09_invalido_campos`, a página não mostra os problemas.
- **Como verificar:** aparece a mensagem de lote recusado e a lista com evento e campo de cada
  problema, sem métricas nem alertas; com a API parada, aparece uma mensagem de falha de conexão.
- **Commit:** `feat(frontend): mostra os problemas de um lote recusado`

#### F.8 Parâmetros das regras (jornada 2)
- **Arquivos:** `frontend/src/components/RulesForm.tsx`, `frontend/src/App.tsx`.
- **Teste que falha antes:** roteiro, passo 2: não há campos de parâmetro.
- **Como verificar:** os campos começam com os padrões (5/300, 5/600, 08:00–18:00, America/Sao_Paulo);
  limiar da AUTH-001 = 6 faz o alerta da `01_conceito` sumir; limiar = 1 mostra o erro que aponta
  `rules.auth_001.min_failures` no painel da F.7.
- **Commit:** `feat(frontend): permite ajustar os parâmetros das regras`

#### F.9 Alvos esperados (jornada 3, entrada)
- **Arquivos:** `frontend/src/components/ExpectedTargetsForm.tsx`, `frontend/src/App.tsx`.
- **Teste que falha antes:** roteiro, passo 3: não há como informar alvos.
- **Como verificar:** ao escolher `06_cenario_completo`, os campos vêm preenchidos com os alvos
  sugeridos; campo vazio de uma regra não envia alvos para ela; lista vazia é enviada como `[]`.
- **Commit:** `feat(frontend): permite informar os alvos esperados por regra`

#### F.10 Resultado da validação de cenário (CS-34 a CS-36)
- **Arquivos:** `frontend/src/components/ScenarioResult.tsx`.
- **Teste que falha antes:** roteiro, passo 3: o resultado da validação não aparece.
- **Como verificar:** com `06_cenario_completo`, cada regra validada mostra passou/falhou,
  ausentes e inesperados; trocar um IP esperado faz a AUTH-001 falhar com o ausente e o inesperado.
- **Commit:** `feat(frontend): mostra o resultado da validação de cenário`

### Documentação (D)

#### D.1 Atualizar o design
- **Arquivos:** `docs/design.md`.
- **Teste que falha antes:** `grep -n "FileReader" docs/design.md` encontra a leitura de arquivo
  do usuário (histórico: o plano original a excluía; ela foi mantida em 17/12/2026, ver a spec, Jornada 5).
- **Como verificar:** o design descreve o catálogo em `public/samples/`, o formato das amostras
  e a escolha da Variação B, com a Variação A como alternativa considerada.
- **Commit:** `docs(design): troca o upload de arquivo pelo catálogo de amostras`

#### D.2 README da aplicação completa
- **Arquivos:** `README.md`.
- **Teste que falha antes:** seguindo o README atual, não há como abrir a tela.
- **Como verificar:** uma pessoa de fora instala e abre backend e tela em menos de cinco minutos;
  o README tem tutorial, guias, referência e explicação.
- **Commit:** `docs: atualiza o README com a tela e as amostras`

#### D.3 Relatório de revisão
- **Arquivos:** `docs/revisao.md`.
- **Teste que falha antes:** o arquivo não existe.
- **Como verificar:** tem pelo menos três decisões reais da dupla (aceito, corrigido, rejeitado),
  o resultado do roteiro manual da tela e a saída do `python -m pytest`.
- **Commit:** `docs: adiciona o relatório de revisão`

#### D.4 (opcional) Integração contínua
- **Arquivos:** `.github/workflows/ci.yml`, na raiz do repositório da turma.
- **Atenção:** o README da turma pede que cada aluno mexa só na própria pasta. Esta tarefa
  mexe fora da pasta da dupla.
- **Teste que falha antes:** não há verificação automática no GitHub.
- **Como verificar:** o push no branch roda Ruff e pytest e fica verde.
- **Commit:** `ci: roda ruff e pytest a cada push`
