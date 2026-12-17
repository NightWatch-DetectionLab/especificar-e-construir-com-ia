import { act, render, screen, waitFor } from '@testing-library/react'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getAtmosphereStats,
  resetAtmosphereStats,
} from '@/features/observatory/atmosphere'
import { GraphCanvas } from '@/features/observatory/components/graph-canvas'
import type { CanvasController } from '@/features/observatory/canvas-types'
import {
  FALLBACK_PALETTE,
  readCanvasPalette,
} from '@/features/observatory/canvas-palette'
import { toForceData } from '@/features/observatory/graph-data'
import { buildGraph } from '@/features/observatory'
import { resultFromSample } from './alerts-helpers'
import { fakeContext, manualTime } from './observatory-canvas-helpers'

/*
  A camada atmosférica dentro do GraphCanvas: canvas irmão atrás do canvas de
  dados, laço fora do React, câmera por canal imperativo, movimento ligado e
  desligado, movimento reduzido, visibilidade e desmontagem. A biblioteca de
  grafos é um dublê; o relógio e o `requestAnimationFrame` são manuais.
*/

interface GraphProps {
  backgroundColor: string
  onZoom: (transform: { k: number; x: number; y: number }) => void
  onRenderFramePre: (ctx: CanvasRenderingContext2D, scale: number) => void
  ref?: { current: unknown }
}

const mock = vi.hoisted(() => ({
  props: null as unknown,
  renders: 0,
  methods: { zoomToFit: vi.fn(), zoom: vi.fn(), centerAt: vi.fn() },
}))

vi.mock('react-force-graph-2d', async () => {
  const { useImperativeHandle } = await import('react')
  return {
    default: (props: GraphProps) => {
      mock.props = props
      mock.renders += 1
      useImperativeHandle(props.ref, () => mock.methods)
      return <div data-testid="force-graph" />
    },
  }
})

const graph = () => mock.props as GraphProps

const frame = { width: 900, height: 600 }
let time: ReturnType<typeof manualTime>
let surfaces: ReturnType<typeof fakeContext>[] = []
let visibility: 'visible' | 'hidden' = 'visible'

type CanvasProps = ComponentProps<typeof GraphCanvas>

function baseProps(overrides: Partial<CanvasProps> = {}): CanvasProps {
  const controllerRef: { current: CanvasController | null } = { current: null }
  return {
    data: toForceData(buildGraph(resultFromSample('04'))),
    palette: readCanvasPalette(),
    highlight: null,
    selectedId: null,
    reducedMotion: false,
    // Sem animação do canvas de dados: isola o laço da atmosfera.
    animate: false,
    onPickNode: vi.fn(),
    controllerRef,
    onStatusChange: vi.fn(),
    ...overrides,
  }
}

async function show(overrides: Partial<CanvasProps> = {}) {
  const props = baseProps(overrides)
  const view = render(<GraphCanvas {...props} />)
  await screen.findByTestId('force-graph')
  await waitFor(() => expect(props.controllerRef.current).not.toBeNull())
  return { ...view, props }
}

const atmosphere = () =>
  document.querySelector<HTMLCanvasElement>(
    '[data-slot="observatory-atmosphere"]',
  )!
const frameElement = () =>
  document.querySelector<HTMLElement>('[data-slot="observatory-canvas"]')!

