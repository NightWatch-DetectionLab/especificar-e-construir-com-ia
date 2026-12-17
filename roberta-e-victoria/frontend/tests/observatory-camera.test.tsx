import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GraphCanvas } from '@/features/observatory/components/graph-canvas'
import type { CanvasController } from '@/features/observatory/canvas-types'
import { fitPadding, zoomLimits } from '@/features/observatory/camera'
import { readCanvasPalette } from '@/features/observatory/canvas-palette'
import { toForceData, type ForceData } from '@/features/observatory/graph-data'
import { buildGraph } from '@/features/observatory'
import { computeLayout } from '@/features/observatory/layout'
import { applyFilters } from '@/features/observatory/selection'
import { resultFromSample } from './alerts-helpers'

/* Câmera e interação do canvas. A biblioteca de grafos é um dublê que expõe as
   props recebidas e os métodos imperativos (`zoomToFit`, `zoom`, `centerAt`). */

interface GraphNodeProp {
  id: string
  kind: string
  x: number
  y: number
  fx: number
  fy: number
}

interface GraphProps {
  graphData: { nodes: GraphNodeProp[]; links: unknown[] }
  width: number
  height: number
  minZoom: number
  maxZoom: number
  warmupTicks: number
  cooldownTicks: number
  enableNodeDrag: boolean
  enablePanInteraction: boolean
  enableZoomInteraction: boolean
  onEngineStop?: unknown
  onNodeClick: (node: { id: string }) => void
  onBackgroundClick: () => void
  onZoom: (transform: { k: number; x: number; y: number }) => void
  onZoomEnd: (transform: { k: number; x: number; y: number }) => void
  nodeCanvasObject: (
    node: GraphNodeProp,
    ctx: CanvasRenderingContext2D,
    scale: number,
  ) => void
  backgroundColor: string
  ref?: { current: unknown }
}

const mock = vi.hoisted(() => ({
  props: null as unknown,
  zoom: 1,
  methods: {
    zoomToFit: vi.fn(),
    zoom: vi.fn(),
    centerAt: vi.fn(),
  },
}))

vi.mock('react-force-graph-2d', async () => {
  const { useImperativeHandle } = await import('react')
  return {
    default: (props: GraphProps) => {
      mock.props = props
      useImperativeHandle(props.ref, () => mock.methods)
      return <div data-testid="force-graph" />
    },
  }
})

const paintNode = vi.hoisted(() => vi.fn())
vi.mock('@/features/observatory/canvas-draw', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/observatory/canvas-draw')
  >()),
  paintNode,
}))

const graph = () => mock.props as GraphProps

/* Medida do quadro: jsdom não tem layout, então ela é simulada. */
const frame = { width: 900, height: 600 }
let resizeCallbacks: (() => void)[] = []

function resizeTo(width: number, height: number) {
  frame.width = width
  frame.height = height
  act(() => resizeCallbacks.forEach((callback) => callback()))
}

function setReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

const forceData = (sample: Parameters<typeof resultFromSample>[0] = '04') =>
  toForceData(buildGraph(resultFromSample(sample)))

type CanvasProps = ComponentProps<typeof GraphCanvas>

function baseProps(overrides: Partial<CanvasProps> = {}) {
  const controllerRef: { current: CanvasController | null } = { current: null }
  const props: CanvasProps = {
    data: forceData(),
    palette: readCanvasPalette(),
    highlight: null,
    selectedId: null,
    reducedMotion: false,
    onPickNode: vi.fn(),
    controllerRef,
    onStatusChange: vi.fn(),
    ...overrides,
  }
  return { props, controllerRef }
}

async function show(overrides: Partial<CanvasProps> = {}) {
  const { props, controllerRef } = baseProps(overrides)
  const view = render(<GraphCanvas {...props} />)
  await screen.findByTestId('force-graph')
  await waitFor(() => expect(controllerRef.current).not.toBeNull())
  return { ...view, props, controllerRef }
}

const positionsOf = () =>
  new Map(graph().graphData.nodes.map((node) => [node.id, [node.x, node.y]]))

