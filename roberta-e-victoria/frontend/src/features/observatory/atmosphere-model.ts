import type { CameraChannel, CameraTransform } from './canvas-types'

/*
  Modelo puro da camada atmosférica do Observatório (sem DOM, sem canvas, sem
  relógio): duas camadas de estrelas neutras em profundidades diferentes, com
  posições determinísticas (PRNG semeado), deriva ambiente lentíssima e
  parallax sutil da câmera. Nada aqui é aleatório em tempo de execução, e nada
  influencia posições, relações, seleção ou legibilidade dos dados: a camada é
  decorativa e vive atrás do canvas de dados.

  O desenho (`atmosphere.ts`) só aplica estas funções.
*/

/** PRNG determinístico (mulberry32): mesma semente, mesma sequência. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Vec2 {
  readonly x: number
  readonly y: number
}

/** Teto de estrelas somadas das duas camadas (na tela, não no mundo). */
export const MAX_ATMOSPHERE_STARS = 300

export interface StarLayerSpec {
  readonly id: 'far' | 'near'
  readonly seed: number
  readonly count: number
  /** Diâmetro na tela, em px CSS. */
  readonly sizeMin: number
  readonly sizeMax: number
  /** Opacidade do ponto mais tênue e do mais claro. */
  readonly alphaMin: number
  readonly alphaMax: number
  /** Fração do movimento da câmera que a camada acompanha. */
  readonly parallax: number
  /** Deriva ambiente, em px CSS por segundo (fixa: sem aleatoriedade em execução). */
  readonly drift: Vec2
}

/*
  Distante: menores, mais fracas e mais numerosas; deriva ~0,98 px/s; parallax
  0,04. Próxima: um pouco maiores e mais nítidas, menos numerosas; deriva
  ~2,3 px/s; parallax 0,10. 150 + 84 = 234 estrelas.
*/
export const STAR_LAYERS: readonly StarLayerSpec[] = [
  {
    id: 'far',
    seed: 0x4e57a1,
    count: 150,
    sizeMin: 0.5,
    sizeMax: 0.9,
    alphaMin: 0.22,
    alphaMax: 0.5,
    parallax: 0.04,
    drift: { x: 0.9, y: 0.4 },
  },
  {
    id: 'near',
    seed: 0x4e57b2,
    count: 84,
    sizeMin: 0.9,
    sizeMax: 1.5,
    alphaMin: 0.45,
    alphaMax: 0.8,
    parallax: 0.1,
    drift: { x: 2.1, y: 0.9 },
  },
]

/**
 * Estrela em coordenadas normalizadas do bloco (u e v em [0, 1)): o mesmo campo
 * serve a qualquer tamanho de quadro e se repete sem emendas (wrap).
 */
export interface AtmosphereStar {
  readonly u: number
  readonly v: number
  /** Diâmetro na tela, em px CSS. */
  readonly size: number
  readonly alpha: number
}

/** Estrelas determinísticas da camada: mesma especificação, mesma saída. */
export function generateLayerStars(
  spec: StarLayerSpec,
): readonly AtmosphereStar[] {
  const random = mulberry32(spec.seed)
  const total = Math.min(spec.count, MAX_ATMOSPHERE_STARS)
  const stars: AtmosphereStar[] = []
  for (let i = 0; i < total; i += 1) {
    const u = random()
    const v = random()
    // O quadrado concentra as estrelas nos tamanhos e brilhos menores.
    const size = spec.sizeMin + random() ** 2 * (spec.sizeMax - spec.sizeMin)
    const alpha =
      spec.alphaMin + random() ** 1.5 * (spec.alphaMax - spec.alphaMin)
    stars.push({ u, v, size, alpha })
  }
  return stars
}

/** Todas as estrelas das duas camadas, na ordem de `STAR_LAYERS`. */
export function generateAtmosphereStars(): readonly (readonly AtmosphereStar[])[] {
  return STAR_LAYERS.map(generateLayerStars)
}

/* ------------------------------------------------------------------ movimento */

/** Módulo sempre em [0, period): sem salto no cruzamento do zero. */
export function positiveMod(value: number, period: number): number {
  if (!(period > 0)) return 0
  const result = value % period
  return result < 0 ? result + period : result === 0 ? 0 : result
}

