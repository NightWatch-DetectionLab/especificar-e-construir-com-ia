# Modelagem de ameaças: NightWatch Detection Lab

Auditoria pós-PR · base: commit `8aedcf6` (branch local `qa/pos-pr`) · 17/12/2026 · insumo do [relatório de auditoria](relatorio-auditoria.md) e da [matriz de achados](matriz-achados.md).

Modelo proporcional a um **laboratório acadêmico local**: dados 100% sintéticos, sem autenticação, sem persistência e sem multiusuário. A ausência dessas capacidades **não** é tratada como falha. O modelo cobre o que existe hoje, conforme o código lido pelo Agente 01 e conferido pelo agente principal.

## 1. Ativos

| Ativo | Por que importa |
| --- | --- |
| Integridade do resultado de detecção (alertas, métricas, evidências) | A UI deve mostrar métricas e evidências da execução que as produziu; um resultado trocado ou inconsistente engana quem analisa. |
| Disponibilidade da API local e da UI | Uso em demonstração e avaliação. |
| Credibilidade do aviso "possível comportamento suspeito" (CS-32) | Alertas não podem ser apresentados como veredito. |
| Privacidade do arquivo que o usuário importar | O produto declara dados sintéticos, mas aceita um JSON próprio do usuário; ele deve permanecer em memória e na máquina. |

## 2. Pontos de entrada

- **Backend:** `POST /api/analyze` (JSON até 2 MiB, até 10.000 eventos, `rules`, `expected_targets`); `GET /api/health`; `/docs` e `/openapi.json` (habilitados); variáveis `NIGHTWATCH_*` e `.env` do diretório de execução.
- **Frontend:** arquivo JSON do usuário (seletor e arrastar-e-soltar); amostras em `public/samples`; campos do formulário de regras; `VITE_API_BASE_URL`; respostas da API.

## 3. Fronteiras de confiança e fluxo de dados

1. **Arquivo do usuário → frontend.** Entra como `unknown`, vira rascunho (`importJsonText`). O frontend verifica forma e limites; a validação semântica é da API.
2. **Frontend → API (HTTP local).** Única fronteira de rede. `credentials: 'omit'`, `cache: 'no-store'`.
3. **API → frontend.** Toda resposta passa por `response-guards.ts` antes de virar estado.
4. **Outra origem de navegador → API (CORS).** Só as origens de `NIGHTWATCH_CORS_ORIGINS`; métodos GET/POST; cabeçalho `Content-Type`.

Fluxo: arquivo → `JSON.parse` → rascunho → `prepareSubmission` (serializa, mede bytes, congela o snapshot) → POST → middleware de tamanho → Pydantic → regras → resposta → guard → `AnalysisResult` (snapshot + resposta, ligados por `executionId`) → UI em texto puro. Tudo em memória; o único Web Storage é `localStorage['nightwatch-theme']`.

## 4. Premissas de segurança

- Execução local, em máquina confiável da pessoa que usa; API ligada a `127.0.0.1`.
- Dados sintéticos; nenhum dado pessoal ou real é esperado.
- Sem autenticação, sessão, banco, fila ou serviços externos.
- Se a API for exposta fora do localhost, o modelo precisa ser refeito (autenticação, TLS, limites por cliente, `/docs` desligado).

## 5. Controles existentes (verificados na auditoria)

| Controle | Evidência |
| --- | --- |
| Limite de 2 MiB aplicado antes do parse; 413 `PAYLOAD_TOO_LARGE`, inclusive com `chunked` sem `Content-Length` | 2.097.152 B passa; 2.097.153 B → 413 (Agente 01) |
| Limite de 10.000 eventos; 10.001 → 422 | idem; frontend usa os mesmos números (`event-limit`, `body-limit`) |
| `extra="forbid"`, inteiros estritos, IDs únicos, datas com fuso e faixa protegida, fuso IANA validado | ~90 requisições hostis sem 500 nem vazamento |
| Erros genéricos sem stack trace; log sem corpo da requisição; `X-Request-ID` | 165 linhas de log inspecionadas, sem conteúdo de eventos |
| CORS restrito; origem não listada recebe 400 sem `allow-origin` | teste `OPTIONS` |
| `text/plain` não é interpretado como JSON | sem vetor de CSRF por requisição simples |
| Renderização só como texto no React; nenhum `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`; `nodeLabel`/`linkLabel` neutros no grafo (canvas) | varredura estática + guards `qa2-static-guards` |
| Testes de XSS existentes (Eventos, Alertas, Painel, Observatório, gráfico temporal); nome de arquivo malicioso não executou nada no navegador | `qa2-utf8-xss.test.tsx`; teste exploratório (Agente 02) |
| Snapshot imutável; resposta ligada ao `executionId`; execução antiga descartada | leitura de `useAnalysis.ts` e do reducer |
| Importação com `__proto__`/`constructor.prototype` sem poluição de protótipo | teste exploratório |
| Sem `console.*`, cookies, IndexedDB, requisição externa; fontes locais; `npm audit` com 0 vulnerabilidades | varredura de `src/` e `dist/`; `npm audit` |

## 6. Superfícies e análise (STRIDE onde se aplica)

| Categoria | Cenário | Situação | Achados |
| --- | --- | --- | --- |
| Spoofing (visual) | Caracteres bidi/invisíveis em `username` ou `id` fazem uma conta parecer outra na tabela | Aceito pela API e exibido sem neutralização; sem XSS | SEC-04 |
| Tampering | Lote alterado entre o rascunho e o envio | Mitigado: snapshot congelado | nenhum |
| Tampering | Resposta incoerente de um servidor trocado ou defeituoso | Guards validam tipos, não a coerência interna | SEC-09 |
| Repudiation | — | Não se aplica (sem usuários nem trilha) | n/a |
| Information disclosure | Logs, erros, storage, rede | Nada encontrado | SEC-11 (histórico do Git) |
| Denial of service | Arquivo com aninhamento extremo trava a importação na UI; API sem rate limit | UI: só afeta a própria sessão; API: limites de corpo e eventos; sem rate limit (aceitável local) | SEC-01, SEC-02 |
| Elevation of privilege | — | Não se aplica (sem papéis) | n/a |
| Cadeia de suprimentos | Dependência vulnerável ou desnecessária | `npm audit` limpo; 1 dependência sem uso; Python sem scanner nem lock das transitivas | SEC-07, limitações |
| Robustez de contrato | Formas de data que o Python aceita e o JS não; mensagens 422/400 | Divergências de baixo impacto | SEC-03, SEC-05, SEC-06 |

## 7. Riscos residuais (aceitos no contexto atual)

- Sem timeout automático no cliente; o cancelamento manual existe (SEC-02).
- Sem Content-Security-Policy e com script de tema inline em `index.html` (SEC-08).
- Sem rate limit e com `/docs` habilitado na API (aceitável em `127.0.0.1`).
- Dependências Python transitivas sem lockfile e sem scanner de CVE executado (limitação desta auditoria).
- Janela de importação assíncrona que termina após o usuário sair da visão (QA-02).

## 8. O que o modelo deliberadamente não inventa

Autenticação, autorização, sessões, persistência, multiusuário, TLS, WAF, telemetria e infraestrutura de produção não existem no escopo do laboratório; a ausência de cada um não foi registrada como vulnerabilidade.