beforeEach(() => {
  frame.width = 900
  frame.height = 600
  resizeCallbacks = []
  mock.zoom = 1
  mock.props = null
  vi.clearAllMocks()
  mock.methods.zoom.mockImplementation((value?: number) =>
    value === undefined ? mock.zoom : undefined,
  )
  mock.methods.centerAt.mockImplementation((x?: number) =>
    x === undefined ? { x: 0, y: 0 } : undefined,
  )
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
      constructor(callback: () => void) {
        resizeCallbacks.push(callback)
      }
      observe() {}
      disconnect() {}
    },
  )
  setReducedMotion(false)
})

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  vi.unstubAllGlobals()
})

describe('GraphCanvas · enquadramento só com medidas reais', () => {
  it('com o quadro medido, enquadra uma vez, sem animação, com padding proporcional', async () => {
    await show()
    expect(graph().width).toBe(900)
    expect(graph().height).toBe(600)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
    expect(mock.methods.zoomToFit).toHaveBeenCalledWith(0, fitPadding(900, 600))
  })

  it('sem medida real (0×0) não enquadra; enquadra quando o ResizeObserver mede', async () => {
    frame.width = 0
    frame.height = 0
    await show()
    expect(mock.methods.zoomToFit).not.toHaveBeenCalled()
    expect(graph().width).toBe(640) // reserva só para desenhar
    resizeTo(1000, 640)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
    expect(mock.methods.zoomToFit).toHaveBeenCalledWith(
      0,
      fitPadding(1000, 640),
    )
    expect(graph().width).toBe(1000)
  })

  it('não usa onEngineStop: não existe motor para "terminar"', async () => {
    await show()
    expect(graph().onEngineStop).toBeUndefined()
    expect(graph().warmupTicks).toBe(0)
    expect(graph().cooldownTicks).toBe(0)
  })

  it('entrega posições fixas e finitas (fx/fy) calculadas antes de pintar', async () => {
    await show()
    const { nodes } = graph().graphData
    expect(nodes.length).toBeGreaterThan(10)
    for (const node of nodes) {
      expect(Number.isFinite(node.x)).toBe(true)
      expect(Number.isFinite(node.y)).toBe(true)
      expect(node.fx).toBe(node.x)
      expect(node.fy).toBe(node.y)
    }
  })

  it('o zoom mínimo e o máximo seguem o tamanho do mundo', async () => {
    await show()
    const data = forceData()
    const expected = zoomLimits(
      computeLayout({ nodes: data.nodes, links: data.links }).bounds,
      900,
      600,
    )
    expect(graph().minZoom).toBe(expected.min)
    expect(graph().maxZoom).toBe(expected.max)
    expect(graph().minZoom).toBeGreaterThan(0)
    expect(graph().minZoom).toBeLessThan(graph().maxZoom)
  })
})

describe('GraphCanvas · câmera separada das entidades', () => {
  it('desliga o arrasto de nós e liga pan e zoom', async () => {
    await show()
    expect(graph().enableNodeDrag).toBe(false)
    expect(graph().enablePanInteraction).toBe(true)
    expect(graph().enableZoomInteraction).toBe(true)
  })

  it('o arrasto continua desligado com movimento reduzido', async () => {
    setReducedMotion(true)
    await show({ reducedMotion: true })
    expect(graph().enableNodeDrag).toBe(false)
  })

  it('clicar ou tocar num nó seleciona; clicar no fundo limpa a seleção', async () => {
    const onPickNode = vi.fn()
    const onClearSelection = vi.fn()
    await show({ onPickNode, onClearSelection })
    graph().onNodeClick({ id: 'alert:1:0' })
    expect(onPickNode).toHaveBeenCalledWith('alert:1:0')
    expect(onClearSelection).not.toHaveBeenCalled()
    graph().onBackgroundClick()
    expect(onClearSelection).toHaveBeenCalledTimes(1)
  })

  it('clicar no fundo sem onClearSelection não faz nada', async () => {
    await show()
    expect(() => graph().onBackgroundClick()).not.toThrow()
  })
})

