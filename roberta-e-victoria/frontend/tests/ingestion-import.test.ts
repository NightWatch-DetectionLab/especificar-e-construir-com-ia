import { describe, expect, it } from 'vitest'
import {
  MAX_EVENTS,
  MAX_REQUEST_BODY_BYTES,
  OFFICIAL_SAMPLES,
  buildBatchPreview,
  draftFromJson,
  importJsonFile,
  importJsonText,
  loadSampleDraft,
} from '@/features/ingestion'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { readExample } from './fixtures/api-examples'

const event = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  timestamp: '2026-12-10T05:00:00Z',
  source_ip: '203.0.113.1',
  username: 'ana',
  status: 'failure',
  ...extra,
})

function bytesOf(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength
}

function expectOk(text: string): AnalysisDraft {
  const result = importJsonText(text)
  if (!result.ok) throw new Error(`falha inesperada: ${result.error.cause}`)
  return result.draft
}

function expectFailure(text: string) {
  const result = importJsonText(text)
  if (result.ok) throw new Error('importação deveria falhar')
  return result.error
}

describe('Amostras oficiais', () => {
  it('lista exatamente as cinco amostras oficiais', () => {
    expect(OFFICIAL_SAMPLES.map((sample) => sample.filename)).toEqual([
      '01_forca_bruta.json',
      '02_sucesso_apos_falhas.json',
      '03_login_fora_do_horario.json',
      '04_cenario_completo_com_validacao.json',
      '05_sem_alertas.json',
    ])
  })

  it.each(OFFICIAL_SAMPLES)(
    'carrega $filename igual ao arquivo versionado',
    (sample) => {
      const draft = loadSampleDraft(sample.id)
      expect(draft.kind).toBe('compatible')
      if (draft.kind !== 'compatible') return
      expect(draft.request).toEqual(readExample('requests', sample.filename))
    },
  )

  it('entrega cópias independentes do catálogo', () => {
    const first = loadSampleDraft('01_forca_bruta')
    const second = loadSampleDraft('01_forca_bruta')
    expect(first).not.toBe(second)
    if (first.kind === 'compatible' && second.kind === 'compatible') {
      expect(first.request.events).not.toBe(second.request.events)
    }
  })
})

describe('Importação de JSON', () => {
  it('transforma uma lista de eventos em envelope', () => {
    const events = [event('A'), event('B')]
    const draft = expectOk(JSON.stringify(events))
    expect(draft).toEqual({ kind: 'compatible', request: { events } })
  })

  it('preserva regras e expectativas do envelope da amostra 04', () => {
    const sample = readExample(
      'requests',
      '04_cenario_completo_com_validacao.json',
    )
    const draft = expectOk(JSON.stringify(sample))
    expect(draft).toEqual({ kind: 'compatible', request: sample })
  })

  it('aceita BOM e espaços ao redor', () => {
    expect(expectOk(`\uFEFF  ${JSON.stringify([event('A')])}\n`).kind).toBe(
      'compatible',
    )
  })

  it('rejeita arquivo vazio ou só com espaços', () => {
    expect(expectFailure('').cause).toBe('empty')
    expect(expectFailure(' \n\t').cause).toBe('empty')
  })

  it('rejeita JSON malformado', () => {
    const error = expectFailure('{"events": [')
    expect(error.cause).toBe('malformed-json')
    expect(error.message).toMatch(/JSON/)
  })

  it.each(['null', '42', '"texto"', '{}', '{"events": null}', '{"rules": {}}'])(
    'rejeita formato não reconhecido: %s',
    (text) => {
      expect(expectFailure(text).cause).toBe('unsupported-shape')
    },
  )

  it('preserva campos extras, null inválido e valores estranhos como imported', () => {
    const body = {
      events: [
        event('A', { extra: 1 }),
        'lixo',
        null,
        event('B', { status: 'x' }),
      ],
      rules: { auth_001: null, auth_002: { min_failures: 1, nova: true } },
      outro: [1, 2],
    }
    const draft = expectOk(JSON.stringify(body))
    expect(draft).toEqual({ kind: 'imported', payload: body })
  })

  it('mantém valores inválidos em regras tipáveis fora da faixa como compatible', () => {
    const body = {
      events: [event('A')],
      rules: { auth_001: { min_failures: 1 } },
    }
    expect(draftFromJson(body).kind).toBe('compatible')
  })

  it('aceita exatamente 10.000 eventos e rejeita 10.001', () => {
    const at = Array.from({ length: MAX_EVENTS }, (_, i) => ({ id: `${i}` }))
    expect(importJsonText(JSON.stringify(at)).ok).toBe(true)
    const above = [...at, { id: 'extra' }]
    expect(expectFailure(JSON.stringify(above)).cause).toBe('event-limit')
  })

  it('aceita exatamente 2.097.152 bytes e rejeita um byte acima', () => {
    const base = { events: [event('A', { pad: '' })] }
    const missing = MAX_REQUEST_BODY_BYTES - bytesOf(base)
    // "ç" ocupa 2 bytes em UTF-8 e 1 caractere: confirma a medição em bytes.
    const padding =
      'ç'.repeat(Math.floor(missing / 2)) + 'a'.repeat(missing % 2)
    const exact = { events: [event('A', { pad: padding })] }
    expect(bytesOf(exact)).toBe(MAX_REQUEST_BODY_BYTES)
    expect(importJsonText(JSON.stringify(exact)).ok).toBe(true)

    const over = { events: [event('A', { pad: `${padding}a` })] }
    expect(bytesOf(over)).toBe(MAX_REQUEST_BODY_BYTES + 1)
    expect(expectFailure(JSON.stringify(over)).cause).toBe('body-limit')
  })

  it('lê um File e relata falha de leitura', async () => {
    const file = new File([JSON.stringify([event('A')])], 'lote.json')
    const result = await importJsonFile(file)
    expect(result.ok).toBe(true)

    const broken = new File(['x'], 'quebrado.json')
    broken.text = () => Promise.reject(new Error('boom'))
    const failed = await importJsonFile(broken)
    expect(failed.ok).toBe(false)
    if (!failed.ok) expect(failed.error.cause).toBe('read-failed')
  })
})

