import {
  MAX_DRIFT_STEP_MS,
  STAR_LAYERS,
  driftOffset,
  generateAtmosphereStars,
  parallaxOffset,
  planPaint,
  tilePositions,
  wrapOrigin,
  type AtmosphereStar,
  type Vec2,
} from './atmosphere-model'
import {
  rafScheduler,
  systemClock,
  type FrameScheduler,
  type MotionClock,
} from './canvas-motion'
import { samePalette, type CanvasPalette } from './canvas-palette'
import type { CameraChannel } from './canvas-types'

/*
  Camada atmosférica do Observatório: um <canvas> próprio, atrás do canvas de
  dados, com seu próprio laço de quadros e fora do React (refs e chamadas
  imperativas; nenhuma prop ou estado muda por quadro). O canvas de dados nunca
  é redesenhado por causa dela, e ela nunca recalcula layout.

  Composição (decorativa, sem interação, nunca pêssego): campo azul-noite,
  gradiente de profundidade, dois brilhos difusos (azul e violeta), duas
  camadas de pequenas estrelas neutras e vinheta. Tudo é pré-renderizado em
  canvases fora da tela, em cache por tamanho, razão de pixels e tema; por
  quadro só há `drawImage` com deslocamento e wrap.

  Movimento: deriva ambiente lentíssima por camada (determinística) mais um
  parallax sutil da câmera. Frequência: só deriva, até 30 quadros por segundo
  (e só repinta quando algo se moveu o bastante para ser visível); com a
  câmera em movimento, acompanha o quadro dela (até 60). O laço é suspenso com
  a aba oculta, ao desmontar e com o movimento desligado (um único quadro
  estático). Sem canvas 2D (jsdom) o controlador fica inerte, sem falhar.
*/

export type AtmosphereState =
  'running' | 'paused' | 'static' | 'idle' | 'unavailable' | 'disposed'

export interface AtmosphereStats {
  /** Controladores vivos e quantos estão com o laço ligado. */
  readonly instances: number
  readonly running: number
  /** Chamadas do laço (inclui quadros ignorados por não haver nada a pintar). */
  readonly ticks: number
  /** Quadros realmente pintados, e por motivo. */
  readonly frames: number
  readonly driftFrames: number
  readonly cameraFrames: number
  readonly staticFrames: number
  /** Tempo de CPU de pintura, em ms: média, máximo e último. */
  readonly avgMs: number
  readonly maxMs: number
  readonly lastMs: number
  /** Agendamentos de quadro (requestAnimationFrame) feitos. */
  readonly rafRequests: number
}

const totals = {
  ticks: 0,
  frames: 0,
  driftFrames: 0,
  cameraFrames: 0,
  staticFrames: 0,
  totalMs: 0,
  maxMs: 0,
  lastMs: 0,
  rafRequests: 0,
}
const live = new Set<AtmosphereController>()

/**
 * Contadores agregados da atmosfera, para medir no navegador ou em testes.
 * Cada controlador também publica `data-state`, `data-frames` e `data-avg-ms`
 * no próprio canvas (a cada 30 quadros pintados). Não registra nada em log.
 */
export function getAtmosphereStats(): AtmosphereStats {
  let running = 0
  for (const controller of live)
    if (controller.state === 'running') running += 1
  return {
    instances: live.size,
    running,
    ticks: totals.ticks,
    frames: totals.frames,
    driftFrames: totals.driftFrames,
    cameraFrames: totals.cameraFrames,
    staticFrames: totals.staticFrames,
    avgMs: totals.frames > 0 ? totals.totalMs / totals.frames : 0,
    maxMs: totals.maxMs,
    lastMs: totals.lastMs,
    rafRequests: totals.rafRequests,
  }
}

/** Zera os contadores agregados (testes e medições). */
export function resetAtmosphereStats(): void {
  totals.ticks = 0
  totals.frames = 0
  totals.driftFrames = 0
  totals.cameraFrames = 0
  totals.staticFrames = 0
  totals.totalMs = 0
  totals.maxMs = 0
  totals.lastMs = 0
  totals.rafRequests = 0
}