describe('GraphCanvas · o que não reenquadra', () => {
  it('troca de tema, de seleção e de destaque não refazem o enquadramento', async () => {
    const { props, rerender } = await show()
    const before = positionsOf()
    mock.methods.zoomToFit.mockClear()
    const dark = { ...props.palette, bg: '#05070d', text: '#ffffff' }
    rerender(<GraphCanvas {...props} palette={dark} />)
    // O campo (cor do tema) vive na camada atmosférica: o canvas de dados é transparente.
    expect(graph().backgroundColor).toBe('transparent')
    rerender(<GraphCanvas {...props} palette={dark} selectedId="alert:1:0" />)
    rerender(
      <GraphCanvas {...props} palette={props.palette} selectedId={null} />,
    )
    expect(mock.methods.zoomToFit).not.toHaveBeenCalled()
    expect(positionsOf()).toEqual(before)
  })

  it('filtros só ocultam nós: quem continua visível mantém exatamente a posição', async () => {
    const graphModel = buildGraph(resultFromSample('04'))
    const full = toForceData(graphModel)
    const { props, rerender } = await show({ data: full })
    const before = positionsOf()
    mock.methods.zoomToFit.mockClear()
    const filtered: ForceData = toForceData(
      applyFilters(graphModel, { kinds: ['alert', 'ip'], evidenceOnly: true }),
    )
    rerender(<GraphCanvas {...props} data={filtered} />)
    const visible = positionsOf()
    expect(visible.size).toBe(filtered.nodes.length)
    expect(visible.size).toBeLessThan(before.size)
    for (const [id, point] of visible) expect(point).toEqual(before.get(id))
    rerender(<GraphCanvas {...props} data={toForceData(graphModel)} />)
    expect(positionsOf()).toEqual(before)
    expect(mock.methods.zoomToFit).not.toHaveBeenCalled()
  })

  it('a biblioteca só recebe ligações entre nós presentes', async () => {
    const graphModel = buildGraph(resultFromSample('04'))
    const filtered = toForceData(applyFilters(graphModel, { kinds: ['alert'] }))
    // Mesmo com ligações soltas na entrada, a biblioteca só recebe pares válidos.
    const withStray: ForceData = {
      nodes: filtered.nodes,
      links: [...toForceData(graphModel).links],
    }
    await show({ data: withStray })
    const ids = new Set(graph().graphData.nodes.map((node) => node.id))
    for (const link of graph().graphData.links as {
      source: string
      target: string
    }[]) {
      expect(ids.has(link.source)).toBe(true)
      expect(ids.has(link.target)).toBe(true)
    }
  })

  it('um novo conjunto de dados (datasetKey) refaz o enquadramento', async () => {
    const { props, rerender } = await show({ datasetKey: 1 })
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
    rerender(<GraphCanvas {...props} datasetKey={1} />)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
    rerender(<GraphCanvas {...props} data={forceData('01')} datasetKey={2} />)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(2)
    expect(mock.methods.zoomToFit).toHaveBeenLastCalledWith(
      0,
      fitPadding(900, 600),
    )
  })

  it('ao voltar à visão (remontagem) enquadra de novo, com as mesmas posições', async () => {
    const first = await show()
    const before = positionsOf()
    first.unmount()
    mock.methods.zoomToFit.mockClear()
    await show()
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
    expect(positionsOf()).toEqual(before)
  })
})

