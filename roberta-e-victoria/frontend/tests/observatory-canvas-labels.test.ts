import { describe, expect, it } from 'vitest'
import {
  LABEL_BUDGET,
  LABEL_MAX_CHARS,
  boxesOverlap,
  labelBox,
  labelPriority,
  labelText,
  paintLabels,
  planLabels,
  type LabelInput,
  type LabelNode,
} from '@/features/observatory/canvas-labels'
import { staticMotion } from '@/features/observatory/canvas-motion'
import { FALLBACK_PALETTE } from '@/features/observatory/canvas-palette'
import { fakeContext } from './observatory-canvas-helpers'

/* Regras de rótulo: zoom, seleção, hover, colisão e orçamento (funções puras). */

const node = (over: Partial<LabelNode> & Pick<LabelNode, 'id'>): LabelNode => ({
  kind: 'ip',
  label: over.id,
  events: 1,
  x: 0,
  y: 0,
  ...over,
})

function input(over: Partial<LabelInput> = {}): LabelInput {
  return {
    scale: 1,
    selectedId: null,
    highlight: null,
    motion: staticMotion(null, null),
    ...over,
  }
}

const ids = (nodes: readonly LabelNode[], context: LabelInput) =>
  planLabels(nodes, context).map((label) => label.node.id)

describe('rótulos · por zoom', () => {
  const alert = node({ id: 'alert:1', kind: 'alert', x: 0 })
  const ip = node({ id: 'ip:1', kind: 'ip', x: 200 })
  const account = node({ id: 'account:a', kind: 'account', x: 400 })
  const event = node({ id: 'event:1', kind: 'event', x: 600 })
  const all = [alert, ip, account, event]

  it('em zoom baixo só os alertas', () => {
    expect(ids(all, input({ scale: 0.5 }))).toEqual(['alert:1'])
  })

  it('IPs e contas entram a partir de um zoom médio', () => {
    expect(ids(all, input({ scale: 0.8 }))).toEqual(['alert:1'])
    expect(ids(all, input({ scale: 1 }))).toEqual([
      'alert:1',
      'ip:1',
      'account:a',
    ])
  })

  it('eventos só em zoom alto', () => {
    expect(ids(all, input({ scale: 2 }))).not.toContain('event:1')
    expect(ids(all, input({ scale: 2.4 }))).toContain('event:1')
  })

  it('muito afastado nem os alertas ganham rótulo', () => {
    expect(ids(all, input({ scale: 0.1 }))).toEqual([])
  })
})

describe('rótulos · seleção e hover', () => {
  const alert = node({ id: 'alert:1', kind: 'alert', x: 0 })
  const evidence = node({ id: 'event:e', kind: 'event', x: 100 })
  const entity = node({ id: 'ip:x', kind: 'ip', x: 300 })
  const other = node({ id: 'ip:other', kind: 'ip', x: 500 })
  const all = [alert, evidence, entity, other]
  const highlight = {
    nodeIds: new Set(['alert:1', 'event:e', 'ip:x']),
    edgeIds: new Set<string>(),
  }

  it('o selecionado sempre tem rótulo, mesmo longe e como evento', () => {
    expect(
      ids(
        all,
        input({
          scale: 0.2,
          selectedId: 'event:e',
          highlight,
          motion: staticMotion(highlight, 'event:e'),
        }),
      ),
    ).toContain('event:e')
  })

  it('o nó sob o cursor ganha rótulo em qualquer zoom', () => {
    expect(
      ids(
        all,
        input({ scale: 0.2, motion: staticMotion(null, null, 'ip:other') }),
      ),
    ).toEqual(['ip:other'])
  })

  it('vizinhos da seleção ganham rótulo cedo; o resto esmaecido fica sem', () => {
    const context = input({
      scale: 1.2,
      selectedId: 'alert:1',
      highlight,
      motion: staticMotion(highlight, 'alert:1'),
    })
    const shown = ids(all, context)
    expect(shown).toContain('event:e') // evento vizinho a partir de 1,1
    expect(shown).toContain('ip:x')
    expect(shown).not.toContain('ip:other') // fora do destaque
    const far = input({ ...context, scale: 0.6 })
    expect(ids(all, far)).not.toContain('event:e')
    expect(ids(all, far)).toContain('ip:x') // entidade do destaque a partir de 0,5
  })

  it('prioridades: selecionado, cursor, alerta, vizinhos, entidades, eventos', () => {
    const context = input({
      scale: 3,
      selectedId: 'alert:1',
      highlight,
      motion: staticMotion(highlight, 'alert:1', 'event:e'),
    })
    expect(labelPriority(alert, context)).toBe(0)
    expect(labelPriority(evidence, context)).toBe(1)
    expect(labelPriority(entity, context)).toBe(3)
    expect(labelPriority(other, context)).toBeNull()
    const free = input({ scale: 3 })
    expect(labelPriority(alert, free)).toBe(2)
    expect(labelPriority(entity, free)).toBe(5)
    expect(labelPriority(evidence, free)).toBe(6)
  })
})

