import { describe, expect, it } from 'vitest'
import {
  collectEntities,
  filterAlerts,
  listAlerts,
  resolveAlertEvidence,
} from '@/features/alerts'
import { profileBatch } from '@/features/analysis/metrics'
import { filterRows, indexEventRows } from '@/features/events'
import { buildBatchPreview, draftFromJson } from '@/features/ingestion'
import { buildGraph } from '@/features/observatory/build-graph'
import type { Alert } from '@/types/analysis'
import { resultFromSample, withAlerts } from './alerts-helpers'

/*
  Regressão da identidade de IP: a API devolve o IP canônico nos alertas
  (`2001:db8:a::5b`) e os eventos do lote mantêm a grafia original. O cliente
  deve tratar as grafias como o mesmo endereço, sem alterar o que exibe.
*/

const CANONICAL = '2001:db8:a::5b'
const ORIGINAL = '2001:0DB8:000A:0000:0000:0000:0000:005B'
const OTHER = '2001:db8:a::5c'

const event = (id: string, ip: string, status = 'failure') => ({
  id,
  timestamp: '2026-12-09T12:00:00Z',
  source_ip: ip,
  username: 'ana',
  status,
})

const payload = {
  events: [
    event('E1', ORIGINAL),
    event('E2', '2001:db8:a:0:0:0:0:5b'),
    event('E3', CANONICAL, 'success'),
    event('E4', OTHER),
  ],
}

const alert: Alert = {
  rule_id: 'AUTH-002',
  rule_name: 'Success After Failures',
  message: 'm',
  source_ip: CANONICAL,
  username: 'ana',
  start_time: '2026-12-09T12:00:00Z',
  end_time: '2026-12-09T12:01:00Z',
  failure_count: 2,
  evidence_ids: ['E1', 'E2', 'E3'],
}

const result = withAlerts(resultFromSample('05'), [alert], payload)

describe('identidade canônica de IP nas features', () => {
  it('Observatório: um único nó por endereço, sem nó de IP com 0 eventos', () => {
    const graph = buildGraph(result)
    const ips = graph.nodes.filter((node) => node.kind === 'ip')
    expect(ips.map((node) => node.label).sort()).toEqual([CANONICAL, OTHER])
    const main = ips.find((node) => node.label === CANONICAL)
    expect(main).toMatchObject({ events: 3, failures: 2, successes: 1 })
    expect(ips.every((node) => node.events > 0)).toBe(true)
  })

  it('métrica do Painel e prévia do lote contam endereços, não grafias', () => {
    expect(profileBatch(payload).distinctIps).toBe(2)
    const preview = buildBatchPreview(draftFromJson(payload), null)
    expect(preview.distinctIps).toBe(2)
  })

  it('entidades relacionadas ao alerta não repetem o mesmo endereço', () => {
    const [item] = listAlerts(result)
    const evidence = resolveAlertEvidence(result, item!.localId)
    expect(evidence).toHaveLength(3)
    expect(collectEntities(item!.alert, []).ips).toEqual([CANONICAL])
    expect(collectEntities(item!.alert, evidence).ips).toEqual([CANONICAL])
  })

  it('busca de alertas e de eventos encontra qualquer grafia do IP', () => {
    const items = listAlerts(result)
    const count = (text: string) =>
      filterAlerts(items, { query: text, ruleId: null }).length
    expect(count(ORIGINAL)).toBe(1)
    expect(count('2001:DB8:A::5B')).toBe(1)
    expect(count(OTHER)).toBe(0)

    const { rows } = indexEventRows(payload)
    const ids = (text: string) =>
      filterRows(rows, text, 'all').map((row) => row.id)
    expect(ids('2001:db8:a::5b')).toEqual(['E1', 'E2', 'E3'])
    expect(ids(OTHER)).toEqual(['E4'])
  })

  it('a exibição original do evento permanece intacta', () => {
    const rows = indexEventRows(payload).rows
    expect(rows[0]?.sourceIp).toBe(ORIGINAL)
    expect(payload.events[0]?.source_ip).toBe(ORIGINAL)
  })
})
