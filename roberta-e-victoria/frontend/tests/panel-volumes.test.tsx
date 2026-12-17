import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResultsOverview } from '@/features/analysis/components'
import {
  MAX_RENDERED_BUCKETS,
  buildTimeline,
  countPerBucket,
} from '@/features/analysis/timeline'
import type { Alert } from '@/types/analysis'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

afterEach(cleanup)

/* Geradores SINTÉTICOS (dados gerados aqui, sem arquivo de lote): só servem para
   exercitar volume e densidade do gráfico. */

const START = Date.UTC(2026, 11, 9, 12, 0, 0)
const HOUR = 3_600_000

interface Synthetic {
  events: {
    id: string
    timestamp: string
    source_ip: string
    username: string
    status: 'success' | 'failure'
  }[]
  /** Instantes em ms, na mesma ordem dos eventos. */
  times: number[]
}

function synthetic(count: number, spanMs: number): Synthetic {
  const times: number[] = []
  const events = Array.from({ length: count }, (_, i) => {
    const at = START + Math.floor((i * spanMs) / count)
    times.push(at)
    return {
      id: `E${i}`,
      timestamp: new Date(at).toISOString(),
      source_ip: `10.0.${i % 200}.${(i % 250) + 1}`,
      username: `user${i % 50}`,
      status: (i % 3 === 0 ? 'failure' : 'success') as 'success' | 'failure',
    }
  })
  return { events, times }
}

/** Contagem esperada por intervalo, calculada de forma independente. */
function expectedBuckets(data: Synthetic, stepMs: number) {
  const first = Math.floor(Math.min(...data.times) / stepMs) * stepMs
  const last = Math.max(...data.times)
  const size = Math.floor((last - first) / stepMs) + 1
  const success = new Array<number>(size).fill(0)
  const failure = new Array<number>(size).fill(0)
  data.events.forEach((event, i) => {
    const index = Math.floor((data.times[i]! - first) / stepMs)
    if (event.status === 'success') success[index]! += 1
    else failure[index]! += 1
  })
  return { first, success, failure }
}

function stateFor(data: Synthetic, evidenceIds: string[] = []) {
  const base = resultFromSample('04', 7)
  const template = base.response.alerts[0]!
  const alerts: Alert[] =
    evidenceIds.length > 0 ? [{ ...template, evidence_ids: evidenceIds }] : []
  return completedState(withAlerts(base, alerts, { events: data.events }))
}

const VOLUMES: [number, number][] = [
  [100, 2 * HOUR],
  [1_000, 6 * HOUR],
  [5_000, 24 * HOUR],
  [10_000, 72 * HOUR],
]

describe.each(VOLUMES)('agregação com %i eventos', (count, span) => {
  const data = synthetic(count, span)

  it('conta cada evento em um só intervalo, sem omitir nem interpolar', () => {
    const timeline = buildTimeline({ events: data.events })
    expect(timeline.counted).toBe(count)
    expect(timeline.ignored).toBe(0)
    expect(timeline.buckets.length).toBeGreaterThan(1)
    expect(timeline.buckets.length).toBeLessThanOrEqual(MAX_RENDERED_BUCKETS)

    const expected = expectedBuckets(data, timeline.stepMs)
    expect(timeline.buckets[0]!.start).toBe(expected.first)
    expect(timeline.buckets.map((b) => b.success)).toEqual(expected.success)
    expect(timeline.buckets.map((b) => b.failure)).toEqual(expected.failure)
    expect(
      timeline.buckets.reduce((n, b) => n + b.success + b.failure, 0),
    ).toBe(count)
    expect(timeline.maxTotal).toBe(
      Math.max(...timeline.buckets.map((b) => b.success + b.failure)),
    )
  })

  it('evidências por intervalo batem com o cálculo independente', () => {
    const timeline = buildTimeline({ events: data.events })
    const ids = data.events
      .filter((_, i) => i % 97 === 0)
      .map((event) => event.timestamp)
    const counts = countPerBucket(timeline, ids)
    const expected = new Array<number>(timeline.buckets.length).fill(0)
    for (const iso of ids) {
      expected[
        Math.floor(
          (Date.parse(iso) - timeline.buckets[0]!.start) / timeline.stepMs,
        )
      ]! += 1
    }
    expect(counts).toEqual(expected)
    expect(counts.reduce((n, c) => n + c, 0)).toBe(ids.length)
  })

  it('renderiza o Painel com poucos elementos SVG e um foco por intervalo', () => {
    const evidenceIds = data.events
      .filter((_, i) => i % 97 === 0)
      .map((event) => event.id)
    const { container } = render(
      <ResultsOverview state={stateFor(data, evidenceIds)} />,
    )
    const timeline = buildTimeline({ events: data.events })
    const bins = container.querySelectorAll('[data-slot="timeline-bin"]')
    expect(bins).toHaveLength(timeline.buckets.length)
    expect(container.querySelectorAll('svg *').length).toBeLessThan(1_500)
    // Evolução: nenhum marcador permanente, mesmo com muitos intervalos.
    expect(
      container.querySelectorAll('[data-slot="timeline-point"]'),
    ).toHaveLength(0)

    // Um intervalo destacado para cada intervalo que contém evidência.
    const expected = countPerBucket(
      timeline,
      data.events.filter((_, i) => i % 97 === 0).map((e) => e.timestamp),
    ).filter((n) => n > 0).length
    expect(
      container.querySelectorAll('[data-slot="timeline-evidence"]'),
    ).toHaveLength(expected)

    // Métricas do resumo seguem as da API, não o recálculo do gráfico.
    expect(
      container.querySelector('[data-slot="timeline-chart"]'),
    ).toHaveAttribute('data-mode', 'evolution')
  })
})