describe('rótulos · colisão, orçamento e recorte', () => {
  it('omite o rótulo que colide com outro já aceito; o selecionado vence o alerta', () => {
    const a = node({
      id: 'alert:a',
      kind: 'alert',
      label: 'AUTH-001 · 10.0.0.1',
    })
    const b = node({
      id: 'alert:b',
      kind: 'alert',
      label: 'AUTH-002 · 10.0.0.2',
      x: 8,
    })
    expect(ids([a, b], input())).toEqual(['alert:a'])
    const highlight = {
      nodeIds: new Set(['alert:a', 'alert:b']),
      edgeIds: new Set<string>(),
    }
    expect(
      ids(
        [a, b],
        input({
          selectedId: 'alert:b',
          highlight,
          motion: staticMotion(highlight, 'alert:b'),
        }),
      ),
    ).toEqual(['alert:b'])
  })

  it('rótulos separados convivem; as caixas usam o tamanho constante na tela', () => {
    const left = node({ id: 'alert:a', kind: 'alert', x: -300 })
    const right = node({ id: 'alert:b', kind: 'alert', x: 300 })
    expect(ids([left, right], input())).toEqual(['alert:a', 'alert:b'])
    const small = labelBox(left, 'abcd', 1)
    const zoomed = labelBox(left, 'abcd', 4)
    expect(small.x1 - small.x0).toBeCloseTo((zoomed.x1 - zoomed.x0) * 4, 5)
    expect(boxesOverlap(small, small)).toBe(true)
    expect(boxesOverlap(labelBox(left, 'a', 1), labelBox(right, 'a', 1))).toBe(
      false,
    )
  })

  it('nunca passa do orçamento por quadro', () => {
    const many = Array.from({ length: 400 }, (_, i) =>
      node({ id: `ip:${i}`, x: (i % 20) * 300, y: Math.floor(i / 20) * 300 }),
    )
    const planned = planLabels(many, input({ scale: 1 }))
    expect(planned.length).toBeLessThanOrEqual(LABEL_BUDGET)
    expect(planned.length).toBeGreaterThan(50)
    expect(planLabels(many, input({ scale: 1 }), 5)).toHaveLength(5)
  })

  it('descarta nós fora da região visível e sem posição', () => {
    const inside = node({ id: 'alert:in', kind: 'alert', x: 0 })
    const outside = node({ id: 'alert:out', kind: 'alert', x: 5000 })
    const unplaced: LabelNode = {
      id: 'alert:none',
      kind: 'alert',
      label: 'x',
      events: 0,
    }
    const viewport = { minX: -400, maxX: 400, minY: -300, maxY: 300 }
    expect(ids([inside, outside, unplaced], input({ viewport }))).toEqual([
      'alert:in',
    ])
  })

  it('não rotula o que ainda não foi revelado nem o que está esmaecido ao máximo', () => {
    const hidden = { ...staticMotion(null, null), reveal: () => 0 }
    expect(
      ids([node({ id: 'alert:1', kind: 'alert' })], input({ motion: hidden })),
    ).toEqual([])
    const half = {
      ...staticMotion(null, null),
      dim: () => 1,
    }
    expect(
      ids([node({ id: 'alert:1', kind: 'alert' })], input({ motion: half })),
    ).toEqual([])
  })

  it('prioriza IPs mais ativos quando disputam o mesmo lugar', () => {
    const quiet = node({ id: 'ip:quiet', events: 1 })
    const busy = node({ id: 'ip:busy', events: 90, x: 3 })
    expect(ids([quiet, busy], input({ scale: 1.5 }))).toEqual(['ip:busy'])
  })
})

describe('rótulos · desenho (texto puro)', () => {
  it('trunca textos longos com reticências', () => {
    expect(labelText('x'.repeat(60))).toHaveLength(LABEL_MAX_CHARS)
    expect(labelText('x'.repeat(60)).endsWith('…')).toBe(true)
    expect(labelText('curto')).toBe('curto')
  })

  it('desenha com fillText, nunca como HTML, em monoespaçada e tamanho constante', () => {
    const alert = node({
      id: 'alert:1',
      kind: 'alert',
      label: '<b>x</b> AUTH-001',
    })
    for (const scale of [1, 4]) {
      const { ctx, calls, state } = fakeContext()
      paintLabels(
        ctx,
        scale,
        FALLBACK_PALETTE,
        planLabels([alert], input({ scale })),
      )
      expect(calls.find((c) => c.name === 'fillText')?.args[0]).toBe(
        '<b>x</b> AUTH-001',
      )
      expect(calls.some((c) => c.name === 'strokeText')).toBe(true)
      expect(String(state.font)).toContain('monospace')
      expect(parseFloat(String(state.font))).toBeCloseTo(11 / scale, 5)
    }
  })

  it('sem rótulos não toca no contexto', () => {
    const { ctx, calls } = fakeContext()
    paintLabels(ctx, 1, FALLBACK_PALETTE, [])
    expect(calls).toHaveLength(0)
  })
})
