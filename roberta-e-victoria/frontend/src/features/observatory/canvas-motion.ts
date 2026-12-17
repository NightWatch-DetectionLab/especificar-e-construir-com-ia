import type { Highlight } from './graph-data'

/*
  Motion Design do canvas do Observatório. Módulo puro e testável: curvas de
  easing, interpolação de valores por nó e por aresta, relógio injetável e um
  laço de animação (rAF) próprio, ligado só enquanto há algo animando.

  REGRA DE OURO: posições nunca se movem. Só variam opacidade, escala sutil,
  espessura e a rotação dos anéis de seleção. Sem flutuação, sem física
  contínua, sem aleatoriedade; tudo é função do tempo decorrido.

  O que anima, e o que não anima (durações em `MOTION`)
  - Revelação (≈ 560 ms por constelação + escalonamento de até 260 ms, total
    ≈ 820 ms): fade-in e escala de 0,85 a 1, por constelação na ordem estável do
    layout (do centro para fora). Começa depois do enquadramento da câmera
    (enquadrar, depois revelar); antes disso nada é desenhado, então nunca se vê
    um nó fora de lugar. Curva `cubic-bezier(.2,0,0,1)` (a do DS).
  - Entrada de nós novos (≈ 280 ms, mesma curva): nós que ficam visíveis depois
    da revelação inicial (filtros, "Mostrar mais") entram com fade e escala
    curtos; os que já estavam visíveis não animam e não se movem. Sem animação
    (movimento reduzido), entram de uma vez.
  - Hover (140 ms, ease-out): anel fino e escala de até 1,12 do nó.
  - Seleção: anéis orbitais giram devagar (24 s e 36 s por volta, em sentidos
    opostos) enquanto houver seleção; entram em 240 ms e saem em 200 ms. A órbita
    é condicionada ao desempenho: o ângulo é função do tempo (nunca do número de
    quadros); enquanto só ela anima, a repintura é pedida a no máximo 30 por
    segundo (`onOrbitFrame`, com o `autoPauseRedraw` da biblioteca ligado); a
    rotação pausa com a aba oculta (o tempo oculto não conta) e fica parada
    quando o movimento de fundo está desligado (`setOrbit(false)`) ou com
    movimento reduzido; os anéis continuam desenhados, estáticos. Os não
    relacionados esmaecem em 280 ms; ao limpar a seleção voltam em 320 ms.
    As conexões reais relacionadas "acendem" (opacidade e espessura) em 240 ms,
    escalonadas por distância ao nó selecionado (até ≈ 400 ms no total).
  - Câmera (já existente): transições de 350 ms com ease-out quadrático da
    biblioteca; duração 0 com movimento reduzido.
  - NÃO animam: fundos (retícula, estrelas, atmosfera), posições, contagem de
    números, tema.

  Movimento reduzido (`animate = false`): nenhum rAF é pedido; todo valor vai
  imediatamente ao estado final (revelação completa, esmaecimento e destaque
  aplicados de uma vez, anéis de seleção estáticos).

  Repintura: a biblioteca de grafos (autoPauseRedraw) só repinta sob
  interação. Enquanto há interpolações em curso, o laço avisa por
  `onActiveChange(true)` e quem usa desliga o `autoPauseRedraw` (a biblioteca
  passa a repintar a cada quadro); quando elas terminam, avisa
  `onActiveChange(false)` e, se ainda houver só a órbita da seleção, pede cada
  quadro por `onOrbitFrame` (≤ 30 por segundo). Quando tudo se estabiliza, o
  laço dá um último quadro (para o valor final ser pintado) e para: o canvas
  volta a repintar só sob interação. Estável = nenhuma interpolação pendente e
  nenhuma órbita girando.
*/

