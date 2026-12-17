import type { CanvasPalette } from './canvas-palette'
import type { MotionSample } from './canvas-motion'
import type { Highlight } from './graph-data'
import { drawnRadius } from './node-glyph'
import type { NodeKind } from './types'

/*
  Rótulos do canvas por contexto: o que aparece depende do zoom, da seleção e do
  hover, em tamanho constante na tela, sem sobreposição e dentro de um orçamento
  por quadro. Tudo é texto puro desenhado com `fillText` (nunca HTML), em
  monoespaçada (IPs, contas e IDs).

  Regras (zoom = escala da câmera)
  - selecionado e sob o cursor: sempre.
  - alerta: a partir de zoom 0,3 ("sempre que o zoom permitir").
  - IP e conta do destaque: a partir de 0,5; fora do destaque: a partir de 0,9.
  - evento: a partir de 2,2; se for vizinho da seleção, a partir de 1,1.
  - nós esmaecidos pela seleção não ganham rótulo (salvo o do cursor).
  Prioridade na colisão: selecionado, cursor, alertas, vizinhos da seleção,
  IPs e contas (mais eventos primeiro), eventos. Um rótulo que colide com outro
  já aceito no quadro é omitido. No máximo `LABEL_BUDGET` por quadro.
*/

export const LABEL_FONT_PX = 11
export const LABEL_MAX_CHARS = 26
export const LABEL_BUDGET = 90
/** Avanço de cada caractere da JetBrains Mono (e das monoespaçadas comuns), em em. */
export const LABEL_CHAR_EM = 0.6
export const LABEL_GAP_PX = 3

export const LABEL_MIN_ZOOM = {
  alert: 0.3,
  related: 0.5,
  entity: 0.9,
  relatedEvent: 1.1,
  event: 2.2,
} as const

export interface LabelNode {
  readonly id: string
  readonly kind: NodeKind
  readonly label: string
  readonly events: number
  readonly x?: number
  readonly y?: number
}

export interface WorldRect {
  readonly minX: number
  readonly maxX: number
  readonly minY: number
  readonly maxY: number
}

export interface LabelInput {
  readonly scale: number
  readonly selectedId: string | null
  readonly highlight: Highlight | null
  readonly motion: MotionSample
  /** Região visível (mundo); `null` não descarta nada. */
  readonly viewport?: WorldRect | null
}

export interface LabelBox {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

export interface PlannedLabel {
  readonly node: LabelNode
  readonly text: string
  readonly x: number
  readonly y: number
  readonly alpha: number
  readonly priority: number
  readonly box: LabelBox
}

export function labelText(label: string): string {
  return label.length > LABEL_MAX_CHARS
    ? `${label.slice(0, LABEL_MAX_CHARS - 1)}…`
    : label
}

/** Menor número = mais prioritário; `null` = sem rótulo neste contexto. */
export function labelPriority(
  node: LabelNode,
  input: Pick<LabelInput, 'scale' | 'selectedId' | 'highlight' | 'motion'>,
): number | null {
  const { scale, selectedId, highlight, motion } = input
  if (node.id === selectedId) return 0
  if (node.id === motion.hoveredId) return 1
  const related = highlight?.nodeIds.has(node.id) === true
  if (highlight !== null && !related) return null
  switch (node.kind) {
    case 'alert':
      return scale >= LABEL_MIN_ZOOM.alert ? 2 : null
    case 'ip':
    case 'account':
      if (related) return scale >= LABEL_MIN_ZOOM.related ? 3 : null
      return scale >= LABEL_MIN_ZOOM.entity ? 5 : null
    case 'event':
      if (related) return scale >= LABEL_MIN_ZOOM.relatedEvent ? 4 : null
      return scale >= LABEL_MIN_ZOOM.event ? 6 : null
  }
}

export function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
}

/**
 * Caixa do rótulo (mundo), centrada abaixo do nó (pelo raio desenhado, com o
 * mínimo em pixels), com uma folga de 2 px.
 */
export function labelBox(
  node: LabelNode,
  text: string,
  scale: number,
): LabelBox {
  const font = LABEL_FONT_PX / scale
  const half = (text.length * LABEL_CHAR_EM * font) / 2 + 2 / scale
  const top = (node.y ?? 0) + drawnRadius(node, scale) + LABEL_GAP_PX / scale
  return {
    x0: (node.x ?? 0) - half,
    x1: (node.x ?? 0) + half,
    y0: top - 1 / scale,
    y1: top + font * 1.25 + 1 / scale,
  }
}

/**
 * Escolhe os rótulos do quadro: filtra por contexto, ordena por prioridade e
 * aceita em ordem os que não colidem. Função pura (sem canvas).
 */
export function planLabels(
  nodes: readonly LabelNode[],
  input: LabelInput,
  budget: number = LABEL_BUDGET,
): PlannedLabel[] {
  const { scale, motion, viewport } = input
  const margin = 160 / scale
  const candidates: { node: LabelNode; priority: number; order: number }[] = []
  nodes.forEach((node, order) => {
    if (typeof node.x !== 'number' || typeof node.y !== 'number') return
    if (
      viewport &&
      (node.x < viewport.minX - margin ||
        node.x > viewport.maxX + margin ||
        node.y < viewport.minY - margin ||
        node.y > viewport.maxY + margin)
    )
      return
    const priority = labelPriority(node, input)
    if (priority === null) return
    if (motion.reveal(node.id) < 0.05) return
    candidates.push({ node, priority, order })
  })
  candidates.sort(
    (a, b) =>
      a.priority - b.priority ||
      b.node.events - a.node.events ||
      a.order - b.order,
  )

  const placed: PlannedLabel[] = []
  for (const { node, priority } of candidates) {
    if (placed.length >= budget) break
    const text = labelText(node.label)
    const box = labelBox(node, text, scale)
    if (placed.some((other) => boxesOverlap(box, other.box))) continue
    const alpha = motion.reveal(node.id) * (1 - motion.dim(node.id))
    if (alpha < 0.05) continue
    placed.push({
      node,
      text,
      x: node.x ?? 0,
      y: box.y0 + 1 / scale,
      alpha,
      priority,
      box,
    })
  }
  return placed
}

/** Pinta os rótulos planejados: contorno na cor do fundo e preenchimento claro. */
export function paintLabels(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  labels: readonly PlannedLabel[],
): void {
  if (labels.length === 0) return
  const px = 1 / scale
  ctx.save()
  ctx.font = `${LABEL_FONT_PX * px}px 'NW JetBrains Mono', ui-monospace, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3 * px
  for (const label of labels) {
    ctx.globalAlpha = label.alpha * (label.priority <= 2 ? 1 : 0.82)
    ctx.strokeStyle = palette.bg
    ctx.strokeText(label.text, label.x, label.y)
    ctx.fillStyle = palette.text
    ctx.fillText(label.text, label.x, label.y)
  }
  ctx.restore()
}
