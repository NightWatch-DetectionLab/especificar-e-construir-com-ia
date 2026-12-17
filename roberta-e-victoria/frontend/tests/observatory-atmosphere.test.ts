import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AtmosphereController,
  getAtmosphereStats,
  resetAtmosphereStats,
} from '@/features/observatory/atmosphere'
import {
  CAMERA_MIN_INTERVAL_MS,
  DRIFT_MIN_INTERVAL_MS,
  MAX_ATMOSPHERE_STARS,
  MIN_VISIBLE_SHIFT_PX,
  STAR_LAYERS,
  createCameraChannel,
  driftOffset,
  generateAtmosphereStars,
  generateLayerStars,
  mulberry32,
  parallaxOffset,
  planPaint,
  positiveMod,
  tilePositions,
  wrapOrigin,
} from '@/features/observatory/atmosphere-model'
import { FALLBACK_PALETTE } from '@/features/observatory/canvas-palette'
import { fakeContext, manualTime } from './observatory-canvas-helpers'

/* Modelo puro da camada atmosférica: estrelas, deriva, parallax, wrap e frequência. */

const [FAR, NEAR] = STAR_LAYERS as [
  (typeof STAR_LAYERS)[number],
  (typeof STAR_LAYERS)[number],
]

describe('atmosfera · estrelas determinísticas em duas camadas', () => {
  it('o PRNG é determinístico e uniforme em [0, 1)', () => {
    const one = mulberry32(7)
    const two = mulberry32(7)
    for (let i = 0; i < 200; i += 1) {
      const value = one()
      expect(value).toBe(two())
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
    expect(mulberry32(7)()).not.toBe(mulberry32(8)())
  })

  it('duas chamadas geram exatamente as mesmas posições, tamanhos e brilhos', () => {
    expect(generateAtmosphereStars()).toEqual(generateAtmosphereStars())
    expect(generateLayerStars(FAR)).toEqual(generateLayerStars(FAR))
    expect(generateLayerStars(FAR)).not.toEqual(generateLayerStars(NEAR))
  })

  it('respeita o teto de estrelas somadas e a hierarquia das camadas', () => {
    const [far, near] = generateAtmosphereStars()
    expect(far!.length + near!.length).toBeLessThanOrEqual(MAX_ATMOSPHERE_STARS)
    // Distante: mais numerosa, menor e mais fraca. Próxima: maior e mais nítida.
    expect(far!.length).toBeGreaterThan(near!.length)
    const mean = (values: number[]) =>
      values.reduce((a, b) => a + b, 0) / values.length
    expect(mean(far!.map((s) => s.size))).toBeLessThan(
      mean(near!.map((s) => s.size)),
    )
    expect(mean(far!.map((s) => s.alpha))).toBeLessThan(
      mean(near!.map((s) => s.alpha)),
    )
  })

  it('posições normalizadas, tamanhos e brilhos dentro das faixas da camada', () => {
    for (const spec of STAR_LAYERS) {
      for (const star of generateLayerStars(spec)) {
        expect(star.u).toBeGreaterThanOrEqual(0)
        expect(star.u).toBeLessThan(1)
        expect(star.v).toBeGreaterThanOrEqual(0)
        expect(star.v).toBeLessThan(1)
        expect(star.size).toBeGreaterThanOrEqual(spec.sizeMin)
        expect(star.size).toBeLessThanOrEqual(spec.sizeMax)
        expect(star.alpha).toBeGreaterThanOrEqual(spec.alphaMin)
        expect(star.alpha).toBeLessThanOrEqual(spec.alphaMax)
      }
    }
  })

  it('o teto vale mesmo se a especificação pedir mais estrelas', () => {
    expect(
      generateLayerStars({ ...FAR, count: 9999 }).length,
    ).toBeLessThanOrEqual(MAX_ATMOSPHERE_STARS)
  })
})

describe('atmosfera · deriva e parallax', () => {
  it('a deriva é lentíssima: 0,6 a 1,5 px/s (distante) e 1,5 a 3 px/s (próxima)', () => {
    const speed = (spec: (typeof STAR_LAYERS)[number]) =>
      Math.hypot(spec.drift.x, spec.drift.y)
    expect(speed(FAR)).toBeGreaterThanOrEqual(0.6)
    expect(speed(FAR)).toBeLessThanOrEqual(1.5)
    expect(speed(NEAR)).toBeGreaterThanOrEqual(1.5)
    expect(speed(NEAR)).toBeLessThanOrEqual(3)
    expect(speed(NEAR)).toBeGreaterThan(speed(FAR))
  })

  it('a deriva é linear no tempo e sem aleatoriedade', () => {
    expect(driftOffset(NEAR, 0)).toEqual({ x: 0, y: 0 })
    expect(driftOffset(NEAR, 10)).toEqual(driftOffset(NEAR, 10))
    expect(driftOffset(NEAR, 10).x).toBeCloseTo(driftOffset(NEAR, 5).x * 2)
  })

  it('o parallax usa frações sutis e maior na camada próxima', () => {
    expect(FAR.parallax).toBeGreaterThanOrEqual(0.03)
    expect(FAR.parallax).toBeLessThanOrEqual(0.05)
    expect(NEAR.parallax).toBeGreaterThanOrEqual(0.08)
    expect(NEAR.parallax).toBeLessThanOrEqual(0.12)
    expect(NEAR.parallax).toBeGreaterThan(FAR.parallax)
  })

  it('o deslocamento é proporcional ao movimento da câmera e maior na camada próxima', () => {
    const still = parallaxOffset({ x: 0, y: 0, k: 1 }, NEAR.parallax)
    expect(still.x).toBeCloseTo(0)
    expect(still.y).toBeCloseTo(0)
    const camera = { x: 100, y: -40, k: 1 }
    const doubled = { x: 200, y: -80, k: 1 }
    const near = parallaxOffset(camera, NEAR.parallax)
    const far = parallaxOffset(camera, FAR.parallax)
    expect(parallaxOffset(doubled, NEAR.parallax).x).toBeCloseTo(near.x * 2)
    expect(parallaxOffset(doubled, NEAR.parallax).y).toBeCloseTo(near.y * 2)
    // O mundo anda no sentido oposto ao do centro da câmera; a camada acompanha.
    expect(near.x).toBeLessThan(0)
    expect(near.y).toBeGreaterThan(0)
    expect(Math.abs(near.x)).toBeGreaterThan(Math.abs(far.x))
    expect(Math.abs(near.y)).toBeGreaterThan(Math.abs(far.y))
    // Uma fração pequena do movimento da câmera na tela (centro * zoom).
    expect(Math.abs(near.x)).toBeLessThanOrEqual(100 * 0.12)
  })
})

describe('atmosfera · wrap sem saltos', () => {
  it('positiveMod fica sempre em [0, período), inclusive para negativos', () => {
    expect(positiveMod(-1, 10)).toBe(9)
    expect(positiveMod(10, 10)).toBe(0)
    expect(positiveMod(-10, 10)).toBe(0)
    expect(Object.is(positiveMod(-0, 10), 0)).toBe(true)
    expect(positiveMod(25.5, 10)).toBeCloseTo(5.5)
    expect(positiveMod(3, 0)).toBe(0)
  })

  it('a posição de uma estrela é contínua em torno do período (só o módulo salta)', () => {
    const width = 800
    let previous = positiveMod(width - 2, width)
    for (let step = 0; step < 40; step += 1) {
      const next = positiveMod(width - 2 + (step + 1) * 0.3, width)
      const jump = (next - previous + width) % width
      expect(jump).toBeCloseTo(0.3, 6)
      previous = next
    }
  })

  it('os blocos desenhados cobrem sempre todo o quadro, para qualquer deslocamento', () => {
    const width = 320
    const height = 200
    for (const x of [-1000.3, -320, -0.1, 0, 0.1, 319.9, 320, 5000.7]) {
      for (const y of [-401.2, -200, 0, 0.5, 199.99, 200, 777.7]) {
        const origin = wrapOrigin({ x, y }, width, height)
        const tiles = tilePositions(origin, width, height)
        expect(tiles.length).toBeGreaterThan(0)
        expect(tiles.length).toBeLessThanOrEqual(4)
        for (const px of [0, 1, 159.5, 319.9]) {
          for (const py of [0, 1, 99.5, 199.9]) {
            const covered = tiles.some(
              (t) =>
                px >= t.x && px < t.x + width && py >= t.y && py < t.y + height,
            )
            expect(covered).toBe(true)
          }
        }
      }
    }
  })
})

describe('atmosfera · limite de frequência', () => {
  const base = { cameraDirty: false, shift: 5 }

  it('só deriva: nunca mais de 30 quadros por segundo (relógio injetado)', () => {
    for (const hz of [60, 120, 144]) {
      const step = 1000 / hz
      let lastPaint = -Infinity
      let lastEval = -Infinity
      let paints = 0
      for (let t = 0; t < 1000; t += step) {
        const plan = planPaint({ ...base, now: t, lastPaint, lastEval })
        if (plan.evaluated) lastEval = t
        if (plan.reason !== null) {
          paints += 1
          lastPaint = t
        }
      }
      expect(paints).toBeGreaterThan(0)
      expect(paints).toBeLessThanOrEqual(
        Math.ceil(1000 / DRIFT_MIN_INTERVAL_MS),
      )
      expect(paints).toBeLessThanOrEqual(31)
    }
  })

  it('só deriva: não repinta quando o deslocamento é invisível', () => {
    const plan = planPaint({
      now: 1000,
      lastPaint: 0,
      lastEval: 0,
      cameraDirty: false,
      shift: MIN_VISIBLE_SHIFT_PX / 2,
    })
    expect(plan.reason).toBeNull()
    expect(plan.evaluated).toBe(true)
  })

  it('com a câmera em movimento: acompanha o quadro dela, no máximo 60 por segundo', () => {
    for (const hz of [30, 60, 120, 144]) {
      const step = 1000 / hz
      let lastPaint = -Infinity
      let paints = 0
      for (let t = 0; t < 1000; t += step) {
        const plan = planPaint({
          cameraDirty: true,
          shift: 0,
          now: t,
          lastPaint,
          lastEval: lastPaint,
        })
        if (plan.reason === 'camera') {
          paints += 1
          lastPaint = t
        }
      }
      expect(paints).toBeLessThanOrEqual(
        Math.ceil(1000 / CAMERA_MIN_INTERVAL_MS),
      )
      expect(paints).toBeLessThanOrEqual(61)
      if (hz <= 60) expect(paints).toBeGreaterThanOrEqual(hz - 1)
    }
  })
})

describe('atmosfera · canal da câmera', () => {
  it('guarda a transformação mais recente e avisa os ouvintes sem alocar estado', () => {
    const channel = createCameraChannel()
    const listener = vi.fn()
    const stop = channel.subscribe(listener)
    const reference = channel.current
    channel.publish({ x: 10, y: -5, k: 2 })
    expect(channel.current).toEqual({ x: 10, y: -5, k: 2 })
    expect(channel.current).toBe(reference)
    expect(listener).toHaveBeenCalledTimes(1)
    channel.publish({ x: 10, y: -5, k: 2 })
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    channel.publish({ x: 11, y: -5, k: 2 })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('ignora valores inválidos', () => {
    const channel = createCameraChannel({ x: 1, y: 2, k: 3 })
    const listener = vi.fn()
    channel.subscribe(listener)
    channel.publish({ x: Number.NaN, y: 0, k: 1 })
    channel.publish({ x: 0, y: Infinity, k: 1 })
    channel.publish({ x: 0, y: 0, k: 0 })
    channel.publish({ x: 0, y: 0, k: -1 })
    expect(channel.current).toEqual({ x: 1, y: 2, k: 3 })
    expect(listener).not.toHaveBeenCalled()
  })
})

/* ------------------------------------------------------------ controlador */

interface Harness {
  canvas: HTMLCanvasElement
  main: ReturnType<typeof fakeContext>
  surfaces: ReturnType<typeof fakeContext>[]
  time: ReturnType<typeof manualTime>
  camera: ReturnType<typeof createCameraChannel>
}

let visibility: 'visible' | 'hidden' = 'visible'

function setVisibility(next: 'visible' | 'hidden') {
  visibility = next
  document.dispatchEvent(new Event('visibilitychange'))
}

function harness(): Harness {
  const canvas = document.createElement('canvas')
  const main = fakeContext()
  const surfaces: ReturnType<typeof fakeContext>[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function (this: HTMLCanvasElement) {
      if (this === canvas) return main.ctx
      const surface = fakeContext()
      surfaces.push(surface)
      return surface.ctx
    } as never,
  )
  return {
    canvas,
    main,
    surfaces,
    time: manualTime(),
    camera: createCameraChannel(),
  }
}

function controller(
  h: Harness,
  options: { motion?: boolean; size?: [number, number]; dpr?: number } = {},
) {
  const instance = new AtmosphereController({
    canvas: h.canvas,
    camera: h.camera,
    palette: FALLBACK_PALETTE,
    motion: options.motion ?? true,
    clock: h.time.clock,
    scheduler: h.time.scheduler,
    devicePixelRatio: () => options.dpr ?? 1,
  })
  const [width, height] = options.size ?? [800, 600]
  instance.resize(width, height)
  return instance
}

/** Posições (x, y) de cada `drawImage` de bloco no último quadro pintado. */
function lastFrameTiles(h: Harness) {
  const calls = h.main.calls
  let start = calls.length - 1
  while (start >= 0 && calls[start]!.name !== 'setTransform') start -= 1
  return calls
    .slice(start + 1)
    .filter((c) => c.name === 'drawImage' && c.args.length === 3)
    .map((c) => ({ x: c.args[1] as number, y: c.args[2] as number }))
    .slice(1) // o primeiro é o campo opaco (base); depois, os blocos de estrelas
}

beforeEach(() => {
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
    () => visibility,
  )
  resetAtmosphereStats()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('atmosfera · controlador', () => {
  it('movimento reduzido (desligado): um único quadro e nenhum agendamento', () => {
    const h = harness()
    const atmosphere = controller(h, { motion: false })
    expect(atmosphere.state).toBe('static')
    expect(atmosphere.framesPainted).toBe(1)
    expect(h.time.requested()).toBe(0)
    // Câmera e tempo não mexem em nada.
    h.camera.publish({ x: 500, y: 300, k: 2 })
    h.time.frame(16)
    h.time.frame(1000)
    expect(atmosphere.framesPainted).toBe(1)
    expect(h.time.requested()).toBe(0)
    expect(getAtmosphereStats().rafRequests).toBe(0)
    expect(getAtmosphereStats().staticFrames).toBe(1)
    atmosphere.dispose()
  })

  it('sem canvas 2D (jsdom) fica inerte, sem falhar e sem agendar', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const canvas = document.createElement('canvas')
    const time = manualTime()
    const atmosphere = new AtmosphereController({
      canvas,
      camera: createCameraChannel(),
      palette: FALLBACK_PALETTE,
      motion: true,
      clock: time.clock,
      scheduler: time.scheduler,
    })
    expect(() => atmosphere.resize(800, 600)).not.toThrow()
    expect(() => atmosphere.setMotion(false)).not.toThrow()
    expect(() => atmosphere.setPalette({ ...FALLBACK_PALETTE })).not.toThrow()
    expect(atmosphere.state).toBe('unavailable')
    expect(time.requested()).toBe(0)
    expect(() => atmosphere.dispose()).not.toThrow()
  })

  it('com movimento, a deriva repinta no máximo 30 vezes por segundo (e só o que se vê)', () => {
    const h = harness()
    const atmosphere = controller(h)
    expect(atmosphere.state).toBe('running')
    const before = atmosphere.framesPainted
    // 2 s de quadros de 16 ms.
    for (let i = 0; i < 125; i += 1) h.time.frame(16)
    const painted = atmosphere.framesPainted - before
    expect(painted).toBeGreaterThan(5)
    expect(painted).toBeLessThanOrEqual(60)
    expect(getAtmosphereStats().cameraFrames).toBe(0)
    expect(getAtmosphereStats().driftFrames).toBe(painted)
    expect(h.time.pending()).toBe(1)
    atmosphere.dispose()
  })

  it('com a câmera em movimento repinta no ritmo do quadro dela (até 60 por segundo)', () => {
    const h = harness()
    const atmosphere = controller(h)
    resetAtmosphereStats()
    for (let i = 1; i <= 60; i += 1) {
      h.camera.publish({ x: i * 4, y: 0, k: 1 })
      h.time.frame(16)
    }
    const stats = getAtmosphereStats()
    expect(stats.cameraFrames).toBe(60)
    // Quadros mais rápidos que 15 ms não repintam a cada vez.
    resetAtmosphereStats()
    for (let i = 1; i <= 60; i += 1) {
      h.camera.publish({ x: 300 + i * 4, y: 0, k: 1 })
      h.time.frame(8)
    }
    expect(getAtmosphereStats().cameraFrames).toBeLessThanOrEqual(32)
    expect(getAtmosphereStats().cameraFrames).toBeGreaterThan(15)
    atmosphere.dispose()
  })

  it('o parallax desloca a camada próxima mais que a distante, sem escalar', () => {
    const h = harness()
    const atmosphere = controller(h)
    h.camera.publish({ x: 100, y: 0, k: 1 })
    h.time.frame(16)
    const tiles = lastFrameTiles(h)
    // Distante (4 blocos), depois próxima (4 blocos). Origem x = 800 + offset.
    const far = tiles.slice(0, 4).map((t) => t.x)
    const near = tiles.slice(4, 8).map((t) => t.x)
    const farShift = Math.max(...far.filter((x) => x < 0)) // negativo, pequeno
    const nearShift = Math.max(...near.filter((x) => x < 0))
    expect(Math.abs(nearShift)).toBeGreaterThan(Math.abs(farShift))
    expect(nearShift).toBeCloseTo(0.016 * NEAR.drift.x - 100 * NEAR.parallax, 3)
    expect(farShift).toBeCloseTo(0.016 * FAR.drift.x - 100 * FAR.parallax, 3)
    // Sem escala: os blocos são desenhados no tamanho original (3 argumentos).
    expect(
      h.main.calls.filter((c) => c.name === 'scale' || c.name === 'transform'),
    ).toHaveLength(0)
    atmosphere.dispose()
  })

  it('desligar e religar o movimento não faz as estrelas saltarem', () => {
    const h = harness()
    const atmosphere = controller(h)
    h.camera.publish({ x: 100, y: 0, k: 1 })
    h.time.frame(16)
    atmosphere.setMotion(false)
    expect(atmosphere.state).toBe('static')
    expect(h.time.pending()).toBe(0)
    const painted = atmosphere.framesPainted
    h.camera.publish({ x: 500, y: 0, k: 1 })
    h.time.frame(16)
    expect(atmosphere.framesPainted).toBe(painted)
    atmosphere.setMotion(true)
    expect(atmosphere.state).toBe('running')
    h.camera.publish({ x: 520, y: 0, k: 1 })
    h.time.frame(16)
    const near = lastFrameTiles(h)
      .slice(4, 8)
      .map((t) => t.x)
      .filter((x) => x < 0)
    // Deriva acumulada em dois quadros ativos; parallax só dos 20 px depois de religar.
    expect(near[0]).toBeCloseTo(
      0.032 * NEAR.drift.x - (100 + 20) * NEAR.parallax,
      3,
    )
    atmosphere.dispose()
  })

  it('suspende o laço com a aba oculta e retoma, repintando uma vez, ao voltar', () => {
    const h = harness()
    const atmosphere = controller(h)
    expect(h.time.pending()).toBe(1)
    setVisibility('hidden')
    expect(atmosphere.state).toBe('paused')
    expect(h.time.pending()).toBe(0)
    const painted = atmosphere.framesPainted
    h.time.frame(5000)
    expect(atmosphere.framesPainted).toBe(painted)
    setVisibility('visible')
    expect(atmosphere.state).toBe('running')
    expect(h.time.pending()).toBe(1)
    h.time.frame(16)
    expect(atmosphere.framesPainted).toBe(painted + 1)
    atmosphere.dispose()
  })

  it('a pausa longa não vira salto da deriva', () => {
    const h = harness()
    const atmosphere = controller(h)
    h.camera.publish({ x: 1, y: 1, k: 1 })
    h.time.frame(16)
    const before = lastFrameTiles(h)
    setVisibility('hidden')
    h.time.set(h.time.now() + 600_000)
    setVisibility('visible')
    h.time.frame(16)
    const after = lastFrameTiles(h)
    const jump = Math.abs((after[4]?.x ?? 0) - (before[4]?.x ?? 0))
    expect(jump).toBeLessThan(1)
    atmosphere.dispose()
  })

  it('ao desmontar cancela o quadro agendado e remove os ouvintes', () => {
    const h = harness()
    const atmosphere = controller(h)
    expect(h.time.pending()).toBe(1)
    const cancel = vi.spyOn(h.time.scheduler, 'cancel')
    atmosphere.dispose()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(h.time.pending()).toBe(0)
    expect(atmosphere.state).toBe('disposed')
    const requested = h.time.requested()
    const painted = atmosphere.framesPainted
    setVisibility('hidden')
    setVisibility('visible')
    h.camera.publish({ x: 9, y: 9, k: 1 })
    h.time.frame(16)
    expect(h.time.requested()).toBe(requested)
    expect(atmosphere.framesPainted).toBe(painted)
    expect(getAtmosphereStats().instances).toBe(0)
  })

  it('pré-renderiza as camadas: por quadro só drawImage, sem gradientes nem novos canvases', () => {
    const h = harness()
    const atmosphere = controller(h)
    // base, vinheta e duas camadas de estrelas (+ dois brilhos da base).
    const created = h.surfaces.length
    expect(created).toBeGreaterThanOrEqual(4)
    const gradients = () =>
      [h.main, ...h.surfaces].reduce(
        (sum, c) =>
          sum +
          c.count('createRadialGradient') +
          c.count('createLinearGradient'),
        0,
      )
    const baseline = gradients()
    for (let i = 0; i < 90; i += 1) {
      h.camera.publish({ x: i, y: 0, k: 1 })
      h.time.frame(16)
    }
    expect(h.surfaces.length).toBe(created)
    expect(gradients()).toBe(baseline)
    expect(h.main.count('arc')).toBe(0)
    expect(h.main.count('fillRect')).toBe(0)
    expect(h.main.count('drawImage')).toBeGreaterThan(90 * 8)
    atmosphere.dispose()
  })

  it('refaz o cache só ao mudar tamanho, razão de pixels ou tema (razão limitada a 2)', () => {
    const h = harness()
    const atmosphere = controller(h, { dpr: 3, size: [400, 300] })
    expect(h.canvas.width).toBe(800)
    expect(h.canvas.height).toBe(600)
    const created = h.surfaces.length
    atmosphere.resize(400, 300)
    expect(h.surfaces.length).toBe(created)
    atmosphere.resize(500, 300)
    expect(h.surfaces.length).toBeGreaterThan(created)
    expect(h.canvas.width).toBe(1000)
    const afterResize = h.surfaces.length
    atmosphere.setPalette({ ...FALLBACK_PALETTE })
    expect(h.surfaces.length).toBe(afterResize)
    atmosphere.setPalette({ ...FALLBACK_PALETTE, bg: '#010101' })
    expect(h.surfaces.length).toBeGreaterThan(afterResize)
    atmosphere.dispose()
  })

  it('as cores vêm da paleta: estrelas neutras (text), nunca o pêssego (marker)', () => {
    const h = harness()
    const atmosphere = controller(h)
    const colors = [h.main, ...h.surfaces].flatMap((c) =>
      c.colors.map((color) => String(color).toLowerCase()),
    )
    expect(colors).toContain(FALLBACK_PALETTE.text.toLowerCase())
    expect(colors).toContain(FALLBACK_PALETTE.bg.toLowerCase())
    expect(colors).not.toContain(FALLBACK_PALETTE.marker.toLowerCase())
    atmosphere.dispose()
  })

  it('publica o estado e as medidas no canvas e nos contadores agregados', () => {
    const h = harness()
    const atmosphere = controller(h)
    expect(h.canvas.dataset.state).toBe('running')
    for (let i = 0; i < 20; i += 1) {
      h.camera.publish({ x: i, y: 0, k: 1 })
      h.time.frame(16)
    }
    const stats = getAtmosphereStats()
    expect(stats.instances).toBe(1)
    expect(stats.running).toBe(1)
    expect(stats.frames).toBeGreaterThanOrEqual(20)
    expect(stats.ticks).toBeGreaterThanOrEqual(20)
    expect(stats.rafRequests).toBeGreaterThanOrEqual(20)
    expect(stats.avgMs).toBeGreaterThanOrEqual(0)
    expect(stats.maxMs).toBeGreaterThanOrEqual(stats.avgMs)
    expect(Number(h.canvas.dataset.frames)).toBeGreaterThan(0)
    expect(h.canvas.dataset.avgMs).toBeDefined()
    atmosphere.setMotion(false)
    expect(h.canvas.dataset.state).toBe('static')
    expect(getAtmosphereStats().running).toBe(0)
    resetAtmosphereStats()
    expect(getAtmosphereStats().frames).toBe(0)
    atmosphere.dispose()
  })
})