export const MOTION = {
  revealMs: 560,
  revealSpreadMs: 260,
  revealScaleFrom: 0.85,
  hoverMs: 140,
  hoverScale: 0.12,
  focusInMs: 280,
  focusOutMs: 320,
  /** Entrada de nós que ficam visíveis depois da revelação inicial. */
  enterMs: 280,
  edgeMs: 240,
  edgeDepthStepMs: 55,
  edgeJitterStepMs: 8,
  edgeJitterSteps: 6,
  ringInMs: 240,
  ringOutMs: 200,
  /** Períodos de volta dos dois anéis; o sinal é o sentido (horário/anti-horário). */
  orbitPeriodMs: [24_000, -36_000] as readonly [number, number],
  /** Intervalo mínimo entre repinturas pedidas só pela órbita (≤ 30 por segundo). */
  orbitFrameMs: 1000 / 30,
} as const

/* ------------------------------------------------------------------ easing */

export type Easing = (t: number) => number

export const clamp01 = (value: number): number =>
  value < 0 ? 0 : value > 1 ? 1 : value

export const lerp = (from: number, to: number, t: number): number =>
  from + (to - from) * t

export const linear: Easing = clamp01

/**
 * Curva `cubic-bezier(x1, y1, x2, y2)` como no CSS: resolve x(t) = progresso
 * por Newton com bisseção de reserva. Extremos fixos em 0 e 1.
 */
export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Easing {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (progress) => {
    const x = clamp01(progress)
    if (x === 0 || x === 1) return x
    let t = x
    for (let i = 0; i < 6; i += 1) {
      const error = sampleX(t) - x
      if (Math.abs(error) < 1e-6) return sampleY(t)
      const slope = slopeX(t)
      if (Math.abs(slope) < 1e-6) break
      t -= error / slope
    }
    let low = 0
    let high = 1
    t = x
    for (let i = 0; i < 24; i += 1) {
      const value = sampleX(t)
      if (Math.abs(value - x) < 1e-6) break
      if (x > value) low = t
      else high = t
      t = (low + high) / 2
    }
    return sampleY(t)
  }
}

/** Curva do DS para entradas e saídas: `cubic-bezier(.2, 0, 0, 1)`. */
export const easeStandard: Easing = cubicBezier(0.2, 0, 0, 1)
/** `ease-out` do CSS (hover e acender de conexões). */
export const easeOut: Easing = cubicBezier(0, 0, 0.58, 1)

/* ------------------------------------------------------------------ valores */

/** Interpolação de um valor escalar: de `from` a `to`, com atraso opcional. */
export interface Anim {
  readonly from: number
  readonly to: number
  readonly start: number
  readonly delay: number
  readonly duration: number
  readonly ease: Easing
}

export function animValue(anim: Anim, now: number): number {
  if (anim.duration <= 0) return anim.to
  const t = (now - anim.start - anim.delay) / anim.duration
  if (t >= 1) return anim.to
  if (t <= 0) return anim.from
  return lerp(anim.from, anim.to, anim.ease(t))
}

export const animEnd = (anim: Anim): number =>
  anim.start + anim.delay + Math.max(0, anim.duration)

export interface AnimSpec {
  readonly duration: number
  readonly delay?: number
  readonly ease?: Easing
}

/** Nova interpolação que parte do valor visível agora (sem saltos ao retargetar). */
export function retarget(
  previous: Anim | undefined,
  rest: number,
  to: number,
  now: number,
  spec: AnimSpec,
): Anim {
  return {
    from: previous === undefined ? rest : animValue(previous, now),
    to,
    start: now,
    delay: spec.delay ?? 0,
    duration: spec.duration,
    ease: spec.ease ?? easeStandard,
  }
}

/** Ângulo (rad) de um anel após `elapsedMs`; o sinal do período é o sentido. */
export function orbitAngle(
  elapsedMs: number,
  periodMs: number,
  offset = 0,
): number {
  return offset + (elapsedMs / periodMs) * Math.PI * 2
}

/* ------------------------------------------------------- relógio e agenda */

export interface MotionClock {
  now(): number
}

export interface FrameScheduler {
  request(callback: () => void): number
  cancel(id: number): void
}

