# Contrato da API — NightWatch Detection Lab

Referência para integrar o frontend sem conhecer o motor de detecção. A documentação
interativa gerada pelo FastAPI fica em `http://localhost:8000/docs` com a API no ar.

- Base URL (desenvolvimento): `http://localhost:8000`
- Formato: JSON UTF-8 (`Content-Type: application/json`)
- Sem autenticação. Use somente dados sintéticos.
- Toda resposta traz o cabeçalho `X-Request-ID`, útil para relatar erros.

| Método | Rota | Finalidade |
|---|---|---|
| `GET` | `/api/health` | Verificar se a API está no ar |
| `POST` | `/api/analyze` | Analisar um lote de eventos de autenticação |

---

## `GET /api/health`

```json
{ "status": "ok", "version": "0.1.0" }
```

---

## `POST /api/analyze`

Valida o lote, normaliza os eventos, executa AUTH-001, AUTH-002 e AUTH-003 e devolve
métricas e alertas. Se `expected_targets` for enviado, também compara o esperado com o obtido.

### Requisição

```json
{
  "events": [
    {
      "id": "E01",
      "timestamp": "2026-12-09T14:00:00Z",
      "source_ip": "192.0.2.45",
      "username": "usuario1",
      "status": "failure"
    }
  ],
  "rules": {
    "auth_001": { "min_failures": 5, "window_seconds": 300 },
    "auth_002": { "min_failures": 5, "window_seconds": 600 },
    "auth_003": { "start_time": "08:00", "end_time": "18:00", "timezone": "America/Sao_Paulo" }
  },
  "expected_targets": {
    "auth_001": ["192.0.2.45"],
    "auth_002": [{ "source_ip": "192.0.2.45", "username": "usuario1" }],
    "auth_003": ["usuario1"]
  }
}
```

Só `events` é obrigatório. `{"events": [...]}` já usa todos os parâmetros padrão.
Campos não listados aqui são recusados (422).

#### `events[]`

| Campo | Tipo | Regras |
|---|---|---|
| `id` | string | Obrigatório, 1–128 caracteres, único no lote |
| `timestamp` | string | ISO 8601 com hora e fuso obrigatórios: `2026-12-09T14:00:00Z` ou `2026-12-09T11:00:00-03:00`. Instante entre `0001-01-02T00:00:00Z` e `9999-12-30T23:59:59Z` |
| `source_ip` | string | IPv4 ou IPv6 válido |
| `username` | string | 1–256 caracteres; diferencia maiúsculas |
| `status` | string | `"success"` ou `"failure"` |

Lista com 0 a 10.000 eventos. Corpo da requisição com no máximo 2 MiB (2.097.152 bytes).

#### `rules` (opcional; cada campo omitido assume o padrão)

| Campo | Tipo | Padrão | Limites |
|---|---|---|---|
| `auth_001.min_failures` | inteiro | 5 | 2–100 |
| `auth_001.window_seconds` | inteiro | 300 | 1–3600 |
| `auth_002.min_failures` | inteiro | 5 | 2–100 |
| `auth_002.window_seconds` | inteiro | 600 | 1–3600 |
| `auth_003.start_time` | string `HH:MM` | `"08:00"` | início **inclusivo**; dígitos 0–9 |
| `auth_003.end_time` | string `HH:MM` | `"18:00"` | fim **exclusivo**; precisa ser maior que o início |
| `auth_003.timezone` | string | `"America/Sao_Paulo"` | nome IANA exato (diferencia maiúsculas, sem espaços) |

Intervalos que atravessam a meia-noite (ex.: `22:00`–`06:00`) não são suportados e retornam 422.

#### `expected_targets` (opcional)

| Campo | Tipo | Alvo comparado |
|---|---|---|
| `auth_001` | `string[]` | IPs que devem gerar alerta |
| `auth_002` | `{source_ip, username}[]` | pares que devem gerar alerta |
| `auth_003` | `string[]` | contas que devem gerar alerta |

Para cada regra: ausente ou `null` = não validar; `[]` = espera-se nenhum alerta.

### Resposta 200

```json
{
  "summary": {
    "total_events": 7,
    "failed_events": 6,
    "successful_events": 1,
    "total_alerts": 1,
    "alerts_by_rule": { "AUTH-001": 1, "AUTH-002": 0, "AUTH-003": 0 }
  },
  "alerts": [
    {
      "rule_id": "AUTH-001",
      "rule_name": "Possible Brute Force",
      "message": "Possível força bruta: 5 falhas de autenticação do IP 192.0.2.45 em 240 s (limiar: 5 falhas em até 300 s). Contas-alvo: usuario1.",
      "source_ip": "192.0.2.45",
      "username": null,
      "start_time": "2026-12-09T14:00:00Z",
      "end_time": "2026-12-09T14:04:00Z",
      "failure_count": 5,
      "evidence_ids": ["E01", "E02", "E04", "E05", "E07"]
    }
  ],
  "message": "1 alerta gerado. Cada alerta indica um possível comportamento suspeito, não uma invasão confirmada; investigue as evidências.",
  "validation": null,
  "rules": {
    "auth_001": { "min_failures": 5, "window_seconds": 300 },
    "auth_002": { "min_failures": 5, "window_seconds": 600 },
    "auth_003": { "start_time": "08:00", "end_time": "18:00", "timezone": "America/Sao_Paulo" }
  }
}
```

