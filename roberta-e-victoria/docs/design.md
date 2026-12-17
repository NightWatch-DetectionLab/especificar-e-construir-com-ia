# Design: NightWatch Detection Lab

> Mini design doc feito para ser lido ao lado do PRD (`docs/prd.md`). Os requisitos e os critérios de aceite estão no PRD.

## Contexto e escopo
Este documento descreve como o NightWatch analisa um lote de logs de autenticação com as regras AUTH-001, AUTH-002 e AUTH-003. Toda a análise acontece numa única requisição, sem guardar estado entre análises. São três partes: uma interface React que monta a requisição e mostra o resultado, uma API FastAPI que valida e orquestra, e um motor em Python puro que executa as regras.

## Objetivos
- Testar o motor de detecção sem HTTP. Cada regra é uma função pura que recebe eventos já normalizados e devolve alertas.
- Garantir que a mesma entrada sempre produza a mesma saída, na mesma ordem.
- Fazer uma única passada por regra, em O(n), depois de uma ordenação O(n log n). Com isso, um lote de 10.000 eventos é processado em memória sem estruturas auxiliares pesadas.
- Permitir acrescentar uma regra nova criando um módulo e registrando-o no motor. Se a regra tiver parâmetros, eles entram em `DetectionConfig`, e o contrato da requisição ganha o novo campo.

## Não objetivos
- Processamento assíncrono, filas ou streaming de eventos.
- Um sistema genérico de plugins ou uma linguagem declarativa de regras.
- Escalar horizontalmente ou manter cache entre requisições.

## Design

**Fluxo de uma análise.** `POST /api/analyze` → os schemas Pydantic validam a requisição e o serviço confere que os IDs são únicos → o normalizador prepara os eventos → o motor executa as regras → o comparador de cenários confere o resultado → a API monta a resposta.

```
backend/
  main.py                      # app FastAPI: CORS, limite do corpo e log por requisição
  config.py                    # limites do produto (constantes) e variáveis NIGHTWATCH_*
  api/routes.py                # /api/analyze e /api/health
  api/errors.py                # formato único de erro e tratadores de exceção
  api/middleware.py            # limite de 2 MiB, X-Request-ID, log e rede de proteção do erro 500
  models/schemas.py            # Pydantic: EventIn, AnalyzeRequest, AnalyzeResponse, ErrorResponse
  models/rules.py              # parâmetros das regras (DetectionConfig) e seus limites
  models/event.py, alert.py    # dataclasses internas (frozen)
  services/analysis.py         # fluxo completo: IDs únicos → normalização → regras → cenário
  services/validator.py        # IDs únicos e tradução dos erros do Pydantic
  services/normalizer.py       # UTC, IP canônico, ordenação por (timestamp, id)
  services/alert_service.py    # métricas, mensagem e alertas no formato da API
  services/scenario.py         # comparação de conjuntos, esperado × obtido
  detection/engine.py          # registro das regras e orquestração
  detection/auth_001.py, auth_002.py, auth_003.py
frontend/src/                  # interface React (ver "Frontend"); amostras em public/samples/*.json
benchmark/                     # gerador de eventos sintéticos e medição (fora da API)
examples/                      # requisições e respostas de referência
```

**Fronteira entre validação e domínio.** O Pydantic valida a forma da entrada: campos obrigatórios (sem campos extras), `status` como `Literal["success","failure"]`, `timestamp` com fuso, limites dos parâmetros e no máximo 10.000 eventos e tamanho máximo para `id` (128) e `username` (256 caracteres). Depois disso, `ensure_unique_ids` (em `services/validator.py`) rejeita IDs repetidos. O normalizador converte cada `EventIn` em um `Event(id, timestamp, source_ip, username, status)` imutável, com o instante em UTC e o IP na forma canônica (`2001:0DB8::0001` vira `2001:db8::1`), e devolve a lista ordenada por (timestamp, `id`). Daí em diante, as regras só recebem objetos `Event`, sem strings cruas.

**Contrato das regras.** Toda regra segue a mesma assinatura: `detect(events: Sequence[Event], params) -> list[Alert]`, com os parâmetros da própria regra (`BruteForceParams`, `SuccessAfterFailuresParams` ou `OutOfHoursParams`). O `Alert` tem `rule_id`, `rule_name`, `message`, `source_ip`, `username` (nulo na AUTH-001), `start_time`, `end_time`, `failure_count` (nulo na AUTH-003) e `evidence_ids`. Não há severidade nem identificador próprio do alerta. O motor executa as regras do registro (`RULES`) e ordena os alertas por (início da primeira evidência, `rule_id`, `evidence_ids`).

**Algoritmos.**
- **AUTH-001:** guarda um `dict[ip, deque]` só com as falhas. A cada nova falha, descarta do início da fila os eventos com `ts - head.ts > W`. Quando a fila chega a `N` e o IP ainda não está no `set` dos IPs que já dispararam, emite o alerta e marca o IP.
- **AUTH-002:** guarda um `dict[(ip, user), deque]` de falhas. Cada falha entra na fila do seu par. Quando chega um sucesso, a regra descarta as falhas com `ts_sucesso - f.ts > W`. Se sobrarem `N` ou mais, emite um alerta com essas falhas e o sucesso. Em seguida, esvazia a fila, com ou sem alerta.
- **AUTH-003:** para cada sucesso, converte o horário com `astimezone(ZoneInfo(tz))` e alerta se a hora local não satisfizer `inicio <= t < fim`. O fuso é validado na entrada contra a lista de nomes IANA (`available_timezones`).

