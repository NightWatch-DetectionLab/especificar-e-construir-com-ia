# Observatório (experimental)

## Objetivo e limites

O Observatório mostra as relações entre alertas, eventos de evidência, IPs e contas de **uma execução**. Ele investiga relações e **não confirma invasões**; a detecção continua na API. Não há inferência por similaridade, persistência, nem dados fora do snapshot e da resposta. Nesta etapa existe apenas o modelo de dados, em `frontend/src/features/observatory/` (sem UI).

## Modelo de dados

Função principal: `buildGraph(result, { maxEventNodes = 500 })`, derivada de `AnalysisResult` (snapshot + resposta). `buildGraphFromState` cobre idle, falha e rejeição.

- Nós: `ip:<source_ip>`, `account:<username>`, `alert:<localId>` (de `identifyAlerts`), `event:<id>`. Cada nó traz rótulo (texto puro), contagens reais (`events`, `failures`, `successes`) e `isEvidence`.
- Arestas: `event-ip`, `event-account`, `alert-event` (`evidence_ids`), `alert-ip`, `alert-account` (só com `username` não nulo; AUTH-001 não cria conta). Peso: 1 nas arestas de evento; nas de alerta, o total de evidências do alerta.
- Seleção e filtros puros: `neighborhood` (1 salto), `evidencePath`, `applyFilters` (tipo, regra, só evidências, status).
- Acessibilidade como dados: `LEGEND` e `EDGE_LEGEND` (forma, textura e traço além de cor), `describeGraph` e `DISCLAIMER`.

Invariantes:

1. Alertas sem evento correspondente no snapshot não geram nó fictício. O ID entra em `missingEvidenceIds` e em `missingEvidence`.
2. Evidências nunca são descartadas. Acima de `maxEventNodes`, só eventos não evidenciais são agregados; `truncated: { shownEventNodes, totalEvents }` informa o corte. Contagens de IP e conta sempre cobrem o lote inteiro.
3. Sem alertas, o grafo é vazio, com `empty`: `no-result`, `execution-failed`, `empty-batch` ou `no-alerts`. Ausência de alertas é resultado válido.
4. IDs e ordem são determinísticos (alertas, IPs, contas, eventos na ordem do lote); entradas não são mutadas; custo linear (10.000 eventos em muito menos de 1 s nos testes).
5. IDs de evento duplicados no lote seguem `indexSnapshotEvents` (vale o primeiro).

## Critérios de aceite da visualização

- Teclado: nós focáveis e navegáveis, com seleção e retorno de foco; sem armadilha de foco.
- Leitura alternativa: tabela ou lista equivalente (nós, relações, evidências ausentes), mais `describeGraph` em região acessível.
- Legenda visível com formas e texturas de `LEGEND`; nenhum estado só por cor.
- `prefers-reduced-motion`: simulação estática ou pré-calculada, sem animação contínua.
- Claro e escuro com tokens semânticos; contraste verificado.
- Desempenho: interação fluida com até o teto de nós; aviso visível quando `truncated`.
- Estados vazios explícitos para cada `empty`, incluindo o aviso `DISCLAIMER` sempre visível.
- Métricas e evidências vinculadas à execução (`executionId`) que as produziu.

## Plano de integração (a aprovar)

Dependências propostas, ainda não instaladas: `react-force-graph-2d` (render em canvas do grafo) e `d3-force` (layout de forças, com `d3-force` direto caso o primeiro não o traga). Motivo: grafo interativo sem escrever renderer próprio. Decisão pendente do agente principal e do usuário.

- Onde entra: nova visão "Observatório" dentro da análise concluída, como feature em `features/observatory/components/`, sem alterar o fluxo atual.
- Carregamento sob demanda: `React.lazy` e import dinâmico, para as bibliotecas ficarem fora do bundle inicial.
- Fallback acessível: tabela/lista e `describeGraph`; também usado se o canvas falhar ou houver `prefers-reduced-motion`.
- Sem rede e sem persistência; dados do usuário só como texto no canvas.

## Grafismos oficiais (já existentes, sem cópia nesta etapa)

Base: `NightWatch-Knowledge-Base/03-identidade-visual/assets/universo-visual/`

- `01-constelacoes/correlacao-operacional-claro.svg` e `...-escuro.svg` (relações; candidato principal para fundo e estado vazio)
- `01-constelacoes/constelacao-operacional-claro.svg` e `...-escuro.svg`
- `02-trajetorias/orbitas-operacional-claro.svg` e `...-escuro.svg`

Usar a variante operacional por ser a de uso em produto; copiar apenas após aprovação.

## Riscos

- Muitos IPs e contas distintos ainda geram muitos nós (o teto vale para eventos): considerar teto também para entidades.
- Bundle e desempenho do canvas em dispositivos modestos.
- Leitura como "prova de invasão": mitigar com o `DISCLAIMER` e rótulos de "possível".
- Divergência com a API se o formato dos eventos mudar: o modelo reusa `indexSnapshotEvents`, então acompanha o contrato.