| Campo | Descrição |
|---|---|
| `summary` | Métricas do lote. `alerts_by_rule` sempre traz as três regras, inclusive com zero. |
| `alerts` | Lista ordenada pelo instante da primeira evidência, depois por regra. Vazia se nada foi detectado. |
| `message` | Texto pronto para exibir: "Nenhum alerta gerado…" ou "N alerta(s)…" com o aviso de que é um *possível* comportamento suspeito. |
| `validation` | `null` sem `expected_targets`; caso contrário, o resultado descrito abaixo. |
| `rules` | Parâmetros efetivamente usados, já com os padrões preenchidos. |

#### Alerta

| Campo | Tipo | AUTH-001 | AUTH-002 | AUTH-003 |
|---|---|---|---|---|
| `rule_id` | string | `AUTH-001` | `AUTH-002` | `AUTH-003` |
| `rule_name` | string | Possible Brute Force | Success After Failures | Out-of-Hours Login |
| `message` | string | explicação com números e limiar | explicação com números e limiar | data/hora local e política |
| `source_ip` | string | IP agrupado | IP do par | IP do login |
| `username` | string \| null | `null` | conta do par | conta do login |
| `start_time` | string (UTC) | 1ª falha da janela | 1ª falha considerada | instante do login |
| `end_time` | string (UTC) | última falha da janela | instante do sucesso | instante do login |
| `failure_count` | int \| null | falhas na janela | falhas antes do sucesso | `null` |
| `evidence_ids` | string[] | falhas da janela | falhas + sucesso | o login |

Datas de saída sempre em UTC com sufixo `Z`.

#### Validação de cenário (`validation`)

```json
{
  "passed": false,
  "rules": [
    {
      "rule_id": "AUTH-001",
      "passed": true,
      "expected": ["203.0.113.99"],
      "detected": ["203.0.113.99"],
      "missing": [],
      "unexpected": []
    },
    {
      "rule_id": "AUTH-003",
      "passed": false,
      "expected": ["carla"],
      "detected": ["admin"],
      "missing": ["carla"],
      "unexpected": ["admin"]
    }
  ]
}
```

Só aparecem as regras que receberam alvos. Na AUTH-002 os itens das listas são objetos
`{"source_ip", "username"}`; nas demais, strings. `passed` geral é verdadeiro só se todas as
regras validadas passarem.

### Erros

Toda resposta de erro tem o mesmo formato:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Lote rejeitado: 2 problema(s) de validação. Nenhuma regra foi executada.",
    "details": [
      { "index": 2, "event_id": "E03", "field": "source_ip", "message": "Endereço IP inválido: informe um IPv4 ou IPv6 válido." },
      { "index": null, "event_id": null, "field": "rules.auth_001.min_failures", "message": "Deve ser maior ou igual a 2." }
    ]
  }
}
```

| Campo de `details[]` | Significado |
|---|---|
| `index` | Posição do evento no lote (começa em 0); `null` se o problema não é de um evento |
| `event_id` | `id` do evento, quando pôde ser lido |
| `field` | Campo dentro do evento (`source_ip`) ou caminho completo (`rules.auth_003.timezone`, `expected_targets.auth_001[0]`); `null` quando o problema é o corpo inteiro |
| `message` | Mensagem em português, pronta para exibir |

`details` traz no máximo 50 itens; a `message` informa o total.

| HTTP | `code` | Quando |
|---|---|---|
| 400 | `INVALID_JSON` | O corpo não é um JSON válido (sintaxe errada ou texto fora de UTF-8) |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo acima de 2 MiB (verificado antes do parse) |
| 422 | `VALIDATION_ERROR` | Campo ausente, extra ou inválido; IP, timestamp ou status inválido; `id` repetido; mais de 10.000 eventos; parâmetro fora dos limites; corpo sem `events` |
| 404 | `NOT_FOUND` | Rota inexistente |
| 405 | `METHOD_NOT_ALLOWED` | Método errado (ex.: `GET /api/analyze`) |
| 500 | `PROCESSING_ERROR` | Falha inesperada durante a análise de um lote válido |
| 500 | `INTERNAL_ERROR` | Qualquer outra falha inesperada |

Política de lote: **tudo ou nada**. Qualquer erro 4xx significa que nenhuma regra foi
executada e nenhum resultado parcial foi produzido.

---

## Tipos TypeScript equivalentes

Espelho do contrato para o frontend (React + TypeScript).

```ts
export type AuthStatus = "success" | "failure";
export type RuleId = "AUTH-001" | "AUTH-002" | "AUTH-003";

