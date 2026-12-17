import { describe, expect, it } from 'vitest'
import {
  linkDash,
  nodeRadius,
  paintBackdrop,
  paintLink,
  paintNode,
  paintSelectionRings,
  type PaintNode,
  type PaintState,
} from '@/features/observatory/canvas-draw'
import {
  FALLBACK_PALETTE,
  readCanvasPalette,
  samePalette,
} from '@/features/observatory/canvas-palette'
import { LEGEND } from '@/features/observatory'

/** Contexto 2D que só registra chamadas, o suficiente para checar o desenho. */
function fakeContext() {
  const calls: { name: string; args: unknown[] }[] = []
  const state: Record<string, unknown> = {}
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop in target) return target[prop]
      return (...args: unknown[]) => {
        calls.push({ name: prop, args })
      }
    },
    set(target, prop: string, value) {
      target[prop] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, calls, state }
}

const paintState = (over: Partial<PaintState> = {}): PaintState => ({
  palette: FALLBACK_PALETTE,
  highlight: null,
  selectedId: null,
  star: null,
  ...over,
})

const node = (over: Partial<PaintNode>): PaintNode => ({
  id: 'ip:1.1.1.1',
  kind: 'ip',
  label: '1.1.1.1',
  isEvidence: false,
  events: 3,
  x: 10,
  y: 20,
  ...over,
})

describe('canvas · formas da legenda', () => {
  it.each(LEGEND)('desenha $kind com a forma $shape', ({ kind, shape }) => {
    const { ctx, calls } = fakeContext()
    paintNode(node({ kind }), ctx, 1, paintState())
    const names = calls.map((c) => c.name)
    expect(names).toContain('fill')
    if (shape === 'circle') expect(names).toContain('arc')
    if (shape === 'square') expect(names).toContain('rect')
    if (shape === 'diamond' || shape === 'triangle') {
      expect(names.filter((n) => n === 'lineTo').length).toBeGreaterThanOrEqual(
        2,
      )
    }
  })

  it('evidência recebe contorno pêssego e estrela; o resto não', () => {
    const plain = fakeContext()
    paintNode(node({ kind: 'event' }), plain.ctx, 1, paintState())
    const evidence = fakeContext()
    paintNode(
      node({ kind: 'event', isEvidence: true, label: 'E1' }),
      evidence.ctx,
      1,
      paintState(),
    )
    expect(
      evidence.calls.filter((c) => c.name === 'quadraticCurveTo'),
    ).toHaveLength(4)
    expect(plain.calls.some((c) => c.name === 'quadraticCurveTo')).toBe(false)
  })

  it('usa a estrela oficial tingida quando disponível', () => {
    const { ctx, calls } = fakeContext()
    const star = {} as CanvasImageSource
    paintNode(
      node({ kind: 'event', isEvidence: true }),
      ctx,
      1,
      paintState({ star }),
    )
    expect(
      calls.some((c) => c.name === 'drawImage' && c.args[0] === star),
    ).toBe(true)
  })

  it('os rótulos não são desenhados por nó: ficam no passe de rótulos (canvas-labels)', () => {
    const { ctx, calls } = fakeContext()
    paintNode(
      node({ kind: 'alert', label: '<b>x</b> AUTH-001' }),
      ctx,
      4,
      paintState(),
    )
    expect(calls.some((c) => c.name === 'fillText')).toBe(false)
    expect(calls.some((c) => c.name === 'strokeText')).toBe(false)
  })

  it('esmaece o que está fora do destaque (sem eliminar) e marca a seleção com anéis tracejados', () => {
    const highlight = {
      nodeIds: new Set(['alert:1']),
      edgeIds: new Set<string>(),
    }
    const dimmed = fakeContext()
    paintNode(node({}), dimmed.ctx, 1, paintState({ highlight }))
    expect(dimmed.state.globalAlpha).toBeGreaterThanOrEqual(0.18)
    expect(dimmed.state.globalAlpha).toBeLessThanOrEqual(0.25)
    const selected = fakeContext()
    const target = node({ id: 'ip:9' })
    paintSelectionRings(
      selected.ctx,
      1,
      new Map([[target.id, target]]),
      paintState({ selectedId: 'ip:9' }),
    )
    expect(
      selected.calls.some(
        (c) => c.name === 'setLineDash' && (c.args[0] as number[]).length > 0,
      ),
    ).toBe(true)
  })

  it('IP e conta crescem com as contagens, com teto', () => {
    expect(nodeRadius(node({ events: 1 }))).toBeLessThan(
      nodeRadius(node({ events: 500 })),
    )
    expect(nodeRadius(node({ events: 1_000_000 }))).toBeLessThanOrEqual(8.7)
  })
})

describe('canvas · relações e fundo', () => {
  const a = { x: 0, y: 0 }
  const b = { x: 10, y: 10 }

  it('usa o traço da legenda de relações', () => {
    expect(linkDash('alert-event', 1)).toEqual([])
    expect(linkDash('alert-ip', 1).length).toBe(2)
    expect(linkDash('event-ip', 2)[0]).toBeLessThan(linkDash('event-ip', 1)[0]!)
  })

  it('evidências têm traço mais grosso que relações de evento', () => {
    const ev = fakeContext()
    paintLink(
      { id: 'l1', kind: 'alert-event', source: a, target: b },
      ev.ctx,
      1,
      paintState(),
    )
    const plain = fakeContext()
    paintLink(
      { id: 'l2', kind: 'event-ip', source: a, target: b },
      plain.ctx,
      1,
      paintState(),
    )
    expect(ev.state.lineWidth as number).toBeGreaterThan(
      plain.state.lineWidth as number,
    )
  })

  it('ignora relação cujo extremo ainda não foi posicionado', () => {
    const { ctx, calls } = fakeContext()
    paintLink(
      { id: 'l', kind: 'alert-ip', source: 'ip:1', target: b },
      ctx,
      1,
      paintState(),
    )
    expect(calls).toHaveLength(0)
  })

  it('desenha anéis, eixos e marcas de fundo (variante instrumental por padrão)', () => {
    const { ctx, calls } = fakeContext()
    paintBackdrop(ctx, 1, FALLBACK_PALETTE)
    expect(calls.filter((c) => c.name === 'arc').length).toBeGreaterThanOrEqual(
      5,
    )
    expect(calls.filter((c) => c.name === 'ellipse')).toHaveLength(3)
  })
})

describe('canvas · paleta dos tokens', () => {
  it('lê as variáveis CSS e cai no fallback documentado se faltarem', () => {
    const root = document.createElement('div')
    document.body.append(root)
    expect(samePalette(readCanvasPalette(root), FALLBACK_PALETTE)).toBe(true)
    root.style.setProperty('--obs-bg', '#010203')
    root.style.setProperty('--nav-marker', ' #ABCDEF ')
    const palette = readCanvasPalette(root)
    expect(palette.bg).toBe('#010203')
    expect(palette.marker).toBe('#ABCDEF')
    expect(palette.grid).toBe(FALLBACK_PALETTE.grid)
    root.remove()
  })
})
