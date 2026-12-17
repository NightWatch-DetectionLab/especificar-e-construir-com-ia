# Revisão — NightWatch Detection Lab

> **RASCUNHO. Não assinado.** Este texto reorganiza, nas quatro seções pedidas no feedback do laboratório, o que **já está documentado** no repositório (relatórios, decisões e histórico do Git). Foi montado por um agente de apoio, não por Victória nem por Roberta. Antes da entrega, as duas precisam **ler, corrigir e assinar** cada item.
>
> Regras deste rascunho:
> - Cada item cita a **fonte**. Nada foi acrescentado além do que a fonte diz.
> - Onde a fonte não diz **quem** discordou ou corrigiu (agente, Victória ou Roberta), está escrito "Confirmar". Não assuma que foi a dupla.
> - O enunciado pede pelo menos **três decisões em que a dupla discordou do agente ou corrigiu algo**. Os itens abaixo são candidatos; só valem como tal se a dupla confirmar que foi assim.
> - Ordem de leitura sugerida para a apresentação (item 4 do roteiro do professor): ver "Candidatos para a apresentação" no fim.

## Rejeitado

| # | O que foi proposto | O que foi decidido e por quê | Fonte | Confirmar |
|---|---|---|---|---|
| R1 | Ligar e desligar regras individualmente (pergunta em aberto do PRD) | Não adotado: as três regras rodam sempre; o contrato rejeita campos extras e as requisições do frontend omitem `enabled`. Está em "Fora do escopo" da spec | [`decisoes-backend.md`](decisoes-backend.md) (Alertas e resposta; pergunta 3), [ADR-FE-14](decisoes-frontend.md), [`spec.md`](spec.md) | Quem propôs e quem decidiu |
| R2 | Grafismo de correlação do acervo visual para o estado vazio do Observatório | Descartado: traz rótulos `auth/vpn/idp/endpoint` que sugerem fontes inexistentes no contrato; usa-se as órbitas oficiais | [`relatorio-frontend.md`](relatorio-frontend.md) 13.3 | Quem decidiu |
| R3 | Tooltips HTML da biblioteca do grafo | Desligados por risco de XSS; o canvas desenha só com `fillText`. Teste de XSS em `frontend/tests/qa2-utf8-xss.test.tsx` | `relatorio-frontend.md` 13.3; [ADR-FE-12](decisoes-frontend.md) | Quem decidiu |
| R4 | Severidade formal para os alertas | Não adotada: sem semântica acordada ela seria arbitrária; a interface mostra regra, explicação e evidências | [ADR-FE-15](decisoes-frontend.md); `decisoes-backend.md` (pergunta 2) | Decisão ainda pendente de alinhamento |
| R5 | Aviso "alerta é possibilidade" em todas as telas e no cabeçalho global | Na sprint de integração não foi adotado, por escopo (Painel, Alertas e Observatório). **Superado**: ver C12 (o aviso passou a ficar no App Shell, nas seis visões) | [ADR-FE-20](decisoes-frontend.md) | Se o texto atual basta frente à constituição |
| R6 | Mover `evidence`, `state`, `submission` e `failure-panel` para `lib/` ou `components/shared` | Adiado: risco sem ganho funcional; as dependências ficam travadas por `frontend/tests/qa2-static-guards.test.ts` | [ADR-FE-18](decisoes-frontend.md) | Quem decidiu |

## Corrigido

