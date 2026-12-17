import type { LegendEntry } from './legend'
import type { NodeKind } from './types'

/*
  Geometria única dos glifos de nó, compartilhada pelo canvas (`canvas-draw.ts`)
  e pelo DOM (`ShapeIcon`: legenda, filtros, lista e painel de detalhes). A
  forma e a textura de cada tipo vêm de `LEGEND`; aqui só vive o desenho, numa
  caixa de 24 unidades (a mesma `viewBox` do ícone SVG). Dados puros, sem DOM.

  Escala: o círculo ocupa o raio `GLYPH_RADIUS` (9). O canvas usa o "raio
  nominal" `r` do nó e aplica `r / GLYPH_RADIUS` a todas as medidas.
*/

export type GlyphShape = LegendEntry['shape']
export type GlyphTexture = LegendEntry['texture']

export const GLYPH_BOX = 24
export const GLYPH_CENTER = 12
export const GLYPH_RADIUS = 9

export type Point2 = readonly [number, number]

export type ShapeGeometry =
  | { readonly type: 'circle'; readonly r: number }
  | {
      readonly type: 'rect'
      readonly x: number
      readonly y: number
      readonly width: number
      readonly height: number
      readonly rx: number
    }
  | { readonly type: 'polygon'; readonly points: readonly Point2[] }

export const SHAPE_GEOMETRY: Readonly<Record<GlyphShape, ShapeGeometry>> = {
  circle: { type: 'circle', r: 9 },
  square: { type: 'rect', x: 4, y: 4, width: 16, height: 16, rx: 1 },
  diamond: {
    type: 'polygon',
    points: [
      [12, 1.5],
      [22.5, 12],
      [12, 22.5],
      [1.5, 12],
    ],
  },
  triangle: {
    type: 'polygon',
    points: [
      [12, 3],
      [22, 20.5],
      [2, 20.5],
    ],
  },
}

export type TextureGeometry =
  | { readonly type: 'none' }
  | { readonly type: 'ring'; readonly r: number; readonly strokeWidth: number }
  | {
      readonly type: 'dots'
      readonly r: number
      readonly points: readonly Point2[]
    }
  | {
      readonly type: 'stripes'
      readonly strokeWidth: number
      readonly lines: readonly (readonly [number, number, number, number])[]
    }

export const TEXTURE_GEOMETRY: Readonly<Record<GlyphTexture, TextureGeometry>> =
  {
    solid: { type: 'none' },
    ring: { type: 'ring', r: 4.5, strokeWidth: 1.8 },
    dots: {
      type: 'dots',
      r: 1.5,
      points: [
        [9, 9],
        [15, 9],
        [9, 15],
        [15, 15],
      ],
    },
    stripes: {
      type: 'stripes',
      strokeWidth: 1.5,
      lines: [
        [10.5, 11, 13.5, 11],
        [8.5, 14.5, 15.5, 14.5],
        [7, 18, 17, 18],
      ],
    },
  }

