import { describe, expect, it } from 'vitest'
import {
  MAX_RENDERED_BUCKETS,
  buildTimeline,
  countPerBucket,
} from '@/features/analysis/timeline'

/*
  QA (Onda 5): o gráfico temporal precisa sobreviver a lotes com datas muito
  espalhadas (timestamps válidos com fuso, ex.: um evento de 1970 e outro de
  2999). Antes do teto de barras, `Math.max(...buckets)` estourava a pilha e,
  sem error boundary, a página inteira caía.
*/

const spread = (from: string, to: string) => ({
  events: [
    { timestamp: from, status: 'success' },
    { timestamp: to, status: 'failure' },
  ],
})

describe('QA2 · limites do gráfico temporal', () => {
  it('intervalo de 2 anos: contagens corretas dentro do teto', () => {
    const t = buildTimeline(
      spread('2024-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    )
    expect(t.counted).toBe(2)
    expect(t.buckets.length).toBeGreaterThan(0)
    expect(t.buckets.length).toBeLessThanOrEqual(MAX_RENDERED_BUCKETS)
    const total = t.buckets.reduce((n, b) => n + b.success + b.failure, 0)
    expect(total).toBe(2)
  })

  it.each([
    ['1970 a 2999', '1970-01-01T00:00:00Z', '2999-01-01T00:00:00Z'],
    ['0001 a 9999', '0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z'],
  ])(
    'datas extremas (%s) não lançam e respeitam o teto de barras',
    (_, a, b) => {
      const t = buildTimeline(spread(a, b))
      expect(t.buckets.length).toBeLessThanOrEqual(MAX_RENDERED_BUCKETS)
      expect(t.tooSpread).toBe(true)
    },
  )

  it('muitos eventos (10 mil) em poucos minutos agregam em barras', () => {
    const events = Array.from({ length: 10_000 }, (_, i) => ({
      timestamp: new Date(
        Date.UTC(2026, 11, 9, 12, 0, 0) + i * 30,
      ).toISOString(),
      status: i % 2 === 0 ? 'failure' : 'success',
    }))
    const t = buildTimeline({ events })
    expect(t.counted).toBe(10_000)
    expect(t.buckets.length).toBeLessThanOrEqual(MAX_RENDERED_BUCKETS)
    expect(t.buckets.reduce((n, b) => n + b.success + b.failure, 0)).toBe(
      10_000,
    )
  })

  it('datas extremas com evidência não lançam e não marcam intervalos fora da série', () => {
    const t = buildTimeline(
      spread('2024-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    )
    const counts = countPerBucket(t, [
      '0001-01-01T00:00:00Z',
      '9999-12-31T23:59:59Z',
      '2024-06-01T00:00:00Z',
    ])
    expect(counts).toHaveLength(t.buckets.length)
    expect(counts.reduce((n, c) => n + c, 0)).toBe(1)
  })
})
