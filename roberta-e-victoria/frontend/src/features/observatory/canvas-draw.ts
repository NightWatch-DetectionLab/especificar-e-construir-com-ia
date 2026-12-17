import { kindColor, type CanvasPalette } from './canvas-palette'
import { MOTION, lerp, staticMotion, type MotionSample } from './canvas-motion'
import type { CanvasLinkData, CanvasNodeData, Highlight } from './graph-data'
import { EDGE_LEGEND, LEGEND, type LegendEntry } from './legend'
import { drawnRadius, paintTexture, traceShape } from './node-glyph'
import type { EdgeKind, NodeKind } from './types'

export { paintBackdrop } from './canvas-backdrops'
export { drawnRadius, nodeRadius } from './node-glyph'

/*
  Desenho do canvas: carta celeste, não rede genérica.

  - Nós: formas limpas de `LEGEND` (círculo IP, quadrado conta, losango alerta,
    triângulo evento), a mesma geometria do `ShapeIcon` do DOM (`node-glyph.ts`),
    cor por tipo da paleta de tokens e textura só quando o raio na tela permite.
    O raio desenhado é `max(raio_mundo × escala, mínimo_px_do_tipo)` com um teto
    por tipo (`drawnRadius`): legíveis na visão geral, sem inchar ao aproximar.
    Forma sempre distingue o tipo além da cor.
  - Estrela oficial pêssego: um marcador por evento citado como evidência, pequeno
    (diâmetro 1,4 vez o do nó, sempre proporcional ao raio desenhado) e no canto
    superior direito. É o único pêssego.
    `isEvidence` de IP e conta significa "ligado a alerta ou evidência", não é
    evidência em si; por isso só eventos recebem a estrela.
  - Relações: linhas finas de espessura constante na tela, com o traço de
    `EDGE_LEGEND` (evidência contínua; alerta com IP ou conta tracejada; evento
    com IP ou conta pontilhada), em baixa opacidade; "acendem" com a seleção.
    As que ligam dois agrupamentos diferentes do layout (as linhas longas, sempre
    reais e retas) ficam ainda mais discretas em repouso e voltam à intensidade
    normal quando a seleção as destaca.
  - Seleção: anéis orbitais finos em lavanda, com pequenos arcos tracejados
    que giram devagar (estáticos em movimento reduzido), e destaque das conexões
    reais; o restante esmaece (nunca some).
  - Rótulos ficam em `canvas-labels.ts`; a instrumentação do fundo, em
    `canvas-backdrops.ts` (a atmosfera, camada própria, em `atmosphere.ts`); o
    tempo (revelação, hover, seleção), em `canvas-motion.ts`.

  Nenhum HEX aqui: toda cor vem da paleta lida dos tokens.
*/

export interface PaintNode extends CanvasNodeData {
  x?: number
  y?: number
}

export interface PaintLink extends Pick<CanvasLinkData, 'id' | 'kind'> {
  source?: unknown
  target?: unknown
}

export interface PaintState {
  readonly palette: CanvasPalette
  readonly highlight: Highlight | null
  readonly selectedId: string | null
  /** Estrela oficial já tingida de pêssego; `null` usa o desenho de reserva. */
  readonly star: CanvasImageSource | null
  /** Animações permitidas (falso com movimento reduzido). */
  readonly animate?: boolean
  /** Amostra de movimento; sem ela vale o estado final de `highlight`/`selectedId`. */
  readonly motion?: MotionSample
  /** Muda para forçar um quadro novo sem outra mudança de estado (hover sem animação). */
  readonly revision?: number
  /** Agrupamento do layout de cada nó (`Layout.clusterOf`); sem ele nada é atenuado. */
  readonly clusterOf?: ReadonlyMap<string, number>
}

/** Opacidade dos nós não relacionados com seleção ativa (esmaecidos, não eliminados). */
export const DIMMED_ALPHA = 0.2
/** Diâmetro da estrela em raios do nó: 2,8 raios = 1,4 vez o diâmetro do nó (limite 1,6). */
export const STAR_DIAMETER_RATIO = 2.8
export const STAR_MAX_NODE_RATIO = 1.6

const LEGEND_BY_KIND: Readonly<Record<NodeKind, LegendEntry>> =
  Object.fromEntries(LEGEND.map((entry) => [entry.kind, entry])) as Record<
    NodeKind,
    LegendEntry
  >

const staticSamples = new WeakMap<object, MotionSample>()

/** Amostra de movimento do estado: a animada, ou os valores finais do destaque. */
export function resolveMotion(state: PaintState): MotionSample {
  if (state.motion) return state.motion
  let sample = staticSamples.get(state)
  if (!sample) {
    sample = staticMotion(state.highlight, state.selectedId)
    staticSamples.set(state, sample)
  }
  return sample
}