/** Pontos do polígono no formato do atributo `points` do SVG. */
export function polygonPoints(points: readonly Point2[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(' ')
}

/*
  Tamanhos do canvas. Coerentes por tipo: alerta maior, evento menor; IP e
  conta crescem só um pouco com a contagem de eventos (com teto), sem halos.
  O raio em unidades do mundo (`nodeRadius`) é só a base: na tela o raio
  desenhado nunca fica abaixo do mínimo em pixels do tipo (para os nós
  continuarem legíveis na visão geral, com o grafo inteiro enquadrado) nem
  acima do teto (para não incharem ao aproximar). A hierarquia por tipo vale
  em toda escala: mínimos e tetos seguem a mesma ordem alerta > IP > conta >
  evento. A pegada reservada pelo layout (`footprintRadius`) continua maior
  que o raio de mundo; só na visão muito afastada o mínimo em pixels excede a
  pegada, e então a folga entre vizinhos absorve a diferença.
*/
const BASE_RADIUS: Readonly<Record<NodeKind, number>> = {
  alert: 9,
  ip: 6.2,
  account: 5.6,
  event: 4.2,
}

/** Raio mínimo, em pixels de tela, de cada tipo de nó (independe do zoom). */
export const NODE_MIN_PX: Readonly<Record<NodeKind, number>> = {
  alert: 6.5,
  ip: 5,
  account: 4.5,
  event: 3.8,
}

/** Raio máximo, em pixels de tela, de cada tipo de nó (teto ao aproximar). */
export const NODE_MAX_PX: Readonly<Record<NodeKind, number>> = {
  alert: 16,
  ip: 12.5,
  account: 11.5,
  event: 8.5,
}

/** Raio de tela a partir do qual a textura (furo) é legível. */
export const TEXTURE_MIN_PX = 5.5

export const MAX_GROWTH = 2.5

export function nodeRadius(node: {
  readonly kind: NodeKind
  readonly events: number
}): number {
  const base = BASE_RADIUS[node.kind]
  if (node.kind === 'ip' || node.kind === 'account')
    return base + Math.min(MAX_GROWTH, Math.log2(node.events + 1) * 0.45)
  return base
}

/** Raio na tela (px) de um nó na escala dada: `nodeRadius` limitado por tipo. */
export function screenRadiusPx(
  node: { readonly kind: NodeKind; readonly events: number },
  scale: number,
): number {
  const raw = nodeRadius(node) * scale
  return Math.min(NODE_MAX_PX[node.kind], Math.max(NODE_MIN_PX[node.kind], raw))
}

/**
 * Raio desenhado, em unidades do mundo: `max(raio_mundo × escala, mínimo_px)`
 * dividido pela escala, com o teto do tipo. É o raio que o canvas, os anéis, os
 * rótulos e a área de clique usam.
 */
export function drawnRadius(
  node: { readonly kind: NodeKind; readonly events: number },
  scale: number,
): number {
  return screenRadiusPx(node, scale) / scale
}

/** Desenha o contorno do glifo no canvas, centrado em (x, y), raio nominal r. */
export function traceShape(
  ctx: CanvasRenderingContext2D,
  shape: GlyphShape,
  x: number,
  y: number,
  r: number,
): void {
  const k = r / GLYPH_RADIUS
  const geometry = SHAPE_GEOMETRY[shape]
  ctx.beginPath()
  switch (geometry.type) {
    case 'circle':
      ctx.arc(x, y, geometry.r * k, 0, Math.PI * 2)
      break
    case 'rect':
      ctx.rect(
        x + (geometry.x - GLYPH_CENTER) * k,
        y + (geometry.y - GLYPH_CENTER) * k,
        geometry.width * k,
        geometry.height * k,
      )
      break
    case 'polygon': {
      geometry.points.forEach(([px, py], index) => {
        const tx = x + (px - GLYPH_CENTER) * k
        const ty = y + (py - GLYPH_CENTER) * k
        if (index === 0) ctx.moveTo(tx, ty)
        else ctx.lineTo(tx, ty)
      })
      ctx.closePath()
      break
    }
  }
}

/**
 * Desenha a textura (furo) sobre o corpo do nó, com a cor do fundo. `minPx` é o
 * raio mínimo na tela para a textura aparecer: em nós pequenos ela vira ruído
 * e a forma já distingue o tipo.
 */
export function paintTexture(
  ctx: CanvasRenderingContext2D,
  texture: GlyphTexture,
  x: number,
  y: number,
  r: number,
  hole: string,
  scale: number,
  minPx = TEXTURE_MIN_PX,
): void {
  const geometry = TEXTURE_GEOMETRY[texture]
  if (geometry.type === 'none' || r * scale < minPx) return
  const k = r / GLYPH_RADIUS
  const at = (px: number, py: number): [number, number] => [
    x + (px - GLYPH_CENTER) * k,
    y + (py - GLYPH_CENTER) * k,
  ]
  const width = (units: number) => Math.max(units * k, 0.8 / scale)
  ctx.strokeStyle = hole
  ctx.fillStyle = hole
  switch (geometry.type) {
    case 'ring': {
      const [cx, cy] = at(GLYPH_CENTER, GLYPH_CENTER)
      ctx.lineWidth = width(geometry.strokeWidth)
      ctx.beginPath()
      ctx.arc(cx, cy, geometry.r * k, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'dots': {
      ctx.beginPath()
      for (const [px, py] of geometry.points) {
        const [cx, cy] = at(px, py)
        ctx.moveTo(cx + geometry.r * k, cy)
        ctx.arc(cx, cy, geometry.r * k, 0, Math.PI * 2)
      }
      ctx.fill()
      break
    }
    case 'stripes': {
      ctx.lineWidth = width(geometry.strokeWidth)
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const [x1, y1, x2, y2] of geometry.lines) {
        const [ax, ay] = at(x1, y1)
        const [bx, by] = at(x2, y2)
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
      }
      ctx.stroke()
      ctx.lineCap = 'butt'
      break
    }
  }
}