/** Razão de pixels limitada a 2 (e a pelo menos 1). */
export const MAX_DPR = 2

const PUBLISH_EVERY_FRAMES = 30
/** A vinheta e os brilhos são suaves: a vinheta é pré-renderizada em 1/4 da resolução. */
const VIGNETTE_DOWNSCALE = 4
const GLOW_SIZE = 192
/** As estrelas não encostam nas bordas do bloco: sem emenda visível no wrap. */
const STAR_MARGIN_PX = 3

interface Surface {
  readonly canvas: HTMLCanvasElement
  readonly g: CanvasRenderingContext2D
}

function createSurface(width: number, height: number): Surface | null {
  if (typeof document === 'undefined') return null
  try {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width))
    canvas.height = Math.max(1, Math.round(height))
    const g = canvas.getContext('2d')
    return g ? { canvas, g } : null
  } catch {
    return null
  }
}

interface Layers {
  readonly width: number
  readonly height: number
  readonly dpr: number
  readonly base: HTMLCanvasElement
  readonly vignette: HTMLCanvasElement
  readonly tiles: readonly HTMLCanvasElement[]
}

/** Brilho radial suave: a cor preenche e uma máscara radial controla a opacidade. */
function glowSprite(color: string, peak: number): HTMLCanvasElement | null {
  const surface = createSurface(GLOW_SIZE, GLOW_SIZE)
  if (!surface) return null
  const { canvas, g } = surface
  g.fillStyle = color
  g.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE)
  g.globalCompositeOperation = 'destination-in'
  const half = GLOW_SIZE / 2
  const mask = g.createRadialGradient(half, half, 0, half, half, half)
  mask?.addColorStop(0, `rgba(0, 0, 0, ${peak})`)
  mask?.addColorStop(0.35, `rgba(0, 0, 0, ${peak * 0.55})`)
  mask?.addColorStop(0.7, `rgba(0, 0, 0, ${peak * 0.16})`)
  mask?.addColorStop(1, 'rgba(0, 0, 0, 0)')
  if (mask) {
    g.fillStyle = mask
    g.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE)
  }
  return canvas
}

/** Campo opaco: cor do fundo, profundidade vertical e dois brilhos difusos. */
function drawBase(
  g: CanvasRenderingContext2D,
  palette: CanvasPalette,
  width: number,
  height: number,
): void {
  g.fillStyle = palette.bg
  g.fillRect(0, 0, width, height)

  const vertical = g.createLinearGradient(0, 0, 0, height)
  vertical?.addColorStop(0, palette.bg)
  vertical?.addColorStop(0.55, palette.bg)
  vertical?.addColorStop(1, palette.depth)
  if (vertical) {
    g.globalAlpha = 0.3
    g.fillStyle = vertical
    g.fillRect(0, 0, width, height)
    g.globalAlpha = 1
  }

  const reach = Math.max(width, height)
  const depth = glowSprite(palette.depth, 0.46)
  if (depth) {
    const r = reach * 0.55
    g.drawImage(depth, width * 0.5 - r, height * 0.46 - r, r * 2, r * 2)
  }
  const violet = glowSprite(palette.orbit, 0.13)
  if (violet) {
    const r = reach * 0.34
    g.drawImage(violet, width * 0.28 - r, height * 0.26 - r, r * 2, r * 2)
  }
}

/** Vinheta: a cor do fundo, opaca nas bordas e transparente no centro. */
function drawVignette(
  g: CanvasRenderingContext2D,
  palette: CanvasPalette,
  width: number,
  height: number,
): void {
  g.fillStyle = palette.bg
  g.fillRect(0, 0, width, height)
  g.globalCompositeOperation = 'destination-in'
  const reach = Math.hypot(width, height) / 2
  const gradient = g.createRadialGradient(
    width / 2,
    height / 2,
    reach * 0.35,
    width / 2,
    height / 2,
    reach,
  )
  gradient?.addColorStop(0, 'rgba(0, 0, 0, 0)')
  gradient?.addColorStop(0.6, 'rgba(0, 0, 0, 0.12)')
  gradient?.addColorStop(1, 'rgba(0, 0, 0, 0.62)')
  if (gradient) {
    g.fillStyle = gradient
    g.fillRect(0, 0, width, height)
  }
}

