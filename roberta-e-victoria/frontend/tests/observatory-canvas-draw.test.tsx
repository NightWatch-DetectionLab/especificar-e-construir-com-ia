import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  CROSS_CLUSTER_ALPHA,
  CROSS_CLUSTER_WIDTH,
  DIMMED_ALPHA,
  STAR_DIAMETER_RATIO,
  STAR_MAX_NODE_RATIO,
  drawnRadius,
  isCrossCluster,
  linkDash,
  nodeRadius,
  paintLink,
  paintNode,
  paintPointerArea,
  paintSelectionRings,
  type PaintNode,
  type PaintState,
} from '@/features/observatory/canvas-draw'
import {
  staticMotion,
  type MotionSample,
} from '@/features/observatory/canvas-motion'
import {
  FALLBACK_PALETTE,
  KIND_COLOR_VAR,
  PALETTE_TOKENS,
  kindColor,
} from '@/features/observatory/canvas-palette'
import { ShapeIcon } from '@/features/observatory/components/shape-icon'
import { EDGE_LEGEND, LEGEND } from '@/features/observatory'
import {
  GLYPH_CENTER,
  NODE_MAX_PX,
  NODE_MIN_PX,
  SHAPE_GEOMETRY,
  TEXTURE_GEOMETRY,
  TEXTURE_MIN_PX,
  polygonPoints,
  screenRadiusPx,
  traceShape,
} from '@/features/observatory/node-glyph'
import type { EdgeKind } from '@/features/observatory/types'
import { fakeContext } from './observatory-canvas-helpers'

const state = (over: Partial<PaintState> = {}): PaintState => ({
  palette: FALLBACK_PALETTE,
  highlight: null,
  selectedId: null,
  star: null,
  ...over,
})

const node = (over: Partial<PaintNode> = {}): PaintNode => ({
  id: 'event:E1',
  kind: 'event',
  label: 'E1',
  isEvidence: false,
  events: 1,
  x: 10,
  y: 20,
  ...over,
})

const withMotion = (over: Partial<MotionSample>): MotionSample => ({
  ...staticMotion(null, null),
  ...over,
})

