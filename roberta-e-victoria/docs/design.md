# Design: NightWatch Detection Lab

> Mini design doc feito para ser lido ao lado do PRD (`docs/prd.md`). Os requisitos e os critérios de aceite estão no PRD.

## Contexto e escopo
Este documento descreve como o NightWatch analisa um lote de logs de autenticação com as regras AUTH-001, AUTH-002 e AUTH-003. Toda a análise acontece numa única requisição, sem guardar estado entre análises. São três partes: uma página React que monta a requisição e mostra o resultado, uma API FastAPI que valida e orquestra, e um motor em Python puro que executa as regras.

## Objetivos
- Testar o motor de detecção sem HTTP. Cada regra é uma função pura que recebe eventos já normalizados e devolve alertas.
- Garantir que a mesma entrada sempre produza a mesma saída, na mesma ordem.
- Fazer uma única passada por regra, em O(n), depois de uma ordenação O(n log n). Com isso, um lote de 10.000 eventos é processado em memória sem estruturas auxiliares pesadas.
- Permitir acrescentar uma regra nova criando um módulo e registrando-o no motor, sem alterar a API.

## Não objetivos
- Processamento assíncrono, filas ou streaming de eventos.
- Um sistema genérico de plugins ou uma linguagem declarativa de regras.
- Escalar horizontalmente ou manter cache entre requisições.

## Design

**Fluxo de uma análise.** `POST /api/analyze` → os schemas Pydantic validam a requisição → o normalizador prepara os eventos → o motor executa as regras → o comparador de cenários confere o resultado → a API monta a resposta.

```
backend/
  main.py                      # app FastAPI, CORS e limite de tamanho do corpo
  api/routes.py                # /api/analyze e /api/health
  models/schemas.py            # Pydantic: EventIn, AnalyzeRequest, AnalyzeResponse, ErrorOut
  models/event.py, alert.py    # dataclasses internas (frozen)
  services/normalizer.py       # UTC, ip_address, ordenação por (ts_utc, id)
  services/scenario.py         # comparação de conjuntos, esperado × obtido
  detection/engine.py          # registro {rule_id: função} e orquestração
  detection/auth_001.py, auth_002.py, auth_003.py
frontend/src/                  # página única; amostras em public/samples/*.json
```

**Fronteira entre validação e domínio.** O Pydantic valida a forma da entrada: campos obrigatórios (sem campos extras), `status` como `Literal["success","failure"]`, `timestamp` com fuso, limites dos parâmetros e no máximo 10.000 eventos. Depois disso, um `model_validator` rejeita IDs repetidos. O normalizador converte cada `EventIn` em um `Event(id, ts_utc, ip, username, success)` imutável e devolve a lista ordenada. Daí em diante, as regras só recebem objetos `Event`, sem strings cruas.

**Contrato das regras.** Toda regra segue a mesma assinatura: `detect(events: Sequence[Event], params) -> list[Alert]`. O `Alert` tem `rule_id`, `target` (IP, conta ou par IP + conta) e `evidence_ids` ordenados. Os demais campos do alerta dependem das perguntas em aberto do PRD. O motor só executa as regras do registro e ordena os alertas por (timestamp da primeira evidência, `rule_id`).

**Algoritmos.**
- **AUTH-001:** guarda um `dict[ip, deque]` só com as falhas. A cada nova falha, descarta do início da fila os eventos com `ts - head.ts > W`. Quando a fila chega a `N` e o IP ainda não está no `set` dos IPs que já dispararam, emite o alerta e marca o IP.
- **AUTH-002:** guarda um `dict[(ip, user), deque]` de falhas. Cada falha entra na fila do seu par. Quando chega um sucesso, a regra descarta as falhas com `ts_sucesso - f.ts > W`. Se sobrarem `N` ou mais, emite um alerta com essas falhas e o sucesso. Em seguida, esvazia a fila, com ou sem alerta.
- **AUTH-003:** para cada sucesso, converte o horário com `astimezone(ZoneInfo(tz))` e alerta se a hora local não satisfizer `inicio <= t < fim`. O fuso é validado na entrada com `ZoneInfo`.

**Validação de cenário.** Fica em `scenario.py`, separada das regras. Para cada regra com alvos informados, calcula `ausentes = esperado - obtido` e `inesperados = obtido - esperado`. Antes de comparar, os IPs passam por `ipaddress`, para que grafias diferentes do mesmo IP sejam tratadas como o mesmo alvo.

**Erros.** Erros de validação retornam 422, com uma lista de itens `{indice, id, campo, mensagem}`. Um corpo acima de 2 MB retorna 413 antes do parse. O formato final do erro depende do contrato aberto no PRD.

**Frontend.** A interface é uma máquina de estados explícita: `inicial → carregando → erro | resultado`. O arquivo é lido com `FileReader`, e `JSON.parse` dá um retorno rápido quando o JSON está malformado. Mesmo assim, toda a validação de regras de negócio fica no servidor, que é a fonte da verdade. Os tipos TypeScript espelham os schemas Pydantic. O frontend (Variação B do plano) mantém as cinco amostras em `frontend/public/samples/` e também importa arquivo JSON próprio, só no navegador e em memória (ADR-FE-05). Ao abrir, o Painel executa uma única vez a amostra 04 como demonstração, quando a API responde (ADR-FE-19); a execução manual continua. Decisões da Victória em 17/12/2026, sem aprovação do professor.

## Alternativas consideradas
- **Aplicação única em Python (CLI ou Streamlit).**
  - Prós: menos configuração, um único processo e nenhum contrato HTTP para manter.
  - Contras: não exercita o contrato entre frontend e backend e oferece uma experiência visual mais pobre.
  - Fica como plano B se o prazo apertar, porque o motor isolado pode ser reaproveitado sem mudanças.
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
- Rejeitar o corpo acima de 2 MB antes do parse, com um middleware que checa `Content-Length` e o tamanho lido, e limitar a lista a 10.000 eventos.
- Recusar campos extras.
- Nunca usar `eval` nem desserialização dinâmica.
- Restringir o CORS à origem do frontend.
- No React, mostrar `username` e `id` só como texto, sem `dangerouslySetInnerHTML`, porque são dados vindos do usuário.
- Fixar as versões das dependências e rodar Ruff e pytest no GitHub Actions.

**Privacidade**
- Aceitar apenas dados sintéticos e processar tudo em memória.
- Descartar o lote ao fim da requisição.
- Nenhum log registra o conteúdo dos eventos: nem IP, nem `username`, nem o corpo da requisição.
- As mensagens de erro citam o índice, o `id` e o campo, sem repetir o evento inteiro.

**Observabilidade**
- Gerar um log estruturado por requisição, com `request_id`, quantidade de eventos, alertas por regra, duração em ms e código HTTP.
- Expor `GET /api/health` para a demonstração e para a CI.
- Incluir na própria resposta as métricas da análise (eventos, falhas e alertas), que também servem de diagnóstico.
- Publicar a saída do pytest na CI como evidência para `docs/revisao.md`.