describe('GraphCanvas · redimensionamento', () => {
  it('sem gesto do usuário, refaz o enquadramento com suavidade', async () => {
    await show()
    mock.methods.zoomToFit.mockClear()
    resizeTo(1200, 700)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
    expect(mock.methods.zoomToFit).toHaveBeenCalledWith(
      350,
      fitPadding(1200, 700),
    )
  })

  it('com movimento reduzido o reenquadramento é imediato (duração 0)', async () => {
    setReducedMotion(true)
    await show({ reducedMotion: true })
    mock.methods.zoomToFit.mockClear()
    resizeTo(1200, 700)
    expect(mock.methods.zoomToFit).toHaveBeenCalledWith(
      0,
      fitPadding(1200, 700),
    )
  })

  it('depois de o usuário mexer na câmera, preserva o centro (não reenquadra)', async () => {
    await show()
    const surface = document.querySelector(
      '[data-slot="observatory-canvas-surface"]',
    )!
    fireEvent.pointerDown(surface)
    act(() => graph().onZoom({ k: 2, x: 10, y: 10 }))
    act(() => graph().onZoomEnd({ k: 2, x: 10, y: 10 }))
    mock.methods.zoomToFit.mockClear()
    resizeTo(1200, 700)
    expect(mock.methods.zoomToFit).not.toHaveBeenCalled()
  })

  it('cliques que não são do botão principal não contam como gesto de câmera', async () => {
    await show()
    const surface = document.querySelector(
      '[data-slot="observatory-canvas-surface"]',
    )!
    fireEvent.pointerDown(surface, { button: 2 })
    act(() => graph().onZoom({ k: 2, x: 10, y: 10 }))
    mock.methods.zoomToFit.mockClear()
    resizeTo(1200, 700)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
  })

  it('"Ajustar à tela" devolve o enquadramento automático depois de mexer na câmera', async () => {
    const { controllerRef } = await show()
    controllerRef.current!.zoomBy(1.4)
    mock.methods.zoomToFit.mockClear()
    resizeTo(1200, 700)
    expect(mock.methods.zoomToFit).not.toHaveBeenCalled()
    controllerRef.current!.zoomToFit()
    expect(mock.methods.zoomToFit).toHaveBeenLastCalledWith(
      350,
      fitPadding(1200, 700),
    )
    mock.methods.zoomToFit.mockClear()
    resizeTo(1000, 650)
    expect(mock.methods.zoomToFit).toHaveBeenCalledTimes(1)
  })
})

describe('GraphCanvas · comandos da câmera', () => {
  it('centerOn centraliza o nó com a transição, sem exagerar o zoom', async () => {
    const { controllerRef } = await show()
    const alert = graph().graphData.nodes.find((node) => node.kind === 'alert')!
    mock.zoom = 3
    controllerRef.current!.centerOn(alert.id)
    expect(mock.methods.centerAt).toHaveBeenLastCalledWith(
      alert.x,
      alert.y,
      350,
    )
    expect(mock.methods.zoom).not.toHaveBeenCalledWith(expect.any(Number), 350)
  })

  it('centerOn aproxima até um piso confortável quando o zoom está baixo', async () => {
    const { controllerRef } = await show()
    const alert = graph().graphData.nodes.find((node) => node.kind === 'alert')!
    mock.zoom = 0.3
    controllerRef.current!.centerOn(alert.id)
    expect(mock.methods.zoom).toHaveBeenLastCalledWith(1, 350)
  })

  it('centerOn ignora nós desconhecidos', async () => {
    const { controllerRef } = await show()
    mock.methods.centerAt.mockClear()
    controllerRef.current!.centerOn('alert:inexistente')
    expect(mock.methods.centerAt).not.toHaveBeenCalled()
  })

  it('zoomBy multiplica o zoom atual e getZoom o informa', async () => {
    const { controllerRef } = await show()
    mock.zoom = 2
    expect(controllerRef.current!.getZoom()).toBe(2)
    controllerRef.current!.zoomBy(1.4)
    expect(mock.methods.zoom).toHaveBeenLastCalledWith(2.8, 350)
  })

  it('com movimento reduzido nenhuma transição de câmera é animada', async () => {
    setReducedMotion(true)
    const { controllerRef } = await show({ reducedMotion: true })
    const alert = graph().graphData.nodes.find((node) => node.kind === 'alert')!
    mock.zoom = 0.3
    controllerRef.current!.centerOn(alert.id)
    controllerRef.current!.zoomBy(2)
    controllerRef.current!.zoomToFit()
    expect(mock.methods.centerAt).toHaveBeenCalledWith(alert.x, alert.y, 0)
    expect(mock.methods.zoom).toHaveBeenCalledWith(1, 0)
    expect(mock.methods.zoom).toHaveBeenCalledWith(0.6, 0)
    expect(mock.methods.zoomToFit).toHaveBeenLastCalledWith(
      0,
      fitPadding(900, 600),
    )
    for (const call of [
      ...mock.methods.centerAt.mock.calls,
      ...mock.methods.zoom.mock.calls,
    ])
      expect(call[call.length - 1]).not.toBe(350)
  })

  it('animate=false também desliga as transições', async () => {
    const { controllerRef } = await show({ animate: false })
    controllerRef.current!.zoomToFit()
    expect(mock.methods.zoomToFit).toHaveBeenLastCalledWith(
      0,
      fitPadding(900, 600),
    )
  })

  it('o pan que leva o centro para longe da carta é trazido de volta ao soltar', async () => {
    await show()
    const surface = document.querySelector(
      '[data-slot="observatory-canvas-surface"]',
    )!
    fireEvent.pointerDown(surface)
    act(() => graph().onZoomEnd({ k: 1, x: 1e6, y: -1e6 }))
    const [x, y, duration] = mock.methods.centerAt.mock.calls.at(-1)!
    expect(Math.abs(x)).toBeLessThan(1e5)
    expect(Math.abs(y)).toBeLessThan(1e5)
    expect(duration).toBe(350)
  })

  it('movimentos programáticos (sem gesto) não são "corrigidos"', async () => {
    await show()
    mock.methods.centerAt.mockClear()
    act(() => graph().onZoomEnd({ k: 1, x: 1e6, y: -1e6 }))
    expect(mock.methods.centerAt).not.toHaveBeenCalled()
  })
})

