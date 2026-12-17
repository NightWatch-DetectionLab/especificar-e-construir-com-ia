import type { CanvasPalette } from './canvas-palette'

/*
  Instrumentação do fundo do canvas de dados: retícula fina, anéis concêntricos,
  eixos com ticks e três órbitas inclinadas, tudo em coordenadas de mundo para
  ficar alinhado ao grafo em pan e zoom. É a parte do fundo que acompanha os
  dados; é decorativa (sem interatividade, sem aparência de entidade) e barata
  (sem partículas, sem animação, sem blur por quadro). Pintada em
  `onRenderFramePre`, atrás das relações e dos nós, sobre um canvas transparente.

  O restante da composição (campo azul-noite, brilhos difusos, vinheta e as duas
  camadas de estrelas, com deriva lenta e parallax) vive numa camada própria
  atrás do canvas de dados: `atmosphere.ts` e `atmosphere-layer.tsx`. Assim a
  decoração animada nunca redesenha o canvas de dados.

  Linguagem: carta celeste do universo visual NightWatch (nível operacional):
  linhas de 1 px, órbitas inclinadas a 22,5 graus com traço contínuo, pontilhado
  e tracejado, retícula de coordenadas, tudo em tons de azul-noite e lavanda, e
  nenhum pêssego (o pêssego é só da estrela de evidência).

  As cores vêm só da paleta de tokens (`--obs-*`, `--nav-*`).
*/

export interface BackdropContext {
  /** Largura do canvas em px CSS. */
  readonly width: number
  /** Altura do canvas em px CSS. */
  readonly height: number
  /** Raio (mundo) que envolve a carta; dimensiona anéis e órbitas. */
  readonly worldRadius: number
}

export const DEFAULT_BACKDROP_CONTEXT: BackdropContext = {
  width: 640,
  height: 448,
  worldRadius: 420,
}

/* ------------------------------------------------------------------ utilitários */

export const smoothstep = (
  value: number,
  low: number,
  high: number,
): number => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

export interface View {
  readonly dpr: number
  readonly minX: number
  readonly maxX: number
  readonly minY: number
  readonly maxY: number
}

/** Região do mundo visível e razão de pixels, a partir da transformação do contexto. */
export function viewOf(
  ctx: CanvasRenderingContext2D,
  scale: number,
  context: BackdropContext,
): View {
  const read =
    typeof ctx.getTransform === 'function' ? ctx.getTransform() : undefined
  const matrix = read && Number.isFinite(read.a) && read.a > 0 ? read : null
  const dpr = matrix ? matrix.a / scale : 1
  const tx = matrix ? matrix.e / dpr : context.width / 2
  const ty = matrix ? matrix.f / dpr : context.height / 2
  return {
    dpr,
    minX: -tx / scale,
    maxX: (context.width - tx) / scale,
    minY: -ty / scale,
    maxY: (context.height - ty) / scale,
  }
}

/* ------------------------------------------------------------------ instrumentação */

const GRID_BASE = 60
const GRID_MIN_PX = 34
const RING_BASE = 90
const RING_MIN_PX = 44
const OUTER_MAX = RING_BASE * 60
const TILT = -Math.PI / 8

/**
 * Passo (mundo) que mantém o espaçamento na tela entre `minPx` e `2 * minPx`.
 * `minPower` impede subdividir abaixo de `base * 2 ** minPower` ao aproximar.
 */
export function gridStep(
  base: number,
  scale: number,
  minPx: number,
  minPower = -Infinity,
): { step: number; px: number } {
  const power = Math.max(minPower, Math.ceil(Math.log2(minPx / (base * scale))))
  const step = base * 2 ** power
  return { step, px: step * scale }
}

function paintGrid(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  view: View,
  strength: number,
): void {
  const { step, px } = gridStep(GRID_BASE, scale, GRID_MIN_PX)
  const columns = (view.maxX - view.minX) / step
  const rows = (view.maxY - view.minY) / step
  if (columns > 220 || rows > 220) return
  // Linhas de índice par existem também no nível mais grosso; as ímpares
  // aparecem suavemente quando o zoom aproxima (sem "estalo" de troca de nível).
  const odd = smoothstep(px, GRID_MIN_PX, GRID_MIN_PX * 2)
  ctx.strokeStyle = palette.grid
  ctx.lineWidth = 1 / scale
  for (const parity of [0, 1]) {
    ctx.globalAlpha = (parity === 0 ? 0.85 : 0.85 * odd) * strength
    if (ctx.globalAlpha <= 0.01) continue
    ctx.beginPath()
    for (let i = Math.ceil(view.minX / step); i * step <= view.maxX; i += 1) {
      if (Math.abs(i % 2) !== parity) continue
      ctx.moveTo(i * step, view.minY)
      ctx.lineTo(i * step, view.maxY)
    }
    for (let j = Math.ceil(view.minY / step); j * step <= view.maxY; j += 1) {
      if (Math.abs(j % 2) !== parity) continue
      ctx.moveTo(view.minX, j * step)
      ctx.lineTo(view.maxX, j * step)
    }
    ctx.stroke()
  }
}