describe('canvas · forma, cor e tamanho vêm de uma única fonte', () => {
  it.each(LEGEND)(
    'o glifo de $kind segue a geometria de $shape',
    ({ kind, shape }) => {
      const { ctx, calls } = fakeContext()
      traceShape(ctx, shape, 100, 50, 9)
      const geometry = SHAPE_GEOMETRY[shape]
      if (geometry.type === 'circle') {
        expect(calls.find((c) => c.name === 'arc')?.args.slice(0, 3)).toEqual([
          100,
          50,
          geometry.r,
        ])
      } else if (geometry.type === 'rect') {
        expect(calls.find((c) => c.name === 'rect')?.args).toEqual([
          100 + (geometry.x - GLYPH_CENTER),
          50 + (geometry.y - GLYPH_CENTER),
          geometry.width,
          geometry.height,
        ])
      } else {
        const points = calls
          .filter((c) => c.name === 'moveTo' || c.name === 'lineTo')
          .map((c) => c.args)
        expect(points).toEqual(
          geometry.points.map(([x, y]) => [
            100 + (x - GLYPH_CENTER),
            50 + (y - GLYPH_CENTER),
          ]),
        )
      }
      // O nó desenhado usa a mesma forma da legenda para o seu tipo.
      const drawn = fakeContext()
      paintNode(node({ kind, id: `${kind}:x` }), drawn.ctx, 1, state())
      expect(drawn.count('fill')).toBeGreaterThanOrEqual(1)
    },
  )

  it('círculo = IP, quadrado = conta, losango = alerta, triângulo = evento', () => {
    expect(Object.fromEntries(LEGEND.map((e) => [e.kind, e.shape]))).toEqual({
      ip: 'circle',
      account: 'square',
      alert: 'diamond',
      event: 'triangle',
    })
  })

  it('o ShapeIcon do DOM renderiza a mesma geometria e textura do canvas', () => {
    for (const entry of LEGEND) {
      const { container, unmount } = render(<ShapeIcon kind={entry.kind} />)
      const svg = container.querySelector('svg')!
      const geometry = SHAPE_GEOMETRY[entry.shape]
      if (geometry.type === 'polygon')
        expect(svg.querySelector('polygon')?.getAttribute('points')).toBe(
          polygonPoints(geometry.points),
        )
      if (geometry.type === 'circle')
        expect(svg.querySelector('circle')?.getAttribute('r')).toBe(
          String(geometry.r),
        )
      if (geometry.type === 'rect')
        expect(svg.querySelector('rect')?.getAttribute('width')).toBe(
          String(geometry.width),
        )
      const texture = TEXTURE_GEOMETRY[entry.texture]
      if (texture.type === 'dots')
        expect(svg.querySelectorAll('g circle')).toHaveLength(
          texture.points.length,
        )
      if (texture.type === 'stripes')
        expect(svg.querySelectorAll('line')).toHaveLength(texture.lines.length)
      unmount()
    }
  })

  it('a cor do canvas e a variável CSS do DOM derivam da mesma tabela de tokens', () => {
    expect(KIND_COLOR_VAR).toEqual({
      alert: 'var(--obs-text)',
      ip: 'var(--ocat-ip)',
      account: 'var(--ocat-user)',
      event: 'var(--obs-text)',
    })
    expect(kindColor(FALLBACK_PALETTE, 'ip')).toBe(FALLBACK_PALETTE.ip)
    expect(kindColor(FALLBACK_PALETTE, 'account')).toBe(
      FALLBACK_PALETTE.account,
    )
    expect(kindColor(FALLBACK_PALETTE, 'alert')).toBe(FALLBACK_PALETTE.text)
    expect(PALETTE_TOKENS.orbit).toBe('--nav-focus')
    expect(PALETTE_TOKENS.depth).toBe('--nav-active-bg')
  })

  it('alerta maior, evento menor, sem halos pesados (tamanhos pequenos)', () => {
    const size = (kind: PaintNode['kind'], events = 1) =>
      nodeRadius({ kind, events })
    expect(size('alert')).toBeGreaterThan(size('ip'))
    expect(size('alert')).toBeGreaterThan(size('account'))
    expect(size('ip')).toBeGreaterThan(size('event'))
    expect(size('account')).toBeGreaterThan(size('event'))
    // Moderado: nenhum tipo passa do raio do alerta, nem com milhões de eventos.
    for (const entry of LEGEND)
      expect(size(entry.kind, 1e6)).toBeLessThanOrEqual(size('alert'))
  })

  it('o contorno é na cor do campo e a textura só aparece em nós grandes na tela', () => {
    const small = fakeContext()
    paintNode(node({ kind: 'ip', id: 'ip:1' }), small.ctx, 0.5, state())
    const big = fakeContext()
    paintNode(node({ kind: 'ip', id: 'ip:1' }), big.ctx, 3, state())
    expect(small.count('arc')).toBe(1) // só o corpo
    expect(big.count('arc')).toBe(2) // corpo e anel de textura
  })
})