describe('desempenho com 10.000 eventos (sanidade, limites folgados)', () => {
  const data = synthetic(10_000, 72 * HOUR)

  it('construir a série e contar evidências é rápido (O(n))', () => {
    const t0 = performance.now()
    const timeline = buildTimeline({ events: data.events })
    countPerBucket(
      timeline,
      data.events.map((e) => e.timestamp),
    )
    const elapsed = performance.now() - t0
    expect(timeline.counted).toBe(10_000)
    expect(elapsed).toBeLessThan(500)
  })

  it('renderizar o Painel completo, com evidências, não trava', () => {
    const ids = data.events.filter((_, i) => i % 50 === 0).map((e) => e.id)
    const state = stateFor(data, ids)
    const t0 = performance.now()
    render(<ResultsOverview state={state} />)
    const elapsed = performance.now() - t0
    expect(elapsed).toBeLessThan(5_000)
  })

  it('10.000 eventos sintéticos: alternar para Volume e inspecionar também é rápido', () => {
    const ids = data.events.filter((_, i) => i % 50 === 0).map((e) => e.id)
    const { container } = render(
      <ResultsOverview state={stateFor(data, ids)} />,
    )
    const t0 = performance.now()
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    const bins = container.querySelectorAll('[data-slot="timeline-bin"]')
    fireEvent.mouseEnter(bins[3]!)
    const elapsed = performance.now() - t0
    expect(elapsed).toBeLessThan(2_000)
    expect(
      container.querySelector('[data-slot="timeline-tooltip"]'),
    ).not.toBeNull()
  })
})

describe('teto de intervalos desenhados', () => {
  it('10.000 eventos espalhados por séculos: até o teto, sem estourar o DOM', () => {
    // 10.000 eventos em ~150 anos: ~150 intervalos de 365 dias.
    const data = synthetic(10_000, 150 * 365 * 24 * HOUR)
    const timeline = buildTimeline({ events: data.events })
    expect(timeline.buckets.length).toBeGreaterThan(24)
    expect(timeline.buckets.length).toBeLessThanOrEqual(MAX_RENDERED_BUCKETS)
    expect(timeline.counted).toBe(10_000)

    const { container } = render(<ResultsOverview state={stateFor(data)} />)
    expect(
      container.querySelectorAll('[data-slot="timeline-bin"]'),
    ).toHaveLength(timeline.buckets.length)
    // Com tantos intervalos, os marcadores individuais saem (só o ativo teria).
    expect(
      container.querySelectorAll('[data-slot="timeline-point"]'),
    ).toHaveLength(0)
    expect(container.querySelectorAll('svg *').length).toBeLessThan(2_000)
  })
})

describe('densidade alta (≈ 390 intervalos sintéticos) em Volume', () => {
  // 10.000 eventos em ~390 anos: ~390 intervalos de 365 dias, perto do teto.
  const data = synthetic(10_000, 390 * 365 * 24 * HOUR)
  const timeline = buildTimeline({ events: data.events })

  it('o cenário tem muitos intervalos, dentro do teto', () => {
    expect(timeline.buckets.length).toBeGreaterThan(300)
    expect(timeline.buckets.length).toBeLessThanOrEqual(MAX_RENDERED_BUCKETS)
  })

  it('barras agrupadas legíveis: nenhuma de 1 px, sem altura zero, DOM limitado, rolagem só no cartão', () => {
    const t0 = performance.now()
    const { container } = render(<ResultsOverview state={stateFor(data)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(performance.now() - t0).toBeLessThan(5_000)

    const rects = [
      ...container.querySelectorAll<SVGRectElement>(
        '[data-slot="bar-success"], [data-slot="bar-failure"]',
      ),
    ]
    expect(rects.length).toBeGreaterThan(300)
    for (const rect of rects) {
      expect(Number(rect.getAttribute('height'))).toBeGreaterThan(0)
      // Mínimo de 1,5 px por barra: nunca um fio ilegível de 1 px.
      expect(Number(rect.getAttribute('width'))).toBeGreaterThanOrEqual(1.5)
    }
    expect(container.querySelectorAll('svg *').length).toBeLessThan(2_000)
    expect(
      container.querySelectorAll('[data-slot="timeline-bin"]'),
    ).toHaveLength(timeline.buckets.length)
    // Com tantos intervalos o gráfico rola dentro do contêiner, não a página.
    expect(
      container.querySelector(
        '[data-slot="timeline-chart"] [role="region"].overflow-x-auto',
      ),
    ).not.toBeNull()
  })

  it('o tooltip continua preso à área visível com o gráfico rolável', () => {
    const { container } = render(<ResultsOverview state={stateFor(data)} />)
    const bins = container.querySelectorAll('[data-slot="timeline-bin"]')
    fireEvent.mouseEnter(bins[bins.length - 1]!)
    const tooltip = container.querySelector<HTMLElement>(
      '[data-slot="timeline-tooltip"]',
    )!
    const left = Number.parseFloat(tooltip.style.left)
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left + Number.parseFloat(tooltip.style.width)).toBeLessThanOrEqual(
      640,
    )
  })
})
