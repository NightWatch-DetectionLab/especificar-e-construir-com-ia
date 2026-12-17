import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SORT,
  EMPTY_FILTERS,
  filterAlerts,
  hasActiveFilters,
  listAlerts,
  resolveAlertEvidence,
  sortAlerts,
  visibleAlerts,
} from '@/features/alerts'
import type { Alert } from '@/types/analysis'
import { resultFromSample, withAlerts } from './alerts-helpers'

function alert(overrides: Partial<Alert> & { rule_id: Alert['rule_id'] }) {
  return {
    rule_name: 'x',
    message: 'msg',
    source_ip: '10.0.0.1',
    username: 'u',
    failure_count: 1,
    start_time: '2026-12-09T10:00:00Z',
    end_time: '2026-12-09T10:05:00Z',
    evidence_ids: [],
    ...overrides,
  } as Alert
}

describe('alerts-model', () => {
  const sample04 = resultFromSample('04')
  const items04 = listAlerts(sample04)

  it('identifica alertas preservando a posição original', () => {
    expect(items04.map((i) => i.localId)).toEqual(['1:0', '1:1', '1:2'])
    expect(items04.map((i) => i.alert.rule_id)).toEqual([
      'AUTH-002',
      'AUTH-003',
      'AUTH-001',
    ])
  })

  it('busca por IP, conta, mensagem e ID da regra, sem diferenciar caixa', () => {
    expect(
      filterAlerts(items04, { ...EMPTY_FILTERS, query: 'CARLA' }).map(
        (i) => i.position,
      ),
    ).toEqual([0])
    expect(
      filterAlerts(items04, { ...EMPTY_FILTERS, query: 'auth-001' }).map(
        (i) => i.position,
      ),
    ).toEqual([2])
    const ip = items04[1]?.alert.source_ip ?? ''
    expect(
      filterAlerts(items04, { ...EMPTY_FILTERS, query: ip }).length,
    ).toBeGreaterThan(0)
    const word = (items04[0]?.alert.message ?? '').split(' ')[0] ?? ''
    expect(
      filterAlerts(items04, { ...EMPTY_FILTERS, query: word }).length,
    ).toBeGreaterThan(0)
    expect(
      filterAlerts(items04, { ...EMPTY_FILTERS, query: 'inexistente-zzz' }),
    ).toEqual([])
  })

  it('não quebra a busca com username nulo (AUTH-001)', () => {
    expect(() =>
      filterAlerts(items04, { ...EMPTY_FILTERS, query: 'x' }),
    ).not.toThrow()
  })

  it('filtra por regra e combina com a busca', () => {
    expect(
      filterAlerts(items04, { query: '', ruleId: 'AUTH-003' }).map(
        (i) => i.position,
      ),
    ).toEqual([1])
    expect(
      filterAlerts(items04, { query: 'carla', ruleId: 'AUTH-003' }),
    ).toEqual([])
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false)
    expect(hasActiveFilters({ query: '  ', ruleId: null })).toBe(false)
    expect(hasActiveFilters({ query: 'a', ruleId: null })).toBe(true)
  })

  it('ordena por início e fim sem mutar a entrada', () => {
    const base = resultFromSample('01')
    const items = listAlerts(
      withAlerts(base, [
        alert({ rule_id: 'AUTH-002', start_time: '2026-12-09T12:00:00Z' }),
        alert({ rule_id: 'AUTH-002', start_time: '2026-12-09T09:00:00Z' }),
        alert({ rule_id: 'AUTH-002', start_time: '2026-12-09T11:00:00Z' }),
      ]),
    )
    const snapshot = items.map((i) => i.position)
    expect(
      sortAlerts(items, { key: 'start', direction: 'asc' }).map(
        (i) => i.position,
      ),
    ).toEqual([1, 2, 0])
    expect(
      sortAlerts(items, { key: 'start', direction: 'desc' }).map(
        (i) => i.position,
      ),
    ).toEqual([0, 2, 1])
    expect(items.map((i) => i.position)).toEqual(snapshot)
  })

  it('ordenação é estável e coloca nulos sempre por último', () => {
    const base = resultFromSample('01')
    const items = listAlerts(
      withAlerts(base, [
        alert({ rule_id: 'AUTH-003', username: 'a', failure_count: null }),
        alert({ rule_id: 'AUTH-002', failure_count: 3 }),
        alert({ rule_id: 'AUTH-001', username: null, failure_count: 3 }),
        alert({ rule_id: 'AUTH-003', username: 'b', failure_count: null }),
        alert({ rule_id: 'AUTH-002', failure_count: 7 }),
      ]),
    )
    const asc = sortAlerts(items, { key: 'failures', direction: 'asc' })
    expect(asc.map((i) => i.position)).toEqual([1, 2, 4, 0, 3])
    const desc = sortAlerts(items, { key: 'failures', direction: 'desc' })
    expect(desc.map((i) => i.position)).toEqual([4, 1, 2, 0, 3])
    expect(sortAlerts(items, DEFAULT_SORT).map((i) => i.position)).toEqual([
      0, 1, 2, 3, 4,
    ])
  })

  it('visibleAlerts aplica filtro e depois ordenação', () => {
    const out = visibleAlerts(
      items04,
      { query: '', ruleId: null },
      { key: 'start', direction: 'desc' },
    )
    expect(out.map((i) => i.position)).toEqual([2, 1, 0])
  })

  it('resolve evidências no snapshot do mesmo resultado', () => {
    const result = resultFromSample('01')
    const [item] = listAlerts(result)
    const evidence = resolveAlertEvidence(result, item?.localId ?? '')
    expect(evidence.map((e) => e.id)).toEqual([
      'E01',
      'E02',
      'E04',
      'E05',
      'E07',
    ])
    expect(evidence.every((e) => e.event !== null)).toBe(true)
    expect(evidence.every((e) => e.sharedWith === 0)).toBe(true)
  })

  it('marca IDs ausentes do snapshot como não encontrados', () => {
    const result = withAlerts(
      resultFromSample('01'),
      [alert({ rule_id: 'AUTH-002', evidence_ids: ['E01', 'ZZZ'] })],
      { events: [] },
    )
    const evidence = resolveAlertEvidence(result, '1:0')
    expect(evidence.map((e) => e.event)).toEqual([null, null])
  })

  it('conta quantos outros alertas usam o mesmo evento', () => {
    const result = withAlerts(resultFromSample('01'), [
      alert({ rule_id: 'AUTH-002', evidence_ids: ['E01', 'E02'] }),
      alert({ rule_id: 'AUTH-003', evidence_ids: ['E02'] }),
      alert({ rule_id: 'AUTH-003', evidence_ids: ['E02', 'E02'] }),
    ])
    expect(
      resolveAlertEvidence(result, '1:0').map((e) => [e.id, e.sharedWith]),
    ).toEqual([
      ['E01', 0],
      ['E02', 2],
    ])
  })

  it('devolve lista vazia para alerta desconhecido', () => {
    expect(resolveAlertEvidence(resultFromSample('01'), '9:0')).toEqual([])
  })
})
