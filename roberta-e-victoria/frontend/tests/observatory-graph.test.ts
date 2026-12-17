import { describe, expect, it } from 'vitest'
import {
  DISCLAIMER,
  LEGEND,
  applyFilters,
  buildGraph,
  buildGraphFromState,
  describeGraph,
  evidencePath,
  neighborhood,
} from '@/features/observatory'
import type { AnalysisResult } from '@/features/analysis/state'
import type { Alert } from '@/types/analysis'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

const kindOf = (g: ReturnType<typeof buildGraph>, k: string) =>
  g.nodes.filter((n) => n.kind === k)

function synthetic(eventCount: number, evidence: string[]): AnalysisResult {
  const events = Array.from({ length: eventCount }, (_, i) => ({
    id: `E${i}`,
    timestamp: '2026-12-09T12:00:00Z',
    source_ip: `10.0.${i % 50}.1`,
    username: `user${i % 20}`,
    status: i % 3 === 0 ? 'success' : 'failure',
  }))
  const alert: Alert = {
    rule_id: 'AUTH-002',
    rule_name: 'Success After Failures',
    message: 'm',
    source_ip: '10.0.0.1',
    username: 'user0',
    start_time: '2026-12-09T12:00:00Z',
    end_time: '2026-12-09T12:01:00Z',
    failure_count: 1,
    evidence_ids: evidence,
  }
  return withAlerts(resultFromSample('05'), [alert], { events })
}

describe('buildGraph com amostras reais', () => {
  it('01: um alerta, cinco eventos, sem conta fictícia no alerta', () => {
    const g = buildGraph(resultFromSample('01'))
    expect(kindOf(g, 'alert')).toHaveLength(1)
    expect(kindOf(g, 'event').filter((n) => n.isEvidence)).toHaveLength(5)
    expect(g.edges.some((e) => e.kind === 'alert-account')).toBe(false)
    expect(g.edges.filter((e) => e.kind === 'alert-event')).toHaveLength(5)
    expect(g.empty).toBeNull()
    expect(g.truncated).toBeNull()
    const ip = kindOf(g, 'ip').find((n) => n.label === '192.0.2.45')
    expect(ip?.events).toBe(6)
    expect(ip?.failures).toBeGreaterThanOrEqual(5)
    expect(ip?.isEvidence).toBe(true)
  })

  it('02 e 03 produzem alertas com conta (AUTH-002 e AUTH-003)', () => {
    const g2 = buildGraph(resultFromSample('02'))
    expect(g2.edges.some((e) => e.kind === 'alert-account')).toBe(true)
    const g3 = buildGraph(resultFromSample('03'))
    expect(kindOf(g3, 'alert')[0]?.ruleId).toBe('AUTH-003')
    expect(kindOf(g3, 'alert')[0]?.evidenceCount).toBe(1)
  })

  it('04: três alertas, IDs de evidência e arestas consistentes', () => {
    const g = buildGraph(resultFromSample('04'))
    expect(kindOf(g, 'alert')).toHaveLength(3)
    expect(kindOf(g, 'event')).toHaveLength(12)
    expect(g.missingEvidence).toEqual([])
    const ids = new Set(g.nodes.map((n) => n.id))
    expect(g.edges.every((e) => ids.has(e.source) && ids.has(e.target))).toBe(
      true,
    )
  })

  it('evidência compartilhada vira um único nó com duas arestas de alerta', () => {
    const base = resultFromSample('04')
    const [a, b] = base.response.alerts
    if (!a || !b) throw new Error('fixture')
    const shared = a.evidence_ids[0] as string
    const result = withAlerts(base, [
      a,
      { ...b, evidence_ids: [...b.evidence_ids, shared] },
    ])
    const g = buildGraph(result)
    const into = g.edges.filter(
      (e) => e.kind === 'alert-event' && e.target === `event:${shared}`,
    )
    expect(into).toHaveLength(2)
    expect(g.nodes.filter((n) => n.id === `event:${shared}`)).toHaveLength(1)
  })

  it('05: sem alertas gera grafo vazio com razão no-alerts', () => {
    const g = buildGraph(resultFromSample('05'))
    expect(g.nodes).toEqual([])
    expect(g.empty).toBe('no-alerts')
    expect(describeGraph(g)).toContain('ausência de alertas')
  })

  it('lote vazio, sem resultado e falha de execução', () => {
    const base = resultFromSample('05')
    const empty: AnalysisResult = {
      ...base,
      response: {
        ...base.response,
        summary: { ...base.response.summary, total_events: 0 },
      },
    }
    expect(buildGraph(empty).empty).toBe('empty-batch')
    expect(buildGraph(null).empty).toBe('no-result')
    const failed = buildGraphFromState({
      status: 'failed',
      draft: { kind: 'compatible', request: { events: [] } },
      error: { kind: 'unexpected', message: 'x' },
      snapshot: null,
    })
    expect(failed.empty).toBe('execution-failed')
    expect(
      buildGraphFromState(completedState(resultFromSample('01'))).empty,
    ).toBeNull()
  })
})