export const systemClock: MotionClock = {
  now: () =>
    typeof performance !== 'undefined' ? performance.now() : Date.now(),
}

export const rafScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(() => callback()),
  cancel: (id) => cancelAnimationFrame(id),
}

/** Visibilidade da aba: a órbita pausa quando ela fica oculta. */
export interface VisibilitySource {
  hidden(): boolean
  /** Avisa mudanças; devolve a função que cancela o aviso. */
  subscribe(listener: () => void): () => void
}

export const documentVisibility: VisibilitySource = {
  hidden: () =>
    typeof document !== 'undefined' && document.visibilityState === 'hidden',
  subscribe: (listener) => {
    if (typeof document === 'undefined') return () => undefined
    document.addEventListener('visibilitychange', listener)
    return () => document.removeEventListener('visibilitychange', listener)
  },
}

/* -------------------------------------------------------------- amostragem */

/**
 * O que o desenho precisa saber, num instante: valores de 0 a 1 por nó e por
 * aresta. Implementada pelo controlador animado e por `staticMotion`.
 */
export interface MotionSample {
  readonly animated: boolean
  readonly hoveredId: string | null
  /** Revelação do nó: 0 invisível, 1 completo. */
  reveal(nodeId: string): number
  /** Esmaecimento por seleção: 0 normal, 1 totalmente esmaecido. */
  dim(nodeId: string): number
  /** Realce de hover: 0 a 1. */
  hover(nodeId: string): number
  /** Conexão real "acesa" pela seleção: 0 neutra, 1 acesa. */
  edgeLit(edgeId: string): number
  /** Revelação da aresta (o menor dos extremos). */
  edgeReveal(sourceId: string, targetId: string): number
  /** Há seleção (ou transição de saída em curso): 0 a 1. */
  focus(): number
  /** Nó que carrega os anéis de seleção e quanto eles aparecem (0 a 1). */
  ringId(): string | null
  ringAmount(): number
  /** Ângulo atual do anel `index` (0 interno, 1 externo). */
  orbitPhase(index: 0 | 1): number
}

/** Valores finais para a seleção, o hover e o destaque dados (sem tempo). */
export function staticMotion(
  highlight: Highlight | null,
  selectedId: string | null,
  hoveredId: string | null = null,
): MotionSample {
  const inHighlight = (id: string) => highlight?.nodeIds.has(id) === true
  return {
    animated: false,
    hoveredId,
    reveal: () => 1,
    dim: (id) => (highlight !== null && !inHighlight(id) ? 1 : 0),
    hover: (id) => (id === hoveredId ? 1 : 0),
    edgeLit: (id) => (highlight?.edgeIds.has(id) === true ? 1 : 0),
    edgeReveal: () => 1,
    focus: () => (highlight === null ? 0 : 1),
    ringId: () => selectedId,
    ringAmount: () => (selectedId === null ? 0 : 1),
    orbitPhase: (index) => orbitAngle(0, 1, index === 0 ? 0 : Math.PI / 3),
  }
}

/* ------------------------------------------------------------ controlador */

export interface MotionLink {
  readonly id: string
  readonly source: string
  readonly target: string
}

export interface MotionGraph {
  readonly nodeIds: readonly string[]
  readonly links: readonly MotionLink[]
  /** Constelação (ordem estável do layout) de cada nó; ausente = 0. */
  readonly constellationOf?: ReadonlyMap<string, number>
}

export interface MotionOptions {
  /** `false` com movimento reduzido: valores finais imediatos, sem rAF. */
  readonly animate: boolean
  readonly clock?: MotionClock
  readonly scheduler?: FrameScheduler
  /** O laço ligou (`true`) ou parou (`false`): quem usa liga/desliga o autoPauseRedraw. */
  readonly onActiveChange?: (active: boolean) => void
  /**
   * Sem animação, o hover pede um único quadro por aqui (a seleção já muda as
   * props de desenho do canvas e repinta por si).
   */
  readonly onInstantChange?: () => void
  /**
   * Quadro pedido só pela órbita da seleção (com o `autoPauseRedraw` ligado):
   * no máximo 30 por segundo. Quem usa repinta uma vez por chamada.
   */
  readonly onOrbitFrame?: () => void
  /** Visibilidade da aba (padrão: `document.visibilityState`). */
  readonly visibility?: VisibilitySource
}

