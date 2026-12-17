import type { LayoutBounds, LayoutPoint } from './layout'

/* Matemática pura da câmera do Observatório (sem DOM nem biblioteca de grafos). */

/** Duração das transições de câmera; 0 com movimento reduzido. */
export const MOVE_MS = 350
/** Teto do zoom de enquadramento: poucos nós não viram um zoom exagerado. */
export const MAX_FIT_ZOOM = 2
/** Piso do zoom ao centralizar um nó (o zoom atual vale se for maior). */
export const CENTER_MIN_ZOOM = 1
/** Quanto o centro da câmera pode sair da carta, em fração do lado maior. */
export const PAN_MARGIN = 0.2

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

/** Padding do enquadramento, proporcional ao menor lado visível (em px). */
export function fitPadding(width: number, height: number): number {
  return clamp(Math.round(Math.min(width, height) * 0.08), 24, 72)
}

/** Mesma conta de `zoomToFit` da biblioteca: o que cabe com o padding dado. */
export function fitZoom(
  bounds: LayoutBounds,
  width: number,
  height: number,
  padding: number,
): number {
  const horizontal =
    (width - padding * 2) / Math.max(1, bounds.maxX - bounds.minX)
  const vertical =
    (height - padding * 2) / Math.max(1, bounds.maxY - bounds.minY)
  return Math.max(1e-6, Math.min(horizontal, vertical))
}

export function boundsCenter(bounds: LayoutBounds): LayoutPoint {
  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  }
}

export interface ZoomLimits {
  readonly min: number
  readonly max: number
}

/**
 * Limites de zoom coerentes com o tamanho do mundo: o mínimo deixa afastar um
 * pouco além do enquadramento total; o máximo permite ler os rótulos.
 */
export function zoomLimits(
  bounds: LayoutBounds | null,
  width: number,
  height: number,
): ZoomLimits {
  const fit =
    bounds === null
      ? 1
      : Math.min(
          MAX_FIT_ZOOM,
          fitZoom(bounds, width, height, fitPadding(width, height)),
        )
  return {
    min: Math.max(0.005, fit * 0.5),
    max: clamp(Math.max(4, fit * 3), 4, 10),
  }
}

/** Zoom ao centralizar: mantém o atual, com o piso confortável, até o máximo. */
export function centerZoom(current: number, max: number): number {
  return Math.min(max, Math.max(current, CENTER_MIN_ZOOM))
}

/**
 * Centro permitido para a câmera. Devolve `null` se `center` já está dentro da
 * carta (mais uma margem); senão, o ponto mais próximo permitido.
 */
export function clampCenter(
  center: LayoutPoint,
  bounds: LayoutBounds,
): LayoutPoint | null {
  const margin =
    Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * PAN_MARGIN
  const x = clamp(center.x, bounds.minX - margin, bounds.maxX + margin)
  const y = clamp(center.y, bounds.minY - margin, bounds.maxY + margin)
  return x === center.x && y === center.y ? null : { x, y }
}