describe('canvas · tamanho mínimo em pixels de tela', () => {
  const kinds = LEGEND.map((entry) => entry.kind)
  const sample = (kind: PaintNode['kind'], events = 1) => ({ kind, events })

  it('os mínimos por tipo seguem a hierarquia e os valores combinados', () => {
    expect(NODE_MIN_PX).toEqual({ alert: 6.5, ip: 5, account: 4.5, event: 3.8 })
    expect(NODE_MIN_PX.alert).toBeGreaterThan(NODE_MIN_PX.ip)
    expect(NODE_MIN_PX.ip).toBeGreaterThan(NODE_MIN_PX.account)
    expect(NODE_MIN_PX.account).toBeGreaterThan(NODE_MIN_PX.event)
    expect(NODE_MAX_PX.alert).toBeGreaterThan(NODE_MAX_PX.ip)
    expect(NODE_MAX_PX.ip).toBeGreaterThan(NODE_MAX_PX.account)
    expect(NODE_MAX_PX.account).toBeGreaterThan(NODE_MAX_PX.event)
  })

  it.each(kinds)(
    '%s nunca fica abaixo do mínimo nem acima do teto, em qualquer escala',
    (kind) => {
      for (const scale of [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8, 16]) {
        const px = drawnRadius(sample(kind), scale) * scale
        expect(px).toBeGreaterThanOrEqual(NODE_MIN_PX[kind] - 1e-9)
        expect(px).toBeLessThanOrEqual(NODE_MAX_PX[kind] + 1e-9)
      }
    },
  )

  it('com o grafo afastado vale o mínimo em px; na escala natural, o raio de mundo', () => {
    // Afastado: raio de mundo × escala fica abaixo do mínimo.
    expect(screenRadiusPx(sample('alert'), 0.2)).toBe(NODE_MIN_PX.alert)
    expect(drawnRadius(sample('alert'), 0.2)).toBeCloseTo(
      NODE_MIN_PX.alert / 0.2,
    )
    // Escala 1: nada é limitado (raio de mundo dentro da faixa).
    for (const kind of kinds)
      expect(drawnRadius(sample(kind), 1)).toBeCloseTo(nodeRadius(sample(kind)))
  })

  it('a hierarquia por tipo vale em toda escala (alerta > IP > conta > evento)', () => {
    for (const scale of [0.1, 0.3, 0.6, 1, 1.6, 3, 10]) {
      const px = (kind: PaintNode['kind'], events = 1) =>
        screenRadiusPx(sample(kind, events), scale)
      expect(px('alert')).toBeGreaterThan(px('ip', 1_000_000))
      expect(px('ip')).toBeGreaterThan(px('account'))
      expect(px('account')).toBeGreaterThan(px('event'))
    }
  })

  it('o nó pintado usa o raio desenhado (corpo e área de clique)', () => {
    const scale = 0.2
    const c = fakeContext()
    paintNode(node({ kind: 'ip', id: 'ip:1' }), c.ctx, scale, state())
    const body = c.calls.find((call) => call.name === 'arc')!.args[2] as number
    expect(body * scale).toBeCloseTo(NODE_MIN_PX.ip, 5)
    const pointer = fakeContext()
    paintPointerArea(
      node({ kind: 'ip', id: 'ip:1' }),
      '#000',
      pointer.ctx,
      scale,
    )
    const area = pointer.calls.find((call) => call.name === 'arc')!
      .args[2] as number
    expect(area * scale).toBeCloseTo(NODE_MIN_PX.ip + 3, 5)
  })

  it('a textura só aparece quando o raio na tela permite', () => {
    const arcs = (scale: number) => {
      const c = fakeContext()
      paintNode(node({ kind: 'ip', id: 'ip:1' }), c.ctx, scale, state())
      return c.count('arc')
    }
    // No mínimo (5 px) o IP é um disco liso; com raio de tela >= limite, ganha o anel.
    expect(NODE_MIN_PX.ip).toBeLessThan(TEXTURE_MIN_PX)
    expect(arcs(0.1)).toBe(1)
    expect(arcs(0.6)).toBe(1)
    expect(arcs(1.2)).toBe(2)
    expect(arcs(8)).toBe(2)
  })

  it('a estrela acompanha o raio desenhado (até 1,6 vez o nó), inclusive no mínimo', () => {
    const star = {} as CanvasImageSource
    for (const scale of [0.1, 1, 6]) {
      const c = fakeContext()
      paintNode(
        node({ isEvidence: true, x: 0, y: 0 }),
        c.ctx,
        scale,
        state({ star }),
      )
      const [, , , w] = c.calls.find((call) => call.name === 'drawImage')!
        .args as [unknown, number, number, number, number]
      const r = drawnRadius(node(), scale)
      expect(w / (2 * r)).toBeCloseTo(STAR_DIAMETER_RATIO / 2, 5)
      expect(w / (2 * r)).toBeLessThanOrEqual(STAR_MAX_NODE_RATIO)
    }
  })
})