interface EdgeDepths {
  readonly depth: ReadonlyMap<string, number>
  readonly order: ReadonlyMap<string, number>
}

const REST_DIM = 0
const REST_LIT = 0
const REST_HOVER = 0

export class MotionController implements MotionSample {
  readonly animated: boolean
  private readonly clock: MotionClock
  private readonly scheduler: FrameScheduler
  private readonly options: MotionOptions

  private readonly visibility: VisibilitySource
  private readonly unsubscribeVisibility: () => void

  private nodeIds: readonly string[] = []
  private knownIds: ReadonlySet<string> = new Set()
  private links: readonly MotionLink[] = []
  private constellationOf: ReadonlyMap<string, number> = new Map()

  private readonly revealAnims = new Map<string, Anim>()
  private readonly dimAnims = new Map<string, Anim>()
  private readonly hoverAnims = new Map<string, Anim>()
  private readonly litAnims = new Map<string, Anim>()
  private focusAnim: Anim | undefined
  private ringAnim: Anim | undefined
  private ring: string | null = null
  private ringStart = 0
  private selectedId: string | null = null
  private hovered: string | null = null
  /** Nada é desenhado até a revelação começar (depois do enquadramento). */
  private revealHeld: boolean
  /** A revelação inicial já começou: nós inéditos depois dela entram em fade. */
  private revealStarted = false
  private busyUntil = 0
  private frameNow: number
  private frameId: number | null = null
  private running = false
  /** Última informação enviada por `onActiveChange` (a biblioteca repinta sozinha). */
  private live = false
  private settledFrames = 0
  private orbitEnabled = true
  private orbitFrame: (() => void) | undefined
  private lastOrbitPaint = 0
  private hiddenSince: number | null = null
  private hiddenTotal = 0

  constructor(options: MotionOptions) {
    this.options = options
    this.animated = options.animate
    this.clock = options.clock ?? systemClock
    this.scheduler = options.scheduler ?? rafScheduler
    this.revealHeld = options.animate
    this.frameNow = this.clock.now()
    this.orbitFrame = options.onOrbitFrame
    this.visibility = options.visibility ?? documentVisibility
    this.unsubscribeVisibility = options.animate
      ? this.visibility.subscribe(this.onVisibilityChange)
      : () => undefined
  }

  get hoveredId(): string | null {
    return this.hovered
  }

  /** Há um laço rAF em curso. */
  get isRunning(): boolean {
    return this.running
  }

  /** Nada mais para interpolar e nenhuma seleção girando. */
  isSettled(now: number = this.clock.now()): boolean {
    return now >= this.busyUntil && !this.orbiting()
  }

  /** Inicia o quadro: fixa o instante usado por todos os `sample` do quadro. */
  beginFrame(): void {
    this.frameNow = this.clock.now()
  }

  setGraph(graph: MotionGraph): void {
    const previous = this.knownIds
    this.nodeIds = graph.nodeIds
    this.knownIds = new Set(graph.nodeIds)
    this.links = graph.links
    this.constellationOf = graph.constellationOf ?? new Map()
    if (!this.revealStarted || !this.animated) return
    // Nós inéditos depois da revelação inicial (filtros, "Mostrar mais"): fade e
    // escala curtos. Quem já estava visível não é tocado.
    const now = this.touch()
    let entering = false
    for (const id of graph.nodeIds) {
      if (previous.has(id)) continue
      this.revealAnims.set(id, {
        from: 0,
        to: 1,
        start: now,
        delay: 0,
        duration: MOTION.enterMs,
        ease: easeStandard,
      })
      this.extend(now + MOTION.enterMs)
      entering = true
    }
    if (entering) this.ensureLoop()
  }

