import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ENTITY_LIMIT,
  buildGraph,
  eventCoverage,
  limitEntities,
  type ObservatoryGraph,
} from '@/features/observatory'
import {
  computeHighlight,
  toForceData,
} from '@/features/observatory/graph-data'
import {
  DEFAULT_VIEW_FILTERS,
  describeFilters,
  edgeCounts,
  evidenceFirst,
  hasActiveViewFilters,
  relationsOf,
  toGraphFilter,
} from '@/features/observatory/view-model'
import { resultFromSample } from './alerts-helpers'
import { manyIps } from './observatory-helpers'

const kindOf = (g: ObservatoryGraph, k: string) =>
  g.nodes.filter((n) => n.kind === k)

describe('limitEntities', () => {
  it('abaixo do teto devolve o mesmo grafo, sem cópia', () => {
    const graph = buildGraph(resultFromSample('04'))
    const limited = limitEntities(graph)
    expect(limited.graph).toBe(graph)
    expect(limited.ip.shown).toBe(limited.ip.total)
    expect(limited.prunedEvents).toBe(0)
  })

  it('o teto padrão é 150 por tipo', () => {
    expect(DEFAULT_ENTITY_LIMIT).toBe(150)
    const graph = buildGraph(manyIps(400, ['E0', 'E1']))
    const limited = limitEntities(graph)
    expect(limited.ip).toEqual({ shown: 150, total: 401 })
    expect(limited.account).toEqual({ shown: 20, total: 20 })
  })

  it('nunca retira IP ou conta ligados a alerta ou evidência', () => {
    const graph = buildGraph(manyIps(400, ['E0', 'E399']))
    const { graph: limited } = limitEntities(graph, { ip: 5, account: 5 })
    const labels = kindOf(limited, 'ip').map((n) => n.label)
    expect(labels).toContain('10.9.9.9')
    expect(labels).toContain('10.1.0.0')
    expect(labels).toContain('10.1.1.149')
    expect(labels).toHaveLength(5)
    expect(kindOf(limited, 'account').map((n) => n.label)).toContain('user0')
    expect(kindOf(limited, 'alert')).toHaveLength(1)
    expect(
      kindOf(limited, 'event')
        .filter((n) => n.isEvidence)
        .map((n) => n.label),
    ).toEqual(['E0', 'E399'])
  })

  it('o teto abaixo da quantidade de evidências mantém todas elas', () => {
    const graph = buildGraph(manyIps(40, ['E0', 'E1', 'E2', 'E3']))
    const { graph: limited, ip } = limitEntities(graph, { ip: 1, account: 1 })
    expect(ip.shown).toBe(5)
    expect(kindOf(limited, 'event').filter((n) => n.isEvidence)).toHaveLength(4)
  })

  it('as demais entram por mais eventos e, no empate, pela ordem original', () => {
    const graph = buildGraph(manyIps(30, ['E0']))
    const base = graph.nodes.filter((n) => n.kind === 'ip')
    const evidenceIps = base.filter((n) => n.isEvidence).length
    const { graph: limited } = limitEntities(graph, {
      ip: evidenceIps + 2,
      account: 99,
    })
    const rest = kindOf(limited, 'ip').filter((n) => !n.isEvidence)
    expect(rest.map((n) => n.label)).toEqual(
      base
        .filter((n) => !n.isEvidence)
        .map((n) => n.label)
        .slice(0, 2),
    )
  })

  it('retira eventos não evidenciais que ficam sem IP e sem conta visíveis', () => {
    const graph = buildGraph(manyIps(60, ['E0']))
    const limited = limitEntities(graph, { ip: 1, account: 1 })
    expect(limited.prunedEvents).toBeGreaterThan(0)
    const ids = new Set(limited.graph.nodes.map((n) => n.id))
    expect(
      limited.graph.edges.every((e) => ids.has(e.source) && ids.has(e.target)),
    ).toBe(true)
    for (const event of kindOf(limited.graph, 'event')) {
      const linked = limited.graph.edges.some(
        (e) => e.source === event.id || e.target === event.id,
      )
      expect(linked).toBe(true)
    }
    const coverage = eventCoverage(graph, limited.graph)
    expect(coverage.total).toBe(60)
    expect(coverage.shown).toBe(60 - limited.prunedEvents)
  })

  it('mantém as contagens reais do lote nos nós exibidos', () => {
    const graph = buildGraph(manyIps(400, ['E0']))
    const { graph: limited } = limitEntities(graph, { ip: 10, account: 10 })
    for (const node of limited.nodes) {
      const original = graph.nodes.find((n) => n.id === node.id)
      expect(node).toEqual(original)
    }
  })

  it('não altera o grafo de entrada e é determinístico', () => {
    const graph = buildGraph(manyIps(300, ['E0']))
    const before = JSON.stringify(graph)
    const a = limitEntities(graph, { ip: 20, account: 5 })
    const b = limitEntities(graph, { ip: 20, account: 5 })
    expect(JSON.stringify(graph)).toBe(before)
    expect(a).toEqual(b)
  })

  it('grafo vazio passa direto, com cobertura zero', () => {
    const graph = buildGraph(resultFromSample('05'))
    const limited = limitEntities(graph)
    expect(limited.graph).toBe(graph)
    expect(limited.ip).toEqual({ shown: 0, total: 0 })
  })

  it('processa milhares de entidades em tempo linear', () => {
    const graph = buildGraph(manyIps(5000, ['E0']))
    const t0 = performance.now()
    const limited = limitEntities(graph)
    expect(performance.now() - t0).toBeLessThan(500)
    expect(limited.ip.shown).toBe(150)
  })
})