describe('canvas · estrela oficial de evidência', () => {
  const star = {} as CanvasImageSource
  const drawn = (n: PaintNode, over: Partial<PaintState> = {}) => {
    const c = fakeContext()
    paintNode(n, c.ctx, 1, state({ star, ...over }))
    return c
  }

  it('uma estrela por evento de evidência, nenhuma nos demais', () => {
    const evidence = drawn(node({ isEvidence: true }))
    expect(evidence.calls.filter((c) => c.name === 'drawImage')).toHaveLength(1)
    expect(evidence.calls.find((c) => c.name === 'drawImage')?.args[0]).toBe(
      star,
    )
    expect(drawn(node({ isEvidence: false })).count('drawImage')).toBe(0)
    // IP e conta "isEvidence" só significam "ligados a alerta": sem estrela.
    expect(
      drawn(node({ kind: 'ip', id: 'ip:1', isEvidence: true })).count(
        'drawImage',
      ),
    ).toBe(0)
    expect(
      drawn(node({ kind: 'alert', id: 'alert:1', isEvidence: true })).count(
        'drawImage',
      ),
    ).toBe(0)
  })

  it('várias evidências, uma estrela cada (sem repetição ruidosa)', () => {
    const c = fakeContext()
    for (let i = 0; i < 12; i += 1)
      paintNode(
        node({ id: `event:${i}`, isEvidence: true }),
        c.ctx,
        1,
        state({ star }),
      )
    expect(c.count('drawImage')).toBe(12)
  })

  it('é pequena: diâmetro no máximo 1,6 vez o do nó, no canto superior direito', () => {
    expect(STAR_DIAMETER_RATIO / 2).toBeLessThanOrEqual(STAR_MAX_NODE_RATIO)
    const c = drawn(node({ isEvidence: true, x: 0, y: 0 }))
    const [, x, y, w, h] = c.calls.find((call) => call.name === 'drawImage')!
      .args as [unknown, number, number, number, number]
    const r = nodeRadius(node())
    expect(w).toBe(h)
    expect(w).toBeLessThanOrEqual(2 * r * STAR_MAX_NODE_RATIO)
    expect(x + w / 2).toBeGreaterThan(0)
    expect(y + h / 2).toBeLessThan(0)
  })

  it('sem sprite usa a estrela de reserva em pêssego (uma só, quatro curvas)', () => {
    const c = drawn(node({ isEvidence: true }), { star: null })
    expect(
      c.calls.filter((call) => call.name === 'quadraticCurveTo'),
    ).toHaveLength(4)
    expect(c.colors).toContain(FALLBACK_PALETTE.marker)
  })

  it('o pêssego é exclusivo da estrela: nós, linhas e anéis nunca o usam', () => {
    const c = fakeContext()
    const highlight = { nodeIds: new Set(['a']), edgeIds: new Set(['l']) }
    const sel = state({ highlight, selectedId: 'ip:1' })
    paintNode(node({ kind: 'ip', id: 'ip:1', isEvidence: true }), c.ctx, 1, sel)
    paintNode(node({ kind: 'event', isEvidence: false }), c.ctx, 1, sel)
    paintLink(
      {
        id: 'l',
        kind: 'alert-event',
        source: { x: 0, y: 0 },
        target: { x: 5, y: 5 },
      },
      c.ctx,
      1,
      sel,
    )
    paintSelectionRings(
      c.ctx,
      1,
      new Map([['ip:1', node({ kind: 'ip', id: 'ip:1' })]]),
      sel,
    )
    expect(c.colors).not.toContain(FALLBACK_PALETTE.marker)
  })
})

describe('canvas · destaque, esmaecimento e hover', () => {
  it('esmaecidos ficam com 0,18 a 0,25 de opacidade (nunca eliminados)', () => {
    expect(DIMMED_ALPHA).toBeGreaterThanOrEqual(0.18)
    expect(DIMMED_ALPHA).toBeLessThanOrEqual(0.25)
    const c = fakeContext()
    paintNode(node(), c.ctx, 1, state({ motion: withMotion({ dim: () => 1 }) }))
    expect(c.state.globalAlpha).toBeGreaterThanOrEqual(0.18)
    expect(c.state.globalAlpha).toBeLessThanOrEqual(0.25)
    expect(c.count('fill')).toBe(1)
  })

  it('a transição interpola entre 1 e o esmaecido', () => {
    const c = fakeContext()
    paintNode(
      node(),
      c.ctx,
      1,
      state({ motion: withMotion({ dim: () => 0.5 }) }),
    )
    const alpha = c.state.globalAlpha as number
    expect(alpha).toBeGreaterThan(DIMMED_ALPHA)
    expect(alpha).toBeLessThan(1)
  })

  it('sem seleção tudo é opaco; sem motion vale o estado final do destaque', () => {
    const plain = fakeContext()
    paintNode(node(), plain.ctx, 1, state())
    expect(plain.state.globalAlpha).toBe(1)
    const highlight = { nodeIds: new Set(['x']), edgeIds: new Set<string>() }
    const fallback = fakeContext()
    paintNode(node(), fallback.ctx, 1, state({ highlight }))
    expect(fallback.state.globalAlpha).toBeCloseTo(DIMMED_ALPHA)
  })

  it('a revelação anima opacidade e escala; invisível não desenha nada', () => {
    const none = fakeContext()
    paintNode(
      node(),
      none.ctx,
      1,
      state({ motion: withMotion({ reveal: () => 0 }) }),
    )
    expect(none.calls).toHaveLength(0)
    const half = fakeContext()
    paintNode(
      node(),
      half.ctx,
      1,
      state({ motion: withMotion({ reveal: () => 0.5 }) }),
    )
    expect(half.state.globalAlpha).toBeCloseTo(0.5)
    const full = fakeContext()
    paintNode(node(), full.ctx, 1, state())
    const radius = (c: ReturnType<typeof fakeContext>) => {
      const points = c.calls
        .filter((call) => call.name === 'moveTo' || call.name === 'lineTo')
        .slice(0, 2)
        .map((call) => call.args as [number, number])
      return Math.abs(points[0]![1] - points[1]![1])
    }
    expect(radius(half)).toBeLessThan(radius(full))
  })

  it('o hover desenha um anel fino e cresce de leve, sem mover o nó', () => {
    const idle = fakeContext()
    paintNode(node({ kind: 'ip', id: 'ip:1' }), idle.ctx, 1, state())
    const hovered = fakeContext()
    paintNode(
      node({ kind: 'ip', id: 'ip:1' }),
      hovered.ctx,
      1,
      state({ motion: withMotion({ hover: () => 1, hoveredId: 'ip:1' }) }),
    )
    expect(hovered.count('arc')).toBeGreaterThan(idle.count('arc'))
    const center = (c: ReturnType<typeof fakeContext>) =>
      c.calls.find((call) => call.name === 'arc')!.args.slice(0, 2)
    expect(center(hovered)).toEqual(center(idle))
    const radiusOf = (c: ReturnType<typeof fakeContext>) =>
      c.calls.find((call) => call.name === 'arc')!.args[2] as number
    expect(radiusOf(hovered)).toBeGreaterThan(radiusOf(idle))
    expect(radiusOf(hovered)).toBeLessThan(radiusOf(idle) * 1.2)
  })
})