/** Estrela de quatro pontas de reserva (mesma silhueta da estrela oficial). */
function paintFallbackStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

/** Marcador de evidência: uma estrela pêssego pequena no canto do nó. */
export function paintEvidenceStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  state: Pick<PaintState, 'palette' | 'star'>,
): void {
  const half = (r * STAR_DIAMETER_RATIO) / 2
  const cx = x + r * 1.15
  const cy = y - r * 1.15
  if (state.star) {
    ctx.drawImage(state.star, cx - half, cy - half, half * 2, half * 2)
  } else {
    paintFallbackStar(ctx, cx, cy, half, state.palette.marker)
  }
}

export function paintNode(
  node: PaintNode,
  ctx: CanvasRenderingContext2D,
  scale: number,
  state: PaintState,
): void {
  const motion = resolveMotion(state)
  const reveal = motion.reveal(node.id)
  if (reveal <= 0.01) return
  const x = node.x ?? 0
  const y = node.y ?? 0
  const { palette, selectedId } = state
  const entry = LEGEND_BY_KIND[node.kind]
  const hover = motion.hover(node.id)
  const dim = motion.dim(node.id)
  const selected = node.id === selectedId
  const px = 1 / scale
  const r =
    drawnRadius(node, scale) *
    lerp(MOTION.revealScaleFrom, 1, reveal) *
    (1 + MOTION.hoverScale * hover)

  ctx.save()
  ctx.globalAlpha = reveal * (1 - dim * (1 - DIMMED_ALPHA))

  traceShape(ctx, entry.shape, x, y, r)
  ctx.fillStyle = kindColor(palette, node.kind)
  ctx.fill()
  // Contorno na cor do campo: separa o nó das linhas que chegam a ele.
  ctx.lineWidth = px * (selected ? 1.4 : 1)
  ctx.strokeStyle = selected ? palette.orbit : palette.bg
  ctx.stroke()
  paintTexture(ctx, entry.texture, x, y, r, palette.bg, scale)

  if (hover > 0.01) {
    ctx.globalAlpha *= hover * 0.9
    traceShape(ctx, entry.shape, x, y, r + 3.5 * px)
    ctx.lineWidth = px
    ctx.strokeStyle = palette.text
    ctx.stroke()
    ctx.globalAlpha = reveal * (1 - dim * (1 - DIMMED_ALPHA))
  }

  if (node.kind === 'event' && node.isEvidence) {
    paintEvidenceStar(ctx, x, y, r, state)
  }
  ctx.restore()
}

/** Área de clique: o raio desenhado mais 3 px de tela (alvo um pouco maior que o nó). */
export function paintPointerArea(
  node: PaintNode,
  color: string,
  ctx: CanvasRenderingContext2D,
  scale = 1,
): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(
    node.x ?? 0,
    node.y ?? 0,
    drawnRadius(node, scale) + 3 / scale,
    0,
    Math.PI * 2,
  )
  ctx.fill()
}

/**
 * Anéis orbitais ao redor da entidade selecionada: um anel fino contínuo e dois
 * conjuntos de pequenos arcos tracejados, que giram devagar em sentidos opostos
 * enquanto a seleção durar. Não ligam a nada: não são relações. Desenhados por
 * cima dos nós, antes dos rótulos.
 */
export function paintSelectionRings(
  ctx: CanvasRenderingContext2D,
  scale: number,
  nodes: ReadonlyMap<string, PaintNode>,
  state: PaintState,
): void {
  const motion = resolveMotion(state)
  const id = motion.ringId()
  const amount = motion.ringAmount()
  if (id === null || amount <= 0.01) return
  const node = nodes.get(id)
  if (!node || typeof node.x !== 'number' || typeof node.y !== 'number') return
  const reveal = motion.reveal(id)
  if (reveal <= 0.01) return
  const px = 1 / scale
  const cx = node.x
  const cy = node.y
  const base = drawnRadius(node, scale)
  const inner = base + 5.5 * px
  const outer = base + 10 * px
  const alpha = amount * reveal

  ctx.save()
  ctx.strokeStyle = state.palette.orbit
  ctx.lineCap = 'round'

  ctx.lineWidth = px
  ctx.globalAlpha = 0.3 * alpha
  ctx.beginPath()
  ctx.arc(cx, cy, inner, 0, Math.PI * 2)
  ctx.stroke()

  const arcs = (
    radius: number,
    phase: number,
    count: number,
    span: number,
    dash: number[],
    width: number,
    opacity: number,
  ) => {
    ctx.lineWidth = width * px
    ctx.globalAlpha = opacity * alpha
    ctx.setLineDash(dash.map((d) => d * px))
    for (let k = 0; k < count; k += 1) {
      const start = phase + (k * Math.PI * 2) / count
      ctx.beginPath()
      ctx.arc(cx, cy, radius, start, start + span)
      ctx.stroke()
    }
    ctx.setLineDash([])
  }
  arcs(inner, motion.orbitPhase(0), 3, 0.95, [2.2, 2.6], 1.6, 0.9)
  arcs(outer, motion.orbitPhase(1), 2, 0.62, [1.6, 2.8], 1.2, 0.65)
  ctx.restore()
}