beforeEach(() => {
  frame.width = 900
  frame.height = 600
  mock.props = null
  mock.renders = 0
  visibility = 'visible'
  surfaces = []
  time = manualTime()
  resetAtmosphereStats()
  vi.clearAllMocks()
  mock.methods.centerAt.mockImplementation(() => undefined)
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => frame.width,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => frame.height,
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    (() => {
      const surface = fakeContext()
      surfaces.push(surface)
      return surface.ctx
    }) as never,
  )
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
    () => visibility,
  )
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
    time.scheduler.request(() => callback(time.now())),
  )
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) =>
    time.scheduler.cancel(id),
  )
  vi.spyOn(performance, 'now').mockImplementation(() => time.now())
})

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('atmosfera · camada independente atrás do canvas de dados', () => {
  it('é um canvas irmão, antes do canvas de dados, decorativo e sem interação', async () => {
    await show()
    const layer = atmosphere()
    expect(layer.tagName).toBe('CANVAS')
    expect(layer.getAttribute('aria-hidden')).toBe('true')
    expect(layer.className).toContain('pointer-events-none')
    expect(layer.className).toContain('absolute')
    expect(layer.className).toContain('inset-0')
    expect(layer.parentElement).toBe(frameElement())
    // Atrás: vem antes, no DOM, do contêiner do canvas de dados (mesmo nível).
    const data = frameElement().querySelector(
      '[data-slot="observatory-canvas-surface"]',
    )!.parentElement!
    expect(data.parentElement).toBe(frameElement())
    expect(
      layer.compareDocumentPosition(data) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(frameElement().hasAttribute('data-backdrop')).toBe(false)
  })

  it('o canvas de dados tem fundo transparente; o campo é da atmosfera', async () => {
    await show()
    expect(graph().backgroundColor).toBe('transparent')
    // A atmosfera pintou o campo na cor do tema (bg da paleta).
    const colors = surfaces.flatMap((s) => s.colors.map(String))
    expect(colors).toContain(readCanvasPalette().bg)
    const { ctx, count } = fakeContext()
    graph().onRenderFramePre(ctx, 1)
    expect(count('fillRect')).toBe(0)
    expect(count('drawImage')).toBe(0)
  })

  it('o campo acompanha o tema (paleta nova repinta a atmosfera)', async () => {
    const { rerender, props } = await show()
    const before = surfaces.length
    const light = { ...FALLBACK_PALETTE, bg: '#0a1030' }
    rerender(<GraphCanvas {...props} palette={light} />)
    expect(surfaces.length).toBeGreaterThan(before)
    expect(surfaces.flatMap((s) => s.colors.map(String))).toContain('#0a1030')
    expect(graph().backgroundColor).toBe('transparent')
  })

  it('a câmera chega à atmosfera sem nenhuma renderização do React', async () => {
    await show()
    expect(atmosphere().dataset.state).toBe('running')
    const renders = mock.renders
    resetAtmosphereStats()
    act(() => {
      for (let i = 1; i <= 50; i += 1)
        graph().onZoom({ k: 1 + i / 100, x: i * 3, y: i })
    })
    expect(mock.renders).toBe(renders)
    // Quadros da câmera: o laço pinta no ritmo dela, e o React segue parado.
    for (let i = 1; i <= 30; i += 1) {
      graph().onZoom({ k: 1.5, x: 150 + i * 2, y: 50 })
      time.frame(16)
    }
    expect(getAtmosphereStats().cameraFrames).toBeGreaterThanOrEqual(25)
    expect(mock.renders).toBe(renders)
    // Deriva ambiente também não renderiza.
    for (let i = 0; i < 125; i += 1) time.frame(16)
    expect(mock.renders).toBe(renders)
  })

  it('com movimento reduzido: um único quadro estático e nenhum rAF da atmosfera', async () => {
    await show({ reducedMotion: true })
    expect(frameElement().dataset.ambientMotion).toBe('off')
    expect(atmosphere().dataset.state).toBe('static')
    act(() => graph().onZoom({ k: 2, x: 80, y: 40 }))
    for (let i = 0; i < 100; i += 1) time.frame(16)
    const stats = getAtmosphereStats()
    expect(stats.staticFrames).toBe(1)
    expect(stats.frames).toBe(1)
    expect(stats.rafRequests).toBe(0)
    expect(time.requested()).toBe(0)
  })

  it('sem canvas 2D (jsdom) não falha e o grafo continua', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    await show()
    expect(screen.getByTestId('force-graph')).toBeTruthy()
    expect(atmosphere().dataset.state).toBe('unavailable')
    expect(getAtmosphereStats().rafRequests).toBe(0)
  })

  it('ambientMotion liga e desliga a deriva e o parallax; desligado, o fundo fica estático', async () => {
    const { rerender, props } = await show()
    expect(frameElement().dataset.ambientMotion).toBe('on')
    expect(atmosphere().dataset.state).toBe('running')
    rerender(<GraphCanvas {...props} ambientMotion={false} />)
    expect(frameElement().dataset.ambientMotion).toBe('off')
    expect(atmosphere().dataset.state).toBe('static')
    const painted = getAtmosphereStats().frames
    act(() => graph().onZoom({ k: 2, x: 500, y: 500 }))
    for (let i = 0; i < 60; i += 1) time.frame(16)
    expect(getAtmosphereStats().frames).toBe(painted)
    expect(time.pending()).toBe(0)
    rerender(<GraphCanvas {...props} ambientMotion />)
    expect(atmosphere().dataset.state).toBe('running')
    expect(time.pending()).toBe(1)
  })

  it('suspende com a aba oculta e retoma ao voltar', async () => {
    await show()
    visibility = 'hidden'
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(atmosphere().dataset.state).toBe('paused')
    expect(time.pending()).toBe(0)
    visibility = 'visible'
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(atmosphere().dataset.state).toBe('running')
    expect(time.pending()).toBe(1)
  })

  it('ao desmontar cancela o quadro agendado e remove ouvintes', async () => {
    const { unmount } = await show()
    expect(time.pending()).toBe(1)
    expect(getAtmosphereStats().instances).toBe(1)
    unmount()
    expect(window.cancelAnimationFrame).toHaveBeenCalled()
    expect(time.pending()).toBe(0)
    expect(getAtmosphereStats().instances).toBe(0)
    const requested = time.requested()
    document.dispatchEvent(new Event('visibilitychange'))
    time.frame(16)
    expect(time.requested()).toBe(requested)
  })

  it('o texto de carregamento aparece acima da atmosfera (posicionado)', async () => {
    const props = baseProps()
    render(<GraphCanvas {...props} />)
    const status = screen.queryByRole('status')
    if (status) expect(status.className).toContain('relative')
    await screen.findByTestId('force-graph')
  })
})

