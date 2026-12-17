# Observatório (experimental)

## Objetivo e limites

O Observatório mostra as relações entre alertas, eventos de evidência, IPs e contas de **uma execução**. Ele investiga relações e **não confirma invasões**; a detecção continua na API. Não há inferência por similaridade, persistência, nem dados fora do snapshot e da resposta. O modelo de dados e a visão ficam em `frontend/src/features/observatory/`. A visão (`ObservatoryView`) é apresentacional e controlada por props; a página e o menu a ligam (`OBSERVATORY_OPERATIONAL`).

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

## Visão (Onda 4)

Entrada: `ObservatoryView({ state, selectedAlertId?, onSelectAlert?, onShowEvents?, onOpenAlert? })`. Sem callbacks, os botões correspondentes não aparecem. `selectedAlertId` é o `localId` do alerta em investigação (de `identifyAlerts`); escolher um alerta no grafo chama `onSelectAlert`. "Ver eventos relacionados" emite `EvidenceSelection` (`alertLocalId` e `evidence_ids` da API) e "Abrir em Alertas" emite o `localId`.

- Dados: só `buildGraph` (snapshot e resposta). Nenhum dispositivo, aplicativo, geolocalização ou fonte de autenticação é inventado.
- Biblioteca: `react-force-graph-2d` (canvas), carregada com `React.lazy` e import dinâmico (`graph-canvas.tsx` importa `graph-canvas-inner.tsx` sob demanda), fora do bundle inicial. Um error boundary local trata falha de import ou de renderização: mostra um painel de erro com "Tentar novamente" (novo `lazy`, novo import) e mantém a leitura alternativa.
- Canvas: `aria-hidden`, azul-noite nos dois temas, com instrumentação (retícula fina, anéis, eixos com ticks e órbitas inclinadas). Nós simples (losango = alerta, círculo = IP, quadrado = conta, triângulo = evento; geometria única em `node-glyph.ts`, a mesma do `ShapeIcon` do DOM), relações finas com o traço de `EDGE_LEGEND`, **uma** estrela oficial pêssego por evento citado como evidência (o pêssego é exclusivo da estrela), rótulos por zoom, seleção e hover com anti-colisão. A seleção usa anéis orbitais lavanda e as conexões reais acendem; os demais esmaecem.
- Seleção e destaque: clique ou toque no nó ou na lista; clique no fundo limpa a seleção; destaque por `evidencePath` (padrão) ou `neighborhood`. Barra de ferramentas no canvas (aproximar, afastar, ajustar à tela, centralizar seleção).
- Filtros (`applyFilters`): tipos de entidade, regra, resultado do evento e "somente evidências".
- Painel de detalhes: alerta (regra, mensagem, IP, conta, horários UTC, evidências declaradas e ausentes), evento (horário, IP, conta, resultado), IP e conta (contagens reais), e lista de relações navegável. Navegar por uma relação leva o foco ao título do painel (o botão clicado deixa de existir); seleções pela lista e pelo canvas não movem o foco.
- Leitura alternativa: `describeGraph` (sem o aviso repetido), tabela de relações por tipo, lista de nós por tipo com um único ponto de tabulação (setas, Home, End; Enter ou Espaço selecionam; Tab sai) e evidências ausentes.
- **Layout e câmera:** as posições são calculadas de antemão por `layout.ts` (determinístico, sem física nem aleatoriedade): componentes conectados viram constelações (alerta ao centro, evidências em anel, IP e conta em órbita), entidades compartilhadas são um nó único, e as constelações são empacotadas sem sobreposição. Posições estáveis em filtros, tema, seleção e rota. O enquadramento só ocorre com o quadro medido e o layout pronto. **Não há arraste de nós**: o arraste do fundo move a câmera, a roda/pinça dá zoom, e o pan fica limitado ao entorno da carta.
- **Motion** (`canvas-motion.ts`; posições nunca se movem; só opacidade, escala sutil, espessura e rotação dos anéis): revelação por constelação (560 ms + escalonamento, curva `.2,0,0,1`) após o enquadramento; hover 140 ms; esmaecer não relacionados 280 ms; conexões reais acendem em até 400 ms; anéis de seleção entram em 240 ms e giram devagar (24 s e 36 s, sentidos opostos) enquanto há seleção; câmera 350 ms. O laço de animação roda só enquanto algo anima. Com `prefers-reduced-motion`: nenhum quadro agendado, estado final imediato, anéis estáticos, câmera sem transição.
- **Fundo definitivo (híbrido estelar + atmosférico):** campo azul-noite nos dois temas, retícula fina e instrumentação orbital no canvas de dados (em coordenadas de mundo) e, atrás dele, uma **camada atmosférica independente** (`atmosphere*.ts`): iluminação difusa azul e violeta, vinheta e duas camadas de estrelas neutras (150 distantes e 84 próximas, posições determinísticas, nunca pêssego). Movimento ambiente muito lento (cerca de 1 e 2,3 px/s) e parallax sutil na câmera (0,04 e 0,10). O laço roda fora do React (sem estado por quadro), a ≤ 30 fps na deriva e ≤ 60 com a câmera; suspende com a aba oculta e ao desmontar; com `prefers-reduced-motion` ou com o botão "Movimento do fundo" desligado o fundo fica estático (um quadro). Camada decorativa: `aria-hidden`, sem interação. Mostrar mais ou filtros não recalculam a atmosfera.
- **Refinamentos finais:** nós com tamanho mínimo em pixels de tela por tipo (alerta 6,5; IP 5; conta 4,5; evento 3,8, com teto), textura só com raio de tela suficiente; cores dos ícones dos filtros, lista e detalhes iguais à legenda e ao canvas (glifo sobre ladrilho `--obs-bg`); legenda em uma linha; execução só em texto para leitores de tela; layout ligeiramente mais orgânico (variação determinística por hash e espiral áurea entre constelações); relações entre agrupamentos atenuadas fora do destaque; nós que entram por filtros ou "Mostrar mais" aparecem com fade de 280 ms; órbita de seleção a ≤ 30 fps, desligável.
- Estados vazios por `empty` com textos distintos (e "Análise em andamento"), o ornamento de órbitas já oficial (`orbitas-operacional-escuro.svg`, decorativo) e o `DISCLAIMER` sempre visível, também com grafo.

