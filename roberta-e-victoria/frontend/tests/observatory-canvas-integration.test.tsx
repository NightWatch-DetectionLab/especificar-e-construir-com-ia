import { act, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GraphCanvas } from '@/features/observatory/components/graph-canvas'
import type { CanvasController } from '@/features/observatory/canvas-types'
import { readCanvasPalette } from '@/features/observatory/canvas-palette'
import { MotionController } from '@/features/observatory/canvas-motion'
import {
  computeHighlight,
  toForceData,
} from '@/features/observatory/graph-data'
import { buildGraph } from '@/features/observatory'
import { resultFromSample } from './alerts-helpers'
import { fakeContext } from './observatory-canvas-helpers'

/* Laço de animação ligado ao canvas: a biblioteca é um dublê que expõe as props. */

interface GraphProps {
  graphData: {
    nodes: { id: string; kind: string; label: string; x: number; y: number }[]
  }
  autoPauseRedraw: boolean
  showPointerCursor: (target: unknown) => boolean
  onNodeHover: (node: { id: string } | null) => void
  onRenderFramePre: (ctx: CanvasRenderingContext2D, scale: number) => void
  onRenderFramePost: (ctx: CanvasRenderingContext2D, scale: number) => void
  nodeCanvasObject: (
    node: unknown,
    ctx: CanvasRenderingContext2D,
    scale: number,
  ) => void
  ref?: { current: unknown }
}