/** Bloco de estrelas de uma camada: cor neutra (`text`), nunca o pêssego. */
function drawStars(
  g: CanvasRenderingContext2D,
  stars: readonly AtmosphereStar[],
  palette: CanvasPalette,
  width: number,
  height: number,
  dpr: number,
): void {
  const margin = STAR_MARGIN_PX * dpr
  g.fillStyle = palette.text
  for (const star of stars) {
    const x = margin + star.u * (width - margin * 2)
    const y = margin + star.v * (height - margin * 2)
    g.globalAlpha = star.alpha
    g.beginPath()
    g.arc(x, y, (star.size * dpr) / 2, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

export interface AtmosphereOptions {
  readonly canvas: HTMLCanvasElement
  readonly camera: CameraChannel
  readonly palette: CanvasPalette
  /** Deriva e parallax ligados; desligado (ou movimento reduzido) = um quadro estático. */
  readonly motion: boolean
  readonly clock?: MotionClock
  readonly scheduler?: FrameScheduler
  readonly devicePixelRatio?: () => number
}

const ZERO: Vec2 = { x: 0, y: 0 }
const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y })
const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y })

export class AtmosphereController {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D | null
  private readonly camera: CameraChannel
  private readonly clock: MotionClock
  private readonly scheduler: FrameScheduler
  private readonly readDpr: () => number
  private readonly stars = generateAtmosphereStars()
  private readonly unsubscribeCamera: () => void

  private palette: CanvasPalette
  private motion: boolean
  private cssWidth = 0
  private cssHeight = 0
  private layers: Layers | null = null

  /** Segundos de deriva acumulados (só avançam com o laço ativo). */
  private driftSeconds = 0
  private paintedDriftSeconds = 0
  private lastDriftAt: number
  /** Parallax aplicado por camada, e a referência que mantém a posição contínua. */
  private parallax: Vec2[]
  private reference: Vec2[]

  private cameraDirty = false
  private hidden: boolean
  private handle: number | null = null
  private lastPaint = Number.NEGATIVE_INFINITY
  private lastEval = Number.NEGATIVE_INFINITY
  private failed = false
  private disposed = false
  private frames = 0
  private totalMs = 0
  private current: AtmosphereState | null = null

