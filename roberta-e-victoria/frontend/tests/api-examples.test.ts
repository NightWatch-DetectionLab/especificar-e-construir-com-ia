// @vitest-environment node
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MAX_EVENTS, MAX_REQUEST_BODY_BYTES } from '@/features/ingestion/limits'
import type { AnalyzeResponse } from '@/types/analysis'
import type { ApiError, ErrorDetail } from '@/types/api'
import { AUTH_STATUSES, type AuthEvent } from '@/types/events'
import { DEFAULT_RULES, RULE_IDS_BY_KEY, type RuleId } from '@/types/rules'
import { readExample } from './fixtures/api-examples'

const {
  auth_001: bruteForce,
  auth_002: successAfterFailures,
  auth_003: outOfHours,
} = RULE_IDS_BY_KEY

const productSamples = [
  '01_forca_bruta.json',
  '02_sucesso_apos_falhas.json',
  '03_login_fora_do_horario.json',
  '04_cenario_completo_com_validacao.json',
  '05_sem_alertas.json',
] as const

const [
  bruteForceFile,
  successFile,
  outOfHoursFile,
  scenarioFile,
  noAlertsFile,
] = productSamples
const singleEventFile = '07_lote_com_1_evento.json'
const publicSamples = new URL('../public/samples/', import.meta.url)

const eventShape = {
  id: expect.any(String),
  timestamp: expect.any(String),
  source_ip: expect.any(String),
  username: expect.any(String),
  status: expect.stringMatching(new RegExp(`^(${AUTH_STATUSES.join('|')})$`)),
} satisfies Record<keyof AuthEvent, unknown>

function detail(
  index: ErrorDetail['index'],
  eventId: ErrorDetail['event_id'],
  field: string,
) {
  return { index, event_id: eventId, field, message: expect.any(String) }
}

describe('Amostras do produto', () => {
  it('publica somente as cinco amostras válidas previstas', () => {
    expect(readdirSync(publicSamples).sort()).toEqual(productSamples)
  })

  it.each(productSamples)('preserva o conteúdo de %s', (filename) => {
    const copy: unknown = JSON.parse(
      readFileSync(new URL(filename, publicSamples), 'utf8'),
    )
    expect(copy).toEqual(readExample('requests', filename))
  })

  it.each([...productSamples, singleEventFile])(
    'preserva o formato dos eventos de %s',
    (filename) => {
      const request = readExample('requests', filename)

      assert.ok(
        typeof request === 'object' && request !== null && 'events' in request,
      )
      assert.ok(Array.isArray(request.events) && request.events.length > 0)

      const events: unknown[] = request.events
      for (const event of events) {
        expect(event).toEqual(eventShape)
      }
    },
  )
})