| # | Problema | Correção e teste | Fonte e commit | Confirmar |
|---|---|---|---|---|
| C1 | Nenhum teste da AUTH-001 falhava ao remover o limite de "um alerta por IP" (faltava segunda rajada completa) | Novo teste `test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta` | [`relatorio-backend.md`](relatorio-backend.md) "Correções feitas" 1; `230e5de` | Se a falha foi achada por verificação com defeitos introduzidos feita pela dupla ou pelo agente |
| C2 | HTTP 500 com timestamp nos limites do calendário (`0001-01-01T00:00:00+01:00`, `9999-12-31T23:00:00Z`) | Intervalo aceito restrito; o lote vira 422 com evento e campo. Teste escrito antes da correção, segundo o relatório. Arquivo `backend/models/schemas.py` | `relatorio-backend.md` "Revisão de 10/12/2026", defeito 1; `3e37ffa` (código atual; o histórico não separa o teste que falhava da correção) | Quem achou |
| C3 | Fuso inválido (`"America/Sao_Paulo "`) aceito no Windows | Nome comparado com `zoneinfo.available_timezones()`. Arquivo `backend/models/rules.py` | mesma seção, defeito 2; `3e37ffa` | Quem achou |
| C4 | `\d` aceitava dígitos de outros alfabetos em `HH:MM` | Expressão trocada por `[0-9]` | mesma seção, defeito 3; `3e37ffa` | Quem achou |
| C5 | Lacunas de cobertura: regra "nenhuma regra é executada" só testada pela mensagem; limites exatos de 10.000 eventos e 2 MB; limites de `min_failures` e janela | Testes acrescentados (espião no motor, valores-limite). "Nenhum teste existente foi removido ou afrouxado" | mesma seção, "Testes acrescentados" | Quem achou |
| C6 | Cliente HTTP dos testes marcado como obsoleto pelo Starlette | Dependência de desenvolvimento trocada para `httpx2` | `relatorio-backend.md` "Correções feitas" 2; `b19fc6f` | |
| C7 | Regra de login fora do horário chamada AUTH-005 no guia de backend | Padronizada como AUTH-003, como já estava no PRD e no design | [`decisoes-backend.md`](decisoes-backend.md) "Nomenclatura" (a troca "foi pedida explicitamente") | Quem pediu |
| C8 | Aviso "possível comportamento suspeito, não uma invasão confirmada" (CS-32) ausente no Painel e em Alertas, achado na verificação de conformidade da sprint de integração (primeira correção; ampliada em C12) | Componente `AlertDisclaimer` e teste `frontend/tests/alert-disclaimer.test.tsx` | `relatorio-frontend.md` 17.3 (achado C); [ADR-FE-20](decisoes-frontend.md); `15661bc` | Registrado como "decisão técnica do orquestrador, a revisar pelas autoras" |
| C9 | Tooltips da sidebar recolhida cortados (BUG-001) | Posicionamento por portal | `3a9d1dc` | |
| C10 | Títulos das visões fora de hierarquia (`h2`/`h3` sob o `h1` do cabeçalho); drawer que reabria ao sair do modo móvel; teste do SVG das órbitas dependia da Knowledge Base | Corrigidos, com testes (hierarquia: `a2c55b9` dá timeout ao teste das seis visões) | `relatorio-frontend.md` 5 e 13.2 | |
| C11 | README e `frontend/README.md` defasados e menção a `.env.example` que não existe no backend | Reescritos; texto original do backend preservado | `relatorio-frontend.md` 17.3; `322cded` | |
| C12 | O aviso CS-32 estava só no Observatório, no Painel (com alertas) e em Alertas; a constituição diz "toda tela e mensagem" | O aviso virou **um único componente no App Shell** (`alert-disclaimer.tsx` em `app-shell.tsx`, fim de `main`), nas seis visões; os avisos inline do Painel e de Alertas foram removidos; o do Observatório permanece. Texto: "Alertas indicam possíveis atividades suspeitas e não confirmam, isoladamente, um incidente de segurança." Teste: `frontend/tests/alert-disclaimer.test.tsx`. Verificado no Edge real (uma nota dentro de `main` nas 6 visões, 2 temas, 1440 e 375 px) | Commits `15661bc` e `dc140b2`; [ADR-FE-20](decisoes-frontend.md); [`relatorio-frontend.md`](relatorio-frontend.md) seção 18 | Decisão de escopo: confirmar com a dupla |
| C13 | IPv6 em grafias diferentes: a API canonicaliza os IPs dos alertas, mas as evidências citam os eventos com a grafia original; o frontend tratava IP como texto e podia duplicar nós no Observatório e inflar "IPs distintos" (33 de 120 alertas do lote seed 2026 com 10.000 eventos). **O agente (Claude Code) recomendou na sprint anterior aceitar e documentar a limitação; Victória decidiu corrigir no frontend** (instrução registrada no prompt da sprint de 17/12) | Identidade canônica de IP **só para comparar, agrupar e chavear** (`frontend/src/lib/ip.ts`, `canonicalIp`/`sameIp`, igual a `ipaddress` do Python em 3.052 casos); valor original do evento, payload e snapshot intactos; inválidos não convertidos. Testes: `frontend/tests/ip-canonical.test.ts`, `ip-identity-features.test.ts`. No Edge real, contra lotes do gerador, "IPs distintos" passou a contar endereços reais (81/828/926, e não 90/1.057/1.169 por grafia). Limitação restante: a forma do IPv4-mapeado (`::ffff:1.2.3.4`) segue o Python 3.13; em 3.11/3.12 a API devolveria `::ffff:102:304` (afeta só o rótulo exibido) | Commit `c71d804`; [ADR-FE-21](decisoes-frontend.md); `relatorio-frontend.md` seções 17.3 e 18 | Confirmar a decisão com a dupla |