  constructor(options: AtmosphereOptions) {
    this.canvas = options.canvas
    this.camera = options.camera
    this.palette = options.palette
    this.motion = options.motion
    this.clock = options.clock ?? systemClock
    this.scheduler = options.scheduler ?? rafScheduler
    this.readDpr =
      options.devicePixelRatio ??
      (() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))
    this.ctx = this.openContext()
    this.hidden =
      typeof document !== 'undefined' && document.visibilityState === 'hidden'
    this.lastDriftAt = this.clock.now()
    this.parallax = STAR_LAYERS.map(() => ({ x: 0, y: 0 }))
    this.reference = STAR_LAYERS.map((spec) =>
      parallaxOffset(this.camera.current, spec.parallax),
    )
    this.unsubscribeCamera = this.camera.subscribe(this.onCamera)
    if (typeof document !== 'undefined')
      document.addEventListener('visibilitychange', this.onVisibility)
    live.add(this)
    this.sync()
  }

  get state(): AtmosphereState {
    return this.current ?? 'idle'
  }

  /** Média de ms por quadro pintado, só deste controlador. */
  get averageMs(): number {
    return this.frames > 0 ? this.totalMs / this.frames : 0
  }

  get framesPainted(): number {
    return this.frames
  }

  private openContext(): CanvasRenderingContext2D | null {
    try {
      return this.canvas.getContext('2d')
    } catch {
      return null
    }
  }

  private get active(): boolean {
    return (
      this.motion &&
      !this.hidden &&
      !this.disposed &&
      !this.failed &&
      this.layers !== null
    )
  }

  /* ---------------------------------------------------------- configuração */

  setPalette(palette: CanvasPalette): void {
    if (this.disposed || samePalette(this.palette, palette)) return
    this.palette = palette
    this.rebuild()
    this.repaintNow()
  }

  /** Liga ou desliga deriva e parallax; desligado, o fundo fica estático onde está. */
  setMotion(motion: boolean): void {
    if (this.disposed || motion === this.motion) return
    this.motion = motion
    if (motion) {
      // Mantém as estrelas onde estão: o parallax continua daqui, sem salto.
      this.reference = STAR_LAYERS.map((spec, index) =>
        sub(
          parallaxOffset(this.camera.current, spec.parallax),
          this.parallax[index] ?? ZERO,
        ),
      )
      this.lastDriftAt = this.clock.now()
      this.lastEval = Number.NEGATIVE_INFINITY
      this.cameraDirty = false
    }
    this.sync()
  }

  /** Tamanho do quadro em px CSS; refaz as camadas em cache só se algo mudou. */
  resize(width: number, height: number): void {
    if (this.disposed) return
    const w = Math.round(width)
    const h = Math.round(height)
    const dpr = this.dpr()
    if (w === this.cssWidth && h === this.cssHeight && this.layers?.dpr === dpr)
      return
    this.cssWidth = w
    this.cssHeight = h
    this.rebuild()
    this.repaintNow()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.cancel()
    this.unsubscribeCamera()
    if (typeof document !== 'undefined')
      document.removeEventListener('visibilitychange', this.onVisibility)
    live.delete(this)
    this.layers = null
    this.setState('disposed')
  }

  /* ----------------------------------------------------------------- laço */

  private dpr(): number {
    return Math.min(MAX_DPR, Math.max(1, this.readDpr()))
  }

  private readonly onCamera = (): void => {
    // Desligado ou reduzido: a câmera não mexe no fundo (fica estático).
    if (this.motion) this.cameraDirty = true
  }

  private readonly onVisibility = (): void => {
    const hidden = document.visibilityState === 'hidden'
    if (hidden === this.hidden) return
    this.hidden = hidden
    if (!hidden) {
      // Volta sem salto da deriva e repinta uma vez para o estado atual.
      this.lastDriftAt = this.clock.now()
      if (this.motion) this.cameraDirty = true
    }
    this.sync()
  }

  private setState(next: AtmosphereState): void {
    if (this.current === next) return
    this.current = next
    this.canvas.dataset.state = next
  }

  /** Reconcilia o laço com as condições atuais (movimento, visibilidade, canvas). */
  private sync(): void {
    if (this.disposed) return
    if (!this.ctx || this.failed) {
      this.cancel()
      this.setState('unavailable')
      return
    }
    if (this.active) {
      this.setState('running')
      this.schedule()
      return
    }
    this.cancel()
    this.setState(
      this.layers === null ? 'idle' : this.motion ? 'paused' : 'static',
    )
  }

  private schedule(): void {
    if (this.handle !== null || !this.active) return
    totals.rafRequests += 1
    this.handle = this.scheduler.request(this.tick)
  }

  private cancel(): void {
    if (this.handle === null) return
    this.scheduler.cancel(this.handle)
    this.handle = null
  }

  private readonly tick = (): void => {
    this.handle = null
    if (!this.active) return
    totals.ticks += 1
    const now = this.clock.now()
    // A deriva avança a cada chamada, sem saltos depois de pausas longas.
    this.driftSeconds +=
      Math.min(Math.max(0, now - this.lastDriftAt), MAX_DRIFT_STEP_MS) / 1000
    this.lastDriftAt = now

    const plan = planPaint({
      now,
      lastPaint: this.lastPaint,
      lastEval: this.lastEval,
      cameraDirty: this.cameraDirty,
      shift: this.pendingShift(),
    })
    if (plan.evaluated) this.lastEval = now
    if (plan.reason !== null) this.paintFrame(plan.reason)
    this.schedule()
  }

  /** Maior deslocamento de deriva (px CSS) desde o último quadro pintado. */
  private pendingShift(): number {
    const seconds = this.driftSeconds - this.paintedDriftSeconds
    let shift = 0
    for (const spec of STAR_LAYERS)
      shift = Math.max(shift, Math.hypot(spec.drift.x, spec.drift.y) * seconds)
    return shift
  }

  private repaintNow(): void {
    if (this.disposed || !this.layers) return
    this.paintFrame('static')
    this.sync()
  }

  /* ------------------------------------------------------------ pintura */

  private rebuild(): void {
    this.layers = null
    const ctx = this.ctx
    if (!ctx || this.failed) return
    const dpr = this.dpr()
    const width = Math.round(this.cssWidth * dpr)
    const height = Math.round(this.cssHeight * dpr)
    if (width < 1 || height < 1) return
    this.canvas.width = width
    this.canvas.height = height
    const palette = this.palette
    const base = createSurface(width, height)
    const vignette = createSurface(
      Math.max(8, Math.ceil(this.cssWidth / VIGNETTE_DOWNSCALE)),
      Math.max(8, Math.ceil(this.cssHeight / VIGNETTE_DOWNSCALE)),
    )
    const tiles: HTMLCanvasElement[] = []
    for (const stars of this.stars) {
      const tile = createSurface(width, height)
      if (!tile) return
      drawStars(tile.g, stars, palette, width, height, dpr)
      tiles.push(tile.canvas)
    }
    if (!base || !vignette) return
    drawBase(base.g, palette, width, height)
    drawVignette(
      vignette.g,
      palette,
      vignette.canvas.width,
      vignette.canvas.height,
    )
    this.layers = {
      width,
      height,
      dpr,
      base: base.canvas,
      vignette: vignette.canvas,
      tiles,
    }
  }

  /** Deslocamento atual de cada camada: deriva mais parallax (congelados se estático). */
  private offsets(): Vec2[] {
    const camera = this.camera.current
    return STAR_LAYERS.map((spec, index) => {
      if (this.motion)
        this.parallax[index] = sub(
          parallaxOffset(camera, spec.parallax),
          this.reference[index] ?? ZERO,
        )
      return add(
        driftOffset(spec, this.driftSeconds),
        this.parallax[index] ?? ZERO,
      )
    })
  }

  private paintFrame(reason: 'camera' | 'drift' | 'static'): void {
    const ctx = this.ctx
    const layers = this.layers
    if (!ctx || !layers || this.disposed) return
    const started = this.clock.now()
    try {
      const offsets = this.offsets()
      const { width, height, dpr } = layers
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(layers.base, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      layers.tiles.forEach((tile, index) => {
        const offset = offsets[index] ?? ZERO
        const origin = wrapOrigin(
          { x: offset.x * dpr, y: offset.y * dpr },
          width,
          height,
        )
        for (const at of tilePositions(origin, width, height))
          ctx.drawImage(tile, at.x, at.y)
      })
      ctx.drawImage(layers.vignette, 0, 0, width, height)
    } catch {
      this.failed = true
      this.sync()
      return
    }
    const now = this.clock.now()
    const cost = Math.max(0, now - started)
    this.lastPaint = now
    this.paintedDriftSeconds = this.driftSeconds
    if (reason === 'camera') this.cameraDirty = false
    this.record(reason, cost)
  }

  private record(reason: 'camera' | 'drift' | 'static', cost: number): void {
    totals.frames += 1
    totals.totalMs += cost
    totals.lastMs = cost
    totals.maxMs = Math.max(totals.maxMs, cost)
    if (reason === 'camera') totals.cameraFrames += 1
    else if (reason === 'drift') totals.driftFrames += 1
    else totals.staticFrames += 1
    this.frames += 1
    this.totalMs += cost
    if (this.frames === 1 || this.frames % PUBLISH_EVERY_FRAMES === 0) {
      this.canvas.dataset.frames = String(this.frames)
      this.canvas.dataset.avgMs = this.averageMs.toFixed(3)
    }
  }
}
