# Decisões e premissas do backend

> Complementa o PRD (`docs/prd.md`) e o design (`docs/design.md`).
> Cada item indica a origem: **PRD**, **Design**, **Premissa provisória**
> (adotada para não bloquear a implementação) ou **Premissa confirmada**
> (a dupla confirmou; ver a seção final).
>
> **Situação em 18/12/2026:** as perguntas em aberto da primeira versão foram
> resolvidas (seção final). Se este documento divergir do código, vale o código e o
> contrato em `docs/api.md`. As correções feitas depois de 10/12 estão marcadas.

## Nomenclatura das regras

A regra de login fora do horário se chama **AUTH-003** em todo o código, nos testes e na
documentação. O guia de backend e o pedido original usavam AUTH-005; o PRD e o design já
usavam AUTH-003, e a troca foi pedida explicitamente.

| Regra | Nome | Módulo |
|---|---|---|
| AUTH-001 | Possible Brute Force | `backend/detection/auth_001.py` |
| AUTH-002 | Success After Failures | `backend/detection/auth_002.py` |
| AUTH-003 | Out-of-Hours Login | `backend/detection/auth_003.py` |

## Entrada e validação

| Decisão | Origem |
|---|---|
| Campos obrigatórios: `id`, `timestamp`, `source_ip`, `username`, `status`. Campos extras são recusados. | PRD + Design |
| **Política de lote: tudo ou nada.** Um único evento inválido ou um `id` repetido rejeita o lote inteiro com HTTP 422, e nenhuma regra é executada. Não existe análise parcial. | PRD (premissa e critério 1.1) |
| A resposta de erro lista todos os problemas de forma encontrados (até 50), com índice, `id` e campo de cada um. | Design |
| IDs repetidos são verificados depois da validação de forma. Se o lote tiver erros de forma **e** IDs repetidos, a primeira resposta mostra só os erros de forma. | Premissa provisória |
| `timestamp`: texto ISO 8601 com data, hora e fuso obrigatório (`Z` ou `±HH:MM`). Números (epoch) e datas sem hora são recusados. | PRD (critério 1.1) |
| `timestamp` entre `0001-01-02T00:00:00Z` e `9999-12-30T23:59:59Z`. Fora disso, a conversão para UTC ou para o fuso da AUTH-003 sairia do calendário do Python e a análise terminaria em HTTP 500; com o limite, o lote é rejeitado com 422, apontando evento e campo. | Correção na revisão (critério 1.1) |
| `source_ip`: IPv4 ou IPv6. IPv4 com zeros à esquerda (`192.0.2.045`) é recusado. | PRD |
| `status`: exatamente `success` ou `failure` (minúsculas). | PRD |
| `id`: texto de 1 a 128 caracteres, sem ser só espaços. `username`: texto de 1 a 256 caracteres, sem ser só espaços. | Premissa provisória |
| `username` diferencia maiúsculas: `Maria` e `maria` são contas diferentes. Não há normalização de caixa. | Premissa confirmada (revisão, A3) |
| Lote vazio (`"events": []`) é válido e devolve métricas zeradas. | PRD (critério 1.2) |
| Limites: até 10.000 eventos (422) e corpo de até 2 MiB (413, verificado antes do parse do JSON). | PRD (critério 1.4) |
| Parâmetros numéricos precisam ser inteiros JSON: `"5"` (texto) e `5.5` são recusados. | Premissa provisória |

## Normalização

| Decisão | Origem |
|---|---|
| Todos os timestamps são convertidos para UTC antes de ordenar e comparar janelas. | PRD + Design |
| Ordenação por `(timestamp UTC, id)`; o desempate compara os `id` como texto (`"E10"` vem antes de `"E2"`). | PRD (critério 1.5) |
| IPs são convertidos para a forma canônica (`2001:0DB8::0001` → `2001:db8::1`), para que grafias diferentes do mesmo endereço sejam agrupadas juntas. | Design |
| O instante UTC basta para a AUTH-003: a hora local é calculada no fuso **da política**, não no offset que veio no log (PRD, critério 4.5). Por isso o offset original não é guardado. | PRD |
| As regras também ordenam a entrada, para funcionar corretamente quando chamadas isoladamente com eventos fora de ordem. | Premissa provisória |