const mock = vi.hoisted(() => ({
  props: null as unknown,
  methods: { zoomToFit: vi.fn(), zoom: vi.fn(), centerAt: vi.fn() },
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

const graph = () => mock.props as GraphProps
const graphModel = () => buildGraph(resultFromSample('04'))

function setReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

type CanvasProps = ComponentProps<typeof GraphCanvas>

function baseProps(overrides: Partial<CanvasProps> = {}): CanvasProps {
  const controllerRef: { current: CanvasController | null } = { current: null }
  return {
    data: toForceData(graphModel()),
    palette: readCanvasPalette(),
    highlight: null,
    selectedId: null,
    reducedMotion: false,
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

beforeEach(() => {
  mock.props = null
  vi.clearAllMocks()
  mock.methods.zoom.mockImplementation((value?: number) =>
    value === undefined ? 1 : undefined,
  )
  mock.methods.centerAt.mockImplementation((x?: number) =>
    x === undefined ? { x: 0, y: 0 } : undefined,
  )
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 900,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 600,
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  setReducedMotion(false)
  // jsdom não implementa getContext: o fundo atmosférico fica sem camadas.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('canvas · laço de animação e repintura', () => {
  it('enquadra primeiro e só depois revela (enquadrar, depois revelar)', async () => {
    const reveal = vi.spyOn(MotionController.prototype, 'startReveal')
    await show()
    expect(mock.methods.zoomToFit).toHaveBeenCalled()
    expect(reveal).toHaveBeenCalledTimes(1)
    expect(Math.min(...reveal.mock.invocationCallOrder)).toBeGreaterThan(
      Math.min(...mock.methods.zoomToFit.mock.invocationCallOrder),
    )
  })

  it('liga o laço enquanto revela e volta a pausar a repintura ao estabilizar', async () => {
    await show()
    await waitFor(() => expect(graph().autoPauseRedraw).toBe(false))
    await waitFor(() => expect(graph().autoPauseRedraw).toBe(true), {
      timeout: 4000,
    })
  })

  it('com uma seleção, depois da revelação só a órbita repinta, sob pedido e a ≤ 30 por segundo; ao limpar, para', async () => {
    const model = graphModel()
    const selected = model.nodes.find((n) => n.kind === 'alert')!.id
    const highlight = computeHighlight(model, selected, 'evidence')
    const { props, rerender } = await show({ selectedId: selected, highlight })
    // Depois da revelação e das transições, a biblioteca volta a pausar a
    // repintura e a órbita pede os quadros (sem "autoPauseRedraw = false").
    await waitFor(() => expect(graph().autoPauseRedraw).toBe(true), {
      timeout: 4000,
    })
    const frames = () =>
      mock.methods.centerAt.mock.calls.filter(([x]) => x !== undefined).length
    const before = frames()
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)))
    const requested = frames() - before
    expect(requested).toBeGreaterThan(3)
    // 700 ms a 30 por segundo = 21 quadros no máximo (com folga de relógio).
    expect(requested).toBeLessThanOrEqual(24)
    rerender(<GraphCanvas {...props} selectedId={null} highlight={null} />)
    await waitFor(() => expect(graph().autoPauseRedraw).toBe(true), {
      timeout: 4000,
    })
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)))
    const settled = frames()
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)))
    expect(frames()).toBe(settled)
  })

  it('movimento reduzido: nenhum rAF, autoPauseRedraw sempre ligado, destaque imediato', async () => {
    setReducedMotion(true)
    const raf = vi.spyOn(window, 'requestAnimationFrame')
    const model = graphModel()
    const selected = model.nodes.find((n) => n.kind === 'alert')!.id
    const highlight = computeHighlight(model, selected, 'evidence')
    const { props, rerender } = await show({ reducedMotion: true })
    expect(graph().autoPauseRedraw).toBe(true)
    rerender(
      <GraphCanvas
        {...props}
        reducedMotion
        selectedId={selected}
        highlight={highlight}
      />,
    )
    expect(graph().autoPauseRedraw).toBe(true)
    // Tudo revelado e anéis estáticos já no primeiro quadro.
    const pre = fakeContext()
    graph().onRenderFramePre(pre.ctx, 1)
    const post = fakeContext()
    graph().onRenderFramePost(post.ctx, 1)
    expect(post.count('arc')).toBeGreaterThan(0)
    expect(post.calls.some((c) => c.name === 'fillText')).toBe(true)
    expect(raf).not.toHaveBeenCalled()
  })

  it('a instrumentação do fundo é pintada em onRenderFramePre, sem preencher o campo', async () => {
    setReducedMotion(true)
    await show({ reducedMotion: true })
    const { ctx, count } = fakeContext()
    expect(() => graph().onRenderFramePre(ctx, 1)).not.toThrow()
    expect(count('stroke')).toBeGreaterThan(0)
    // Campo, brilhos, vinheta e estrelas são da camada atmosférica, não deste canvas.
    expect(count('fillRect')).toBe(0)
    expect(count('drawImage')).toBe(0)
  })

  it('só os nós têm cursor de ponteiro (o fundo não)', async () => {
    await show()
    expect(graph().showPointerCursor({ id: 'x' })).toBe(true)
    expect(graph().showPointerCursor(undefined)).toBe(false)
  })

  it('o hover sem animação pede um quadro novo e rotula o nó sob o cursor', async () => {
    setReducedMotion(true)
    await show({ reducedMotion: true })
    const before = graph().nodeCanvasObject
    // O IP mais próximo do centro: dentro da região visível de qualquer zoom.
    const ip = graph()
      .graphData.nodes.filter((n) => n.kind === 'ip')
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]!
    act(() => graph().onNodeHover({ id: ip.id }))
    expect(graph().nodeCanvasObject).not.toBe(before)
    // Em zoom baixo o IP só ganha rótulo por estar sob o cursor.
    const without = fakeContext()
    graph().onRenderFramePost(without.ctx, 0.5)
    expect(
      without.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]),
    ).toContain(ip.label)
    act(() => graph().onNodeHover(null))
    const after = fakeContext()
    graph().onRenderFramePost(after.ctx, 0.5)
    expect(
      after.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]),
    ).not.toContain(ip.label)
  })

  it('desmontar cancela o laço (sem quadros pendentes)', async () => {
    const dispose = vi.spyOn(MotionController.prototype, 'dispose')
    const { unmount } = await show()
    unmount()
    expect(dispose).toHaveBeenCalled()
  })
})