**Validação de cenário.** Fica em `scenario.py`, separada das regras. Para cada regra com alvos informados, calcula `ausentes = esperado - obtido` e `inesperados = obtido - esperado`. Antes de comparar, os IPs passam por `ipaddress`, para que grafias diferentes do mesmo IP sejam tratadas como o mesmo alvo. Como o normalizador também usa a forma canônica nos eventos, grafias diferentes do mesmo IP somam na mesma regra.

**Erros.** Todo erro usa o mesmo formato, `{"error": {"code", "message", "details"}}`, e cada item de `details` tem `{index, event_id, field, message}`. Códigos: `VALIDATION_ERROR` (422, lote recusado por inteiro, com no máximo 50 problemas por resposta), `INVALID_JSON` (400, JSON malformado ou fora de UTF-8), `PAYLOAD_TOO_LARGE` (413, corpo acima de 2 MiB, recusado antes do parse), `NOT_FOUND` e `METHOD_NOT_ALLOWED` (404 e 405), `PROCESSING_ERROR` (500, falha dentro da análise), `INTERNAL_ERROR` (500, falha fora dela) e `HTTP_ERROR` (demais erros HTTP). O middleware que gera o `X-Request-ID` também converte erros inesperados em 500, para que a resposta passe pelo CORS. O contrato completo está em `docs/api.md`.

**Frontend.** Aplicação React + TypeScript + Vite com seis telas: Painel (métricas, resultado e validação de cenário), Eventos, Alertas, Observatório, Regras de detecção e Amostras e importação. O Observatório (grafo de alertas, eventos, IPs e contas, marcado como experimental em `docs/observatorio.md`) e a tela de Eventos não estão no PRD nem na spec: foram acrescentados na implementação do frontend (`docs/decisoes-frontend.md`). O estado da análise é uma máquina explícita: `idle → ready → running → completed | rejected | failed`, em que `rejected` é o lote recusado pela API e `failed` é falha de comunicação ou erro do servidor. O arquivo importado é lido no navegador, e `JSON.parse` dá um retorno rápido quando o JSON está malformado, junto com a conferência dos limites de 10.000 eventos e 2 MiB. A interface também repete as faixas dos parâmetros das regras para avisar antes de enviar, mas a validação das regras de negócio continua no servidor, que é a fonte da verdade. Os tipos TypeScript espelham os schemas Pydantic, e cada resposta passa por guardas de tipo (`services/api/response-guards.ts`) antes de ser usada. O frontend (Variação B do plano) mantém as cinco amostras em `frontend/public/samples/` e também importa arquivo JSON próprio, só no navegador e em memória (ADR-FE-05). Ao abrir, o Painel executa uma única vez a amostra 04 como demonstração, quando a API responde (ADR-FE-19); a execução manual continua. Decisões de 17/12/2026.

## Alternativas consideradas
- **Aplicação única em Python (CLI ou Streamlit).**
  - Prós: menos configuração, um único processo e nenhum contrato HTTP para manter.
  - Contras: não exercita o contrato entre frontend e backend e oferece uma experiência visual mais pobre.
  - O motor isolado poderia ser reaproveitado sem mudanças.
- **Upload `multipart/form-data` do arquivo em vez de corpo JSON.**
  - Prós: o limite de tamanho é natural e o arquivo segue o fluxo padrão de upload.
  - Contras: os parâmetros e os alvos esperados teriam de ir em campos separados, e a validação dividida em duas etapas complica os testes com HTTPX.
  - Escolhemos o corpo JSON único.
- **Regras declarativas (YAML com campos `group_by`, `window` e `threshold`).**
  - Prós: regras novas sem escrever código.
  - Contras: exige um interpretador, a AUTH-002 (sequência que se zera) e a AUTH-003 (fuso) não se encaixam num esquema comum, e os testes ficam indiretos.
  - Descartada: um editor genérico de regras está fora do escopo.
- **Detecção no navegador (TypeScript).**
  - Prós: dispensa o backend e funciona offline.
  - Contras: perde o pytest como evidência de entrega e mistura a regra de negócio com a interface.

## Preocupações transversais

**Segurança**
- Rejeitar o corpo acima de 2 MiB antes do parse, com um middleware que checa `Content-Length` e o tamanho lido, e limitar a lista a 10.000 eventos.
- Recusar campos extras.
- Nunca usar `eval` nem desserialização dinâmica.
- Restringir o CORS às origens do frontend (porta 5173 do `npm run dev` e 4173 do `npm run preview`, configuráveis em `NIGHTWATCH_CORS_ORIGINS`).
- No React, mostrar `username` e `id` só como texto, sem `dangerouslySetInnerHTML`, porque são dados vindos do usuário.
- Fixar as versões das dependências e rodar Ruff e pytest localmente. A integração contínua (GitHub Actions) não foi feita.

**Privacidade**
- Aceitar apenas dados sintéticos e processar tudo em memória.
- Descartar o lote ao fim da requisição.
- Nenhum log registra o conteúdo dos eventos: nem IP, nem `username`, nem o corpo da requisição.
- As mensagens de erro citam o índice, o `id` e o campo, sem repetir o evento inteiro.

**Observabilidade**
- Gerar logs estruturados: um por requisição (`request_id`, método, rota, código HTTP e duração em ms) e um por análise concluída (`request_id`, quantidade de eventos, alertas por regra e duração em ms).
- Expor `GET /api/health`, que a interface consulta para saber se a API está no ar.
- Incluir na própria resposta as métricas da análise (eventos, falhas e alertas), que também servem de diagnóstico.
- Registrar a saída do pytest em `docs/revisao.md` como evidência.