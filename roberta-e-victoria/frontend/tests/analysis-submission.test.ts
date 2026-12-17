// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  identifyAlerts,
  indexSnapshotEvents,
  resolveEvidence,
} from '@/features/analysis/evidence'
import {
  prepareSubmission,
  type AnalysisDraft,
} from '@/features/analysis/submission'
import { MAX_EVENTS, MAX_REQUEST_BODY_BYTES } from '@/features/ingestion/limits'
import { isAnalyzeResponse } from '@/services/api/response-guards'
import type { AuthEvent } from '@/types/events'
import { readExample } from './fixtures/api-examples'

const event: AuthEvent = {
  id: 'E01',
  timestamp: '2026-12-09T14:00:00-03:00',
  source_ip: '192.0.2.45',
  username: 'vitória',
  status: 'failure',
}

function prepare(draft: AnalysisDraft, executionId = 1) {
  const result = prepareSubmission(draft, executionId)
  if (!result.ok) throw new Error('Fixture should be within the local limits')
  return result
}

describe('Snapshot e limites da análise', () => {
  it('preserva o corpo efetivo, a ordem dos eventos e referências independentes', () => {
    const first = { ...event }
    const config = { min_failures: 3 }
    const targets = ['192.0.2.45']
    const request = {
      events: [first, { ...event, id: 'E02' }],
      rules: { auth_001: config },
      expected_targets: { auth_001: targets, auth_002: null, auth_003: [] },
    }
    const expected = JSON.stringify(request)
    const { snapshot, request: body } = prepare({ kind: 'compatible', request })

    request.events.reverse()
    first.username = 'conta editada'
    config.min_failures = 8
    targets.push('192.0.2.55')

    expect(body.json).toBe(expected)
    expect(snapshot.payload).toEqual(JSON.parse(expected))
    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot.payload)).toBe(true)
    expect(Object.isFrozen(indexSnapshotEvents(snapshot).get('E01'))).toBe(true)
  })

  it('mantém campos inválidos e extras na entrada ainda não validada', () => {
    const source = readExample('requests', '06_lote_invalido.json')
    if (typeof source !== 'object' || source === null)
      throw new Error('Invalid request fixture')
    const draft = {
      kind: 'imported',
      payload: { ...source, extra: 'preservado' },
    } satisfies AnalysisDraft
    const { request, snapshot } = prepare(draft)
    expect(JSON.parse(request.json)).toEqual(draft.payload)
    expect(snapshot.payload).toEqual(draft.payload)
  })

  it('aceita o máximo de eventos e rejeita um evento acima', () => {
    const events = Array.from({ length: MAX_EVENTS }, (_, index) => ({
      ...event,
      id: String(index),
    }))
    expect(
      prepareSubmission({ kind: 'compatible', request: { events } }, 1).ok,
    ).toBe(true)
    events.push({ ...event, id: 'extra' })
    expect(
      prepareSubmission({ kind: 'compatible', request: { events } }, 2),
    ).toMatchObject({
      ok: false,
      error: { kind: 'event-limit' },
    })
  })

  it('mede o corpo JSON completo em UTF-8 e aceita o limite exato', () => {
    const payload = {
      events: [event],
      rules: { auth_003: { timezone: 'America/Sao_Paulo' } },
      expected_targets: { auth_003: ['vitória'] },
      padding: '',
    }
    const encoder = new TextEncoder()
    payload.padding = 'x'.repeat(
      MAX_REQUEST_BODY_BYTES -
        encoder.encode(JSON.stringify(payload)).byteLength,
    )
    const { request } = prepare({ kind: 'imported', payload })
    expect(encoder.encode(request.json).byteLength).toBe(MAX_REQUEST_BODY_BYTES)
    expect(request.json.length).toBeLessThan(MAX_REQUEST_BODY_BYTES)

    payload.padding += 'x'
    expect(prepareSubmission({ kind: 'imported', payload }, 2)).toMatchObject({
      ok: false,
      error: { kind: 'body-limit' },
    })
  })

  it('rejeita um rascunho que não pode ser serializado', () => {
    const payload: { events: []; self?: unknown } = { events: [] }
    payload.self = payload
    expect(prepareSubmission({ kind: 'imported', payload }, 1)).toMatchObject({
      ok: false,
      error: { kind: 'invalid-request' },
    })
  })
})

describe('Evidências e identidade dos alertas', () => {
  it('preserva ordem, ausências, vínculos compartilhados e isolamento por execução', () => {
    const other = { ...event, id: 'E02' }
    const draft: AnalysisDraft = {
      kind: 'compatible',
      request: { events: [event, other] },
    }
    const first = indexSnapshotEvents(prepare(draft, 1).snapshot)
    const second = indexSnapshotEvents(
      prepare(
        {
          kind: 'compatible',
          request: { events: [{ ...event, username: 'outra conta' }] },
        },
        2,
      ).snapshot,
    )

    const firstAlert = resolveEvidence(['E02', 'ausente', 'E01'], first)
    const secondAlert = resolveEvidence(['E01'], first)
    expect(firstAlert).toEqual([
      { id: 'E02', event: other },
      { id: 'ausente', event: null },
      { id: 'E01', event },
    ])
    expect(firstAlert[2]?.event).toBe(secondAlert[0]?.event)
    expect(resolveEvidence(['E01', 'E02'], second)).toEqual([
      { id: 'E01', event: { ...event, username: 'outra conta' } },
      { id: 'E02', event: null },
    ])
  })

  it('combina a execução com a posição original do alerta antes de filtrar', () => {
    const filename = '04_cenario_completo_com_validacao.json'
    const response = readExample('responses', filename)
    if (!isAnalyzeResponse(response))
      throw new Error('Invalid response fixture')
    const draft: AnalysisDraft = {
      kind: 'imported',
      payload: readExample('requests', filename),
    }
    const result = {
      snapshot: prepare(draft, 9).snapshot,
      response,
      status: 200,
      requestId: null,
    }
    const all = identifyAlerts(result)
    const filtered = all.filter(({ alert }) => alert.rule_id === 'AUTH-001')
    const later = identifyAlerts({
      ...result,
      snapshot: prepare(draft, 10).snapshot,
    })

    expect(all.map(({ localId }) => localId)).toEqual(['9:0', '9:1', '9:2'])
    expect(filtered[0]?.localId).toBe('9:2')
    expect(later.map(({ localId }) => localId)).toEqual([
      '10:0',
      '10:1',
      '10:2',
    ])
  })
})