describe('canvas · anéis orbitais de seleção', () => {
  const target = node({ kind: 'alert', id: 'alert:1', x: 5, y: 7 })
  const nodes = new Map([[target.id, target]])
  const rings = (motion: MotionSample, scale = 1) => {
    const c = fakeContext()
    paintSelectionRings(
      c.ctx,
      scale,
      nodes,
      state({ motion, selectedId: 'alert:1' }),
    )
    return c
  }

  it('sem seleção ou com anel invisível não desenha', () => {
    expect(rings(staticMotion(null, null)).calls).toHaveLength(0)
    expect(
      rings(withMotion({ ringId: () => 'alert:1', ringAmount: () => 0 })).calls,
    ).toHaveLength(0)
    expect(
      rings(withMotion({ ringId: () => 'ip:inexistente', ringAmount: () => 1 }))
        .calls,
    ).toHaveLength(0)
  })

  it('desenha um anel fino e arcos tracejados na cor orbital, ao redor do nó', () => {
    const c = rings(staticMotion(null, 'alert:1'))
    expect(c.colors).toContain(FALLBACK_PALETTE.orbit)
    const arcs = c.calls.filter((call) => call.name === 'arc')
    // 1 anel + 3 arcos internos + 2 arcos externos.
    expect(arcs).toHaveLength(6)
    for (const arc of arcs) {
      expect(arc.args.slice(0, 2)).toEqual([5, 7])
      expect(arc.args[2] as number).toBeGreaterThan(drawnRadius(target, 1))
    }
    expect(
      c.calls.some(
        (call) =>
          call.name === 'setLineDash' && (call.args[0] as number[]).length > 0,
      ),
    ).toBe(true)
  })

  it('não liga nada a outros nós: só arcos, nunca segmentos', () => {
    const c = rings(staticMotion(null, 'alert:1'))
    expect(c.count('lineTo')).toBe(0)
    expect(c.count('moveTo')).toBe(0)
  })

  it('os arcos giram com a fase; estático = fase fixa', () => {
    const phase = (value: number) =>
      withMotion({
        ringId: () => 'alert:1',
        ringAmount: () => 1,
        orbitPhase: (index) => value * (index === 0 ? 1 : -1),
      })
    const start = (c: ReturnType<typeof fakeContext>) =>
      c.calls.filter((call) => call.name === 'arc')[1]!.args[3] as number
    const a = start(rings(phase(0)))
    const b = start(rings(phase(0.5)))
    expect(b).toBeGreaterThan(a)
    expect(start(rings(staticMotion(null, 'alert:1')))).toBe(
      start(rings(staticMotion(null, 'alert:1'))),
    )
  })

  it('os raios são constantes na tela: ficam colados ao nó em qualquer zoom', () => {
    const at = (scale: number) =>
      (rings(staticMotion(null, 'alert:1'), scale).calls.find(
        (call) => call.name === 'arc',
      )!.args[2] as number) - drawnRadius(target, scale)
    expect(at(0.5)).toBeCloseTo(at(4) * 8, 5)
  })
})