  /** Troca quem repinta a cada quadro da órbita (pode ser ligado depois da criação). */
  setOrbitFrame(handler: (() => void) | undefined): void {
    this.orbitFrame = handler
  }

  /**
   * Liga ou desliga a rotação dos anéis (botão de movimento do fundo). Desligada,
   * os anéis ficam estáticos na fase inicial; religada, giram a partir dela.
   */
  setOrbit(enabled: boolean): void {
    if (enabled === this.orbitEnabled) return
    const now = this.touch()
    this.orbitEnabled = enabled
    if (enabled) {
      this.ringStart = now
      this.hiddenTotal = 0
      this.hiddenSince = this.visibility.hidden() ? now : null
    }
    if (!this.animated) return
    this.ensureLoop()
    // Um quadro para refletir a fase estática (o laço só pede quadros girando).
    if (!enabled && this.ring !== null) this.orbitFrame?.()
  }

  /** Começa a revelação das constelações (chamar depois do enquadramento). */
  startReveal(): void {
    const now = this.touch()
    this.revealHeld = false
    this.revealStarted = true
    if (!this.animated) return
    let count = 1
    for (const id of this.nodeIds)
      count = Math.max(count, (this.constellationOf.get(id) ?? 0) + 1)
    for (const id of this.nodeIds) {
      const index = this.constellationOf.get(id) ?? 0
      const delay =
        count <= 1 ? 0 : (index / (count - 1)) * MOTION.revealSpreadMs
      this.revealAnims.set(id, {
        from: 0,
        to: 1,
        start: now,
        delay,
        duration: MOTION.revealMs,
        ease: easeStandard,
      })
      this.extend(now + delay + MOTION.revealMs)
    }
    this.ensureLoop()
  }

  setHover(id: string | null): void {
    if (id === this.hovered) return
    const now = this.touch()
    const spec = { duration: this.animated ? MOTION.hoverMs : 0, ease: easeOut }
    if (this.hovered !== null)
      this.put(this.hoverAnims, this.hovered, 0, REST_HOVER, now, spec)
    if (id !== null) this.put(this.hoverAnims, id, 1, REST_HOVER, now, spec)
    this.hovered = id
    if (this.animated) this.ensureLoop()
    else this.options.onInstantChange?.()
  }

  setSelection(selectedId: string | null, highlight: Highlight | null): void {
    const now = this.touch()
    const entering = highlight !== null
    const focusMs = this.animated
      ? entering
        ? MOTION.focusInMs
        : MOTION.focusOutMs
      : 0
    this.selectedId = selectedId

    // Foco global (esmaece o que não pertence ao destaque).
    const focusTarget = entering ? 1 : 0
    this.focusAnim = retarget(this.focusAnim, 0, focusTarget, now, {
      duration: focusMs,
    })
    this.extend(animEnd(this.focusAnim))

    // Esmaecimento por nó.
    const spec = { duration: focusMs }
    for (const id of this.nodeIds) {
      const target = entering && !highlight.nodeIds.has(id) ? 1 : 0
      this.put(this.dimAnims, id, target, REST_DIM, now, spec)
    }

    // Conexões reais: acendem em ordem de distância ao nó selecionado.
    const depths =
      entering && this.animated ? this.edgeDepths(selectedId, highlight) : null
    for (const link of this.links) {
      const lit = entering && highlight.edgeIds.has(link.id)
      const level = depths?.depth.get(link.id) ?? 1
      const index = depths?.order.get(link.id) ?? 0
      const delay =
        lit && this.animated
          ? (level - 1) * MOTION.edgeDepthStepMs +
            (index % MOTION.edgeJitterSteps) * MOTION.edgeJitterStepMs
          : 0
      this.put(this.litAnims, link.id, lit ? 1 : 0, REST_LIT, now, {
        duration: this.animated ? (lit ? MOTION.edgeMs : focusMs) : 0,
        delay,
        ease: easeOut,
      })
    }

    // Anéis de seleção.
    if (selectedId !== null) {
      if (this.ring !== selectedId) {
        this.ring = selectedId
        this.ringStart = now
        this.ringAnim = retarget(undefined, 0, 1, now, {
          duration: this.animated ? MOTION.ringInMs : 0,
        })
      } else if (this.ringAnim?.to !== 1) {
        this.ringAnim = retarget(this.ringAnim, 0, 1, now, {
          duration: this.animated ? MOTION.ringInMs : 0,
        })
      }
    } else if (this.ring !== null) {
      this.ringAnim = retarget(this.ringAnim, 1, 0, now, {
        duration: this.animated ? MOTION.ringOutMs : 0,
      })
    }
    if (this.ringAnim) this.extend(animEnd(this.ringAnim))

    if (this.animated) this.ensureLoop()
  }