describe('GraphCanvas · contrato do quadro', () => {
  it('overlay fica dentro do quadro, fora do aria-hidden, sem capturar o ponteiro', async () => {
    await show({ overlay: <button type="button">Controle sobreposto</button> })
    const control = screen.getByRole('button', { name: 'Controle sobreposto' })
    const overlay = control.closest('[data-slot="observatory-canvas-overlay"]')!
    expect(overlay.className).toContain('pointer-events-none')
    expect(overlay.className).toContain('absolute')
    expect(overlay.className).toContain('inset-0')
    expect(overlay.closest('[aria-hidden="true"]')).toBeNull()
    const frameElement = overlay.closest('[data-slot="observatory-canvas"]')
    expect(frameElement).not.toBeNull()
    const canvas = screen.getByTestId('force-graph')
    expect(canvas.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(frameElement!.contains(canvas)).toBe(true)
  })

  it('sem overlay não há contêiner extra', async () => {
    await show()
    expect(
      document.querySelector('[data-slot="observatory-canvas-overlay"]'),
    ).toBeNull()
  })

  it('frameClassName substitui a altura padrão', async () => {
    const { unmount } = await show()
    const initial = document.querySelector('[data-slot="observatory-canvas"]')!
    expect(initial.className).toContain('h-[min(70vh,44rem)]')
    expect(initial.className).toContain('min-h-[22rem]')
    expect(initial.className).not.toContain('h-[26rem]')
    unmount()
    await show({ frameClassName: 'h-[30rem] lg:h-[40rem]' })
    const custom = document.querySelector('[data-slot="observatory-canvas"]')!
    expect(custom.className).toContain('h-[30rem]')
    expect(custom.className).toContain('lg:h-[40rem]')
    expect(custom.className).not.toContain('h-[min(70vh,44rem)]')
  })

  it('o fundo é uma composição única: sem variante repassada ao desenho nem atributo de revisão', async () => {
    await show()
    const frameElement = document.querySelector(
      '[data-slot="observatory-canvas"]',
    )!
    expect(frameElement.hasAttribute('data-backdrop')).toBe(false)
    const node = graph().graphData.nodes[0]!
    graph().nodeCanvasObject(node, {} as CanvasRenderingContext2D, 1)
    const state = paintNode.mock.calls.at(-1)![3]
    expect(state).toMatchObject({ animate: true })
    expect(state).not.toHaveProperty('backdrop')
  })
})