function paintRings(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  outer: number,
  strength: number,
): void {
  const { step } = gridStep(RING_BASE, scale, RING_MIN_PX, 0)
  ctx.lineWidth = 1 / scale
  ctx.strokeStyle = palette.grid
  ctx.globalAlpha = strength
  ctx.beginPath()
  for (let at = step, ring = 1; at < outer; at += step, ring += 1) {
    if (ring % 4 === 0) continue
    ctx.moveTo(at, 0)
    ctx.arc(0, 0, at, 0, Math.PI * 2)
  }
  ctx.stroke()
  // Anéis de referência (a cada quatro) e o anel externo: um pouco mais claros.
  ctx.strokeStyle = palette.edge
  ctx.globalAlpha = 0.22 * strength
  ctx.beginPath()
  for (let at = step * 4; at < outer; at += step * 4) {
    ctx.moveTo(at, 0)
    ctx.arc(0, 0, at, 0, Math.PI * 2)
  }
  ctx.moveTo(outer, 0)
  ctx.arc(0, 0, outer, 0, Math.PI * 2)
  ctx.stroke()
}

function paintAxes(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  view: View,
  outer: number,
  strength: number,
): void {
  const px = 1 / scale
  ctx.strokeStyle = palette.edge
  ctx.lineWidth = px
  ctx.globalAlpha = 0.3 * strength
  ctx.beginPath()
  ctx.moveTo(-outer, 0)
  ctx.lineTo(outer, 0)
  ctx.moveTo(0, -outer)
  ctx.lineTo(0, outer)
  ctx.stroke()

  // Ticks ao longo dos eixos (a cada quarto de passo de anel) e na borda.
  const { step } = gridStep(RING_BASE, scale, RING_MIN_PX, 0)
  const tick = step / 4
  ctx.globalAlpha = 0.38 * strength
  ctx.beginPath()
  const nearX = view.minY <= 0 && view.maxY >= 0
  const nearY = view.minX <= 0 && view.maxX >= 0
  for (let i = 1; i * tick <= outer; i += 1) {
    const long = i % 4 === 0
    const half = (long ? 5 : 2.5) * px
    const at = i * tick
    for (const sign of [-1, 1]) {
      const x = sign * at
      if (nearX && x >= view.minX && x <= view.maxX) {
        ctx.moveTo(x, -half)
        ctx.lineTo(x, half)
      }
      const y = sign * at
      if (nearY && y >= view.minY && y <= view.maxY) {
        ctx.moveTo(-half, y)
        ctx.lineTo(half, y)
      }
    }
  }
  // Marcas a cada 10 graus no anel externo; mais longas a cada 30.
  for (let mark = 0; mark < 36; mark += 1) {
    const angle = (mark * Math.PI) / 18
    const long = mark % 3 === 0
    const inner = outer - (long ? 14 : 7) * px
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
  }
  ctx.stroke()
}

/** Órbitas inclinadas a 22,5 graus (grafismo oficial): contínua, pontilhada e tracejada. */
function paintOrbits(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  outer: number,
  strength: number,
): void {
  const px = 1 / scale
  const orbits = [
    { rx: outer * 0.94, dash: [] as number[], alpha: 0.2 },
    { rx: outer * 0.72, dash: [2 * px, 7 * px], alpha: 0.26 },
    { rx: outer * 0.48, dash: [16 * px, 10 * px], alpha: 0.2 },
  ]
  ctx.strokeStyle = palette.orbit
  ctx.lineWidth = px
  for (const orbit of orbits) {
    ctx.globalAlpha = orbit.alpha * strength
    ctx.setLineDash(orbit.dash)
    ctx.beginPath()
    ctx.ellipse(0, 0, orbit.rx, orbit.rx * 0.43, TILT, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.setLineDash([])
}

function paintInstrumentation(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  view: View,
  worldRadius: number,
  strength: number,
): void {
  paintGrid(ctx, scale, palette, view, strength)
  // Anel externo fixo (não depende do zoom): múltiplo do passo-base.
  const outer = Math.min(
    OUTER_MAX,
    Math.ceil(Math.max(worldRadius * 1.25, RING_BASE * 4) / RING_BASE) *
      RING_BASE,
  )
  paintRings(ctx, scale, palette, outer, strength)
  paintAxes(ctx, scale, palette, view, outer, strength)
  paintOrbits(ctx, scale, palette, outer, strength)
}

/* ------------------------------------------------------------------ entrada */

/** Intensidade da instrumentação: discreta, para não competir com o grafo. */
const STRENGTH = 0.85

/**
 * Pinta a instrumentação do fundo. Assume o contexto no espaço do mundo (como
 * em `onRenderFramePre`). O estado do contexto é restaurado.
 */
export function paintBackdrop(
  ctx: CanvasRenderingContext2D,
  scale: number,
  palette: CanvasPalette,
  context: BackdropContext = DEFAULT_BACKDROP_CONTEXT,
): void {
  const view = viewOf(ctx, scale, context)
  ctx.save()
  paintInstrumentation(ctx, scale, palette, view, context.worldRadius, STRENGTH)
  ctx.restore()
}