describe('evidência ausente', () => {
  it('não cria nó fictício e registra metadado', () => {
    const result = synthetic(3, ['E0', 'GHOST'])
    const g = buildGraph(result)
    expect(g.nodes.some((n) => n.id === 'event:GHOST')).toBe(false)
    expect(g.edges.some((e) => e.target === 'event:GHOST')).toBe(false)
    expect(g.missingEvidence).toEqual([
      { alertId: kindOf(g, 'alert')[0]?.id, eventId: 'GHOST' },
    ])
    expect(kindOf(g, 'alert')[0]?.missingEvidenceIds).toEqual(['GHOST'])
    expect(describeGraph(g)).toContain('1 evidência ausente')
  })
})

describe('seleção e filtros', () => {
  const g = buildGraph(resultFromSample('04'))

  it('vizinhança a 1 salto', () => {
    const alert = kindOf(g, 'alert').find((n) => n.ruleId === 'AUTH-003')
    const n = neighborhood(g, alert?.id ?? '')
    expect(n?.nodes.map((x) => x.kind).sort()).toEqual([
      'account',
      'alert',
      'event',
      'ip',
    ])
    expect(neighborhood(g, 'ip:inexistente')).toBeNull()
  })

  it('caminho de evidências do alerta inclui eventos e suas entidades', () => {
    const alert = kindOf(g, 'alert').find((n) => n.ruleId === 'AUTH-001')
    const p = evidencePath(g, alert?.id ?? '')
    expect(p?.nodes.filter((x) => x.kind === 'event')).toHaveLength(5)
    expect(p?.nodes.filter((x) => x.kind === 'account').length).toBeGreaterThan(
      1,
    )
    const ev = evidencePath(g, 'event:S01')
    expect(ev?.nodes.some((x) => x.kind === 'alert')).toBe(true)
  })

  it('filtros por regra, status, tipo e evidência', () => {
    const byRule = applyFilters(g, { ruleIds: ['AUTH-003'] })
    expect(kindOf(byRule, 'alert')).toHaveLength(1)
    expect(kindOf(byRule, 'event')).toHaveLength(1)
    expect(byRule.nodes.some((n) => n.id === 'event:H01')).toBe(true)
    expect(byRule.nodes.some((n) => n.id === 'event:S01')).toBe(false)
    const ok = applyFilters(g, { eventStatus: 'success' })
    expect(kindOf(ok, 'event').every((n) => n.status === 'success')).toBe(true)
    expect(kindOf(ok, 'event')).toHaveLength(2)
    const kinds = applyFilters(g, { kinds: ['alert'] })
    expect(kinds.nodes).toHaveLength(3)
    expect(kinds.edges).toEqual([])
    const big = buildGraph(synthetic(20, ['E1']))
    expect(
      kindOf(applyFilters(big, { evidenceOnly: true }), 'event'),
    ).toHaveLength(1)
  })
})

describe('truncamento e desempenho', () => {
  it('10.000 eventos em menos de 1 s, preservando evidências', () => {
    const result = synthetic(10_000, ['E0', 'E5', 'E9999'])
    const t0 = performance.now()
    const g = buildGraph(result)
    expect(performance.now() - t0).toBeLessThan(1000)
    expect(g.truncated).toEqual({ shownEventNodes: 3, totalEvents: 10_000 })
    expect(kindOf(g, 'event').map((n) => n.label)).toEqual([
      'E0',
      'E5',
      'E9999',
    ])
    const ip = kindOf(g, 'ip').find((n) => n.label === '10.0.0.1')
    expect(ip?.events).toBe(200)
    expect(describeGraph(g)).toContain('3 de 10000 eventos')
  })

  it('maxEventNodes controla o corte', () => {
    const result = synthetic(10, ['E1'])
    expect(buildGraph(result, { maxEventNodes: 10 }).truncated).toBeNull()
    expect(
      kindOf(buildGraph(result, { maxEventNodes: 9 }), 'event'),
    ).toHaveLength(1)
  })
})

describe('determinismo, imutabilidade e acessibilidade', () => {
  it('IDs estáveis, prefixados e sem mutar entradas', () => {
    const result = resultFromSample('04')
    const before = JSON.stringify(result)
    const a = buildGraph(result)
    const b = buildGraph(result)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(JSON.stringify(result)).toBe(before)
    expect(a.nodes.every((n) => n.id.startsWith(`${n.kind}:`))).toBe(true)
    expect(new Set(a.nodes.map((n) => n.id)).size).toBe(a.nodes.length)
    expect(a.nodes.find((n) => n.kind === 'alert')?.id).toMatch(/^alert:1:\d$/)
  })

  it('legenda não depende só de cor e descrição inclui o aviso', () => {
    expect(new Set(LEGEND.map((l) => l.shape)).size).toBe(LEGEND.length)
    expect(new Set(LEGEND.map((l) => l.texture)).size).toBe(LEGEND.length)
    const text = describeGraph(buildGraph(resultFromSample('01')))
    expect(text).toContain('sem conta associada')
    expect(text).toContain(DISCLAIMER)
  })
})