describe('canvas · relações', () => {
  const a = { x: 0, y: 0 }
  const b = { x: 40, y: 10 }
  const link = (
    kind: EdgeKind,
    over: Partial<MotionSample> = {},
    scale = 1,
  ) => {
    const c = fakeContext()
    paintLink(
      { id: `l:${kind}`, kind, source: a, target: b },
      c.ctx,
      scale,
      state({ motion: withMotion(over) }),
    )
    return c
  }

  it.each(Object.keys(EDGE_LEGEND) as EdgeKind[])(
    '%s usa o traço da legenda',
    (kind) => {
      const c = link(kind)
      const dash = c.calls.find((call) => call.name === 'setLineDash')!
        .args[0] as number[]
      expect(dash).toEqual(linkDash(kind, 1))
      const style = EDGE_LEGEND[kind].dash
      expect(dash.length).toBe(style === 'solid' ? 0 : 2)
      if (style === 'dotted') expect(dash[0]).toBeLessThan(dash[1]!)
    },
  )

  it('linhas finas e de baixa opacidade por padrão; a evidência é a mais forte', () => {
    const evidence = link('alert-event')
    const entity = link('alert-ip')
    const context = link('event-ip')
    expect(evidence.state.lineWidth as number).toBeLessThanOrEqual(1.5)
    expect(context.state.lineWidth as number).toBeLessThan(
      entity.state.lineWidth as number,
    )
    expect(entity.state.lineWidth as number).toBeLessThan(
      evidence.state.lineWidth as number,
    )
    for (const c of [evidence, entity, context])
      expect(c.state.globalAlpha as number).toBeLessThanOrEqual(0.75)
    expect(context.state.globalAlpha as number).toBeLessThan(
      evidence.state.globalAlpha as number,
    )
  })

  it('espessura constante na tela em qualquer zoom', () => {
    expect((link('alert-ip', {}, 4).state.lineWidth as number) * 4).toBeCloseTo(
      link('alert-ip', {}, 1).state.lineWidth as number,
    )
  })

  it('a seleção apaga as demais e acende as relacionadas (mais claras e mais grossas)', () => {
    const idle = link('alert-ip')
    const faded = link('alert-ip', { focus: () => 1, edgeLit: () => 0 })
    const lit = link('alert-ip', { focus: () => 1, edgeLit: () => 1 })
    expect(faded.state.globalAlpha as number).toBeGreaterThan(0)
    expect(faded.state.globalAlpha as number).toBeLessThan(
      (idle.state.globalAlpha as number) * 0.3,
    )
    expect(lit.state.globalAlpha as number).toBeGreaterThan(0.8)
    expect(lit.state.lineWidth as number).toBeGreaterThan(
      idle.state.lineWidth as number,
    )
    expect(lit.colors).toContain(FALLBACK_PALETTE.text)
    expect(idle.colors).not.toContain(FALLBACK_PALETTE.text)
  })

  it('acende em etapas: a meio caminho fica entre o apagado e o aceso', () => {
    const half = link('alert-ip', { focus: () => 1, edgeLit: () => 0.5 })
    const none = link('alert-ip', { focus: () => 1, edgeLit: () => 0 })
    expect(half.state.globalAlpha as number).toBeGreaterThan(
      none.state.globalAlpha as number,
    )
  })

  it('só aparece depois de os dois extremos serem revelados', () => {
    expect(link('alert-ip', { edgeReveal: () => 0 }).calls).toHaveLength(0)
  })

  describe('entre agrupamentos diferentes do layout', () => {
    const ends = (sourceId: string, targetId: string) => ({
      source: { id: sourceId, ...a },
      target: { id: targetId, ...b },
    })
    const clusterOf = new Map([
      ['n:1', 1],
      ['n:2', 1],
      ['n:3', 2],
    ])
    const paint = (
      targetId: string,
      over: Partial<MotionSample> = {},
      withClusters = true,
    ) => {
      const c = fakeContext()
      paintLink(
        { id: 'l', kind: 'event-ip', ...ends('n:1', targetId) },
        c.ctx,
        1,
        state({
          motion: withMotion(over),
          clusterOf: withClusters ? clusterOf : undefined,
        }),
      )
      return c
    }

    it('só as relações que cruzam agrupamentos são atenuadas (dados do layout)', () => {
      expect(isCrossCluster(clusterOf, 'n:1', 'n:2')).toBe(false)
      expect(isCrossCluster(clusterOf, 'n:1', 'n:3')).toBe(true)
      expect(isCrossCluster(undefined, 'n:1', 'n:3')).toBe(false)
      expect(isCrossCluster(clusterOf, 'n:1', 'fora')).toBe(false)
    })

    it('em repouso ficam com menos opacidade e espessura, mas continuam retas e reais', () => {
      const same = paint('n:2')
      const cross = paint('n:3')
      expect(cross.state.globalAlpha as number).toBeCloseTo(
        (same.state.globalAlpha as number) * CROSS_CLUSTER_ALPHA,
        5,
      )
      expect(cross.state.lineWidth as number).toBeCloseTo(
        (same.state.lineWidth as number) * CROSS_CLUSTER_WIDTH,
        5,
      )
      // Reta: um moveTo e um lineTo, sem curvas.
      expect(cross.count('moveTo')).toBe(1)
      expect(cross.count('lineTo')).toBe(1)
      expect(
        cross.count('quadraticCurveTo') + cross.count('bezierCurveTo'),
      ).toBe(0)
      // Sem dados de layout nada muda.
      expect(paint('n:3', {}, false).state.globalAlpha).toBe(
        same.state.globalAlpha,
      )
    })

    it('destacada pela seleção volta à intensidade normal', () => {
      const lit = { focus: () => 1, edgeLit: () => 1 }
      const same = paint('n:2', lit)
      const cross = paint('n:3', lit)
      expect(cross.state.globalAlpha).toBe(same.state.globalAlpha)
      expect(cross.state.lineWidth).toBe(same.state.lineWidth)
      const half = paint('n:3', { focus: () => 1, edgeLit: () => 0.5 })
      const none = paint('n:3', { focus: () => 1, edgeLit: () => 0 })
      expect(half.state.globalAlpha as number).toBeGreaterThan(
        none.state.globalAlpha as number,
      )
    })
  })
})