export interface AuthEvent {
  id: string;
  timestamp: string; // ISO 8601 com fuso
  source_ip: string;
  username: string;
  status: AuthStatus;
}

export interface TargetPair { source_ip: string; username: string; }

export interface CountRuleParams { min_failures: number; window_seconds: number; }
export interface HoursRuleParams { start_time: string; end_time: string; timezone: string; }

export interface RulesConfig {
  auth_001: CountRuleParams;
  auth_002: CountRuleParams;
  auth_003: HoursRuleParams;
}

export interface AnalyzeRequest {
  events: AuthEvent[];
  rules?: {
    auth_001?: Partial<CountRuleParams>;
    auth_002?: Partial<CountRuleParams>;
    auth_003?: Partial<HoursRuleParams>;
  };
  expected_targets?: {
    auth_001?: string[] | null;
    auth_002?: TargetPair[] | null;
    auth_003?: string[] | null;
  } | null;
}

export interface Alert {
  rule_id: RuleId;
  rule_name: string;
  message: string;
  source_ip: string;
  username: string | null;
  start_time: string; // UTC, sufixo Z
  end_time: string;
  failure_count: number | null;
  evidence_ids: string[];
}

export interface RuleValidation {
  rule_id: RuleId;
  passed: boolean;
  expected: Array<string | TargetPair>;
  detected: Array<string | TargetPair>;
  missing: Array<string | TargetPair>;
  unexpected: Array<string | TargetPair>;
}

export interface AnalyzeResponse {
  summary: {
    total_events: number;
    failed_events: number;
    successful_events: number;
    total_alerts: number;
    alerts_by_rule: Record<RuleId, number>;
  };
  alerts: Alert[];
  message: string;
  validation: { passed: boolean; rules: RuleValidation[] } | null;
  rules: RulesConfig; // parâmetros efetivos, com os padrões preenchidos
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details: { index: number | null; event_id: string | null; field: string | null; message: string }[];
  };
}
```

## Exemplos completos

Cada arquivo em `examples/requests/` tem a resposta real correspondente em
`examples/responses/` (um teste garante que continuam iguais à saída da API).

| Arquivo | Demonstra | Resultado |
|---|---|---|
| `01_forca_bruta.json` | Amostra E01–E07 do Conceito v0.1 | 1 alerta AUTH-001 |
| `02_sucesso_apos_falhas.json` | Falhas de um par intercaladas com outros pares | 1 alerta AUTH-002 |
| `03_login_fora_do_horario.json` | Limites 08:00/18:00, fusos diferentes, IPv6, falha à noite | 3 alertas AUTH-003 |
| `04_cenario_completo_com_validacao.json` | Parâmetros personalizados + `expected_targets` | 3 alertas; validação falha na AUTH-003 |
| `05_sem_alertas.json` | Lote normal | 0 alertas |
| `06_lote_invalido.json` | Campo ausente, IP, timestamp, status e parâmetro inválidos | HTTP 422 |
| `07_lote_com_1_evento.json` | Menor lote com conteúdo | 200, 0 alertas |
| `08_lote_no_limite_10000_eventos.json` | Exatamente 10.000 eventos (~1,2 MB) | 200, 1 alerta AUTH-001 |
| `09_lote_acima_do_limite_10001_eventos.json` | 10.001 eventos | HTTP 422, nenhuma regra executada |
| `10_corpo_acima_de_2_mb.json` | Corpo com 2 MiB + 1 byte | HTTP 413 |

Os exemplos 08 a 10 são grandes demais para versionar: a requisição é gerada por
`examples/lotes_extremos.py` e só a resposta fica em `examples/responses/`. A API não tem
timeout de processamento; os limites são 10.000 eventos e 2 MiB por requisição. O lote de
10.000 eventos foi analisado em cerca de 0,1 s na máquina de desenvolvimento (0,2 a 0,3 s
contando a requisição inteira), bem longe de qualquer timeout de cliente.

Para enviar um exemplo com a API no ar:

```powershell
# PowerShell
Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/analyze `
  -ContentType "application/json" -InFile examples/requests/01_forca_bruta.json | ConvertTo-Json -Depth 10
```

```bash
# bash / Git Bash
curl -s -X POST http://localhost:8000/api/analyze \
  -H "Content-Type: application/json" --data @examples/requests/01_forca_bruta.json
```