### Teto de entidades

`buildGraph` limita só eventos (`DEFAULT_MAX_EVENT_NODES`, 500). Para IPs e contas há `limitEntities` (`limit-entities.ts`, funções puras sobre o grafo pronto, sem alterar `buildGraph`):

- Teto padrão de 150 por tipo (`DEFAULT_ENTITY_LIMIT`).
- IPs e contas ligados a alerta ou evidência (`isEvidence`) nunca são retirados, mesmo acima do teto. As demais entram por número de eventos (decrescente; empate pela ordem do lote).
- Eventos não evidenciais que ficam sem IP e sem conta visíveis saem junto. Evidências permanecem sempre.
- Não há nó agregado "+N outros": a tela informa "Exibindo N de M IPs" (ou contas) e oferece "Mostrar mais" (+150 por clique) até exibir tudo. O aviso de eventos ("Exibindo N de M eventos; evidências sempre incluídas") vem do corte de `buildGraph` e do teto de entidades.
- As contagens dos nós exibidos continuam cobrindo o lote inteiro.
- A lista da leitura alternativa mostra 50 itens por tipo de cada vez ("Mostrar mais"); o item selecionado sempre aparece.

## Grafismos oficiais

Base: `NightWatch-Knowledge-Base/03-identidade-visual/assets/universo-visual/`

- `01-constelacoes/correlacao-operacional-claro.svg` e `...-escuro.svg` (relações; candidato principal para fundo e estado vazio)
- `01-constelacoes/constelacao-operacional-claro.svg` e `...-escuro.svg`
- `02-trajetorias/orbitas-operacional-claro.svg` e `...-escuro.svg`

Em uso: `orbitas-operacional-escuro.svg` (já versionado), só como ornamento do estado vazio. A arte `correlacao-operacional-*` foi avaliada e descartada: traz rótulos de linhas (`auth`, `vpn`, `idp`, `endpoint`) que sugerem fontes de autenticação inexistentes no contrato da API.

## Riscos

- Muitos IPs e contas distintos: coberto pelo teto de entidades (150 por tipo, evidências sempre incluídas). Se houver mais de 150 entidades ligadas a evidências, todas aparecem e o desempenho depende do tamanho do lote.
- Bundle e desempenho do canvas em dispositivos modestos.
- Leitura como "prova de invasão": mitigar com o `DISCLAIMER` e rótulos de "possível".
- Divergência com a API se o formato dos eventos mudar: o modelo reusa `indexSnapshotEvents`, então acompanha o contrato.

## Melhorias futuras
Posicionamento incremental em "Mostrar mais" (hoje o layout do universo é recalculado e a carta recentralizada; filtros já preservam as posições); desempenho do desenho acima de ~4 mil nós (relações em lote, orçamento de rótulos, nível de detalhe); cálculo do layout em Web Worker para lotes enormes. Medições de produção e o problema de escala do layout (corrigido) estão no relatório, seção 16.