describe('canvas · cores só dos tokens', () => {
  it('nenhum HEX ou rgb() fora de canvas-palette (fallback documentado) e das máscaras de gradiente', () => {
    const dir = join(process.cwd(), 'src/features/observatory')
    const files = readdirSync(dir).filter(
      (name) =>
        /^(canvas-|node-glyph|star-sprite)/.test(name) && name.endsWith('.ts'),
    )
    expect(files).toEqual(
      expect.arrayContaining([
        'canvas-draw.ts',
        'canvas-motion.ts',
        'canvas-backdrops.ts',
        'canvas-labels.ts',
        'node-glyph.ts',
      ]),
    )
    for (const file of files) {
      const text = readFileSync(join(dir, file), 'utf8')
      const hex = /#[0-9a-fA-F]{3,8}\b/.test(text)
      if (file === 'canvas-palette.ts') expect(hex).toBe(true)
      else expect(hex, file).toBe(false)
      // `rgba(0, 0, 0, a)` só máscara de opacidade (preto), nunca cor de marca.
      for (const match of text.matchAll(/\brgba?\(([^)]*)\)/g))
        expect(match[1]!.replace(/\s/g, ''), file).toMatch(
          /^0,0,0(,[\d.]+|\$\{[^}]+\}|,\$\{[^}]+\})?/,
        )
    }
  })

  it('o campo é azul-noite nos dois temas: os tokens do campo não mudam de matiz', () => {
    const css = readFileSync(
      join(process.cwd(), 'src/styles/tokens/nightwatch-colors-v0.1.css'),
      'utf8',
    )
    const bgs = [...css.matchAll(/--obs-bg:\s*(#[0-9A-Fa-f]{6})/g)].map(
      (m) => m[1]!,
    )
    expect(bgs).toHaveLength(2)
    for (const hex of bgs) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      expect(b!).toBeGreaterThan(r! * 2)
      expect(b!).toBeGreaterThan(g!)
      expect(r! + g! + b!).toBeLessThan(220)
    }
  })
})