const LINK_WIDTH_PX: Readonly<Record<EdgeKind, number>> = {
  'alert-event': 1.1,
  'alert-ip': 0.9,
  'alert-account': 0.9,
  'event-ip': 0.7,
  'event-account': 0.7,
}

/** Opacidade padrão por tipo de relação (baixa; evidência um pouco mais forte). */
const LINK_ALPHA: Readonly<Record<EdgeKind, number>> = {
  'alert-event': 0.72,
  'alert-ip': 0.55,
  'alert-account': 0.55,
  'event-ip': 0.38,
  'event-account': 0.38,
}

/**
 * Relações entre agrupamentos diferentes do layout (as linhas longas) ficam mais
 * discretas em repouso: fração da opacidade e da espessura normais. Com a
 * relação acesa pela seleção, ambas voltam a 1.
 */
export const CROSS_CLUSTER_ALPHA = 0.5
export const CROSS_CLUSTER_WIDTH = 0.8

const LINK_LIT_ALPHA = 0.95
/** Quanto das relações não relacionadas some com a seleção (nunca por completo). */
const LINK_FADE = 0.9

export function linkDash(kind: EdgeKind, scale: number): number[] {
  const dash = EDGE_LEGEND[kind].dash
  const px = 1 / scale
  return dash === 'dashed'
    ? [5 * px, 4 * px]
    : dash === 'dotted'
      ? [1.2 * px, 3.2 * px]
      : []
}

let dashScale = 0
let dashCache = new Map<EdgeKind, number[]>()

/** Traços em cache por escala: evita alocar um vetor por relação por quadro. */
function cachedDash(kind: EdgeKind, scale: number): number[] {
  if (scale !== dashScale) {
    dashScale = scale
    dashCache = new Map()
  }
  let dash = dashCache.get(kind)
  if (!dash) {
    dash = linkDash(kind, scale)
    dashCache.set(kind, dash)
  }
  return dash
}

interface Point {
  x: number
  y: number
}

function isPoint(value: unknown): value is Point {
  return (
    typeof value === 'object' &&
    value !== null &&
    'x' in value &&
    typeof value.x === 'number' &&
    'y' in value &&
    typeof value.y === 'number'
  )
}

function endId(value: unknown): string {
  return typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string'
    ? value.id
    : ''
}

/** A relação liga nós de agrupamentos diferentes do layout (dados do layout). */
export function isCrossCluster(
  clusterOf: ReadonlyMap<string, number> | undefined,
  sourceId: string,
  targetId: string,
): boolean {
  if (clusterOf === undefined) return false
  const a = clusterOf.get(sourceId)
  const b = clusterOf.get(targetId)
  return a !== undefined && b !== undefined && a !== b
}

export function paintLink(
  link: PaintLink,
  ctx: CanvasRenderingContext2D,
  scale: number,
  state: PaintState,
): void {
  if (!isPoint(link.source) || !isPoint(link.target)) return
  const motion = resolveMotion(state)
  const sourceId = endId(link.source)
  const targetId = endId(link.target)
  const reveal = motion.edgeReveal(sourceId, targetId)
  if (reveal <= 0.01) return
  const { palette, clusterOf } = state
  const lit = motion.edgeLit(link.id)
  const focus = motion.focus()
  const crossing = isCrossCluster(clusterOf, sourceId, targetId)
  const base =
    LINK_ALPHA[link.kind] *
    (1 - focus * LINK_FADE) *
    (crossing ? CROSS_CLUSTER_ALPHA : 1)
  const px = 1 / scale
  const width =
    LINK_WIDTH_PX[link.kind] *
    px *
    (crossing ? lerp(CROSS_CLUSTER_WIDTH, 1, lit) : 1)

  ctx.save()
  ctx.setLineDash(cachedDash(link.kind, scale))
  ctx.beginPath()
  ctx.moveTo(link.source.x, link.source.y)
  ctx.lineTo(link.target.x, link.target.y)
  ctx.strokeStyle = palette.edge
  ctx.lineWidth = width
  ctx.globalAlpha = reveal * lerp(base, LINK_LIT_ALPHA * 0.55, lit)
  ctx.stroke()
  if (lit > 0.01) {
    // A conexão real relacionada "acende": traço claro por cima, mais espesso.
    ctx.strokeStyle = palette.text
    ctx.lineWidth = width * (1 + 0.6 * lit)
    ctx.globalAlpha = reveal * lit * LINK_LIT_ALPHA
    ctx.stroke()
  }
  ctx.restore()
}