describe('Prévia do lote', () => {
  it('calcula métricas da amostra 01', () => {
    const preview = buildBatchPreview(loadSampleDraft('01_forca_bruta'), null)
    const raw = readExample('requests', '01_forca_bruta.json') as {
      events: { status: string; source_ip: string; username: string }[]
    }
    expect(preview.totalEvents).toBe(raw.events.length)
    expect(preview.failedEvents).toBe(
      raw.events.filter((item) => item.status === 'failure').length,
    )
    expect(preview.failedEvents + preview.successfulEvents).toBe(
      raw.events.length,
    )
    expect(preview.distinctIps).toBe(
      new Set(raw.events.map((e) => e.source_ip)).size,
    )
    expect(preview.firstTimestamp).not.toBeNull()
    expect(preview.bodyBytes).toBe(bytesOf(raw))
  })

  it('tolera eventos malformados contando-os como não reconhecidos', () => {
    const draft = expectOk(
      JSON.stringify({
        events: [
          event('A'),
          'lixo',
          null,
          { id: 1 },
          event('B', { status: 'success' }),
        ],
      }),
    )
    const preview = buildBatchPreview(draft, {
      kind: 'file',
      fileName: 'x.json',
    })
    expect(preview).toMatchObject({
      totalEvents: 5,
      unrecognizedEvents: 3,
      failedEvents: 1,
      successfulEvents: 1,
      distinctIps: 1,
      distinctAccounts: 1,
    })
  })

  it('traz faixa de horários e lote vazio', () => {
    const draft = expectOk(
      JSON.stringify([
        event('A', { timestamp: '2026-12-10T08:00:00Z' }),
        event('B', { timestamp: '2026-12-09T08:00:00Z' }),
        event('C', { timestamp: 'não é data' }),
      ]),
    )
    const preview = buildBatchPreview(draft, null)
    expect(preview.firstTimestamp).toBe('2026-12-09T08:00:00Z')
    expect(preview.lastTimestamp).toBe('2026-12-10T08:00:00Z')
    expect(buildBatchPreview(expectOk('[]'), null).totalEvents).toBe(0)
  })
})

describe('Importação de JSON com aninhamento extremo (SEC-01)', () => {
  const deepBody = (depth: number) =>
    `{"events":[],"extra":${'['.repeat(depth)}${']'.repeat(depth)}}`

  it.each([5000, 20000])(
    'devolve falha de importação em vez de lançar com %i níveis',
    (depth) => {
      const error = expectFailure(deepBody(depth))
      expect(error.cause).toBe('unsupported-shape')
      expect(error.message).toMatch(/aninhad/i)
    },
  )

  it('continua aceitando um aninhamento moderado', () => {
    expectOk(deepBody(100))
  })
})
