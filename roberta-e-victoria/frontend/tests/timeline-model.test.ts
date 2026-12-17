import { describe, expect, it } from 'vitest'
import { buildTimeline } from '@/features/analysis/timeline'

function ev(timestamp: unknown, status: unknown = 'failure') {
  return { id: 'E', timestamp, source_ip: '10.0.0.1', username: 'a', status }
}

describe('buildTimeline', () => {
  it('lote vazio ou payload inesperado: sem barras e sem ignorados', () => {
    for (const payload of [{ events: [] }, {}, null, 'x', { events: 3 }]) {
      const t = buildTimeline(payload)
      expect(t.buckets).toEqual([])
      expect(t.counted).toBe(0)
      expect(t.ignored).toBe(0)
    }
  })

  it('um evento: uma barra de 1 minuto', () => {
    const t = buildTimeline({ events: [ev('2026-03-01T08:00:30Z')] })
    expect(t.buckets).toHaveLength(1)
    expect(t.stepLabel).toBe('1 minuto')
    expect(t.buckets[0]).toMatchObject({ failure: 1, success: 0 })
    expect(t.buckets[0]?.range).toBe('2026-03-01 08:00 a 2026-03-01 08:01 UTC')
  })

  it('mesmo instante: agrupa tudo em um intervalo, separando sucesso e falha', () => {
    const t = buildTimeline({
      events: [
        ev('2026-03-01T08:00:00Z'),
        ev('2026-03-01T08:00:00Z', 'success'),
        ev('2026-03-01T08:00:00+00:00'),
      ],
    })
    expect(t.buckets).toHaveLength(1)
    expect(t.buckets[0]).toMatchObject({ failure: 2, success: 1 })
    expect(t.maxTotal).toBe(3)
  })

  it('escolhe intervalo para manter até 24 barras', () => {
    const t = buildTimeline({
      events: [ev('2026-03-01T08:00:00Z'), ev('2026-03-01T10:00:00Z')],
    })
    expect(t.stepLabel).toBe('15 minutos')
    expect(t.buckets.length).toBeLessThanOrEqual(24)
    expect(t.counted).toBe(2)
  })

  it('intervalo diário para lotes longos, respeitando offsets', () => {
    const t = buildTimeline({
      events: [
        ev('2026-03-01T00:00:00Z'),
        ev('2026-03-10T03:00:00-03:00', 'success'),
      ],
    })
    expect(t.stepLabel).toBe('1 dia')
    expect(t.buckets[t.buckets.length - 1]).toMatchObject({ success: 1 })
  })

  it('ignora itens malformados, sem fuso ou com status desconhecido', () => {
    const t = buildTimeline({
      events: [
        ev('2026-03-01T08:00:00Z'),
        ev('2026-03-01T08:00:00'),
        ev('lixo'),
        ev(undefined),
        ev('2026-03-01T08:00:00Z', 'maybe'),
        null,
        42,
      ],
    })
    expect(t.counted).toBe(1)
    expect(t.ignored).toBe(6)
  })
})

describe('buildTimeline · intervalos largos', () => {
  const ev = (iso: string) => ({ timestamp: iso, status: 'failure' })

  it('usa passos longos e limita as barras (sem estourar com milhares de dias)', () => {
    const t = buildTimeline({
      events: [ev('2026-01-01T00:00:00Z'), ev('2036-01-01T00:00:00Z')],
    })
    expect(t.tooSpread).toBeUndefined()
    expect(t.buckets.length).toBeGreaterThan(0)
    expect(t.buckets.length).toBeLessThanOrEqual(400)
  })

  it('datas absurdamente distantes: sem gráfico, com aviso, sem travar', () => {
    const t = buildTimeline({
      events: [ev('0100-01-01T00:00:00Z'), ev('9000-01-01T00:00:00Z')],
    })
    expect(t.tooSpread).toBe(true)
    expect(t.buckets).toEqual([])
    expect(t.counted).toBe(0)
  })
})