## AUTH-001 — Possible Brute Force

- Só eventos `failure`, agrupados por IP de origem (todas as contas juntas).
- Janela móvel de `window_seconds` (padrão 300), **inclusiva**: 5 falhas com exatamente 300 s
  entre a primeira e a quinta geram alerta; com 301 s, não.
- Implementação: `dict[ip, deque]` com janela deslizante; cada falha entra uma vez e sai no
  máximo uma vez, então a varredura é O(n) depois da ordenação.
- **Um alerta por IP por análise**, no primeiro momento em que o limiar é atingido. As
  evidências são exatamente as falhas da janela que disparou (`min_failures` IDs). Falhas
  posteriores do mesmo IP não geram outro alerta.
- `username` do alerta é `null` (a regra agrupa por IP); as contas visadas aparecem na mensagem.

## AUTH-002 — Success After Failures

Como uma sequência começa, termina e reinicia, por par **(IP de origem, conta)**:

| Situação | Efeito na sequência do par |
|---|---|
| Falha do próprio par | Entra na sequência. |
| Sucesso do próprio par | Avalia a sequência e a **encerra (zera)**, gerando alerta ou não. |
| Falha ou sucesso de **outro IP** ou **outra conta** | Ignorado: não conta, não interrompe e não encerra a sequência. |
| Falha mais antiga que `window_seconds` em relação ao sucesso | Descartada; as demais continuam valendo. |

- Janela: medida da falha mais antiga considerada até o sucesso, **com os dois extremos
  incluídos** (600 s gera alerta; 601 s não).
- Alerta quando restam `min_failures` ou mais falhas. Evidências: **todas** as falhas que
  restaram na janela (podem ser mais que o mínimo) e o sucesso, em ordem cronológica.
- Um par pode gerar vários alertas na mesma análise (um por sequência encerrada com sucesso).
- Um segundo sucesso logo após o alerta não repete o alerta, porque a sequência já foi zerada.

## AUTH-003 — Out-of-Hours Login

- Só eventos `success`.
- Hora local = instante UTC convertido com `zoneinfo` para o fuso `timezone` da política
  (padrão `America/Sao_Paulo`). Horário de verão é tratado pelo próprio `zoneinfo`.
- Permitido quando `start_time <= hora local < end_time`: **início inclusivo, fim exclusivo**.
  Com 08:00–18:00, 08:00:00 não gera alerta e 18:00:00 gera.
- A política vale igualmente para todos os dias da semana.
- **Intervalos que atravessam a meia-noite não são suportados.** `start_time >= end_time`
  (ex.: 22:00–06:00 ou 08:00–08:00) é recusado com erro de validação. Essa é a decisão do
  PRD (premissas e "Fora do escopo"); suportar o caso exigiria trocar a comparação por
  `hora >= início or hora < fim` e é a evolução natural se a dupla mudar de ideia.
- Horários no formato `HH:MM` (00:00 a 23:59), só com dígitos ASCII. O fuso precisa ser um
  nome IANA válido, conferido contra a lista de `zoneinfo.available_timezones()`, e não
  pela simples abertura do arquivo do fuso: no Windows, o sistema de arquivos ignora espaço e
  ponto no fim do nome, e `"America/Sao_Paulo "` era aceito (no Linux, não).
- Um alerta por evento fora do horário.

## Alertas e resposta