/** Deslocamento de deriva ambiente depois de `seconds` de movimento ativo. */
export function driftOffset(spec: StarLayerSpec, seconds: number): Vec2 {
  return { x: spec.drift.x * seconds, y: spec.drift.y * seconds }
}

/**
 * Deslocamento de parallax, em px: quanto o conteúdo do mundo se move na tela
 * com a câmera (-centro * zoom) vezes a fração da camada. Proporcional ao
 * movimento da câmera; maior na camada próxima. O zoom entra só como fator do
 * deslocamento do centro, sem escalar a camada.
 */
export function parallaxOffset(camera: CameraTransform, factor: number): Vec2 {
  return {
    x: -camera.x * camera.k * factor,
    y: -camera.y * camera.k * factor,
  }
}

/** Origem do bloco com wrap: deslocamento reduzido ao período do quadro. */
export function wrapOrigin(offset: Vec2, width: number, height: number): Vec2 {
  return { x: positiveMod(offset.x, width), y: positiveMod(offset.y, height) }
}

/**
 * Posições (canto superior esquerdo) em que o bloco precisa ser desenhado para
 * cobrir o quadro `width` x `height` a partir da origem com wrap. Até quatro;
 * blocos que ficam inteiramente fora do quadro são omitidos.
 */
export function tilePositions(
  origin: Vec2,
  width: number,
  height: number,
): Vec2[] {
  const xs = origin.x === 0 ? [0] : [origin.x - width, origin.x]
  const ys = origin.y === 0 ? [0] : [origin.y - height, origin.y]
  return ys.flatMap((y) => xs.map((x) => ({ x, y })))
}

/* ------------------------------------------------------- frequência de quadros */

/** Só deriva: no máximo 30 quadros por segundo. */
export const DRIFT_MIN_INTERVAL_MS = 33
/** Com a câmera em movimento: acompanha o quadro dela (no máximo 60 por segundo). */
export const CAMERA_MIN_INTERVAL_MS = 15
/** Deriva só repinta quando algo anda ao menos isto (px CSS): evita trabalho invisível. */
export const MIN_VISIBLE_SHIFT_PX = 0.2
/** Um intervalo maior que isto (aba escondida, pausa) não vira salto da deriva. */
export const MAX_DRIFT_STEP_MS = 100

export type PaintReason = 'camera' | 'drift' | null

/**
 * Decide se este quadro de agenda repinta a atmosfera.
 * - Câmera em movimento: repinta ao ritmo do quadro dela (>= 15 ms entre quadros).
 * - Só deriva: avalia a cada 33 ms e repinta se algo se moveu o bastante.
 */
export function planPaint(input: {
  readonly now: number
  readonly lastPaint: number
  readonly lastEval: number
  readonly cameraDirty: boolean
  /** Maior deslocamento (px CSS) desde o último quadro pintado. */
  readonly shift: number
}): { readonly reason: PaintReason; readonly evaluated: boolean } {
  if (input.cameraDirty) {
    return input.now - input.lastPaint >= CAMERA_MIN_INTERVAL_MS
      ? { reason: 'camera', evaluated: true }
      : { reason: null, evaluated: false }
  }
  if (input.now - input.lastEval < DRIFT_MIN_INTERVAL_MS)
    return { reason: null, evaluated: false }
  return {
    reason: input.shift >= MIN_VISIBLE_SHIFT_PX ? 'drift' : null,
    evaluated: true,
  }
}

/* ------------------------------------------------------------ canal da câmera */

const finite = (value: number): boolean => Number.isFinite(value)

/** Canal imperativo da câmera: valor mais recente e ouvintes, sem React. */
export function createCameraChannel(
  initial: CameraTransform = { x: 0, y: 0, k: 1 },
): CameraChannel {
  const current = { x: initial.x, y: initial.y, k: initial.k }
  const listeners = new Set<() => void>()
  return {
    current,
    publish(next) {
      if (!finite(next.x) || !finite(next.y) || !finite(next.k) || next.k <= 0)
        return
      if (next.x === current.x && next.y === current.y && next.k === current.k)
        return
      current.x = next.x
      current.y = next.y
      current.k = next.k
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
