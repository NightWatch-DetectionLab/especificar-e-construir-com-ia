import { describe, expect, it } from 'vitest'
import { formatCount, formatPercent } from '@/features/analysis/format'
import {
  buildMetricCards,
  buildResultMetrics,
  countTriggeredRules,
  previewAlerts,
  profileBatch,
} from '@/features/analysis/metrics'
import type { Alert } from '@/types/analysis'
import { resultFromSample, withAlerts } from './alerts-helpers'

const ev = (ip: unknown, user: unknown) => ({
  id: 'E',
  timestamp: '2026-03-01T08:00:00Z',
  source_ip: ip,
  username: user,
  status: 'failure',
})

describe('formatPercent / formatCount', () => {
  it.each([
    [10, 12, '83,3%'],
    [2, 12, '16,7%'],
    [1, 2, '50%'],
    [0, 5, '0%'],
    [5, 5, '100%'],
  ])('%s de %s -> %s', (part, total, expected) => {
    expect(formatPercent(part, total)).toBe(expected)
  })

  it.each([
    [1, 0],
    [1, -3],
    [6, 5],
    [-1, 5],
    [Number.NaN, 4],
    [3, Number.POSITIVE_INFINITY],
  ])('conta não confiável (%s, %s) devolve null', (part, total) => {
    expect(formatPercent(part, total)).toBeNull()
  })

  it('singular e plural', () => {
    expect(formatCount(1, 'conta', 'contas')).toBe('1 conta')
    expect(formatCount(0, 'conta', 'contas')).toBe('0 contas')
  })
})

describe('profileBatch', () => {
  it('conta IPs e contas distintos, ignorando repetições', () => {
    expect(
      profileBatch({
        events: [
          ev('1.1.1.1', 'a'),
          ev('1.1.1.1', 'b'),
          ev('2.2.2.2', 'a'),
          ev('3.3.3.3', 'c'),
        ],
      }),
    ).toEqual({ readEvents: 4, distinctIps: 3, distinctAccounts: 3 })
  })

  it('campos nulos, vazios ou de tipo errado não contam', () => {
    expect(
      profileBatch({
        events: [
          ev(null, null),
          ev('', '  '),
          ev(7, { x: 1 }),
          ev('9.9.9.9', undefined),
        ],
      }),
    ).toEqual({ readEvents: 4, distinctIps: 1, distinctAccounts: 0 })
  })

  it('itens que não são objetos não contam como lidos', () => {
    expect(
      profileBatch({ events: [null, 3, 'x', [], ev('1.1.1.1', 'a')] }),
    ).toEqual({ readEvents: 1, distinctIps: 1, distinctAccounts: 1 })
  })

  it.each([[null], [undefined], ['x'], [42], [{}], [{ events: 'x' }], [[1]]])(
    'payload malformado %j não lança',
    (payload) => {
      expect(profileBatch(payload)).toEqual({
        readEvents: 0,
        distinctIps: 0,
        distinctAccounts: 0,
      })
    },
  )
})

describe('buildMetricCards (caso 04: cenário completo)', () => {
  const result = resultFromSample('04')
  const cards = buildMetricCards(result)
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]))

  it('quatro cartões na ordem do painel, com os valores do resumo', () => {
    expect(cards.map((c) => c.id)).toEqual([
      'total',
      'failures',
      'successes',
      'alerts',
    ])
    expect(cards.map((c) => c.value)).toEqual([12, 10, 2, 3])
  })

  it('complementos derivados dos dados reais', () => {
    const events = (
      result.snapshot.payload as { events: Record<string, unknown>[] }
    ).events
    const ips = new Set(events.map((e) => e['source_ip'])).size
    const accounts = new Set(events.map((e) => e['username'])).size
    expect(byId['total']!.hint).toBe(
      `${ips} IPs distintos · ${accounts} contas`,
    )
    expect(byId['failures']!.hint).toBe('83,3% dos eventos')
    expect(byId['successes']!.hint).toBe('16,7% dos eventos')
    expect(byId['alerts']!.hint).toBe('3 de 3 regras acionadas')
  })

  it('não inventa tendência, comparação ou severidade', () => {
    for (const card of cards) {
      expect(card.hint ?? '').not.toMatch(
        /ontem|anterior|semana|vs\.?|↑|↓|crític|alta|baixa|%\s*(a mais|a menos)/i,
      )
    }
  })
})

describe('buildMetricCards: casos limite', () => {
  it('sem alertas: 0 de 3 regras acionadas (resultado válido)', () => {
    const cards = buildMetricCards(resultFromSample('05'))
    expect(cards.find((c) => c.id === 'alerts')).toMatchObject({
      value: 0,
      hint: '0 de 3 regras acionadas',
    })
  })

  it('payload vazio: sem complemento de IPs, mas com percentuais do resumo', () => {
    const base = resultFromSample('04')
    const cards = buildMetricCards({
      ...base,
      snapshot: { ...base.snapshot, payload: {} },
    })
    expect(cards[0]!.hint).toBeNull()
    expect(cards[1]!.hint).toBe('83,3% dos eventos')
  })

  it('lote vazio (0 eventos): sem percentuais nem divisão por zero', () => {
    const base = resultFromSample('05')
    const cards = buildMetricCards({
      ...base,
      response: {
        ...base.response,
        summary: {
          ...base.response.summary,
          total_events: 0,
          failed_events: 0,
          successful_events: 0,
        },
      },
      snapshot: { ...base.snapshot, payload: { events: [] } },
    })
    expect(cards.map((c) => c.hint)).toEqual([
      null,
      null,
      null,
      '0 de 3 regras acionadas',
    ])
  })

  it('uma regra acionada: "1 de 3 regras acionadas"', () => {
    const metrics = buildResultMetrics(resultFromSample('01'))
    expect(countTriggeredRules(metrics.distribution)).toBe(1)
    expect(
      buildMetricCards(resultFromSample('01')).find((c) => c.id === 'alerts')
        ?.hint,
    ).toBe('1 de 3 regras acionadas')
  })
})

describe('previewAlerts', () => {
  const base = resultFromSample('04', 7)
  const template = base.response.alerts[0] as Alert
  const many = withAlerts(
    base,
    Array.from({ length: 8 }, (_, i) => ({
      ...template,
      source_ip: `10.0.0.${i}`,
    })),
  )

  it('limita a 5 e informa os que ficaram de fora', () => {
    const preview = previewAlerts(many)
    expect(preview.rows).toHaveLength(5)
    expect(preview.total).toBe(8)
    expect(preview.hidden).toBe(3)
  })

  it('usa o localId de identifyAlerts: execução e posição original', () => {
    expect(previewAlerts(many).rows.map((r) => r.localId)).toEqual([
      '7:0',
      '7:1',
      '7:2',
      '7:3',
      '7:4',
    ])
  })

  it('poucos alertas: nada oculto; sem alertas: lista vazia', () => {
    expect(previewAlerts(base)).toMatchObject({ total: 3, hidden: 0 })
    expect(previewAlerts(withAlerts(base, []))).toEqual({
      rows: [],
      total: 0,
      hidden: 0,
    })
  })
})