describe('eventCoverage', () => {
  it('usa o total do corte de eventos de buildGraph', () => {
    const built = buildGraph(manyIps(600, ['E0', 'E1']))
    expect(built.truncated).toEqual({ shownEventNodes: 2, totalEvents: 600 })
    expect(eventCoverage(built, limitEntities(built).graph)).toEqual({
      shown: 2,
      total: 600,
    })
  })
})

describe('dados do canvas e destaque', () => {
  const graph = buildGraph(resultFromSample('04'))

  it('toForceData devolve objetos novos e não muta o grafo', () => {
    const a = toForceData(graph)
    const b = toForceData(graph)
    expect(a.nodes).toHaveLength(graph.nodes.length)
    expect(a.links).toHaveLength(graph.edges.length)
    expect(a.nodes[0]).not.toBe(b.nodes[0])
    expect(Object.keys(a.nodes[0] ?? {}).sort()).toEqual([
      'events',
      'id',
      'isEvidence',
      'kind',
      'label',
    ])
  })

  it('computeHighlight segue evidencePath e neighborhood', () => {
    const alert = graph.nodes.find((n) => n.kind === 'alert')
    if (!alert) throw new Error('fixture')
    const path = computeHighlight(graph, alert.id, 'evidence')
    const near = computeHighlight(graph, alert.id, 'neighborhood')
    expect(path?.nodeIds.has(alert.id)).toBe(true)
    expect(near?.nodeIds.has(alert.id)).toBe(true)
    expect(path?.edgeIds.size).toBeGreaterThan(0)
    expect(computeHighlight(graph, null, 'evidence')).toBeNull()
    expect(computeHighlight(graph, 'ip:inexistente', 'evidence')).toBeNull()
  })
})

describe('view-model', () => {
  const graph = buildGraph(resultFromSample('04'))

  it('filtros padrão não filtram nada; alterados viram GraphFilter', () => {
    expect(hasActiveViewFilters(DEFAULT_VIEW_FILTERS)).toBe(false)
    expect(toGraphFilter(DEFAULT_VIEW_FILTERS).kinds).toBeUndefined()
    const filters = {
      kinds: ['alert', 'ip'] as const,
      evidenceOnly: true,
      ruleId: 'AUTH-001' as const,
      eventStatus: 'failure' as const,
    }
    expect(hasActiveViewFilters(filters)).toBe(true)
    expect(toGraphFilter(filters)).toEqual({
      kinds: ['alert', 'ip'],
      evidenceOnly: true,
      ruleIds: ['AUTH-001'],
      eventStatus: 'failure',
    })
    expect(describeFilters(filters)).toHaveLength(4)
  })

  it('relações do nó e contagens por tipo refletem as arestas reais', () => {
    const alert = graph.nodes.find((n) => n.kind === 'alert')
    if (!alert) throw new Error('fixture')
    const relations = relationsOf(graph, alert.id)
    expect(relations.length).toBe(
      graph.edges.filter((e) => e.source === alert.id || e.target === alert.id)
        .length,
    )
    expect(relations[0]?.edge.kind).toBe('alert-event')
    const counts = edgeCounts(graph)
    expect(counts.reduce((sum, row) => sum + row.count, 0)).toBe(
      graph.edges.length,
    )
  })

  it('evidências primeiro preserva a ordem dentro dos grupos', () => {
    const events = graph.nodes.filter((n) => n.kind === 'event')
    const sorted = evidenceFirst(events)
    expect(sorted).toHaveLength(events.length)
    const flags = sorted.map((n) => n.isEvidence)
    expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)))
  })
})