  /** Cancela o laço; chamar ao desmontar. */
  dispose(): void {
    this.unsubscribeVisibility()
    if (this.frameId !== null) this.scheduler.cancel(this.frameId)
    this.frameId = null
    this.running = false
    this.setLive(false)
  }

  /* -- MotionSample -- */

  reveal(nodeId: string): number {
    if (this.revealHeld) return 0
    const anim = this.revealAnims.get(nodeId)
    return anim === undefined ? 1 : animValue(anim, this.frameNow)
  }

  dim(nodeId: string): number {
    const anim = this.dimAnims.get(nodeId)
    return anim === undefined ? REST_DIM : animValue(anim, this.frameNow)
  }

  hover(nodeId: string): number {
    const anim = this.hoverAnims.get(nodeId)
    return anim === undefined ? REST_HOVER : animValue(anim, this.frameNow)
  }

  edgeLit(edgeId: string): number {
    const anim = this.litAnims.get(edgeId)
    return anim === undefined ? REST_LIT : animValue(anim, this.frameNow)
  }

  edgeReveal(sourceId: string, targetId: string): number {
    return Math.min(this.reveal(sourceId), this.reveal(targetId))
  }

  focus(): number {
    return this.focusAnim === undefined
      ? 0
      : animValue(this.focusAnim, this.frameNow)
  }

  ringId(): string | null {
    return this.ring
  }

  ringAmount(): number {
    return this.ringAnim === undefined
      ? 0
      : animValue(this.ringAnim, this.frameNow)
  }

  orbitPhase(index: 0 | 1): number {
    const spinning = this.animated && this.orbitEnabled
    const elapsed = spinning
      ? Math.max(0, this.frameNow - this.ringStart - this.hiddenMs())
      : 0
    return orbitAngle(
      elapsed,
      MOTION.orbitPeriodMs[index],
      index === 0 ? 0 : Math.PI / 3,
    )
  }

  /* -- internos -- */

  private touch(): number {
    this.frameNow = this.clock.now()
    return this.frameNow
  }

  private extend(until: number): void {
    if (until > this.busyUntil) this.busyUntil = until
  }

  private orbiting(): boolean {
    return this.animated && this.orbitEnabled && this.selectedId !== null
  }

  /** Tempo em que a aba ficou oculta desde o início da órbita (não conta). */
  private hiddenMs(): number {
    return (
      this.hiddenTotal +
      (this.hiddenSince === null ? 0 : this.frameNow - this.hiddenSince)
    )
  }

  /** Atualiza o relógio da aba oculta; devolve se ela está oculta agora. */
  private syncVisibility(now: number): boolean {
    const hidden = this.visibility.hidden()
    if (hidden && this.hiddenSince === null) this.hiddenSince = now
    else if (!hidden && this.hiddenSince !== null) {
      this.hiddenTotal += now - this.hiddenSince
      this.hiddenSince = null
    }
    return hidden
  }