describe('atmosfera · guardas estáticas do código', () => {
  const root = join(process.cwd(), 'src')
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name)
      return statSync(full).isDirectory()
        ? walk(full)
        : /\.(ts|tsx)$/.test(name)
          ? [full]
          : []
    })
  const files = walk(root).map((file) => ({
    file,
    text: readFileSync(file, 'utf8'),
  }))
  const observatory = join(root, 'features', 'observatory')
  const atmosphereFiles = files.filter(
    ({ file }) =>
      file.startsWith(observatory) &&
      /atmosphere/.test(file.slice(observatory.length)),
  )

  it('as variantes antigas, o seletor e a leitura de ?fundo= não existem mais', () => {
    expect(
      files.filter(({ text }) =>
        /BackdropVariant|BackdropSelector|readBackdropParam|backdropSearch|BACKDROP_OPTIONS|BACKDROP_PARAM|data-backdrop/.test(
          text,
        ),
      ),
    ).toEqual([])
    expect(
      files.filter(({ file }) => file.endsWith('backdrop-selector.tsx')),
    ).toEqual([])
    expect(files.filter(({ text }) => /['"`?&]fundo=/.test(text))).toEqual([])
  })

  it('o laço da atmosfera vive fora do React e sem aleatoriedade em execução', () => {
    expect(atmosphereFiles.length).toBeGreaterThanOrEqual(3)
    const controller = atmosphereFiles.find(({ file }) =>
      file.endsWith('atmosphere.ts'),
    )!
    expect(controller.text).not.toMatch(/from 'react'/)
    expect(controller.text).toMatch(/requestAnimationFrame|scheduler/)
    for (const { file, text } of atmosphereFiles) {
      expect(text, file).not.toMatch(/Math\.random|crypto\.getRandomValues/)
      expect(text, file).not.toMatch(/console\./)
      expect(text, file).not.toMatch(/localStorage|sessionStorage/)
    }
  })

  it('a camada em React não guarda estado por quadro', () => {
    const layer = atmosphereFiles.find(({ file }) =>
      file.endsWith('atmosphere-layer.tsx'),
    )!
    expect(layer.text).not.toMatch(/useState|useReducer|setState/)
  })

  it('nenhum HEX nem rgb() colorido nos arquivos da atmosfera (só máscaras pretas)', () => {
    for (const { file, text } of atmosphereFiles) {
      expect(/#[0-9a-fA-F]{3,8}\b/.test(text), file).toBe(false)
      for (const match of text.matchAll(/\brgba?\(([^)]*)\)/g))
        expect(match[1]!.replace(/\s/g, ''), file).toMatch(
          /^0,0,0(,[\d.]+|,\$\{[^}]+\})?$/,
        )
    }
  })
})