| Decisão | Origem |
|---|---|
| Campos do alerta: `rule_id`, `rule_name`, `message`, `source_ip`, `username`, `start_time`, `end_time`, `failure_count`, `evidence_ids`. | Premissa confirmada (PRD, perguntas em aberto) |
| **Sem severidade**: fica assim nesta entrega; incluir exige uma nova especificação. | Premissa confirmada (revisão, A3) |
| **Sem identificador próprio de alerta**: o frontend usa a posição na lista; a ordem é determinística. Incluir exige uma nova especificação. | Premissa confirmada (revisão, A3) |
| Ordem dos alertas: instante da primeira evidência, depois `rule_id`, depois os IDs de evidência. | Design |
| `message` em português, com números e limiares, para explicar por que o alerta existe. Os nomes das regras ficam em inglês, como no PRD. | Premissa provisória |
| Métricas: total de eventos, falhas, sucessos, alertas e alertas por regra (sempre com as três chaves). | PRD (5.1) + Premissa |
| A mensagem geral da resposta explicita que o alerta indica um *possível* comportamento suspeito. | PRD (5.3) |
| A resposta devolve os parâmetros efetivamente usados (`rules`), já com os padrões preenchidos. | Premissa provisória |
| As três regras sempre rodam; não há como desligar uma regra pela API. | Decidida na spec (15/12/2026; revisão, R1) |
| Janelas são configuradas em **segundos** (`window_seconds`), como no PRD e no wireframe, e não em minutos. | PRD |

## Validação de cenário

| Decisão | Origem |
|---|---|
| Alvo da AUTH-001: IP. Alvo da AUTH-002: par IP + conta. | PRD (6.1) |
| **Alvo da AUTH-003: a conta (`username`).** | Premissa confirmada (spec, 15/12/2026; revisão, A3) |
| Ausente ou `null` para uma regra: a regra não é validada. Lista vazia: espera-se nenhum alerta. | PRD (6.2, 6.3) |
| Comparação por igualdade de conjuntos; IPs são comparados na forma canônica. | PRD + Design |
| `validation` é `null` quando nenhuma regra tem alvos esperados. | PRD (6.2) |

## Erros e segurança

| Decisão | Origem |
|---|---|
| Formato único: `{"error": {"code", "message", "details"}}`. | Premissa confirmada (revisão, A3) |
| 400 para JSON malformado ou corpo fora de UTF-8 (`INVALID_JSON`), 413 para corpo acima de 2 MiB, 422 para dados ou parâmetros inválidos, 404/405 para rota ou método errados, 500 para falha inesperada. O caso do corpo fora de UTF-8 foi corrigido na revisão (17/12/2026); antes saía como `HTTP_ERROR`. | Design + Premissa + Correção na revisão |
| Erros 500 não expõem mensagem da exceção, stack trace nem caminhos; o servidor registra o erro com o `request_id`, que também volta no cabeçalho `X-Request-ID`. Esse 500 também sai com os cabeçalhos de CORS (correção da revisão, 17/12/2026; antes o navegador bloqueava a resposta). | Pedido + Design + Correção na revisão |
| Os logs registram método, rota, status, duração, quantidade de eventos e alertas por regra. Nunca registram IP, conta ou o corpo da requisição. | Design |
| CORS restrito às origens configuradas. Padrão: `localhost` e `127.0.0.1` nas portas 5173 (`npm run dev`) e 4173 (`npm run preview`). A porta 4173 foi acrescentada na revisão (17/12/2026). | Design + Correção na revisão |

## Perguntas em aberto: situação em 18/12/2026

As cinco perguntas da primeira versão foram resolvidas:

| # | Pergunta | Resolução | Registro |
|---|---|---|---|
| 1 | Alvo da validação de cenário na AUTH-003 (conta, par IP + conta ou ID do evento) | A conta (`username`) | Spec (15/12/2026); revisão, A3 |
| 2 | O alerta terá severidade e identificador próprio? | Não nesta entrega. Incluir exige uma nova especificação | PRD, perguntas em aberto; revisão, A3 |
| 3 | As regras poderão ser ligadas e desligadas individualmente? | Não. As três sempre rodam | Spec, "Fora do escopo"; revisão, R1 |
| 4 | `username` deve ignorar maiúsculas e minúsculas? | Não. `Maria` e `maria` são contas diferentes | Revisão, A3 |
| 5 | O formato de erro e os nomes de campo do contrato atendem ao frontend? | Sim. Foram conferidos com respostas reais da API contra os validadores do frontend | Revisão, A3; `docs/api.md` |