  private setLive(live: boolean): void {
    if (live === this.live) return
    this.live = live
    this.options.onActiveChange?.(live)
  }

  private readonly onVisibilityChange = (): void => {
    const now = this.clock.now()
    this.frameNow = now
    if (this.syncVisibility(now)) {
      // Aba oculta: nada de quadros; a órbita e o laço retomam ao voltar.
      if (this.frameId !== null) this.scheduler.cancel(this.frameId)
      this.frameId = null
      this.running = false
      this.setLive(false)
      return
    }
    this.ensureLoop()
  }

  /** Retarget só quando o destino muda; mantém o valor visível como ponto de partida. */
  private put(
    table: Map<string, Anim>,
    id: string,
    to: number,
    rest: number,
    now: number,
    spec: AnimSpec,
  ): void {
    const previous = table.get(id)
    if (previous === undefined ? to === rest : previous.to === to) return
    const next = retarget(previous, rest, to, now, spec)
    table.set(id, next)
    this.extend(animEnd(next))
  }

  /**
   * Distância (1 = incidente ao nó selecionado) e ordem estável de cada aresta
   * destacada, por busca em largura sobre as arestas do destaque.
   */
  private edgeDepths(
    selectedId: string | null,
    highlight: Highlight,
  ): EdgeDepths {
    const depth = new Map<string, number>()
    const order = new Map<string, number>()
    const edges = this.links.filter((link) => highlight.edgeIds.has(link.id))
    const seen = new Set<string>()
    let frontier = new Set<string>()
    if (selectedId !== null) {
      seen.add(selectedId)
      frontier.add(selectedId)
    }
    let level = 1
    while (frontier.size > 0 && depth.size < edges.length) {
      const next = new Set<string>()
      for (const edge of edges) {
        if (depth.has(edge.id)) continue
        if (!frontier.has(edge.source) && !frontier.has(edge.target)) continue
        depth.set(edge.id, level)
        order.set(edge.id, order.size)
        for (const end of [edge.source, edge.target])
          if (!seen.has(end)) {
            seen.add(end)
            next.add(end)
          }
      }
      frontier = next
      level += 1
    }
    // Arestas inalcançáveis a partir do selecionado entram no último nível.
    for (const edge of edges)
      if (!depth.has(edge.id)) {
        depth.set(edge.id, Math.max(1, level))
        order.set(edge.id, order.size)
      }
    return { depth, order }
  }

  private ensureLoop(): void {
    this.settledFrames = 0
    if (this.frameId !== null || !this.animated) return
    const now = this.clock.now()
    if (this.syncVisibility(now)) return
    this.running = true
    this.lastOrbitPaint = now
    // Interpolações em curso: a biblioteca repinta a cada quadro. Só a órbita:
    // ela repinta sob pedido (`onOrbitFrame`), a no máximo 30 por segundo.
    this.setLive(now < this.busyUntil)
    this.frameId = this.scheduler.request(this.tick)
  }

  private readonly tick = (): void => {
    this.frameId = null
    const now = this.clock.now()
    this.frameNow = now
    if (this.syncVisibility(now)) {
      this.running = false
      this.setLive(false)
      return
    }
    if (now < this.busyUntil) {
      this.settledFrames = 0
      this.setLive(true)
      this.lastOrbitPaint = now
    } else if (this.orbiting()) {
      this.settledFrames = 0
      if (this.live) {
        // Fim das interpolações: último quadro delas e passa ao modo de 30 fps.
        this.setLive(false)
        this.lastOrbitPaint = now
        this.orbitFrame?.()
      } else if (now - this.lastOrbitPaint >= MOTION.orbitFrameMs - 1) {
        this.lastOrbitPaint = now
        this.orbitFrame?.()
      }
    } else {
      // Um último quadro, para o valor final ser pintado, e então para.
      this.settledFrames += 1
      if (this.settledFrames > 1) {
        this.running = false
        this.setLive(false)
        return
      }
    }
    this.frameId = this.scheduler.request(this.tick)
  }
}