## Aceito com ressalva

| # | O que foi aceito | Ressalva | Fonte | Confirmar |
|---|---|---|---|---|
| A1 | Execução automática da amostra 04 ao abrir o Painel (ADR-FE-19) | `padroes.md` 1.3 item 1 e INV-13 dizem "sob demanda". Aprovada como decisão de produto; reversível removendo `autoStartDemo` em `frontend/src/app/App.tsx`. Teste: `demo-start.test.tsx` | ADR-FE-19; `relatorio-frontend.md` 17.4 | Decisão humana pendente |
| A2 | Importar arquivo JSON próprio (ADR-FE-05; PRD) | `spec.md` ("Fora do escopo") e `padroes.md` 1.3 item 11 a excluem. Mantida | ADR-FE-05; [`conformidade-academica.md`](conformidade-academica.md) | Decisão humana pendente |
| A3 | Alvo da AUTH-003 na validação de cenário = a conta (`username`); sem severidade e sem ID de alerta; `username` sensível a maiúsculas; formato de erro único | Cinco premissas provisórias que "a dupla precisa confirmar" | `decisoes-backend.md` (Perguntas em aberto) | Confirmar cada uma |
| A5 | Observatório com muitos nós | Cai para cerca de 8 fps com ~11 mil nós (teto de 150 IPs e 150 contas por tipo e botão "Mostrar mais") | `relatorio-frontend.md` 13.3 e 17.5 | |
| A6 | Limite de 2 MB (mensagem da API) e 2 MiB (interface) | Unidade inconsistente; cosmético | `conformidade-academica.md`, "Contradições" 5 | |
| A7 | `tech-value.tsx` editado fora da lista de posse do agente de design | Alteração aditiva, "Revisar" | `relatorio-frontend.md` 5 | Revisão humana |
| A8 | Gerador de eventos | Sem modo "sem alertas" ou "uma regra", sem `expected_targets`, sem interface | [`gerador-e-amostras.md`](gerador-e-amostras.md) | |
| A9 | Amostra do gerador fora do catálogo da interface | Um 6º botão alteraria o seletor; opcional | ADR "Decisões pendentes" | |

## Evidência

Saída real, sem edição, gerada em 17/12/2026 no **clone limpo** do commit `607f8b0` (Windows 11, Python 3.13.17, Node 24.19.0, npm 11.17.0), com os comandos `python -m pytest -q` (raiz, venv ativa) e `npm test` (em `frontend/`).

`python -m pytest -q`:

```text
........................................................................ [ 34%]
........................................................................ [ 69%]
................................................................         [100%]
208 passed in 5.07s
```

`npm test` (apenas o resumo final, das linhas "Test Files" a "Duration"). **Foram omitidas deste bloco as 73 linhas de aviso do jsdom em stderr** ("Not implemented: HTMLCanvasElement's getContext() method"), que não são falhas; o arquivo completo com a saída inteira foi gerado em 17/12/2026 no clone limpo (`npm-test-completo.txt`, na pasta de evidências da sprint, fora do repositório):

```text
 Test Files  67 passed (67)
      Tests  1114 passed (1114)
   Start at  01:00:14
   Duration  34.90s (transform 19.73s, setup 32.62s, import 58.50s, tests 186.86s, environment 166.70s)
```

Registros anteriores, **de execuções de agentes e que não substituem a saída acima**: lint, typecheck, build e `format:check` também passaram no clone limpo (ver [`conformidade-academica.md`](conformidade-academica.md) e [`relatorio-frontend.md`](relatorio-frontend.md) seção 18). Nenhuma delas é validação humana.

## Candidatos para a apresentação (item 4: "uma decisão em que a dupla discordou do agente")

Só use um destes se Victória e Roberta confirmarem que foi uma discordância real e souberem explicá-la:

1. **C2** (HTTP 500 em timestamps extremos): um defeito de robustez que a revisão achou e um teste passou a cobrir.
2. **C13 (IPv6)**: o agente recomendou aceitar a limitação e a decisão da Victória foi corrigir; confirme que a lembrança bate com o registro.
3. **R2 ou R3** (grafismo descartado e tooltips desligados): recusa de um insumo ou de um recurso por risco (contrato inexistente, XSS).
4. **A1 ou A2**: aceitar com ressalva algo que os documentos da própria dupla contradizem; boa para o item 5 ("o que fariam diferente").

## Assinaturas

- [ ] Revisado e corrigido por Victória: data ______
- [ ] Revisado e corrigido por Roberta: data ______