describe('Respostas de análise versionadas', () => {
  const cases: { filename: string; totalEvents: number; ruleIds: RuleId[] }[] =
    [
      { filename: bruteForceFile, totalEvents: 7, ruleIds: [bruteForce] },
      {
        filename: successFile,
        totalEvents: 9,
        ruleIds: [successAfterFailures],
      },
      {
        filename: outOfHoursFile,
        totalEvents: 6,
        ruleIds: [outOfHours, outOfHours, outOfHours],
      },
      { filename: noAlertsFile, totalEvents: 4, ruleIds: [] },
      { filename: singleEventFile, totalEvents: 1, ruleIds: [] },
      {
        filename: '08_lote_no_limite_10000_eventos.json',
        totalEvents: MAX_EVENTS,
        ruleIds: [bruteForce],
      },
    ]

  it.each(cases)(
    'reflete as métricas, os alertas e os padrões de $filename',
    (example) => {
      const { filename, totalEvents, ruleIds } = example
      const expected = {
        summary: {
          total_events: totalEvents,
          failed_events: expect.any(Number),
          successful_events: expect.any(Number),
          total_alerts: ruleIds.length,
          alerts_by_rule: {
            [bruteForce]: ruleIds.filter((id) => id === bruteForce).length,
            [successAfterFailures]: ruleIds.filter(
              (id) => id === successAfterFailures,
            ).length,
            [outOfHours]: ruleIds.filter((id) => id === outOfHours).length,
          },
        },
        alerts: ruleIds.map((ruleId) => ({
          rule_id: ruleId,
          rule_name: expect.any(String),
          message: expect.any(String),
          source_ip: expect.any(String),
          username: ruleId === bruteForce ? null : expect.any(String),
          start_time: expect.stringMatching(/Z$/),
          end_time: expect.stringMatching(/Z$/),
          failure_count: ruleId === outOfHours ? null : expect.any(Number),
          evidence_ids: expect.arrayContaining([expect.any(String)]),
        })),
        message: expect.any(String),
        validation: null,
        rules: DEFAULT_RULES,
      } satisfies AnalyzeResponse

      expect(readExample('responses', filename)).toEqual(expected)
    },
  )

  it('vincula a evidência da amostra de força bruta aos IDs oficiais', () => {
    expect(readExample('responses', bruteForceFile)).toMatchObject({
      alerts: [{ evidence_ids: ['E01', 'E02', 'E04', 'E05', 'E07'] }],
    })
  })

  it('preserva os três tipos de alvo e a divergência da AUTH-003', () => {
    const pair = { source_ip: '198.51.100.23', username: 'carla' }

    expect(readExample('requests', scenarioFile)).toMatchObject({
      rules: { auth_003: { start_time: '07:00', end_time: '20:00' } },
      expected_targets: {
        auth_001: ['203.0.113.99'],
        auth_002: [pair],
        auth_003: ['carla'],
      },
    })
    expect(readExample('responses', scenarioFile)).toMatchObject({
      summary: {
        total_events: 12,
        failed_events: 10,
        successful_events: 2,
        total_alerts: 3,
        alerts_by_rule: {
          [bruteForce]: 1,
          [successAfterFailures]: 1,
          [outOfHours]: 1,
        },
      },
      rules: {
        ...DEFAULT_RULES,
        auth_003: {
          ...DEFAULT_RULES.auth_003,
          start_time: '07:00',
          end_time: '20:00',
        },
      },
      validation: {
        passed: false,
        rules: [
          {
            rule_id: bruteForce,
            passed: true,
            expected: ['203.0.113.99'],
            detected: ['203.0.113.99'],
            missing: [],
            unexpected: [],
          },
          {
            rule_id: successAfterFailures,
            passed: true,
            expected: [pair],
            detected: [pair],
            missing: [],
            unexpected: [],
          },
          {
            rule_id: outOfHours,
            passed: false,
            expected: ['carla'],
            detected: ['admin'],
            missing: ['carla'],
            unexpected: ['admin'],
          },
        ],
      },
    } satisfies Partial<AnalyzeResponse>)
  })
})

describe('Erros versionados', () => {
  it('preserva a requisição inválida e seus detalhes de evento e regra', () => {
    const filename = '06_lote_invalido.json'
    const request = readExample('requests', filename)

    assert.ok(
      typeof request === 'object' && request !== null && 'events' in request,
    )
    assert.ok(Array.isArray(request.events))
    expect(request.events[1]).not.toHaveProperty('username')
    expect(request).toMatchObject({ rules: { auth_001: { min_failures: 1 } } })

    expect(readExample('responses', filename)).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          detail(1, 'E02', 'username'),
          detail(2, 'E03', 'source_ip'),
          detail(3, 'E04', 'timestamp'),
          detail(4, 'E05', 'status'),
          detail(null, null, 'rules.auth_001.min_failures'),
        ],
      },
    } satisfies ApiError)
  })

  it('preserva o erro de contagem que excede o limite', () => {
    expect(
      readExample('responses', '09_lote_acima_do_limite_10001_eventos.json'),
    ).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          {
            ...detail(null, null, 'events'),
            message: expect.stringContaining(`(recebidos: ${MAX_EVENTS + 1})`),
          },
        ],
      },
    } satisfies ApiError)
  })

  it('preserva o erro de tamanho sem detalhes de eventos', () => {
    const sizeInMiB = MAX_REQUEST_BODY_BYTES / (1024 * 1024)
    expect(readExample('responses', '10_corpo_acima_de_2_mb.json')).toEqual({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: expect.stringContaining(`${sizeInMiB} MiB`),
        details: [],
      },
    } satisfies ApiError)
  })
})
