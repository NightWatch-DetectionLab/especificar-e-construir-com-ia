import { describe, expect, it } from 'vitest'
import {
  buildTimeline,
  compactAxisLabels,
  countPerBucket,
  describeBucket,
  describeEvidence,
  estimateLabelWidth,
  isEmptyBucket,
  niceTicks,
  selectAxisLabels,
  stepAreaPath,
  stepPath,
  sumTimeline,
  MIN_BAR_SLOT,
  barHeight,
  barLayout,
  effectiveGeometry,
  lineAreaPath,
  linePath,
  seriesMax,
  summarizeEvidence,
  type AxisLabelBox,
} from '@/features/analysis/timeline'

function boxes(count: number, width: number, slot: number, padLeft = 40) {
  return Array.from({ length: count }, (_, i): AxisLabelBox => ({
    center: padLeft + (i + 0.5) * slot,
    width,
  }))
}

describe('niceTicks', () => {
  it.each([
    [0, [0, 1]],
    [1, [0, 1]],
    [3, [0, 1, 2, 3]],
    [6, [0, 2, 4, 6]],
    [7, [0, 2, 4, 6, 8]],
    [10, [0, 5, 10]],
    [23, [0, 10, 20, 30]],
  ])('max %s -> %j', (max, expected) => {
    expect(niceTicks(max)).toEqual(expected)
  })

  it('o topo cobre o máximo e os valores são inteiros', () => {
    for (const max of [1, 2, 9, 13, 57, 480, 10_000]) {
      const ticks = niceTicks(max)
      expect(ticks[0]).toBe(0)
      expect(ticks[ticks.length - 1]!).toBeGreaterThanOrEqual(max)
      expect(ticks.every(Number.isInteger)).toBe(true)
      expect(ticks.length).toBeLessThanOrEqual(7)
    }
  })

  it('entrada inválida cai na escala mínima', () => {
    expect(niceTicks(Number.NaN)).toEqual([0, 1])
    expect(niceTicks(-4)).toEqual([0, 1])
  })
})

describe('selectAxisLabels (rótulos adaptativos)', () => {
  const bounds = { min: 0, max: 800 }

  function assertNoOverlap(
    placements: ReturnType<typeof selectAxisLabels>,
    gap = 12,
  ) {
    placements.forEach((item, k) => {
      if (k > 0)
        expect(placements[k - 1]!.right + gap).toBeLessThanOrEqual(item.left)
    })
  }

  it('sempre inclui o primeiro e o último, sem sobreposição', () => {
    for (const count of [2, 3, 8, 24, 60, 400]) {
      const slot = (800 - 52) / count
      const placed = selectAxisLabels(boxes(count, 80, slot, 40), bounds)
      expect(placed[0]!.index).toBe(0)
      expect(placed[placed.length - 1]!.index).toBe(count - 1)
      assertNoOverlap(placed)
    }
  })

  it('mostra mais rótulos em largura grande do que em largura pequena', () => {
    const count = 24
    const wide = selectAxisLabels(boxes(count, 80, 1200 / count), {
      min: 0,
      max: 1250,
    })
    const narrow = selectAxisLabels(boxes(count, 80, 300 / count), {
      min: 0,
      max: 350,
    })
    expect(wide.length).toBeGreaterThan(narrow.length)
    expect(narrow.length).toBeGreaterThanOrEqual(2)
    assertNoOverlap(wide)
    assertNoOverlap(narrow)
  })

  it('mostra todos quando cabem', () => {
    const placed = selectAxisLabels(boxes(5, 40, 150), bounds)
    expect(placed.map((p) => p.index)).toEqual([0, 1, 2, 3, 4])
  })

  it('encosta nas bordas os rótulos que passariam delas', () => {
    // Centros em 30 e 690: com largura 100, passariam de 0 e de 720.
    const placed = selectAxisLabels(boxes(12, 100, 60, 0), {
      min: 0,
      max: 720,
    })
    expect(placed[0]).toMatchObject({ anchor: 'start', left: 0, x: 0 })
    const last = placed[placed.length - 1]!
    expect(last).toMatchObject({ anchor: 'end', right: 720, x: 720 })
  })

  it('um intervalo só, e lista vazia', () => {
    expect(selectAxisLabels(boxes(1, 80, 600), bounds)).toHaveLength(1)
    expect(selectAxisLabels([], bounds)).toEqual([])
  })

  it('largura estimada cresce com o texto', () => {
    expect(estimateLabelWidth('12-09 14:00')).toBeGreaterThan(
      estimateLabelWidth('14:00'),
    )
  })
})

describe('compactAxisLabels', () => {
  const at = (iso: string, label: string) => ({
    start: Date.parse(iso),
    label,
  })

  it('remove o ano quando todos os intervalos são do mesmo ano', () => {
    expect(
      compactAxisLabels([
        at('2026-12-09T23:00:00Z', '2026-12-09 23:00'),
        at('2026-12-10T00:00:00Z', '2026-12-10 00:00'),
      ]),
    ).toEqual(['12-09 23:00', '12-10 00:00'])
  })

  it('mantém o ano quando o gráfico atravessa anos', () => {
    expect(
      compactAxisLabels([
        at('2025-12-31T00:00:00Z', '2025-12-31'),
        at('2026-01-01T00:00:00Z', '2026-01-01'),
      ]),
    ).toEqual(['2025-12-31', '2026-01-01'])
  })

  it('rótulos só com hora ficam como estão', () => {
    expect(compactAxisLabels([at('2026-03-01T08:00:00Z', '08:00')])).toEqual([
      '08:00',
    ])
  })
})

describe('stepPath (degraus, sem interpolação)', () => {
  const y = (v: number) => 100 - v * 10

  it('usa só M, H e V: salto vertical na fronteira entre intervalos', () => {
    const d = stepPath([1, 3, 0, 2], 40, 20, y)
    expect(d).toBe('M40 90 H60 V70 H80 V100 H100 V80 H120')
    expect(d).not.toMatch(/[LCQSTAZ]/i)
    expect(d.replace(/[MHV\d. -]/g, '')).toBe('')
  })

  it('intervalos vazios ficam na linha-base, com trecho visível', () => {
    const d = stepPath([0, 0, 0], 0, 10, y)
    expect(d).toBe('M0 100 H10 V100 H20 V100 H30')
  })

  it('sem valores, sem caminho', () => {
    expect(stepPath([], 0, 10, y)).toBe('')
  })
})

describe('stepAreaPath (área sob os degraus)', () => {
  const y = (v: number) => 100 - v * 10

  it('mesmo contorno de stepPath, fechado na linha-base', () => {
    const d = stepAreaPath([1, 3, 0], 40, 20, y, 100)
    expect(d).toBe('M40 90 H60 V70 H80 V100 H100 V100 H40 Z')
    expect(d).not.toMatch(/[LCQST]/i)
  })

  it('sem valores, sem caminho', () => {
    expect(stepAreaPath([], 0, 10, y, 100)).toBe('')
  })
})

describe('countPerBucket (evidências por intervalo)', () => {
  const t = buildTimeline({
    events: [
      { timestamp: '2026-03-01T08:00:10Z', status: 'failure' },
      { timestamp: '2026-03-01T08:03:00Z', status: 'success' },
    ],
  })

  it('conta cada timestamp no intervalo que o contém, incluindo vazios', () => {
    expect(
      countPerBucket(t, [
        '2026-03-01T08:00:10Z',
        '2026-03-01T08:00:59Z',
        '2026-03-01T08:03:00Z',
      ]),
    ).toEqual([2, 0, 0, 1])
  })

  it('ignora inválidos, sem fuso e fora da série', () => {
    expect(
      countPerBucket(t, [
        'lixo',
        '2026-03-01T08:01:00',
        '2026-03-01T07:59:59Z',
        '2026-03-01T08:04:00Z',
      ]),
    ).toEqual([0, 0, 0, 0])
  })

  it('série vazia: lista vazia', () => {
    expect(countPerBucket({ buckets: [], stepMs: 60_000 }, ['x'])).toEqual([])
  })
})

describe('descrição e totais por intervalo', () => {
  const t = buildTimeline({
    events: [
      { timestamp: '2026-03-01T08:00:10Z', status: 'failure' },
      { timestamp: '2026-03-01T08:00:20Z', status: 'failure' },
      { timestamp: '2026-03-01T08:03:00Z', status: 'success' },
    ],
  })

  it('"intervalo, N sucessos, N falhas", com singular e plural', () => {
    expect(describeBucket(t.buckets[0]!)).toBe(
      '2026-03-01 08:00 a 2026-03-01 08:01 UTC, 0 sucessos, 2 falhas',
    )
    expect(describeBucket(t.buckets[3]!)).toBe(
      '2026-03-01 08:03 a 2026-03-01 08:04 UTC, 1 sucesso, 0 falhas',
    )
  })

  it('acrescenta a evidência só quando existe', () => {
    expect(describeEvidence(0)).toBeNull()
    expect(describeEvidence(1)).toBe('1 evento de evidência')
    expect(describeEvidence(3)).toBe('3 eventos de evidência')
    expect(describeBucket(t.buckets[0]!, 0)).not.toContain('evidência')
    expect(describeBucket(t.buckets[0]!, 2)).toBe(
      '2026-03-01 08:00 a 2026-03-01 08:01 UTC, 0 sucessos, 2 falhas, 2 eventos de evidência',
    )
  })

  it('intervalos vazios existem, são marcados e somam zero', () => {
    expect(t.buckets).toHaveLength(4)
    expect(t.buckets.map(isEmptyBucket)).toEqual([false, true, true, false])
    expect(sumTimeline(t.buckets)).toEqual({ success: 1, failure: 2 })
  })
})

describe('regras citadas na descrição do intervalo', () => {
  const t = buildTimeline({
    events: [{ timestamp: '2026-03-01T08:00:10Z', status: 'failure' }],
  })
  const bucket = t.buckets[0]!

  it('uma regra, duas e três, só quando há evidência', () => {
    expect(describeBucket(bucket, 1, ['AUTH-001'])).toMatch(
      /, 1 evento de evidência, regra AUTH-001$/,
    )
    expect(describeBucket(bucket, 2, ['AUTH-001', 'AUTH-002'])).toMatch(
      /, 2 eventos de evidência, regras AUTH-001 e AUTH-002$/,
    )
    expect(
      describeBucket(bucket, 2, ['AUTH-001', 'AUTH-002', 'AUTH-003']),
    ).toMatch(/regras AUTH-001, AUTH-002 e AUTH-003$/)
    // Sem evidência, regra alguma é citada.
    expect(describeBucket(bucket, 0, ['AUTH-001'])).not.toContain('regra')
  })
})

describe('summarizeEvidence', () => {
  const t = buildTimeline({
    events: [
      { timestamp: '2026-03-01T08:00:10Z', status: 'failure' },
      { timestamp: '2026-03-01T08:03:00Z', status: 'success' },
    ],
  })

  it('conta eventos por intervalo e junta as regras sem repetir, ordenadas', () => {
    const result = summarizeEvidence(t, [
      { timestamp: '2026-03-01T08:00:10Z', ruleIds: ['AUTH-002', 'AUTH-001'] },
      { timestamp: '2026-03-01T08:00:50Z', ruleIds: ['AUTH-001'] },
      { timestamp: '2026-03-01T08:03:00Z' },
    ])
    expect(result).toEqual([
      { events: 2, rules: ['AUTH-001', 'AUTH-002'] },
      { events: 0, rules: [] },
      { events: 0, rules: [] },
      { events: 1, rules: [] },
    ])
  })

  it('ignora inválidos e fora da série; série vazia dá lista vazia', () => {
    expect(
      summarizeEvidence(t, [
        { timestamp: 'lixo' },
        { timestamp: '2026-03-01T07:00:00Z' },
        { timestamp: '2026-03-02T07:00:00Z' },
      ]).map((item) => item.events),
    ).toEqual([0, 0, 0, 0])
    expect(
      summarizeEvidence({ buckets: [], stepMs: 60_000 }, [{ timestamp: 'x' }]),
    ).toEqual([])
  })
})

describe('seriesMax', () => {
  it('é a maior contagem de uma série, não a soma', () => {
    const t = buildTimeline({
      events: [
        { timestamp: '2026-03-01T08:00:10Z', status: 'failure' },
        { timestamp: '2026-03-01T08:00:20Z', status: 'success' },
        { timestamp: '2026-03-01T08:00:30Z', status: 'success' },
      ],
    })
    expect(t.maxTotal).toBe(3)
    expect(seriesMax(t.buckets)).toBe(2)
    expect(seriesMax([])).toBe(0)
  })
})

describe('linePath e lineAreaPath (linear entre os pontos observados)', () => {
  const yOf = (v: number) => 100 - v * 10
  const values = [2, 0, 3, 0]

  it('um vértice por intervalo, no centro dele, só M e L', () => {
    expect(linePath(values, 40, 20, yOf)).toBe('M50 80 L70 100 L90 70 L110 100')
    expect(linePath(values, 40, 20, yOf).match(/[ML]/g)).toHaveLength(
      values.length,
    )
    expect(linePath([], 40, 20, yOf)).toBe('')
  })

  it('os intervalos vazios ficam no zero explícito (na base), nunca omitidos', () => {
    const ys = linePath(values, 40, 20, yOf)
      .split(' ')
      .filter((_, i) => i % 2 === 1)
    expect(ys[1]).toBe('100')
    expect(ys[3]).toBe('100')
  })

  it('a área fecha na base entre o último e o primeiro centro, sem curvas', () => {
    expect(lineAreaPath(values, 40, 20, yOf, 100)).toBe(
      'M50 80 L70 100 L90 70 L110 100 L110 100 L50 100 Z',
    )
    expect(lineAreaPath(values, 40, 20, yOf, 100)).not.toMatch(/[CQST]/)
    expect(lineAreaPath([], 40, 20, yOf, 100)).toBe('')
  })

  it('geometria efetiva: um intervalo só cai nos degraus', () => {
    expect(effectiveGeometry('linear', 1)).toBe('step')
    expect(effectiveGeometry('linear', 2)).toBe('linear')
    expect(effectiveGeometry('step', 9)).toBe('step')
  })
})

describe('barLayout e barHeight (barras agrupadas)', () => {
  it.each([5, 8, 14, 24, 60, 200])(
    'intervalo de %s px: o par cabe, centrado, com barras de pelo menos 1,5 px',
    (slot) => {
      const layout = barLayout(slot)
      expect(layout.barWidth).toBeGreaterThanOrEqual(1.5)
      expect(layout.barWidth).toBeLessThanOrEqual(20)
      expect(layout.groupWidth).toBeLessThanOrEqual(slot)
      expect(layout.groupWidth).toBeCloseTo(
        layout.barWidth * 2 + layout.innerGap,
        6,
      )
      expect(layout.outerGap).toBeCloseTo(slot - layout.groupWidth, 6)
      expect(layout.outerGap).toBeGreaterThan(0)
    },
  )

  it('o espaço entre pares é consistente e encolhe com a densidade', () => {
    expect(barLayout(MIN_BAR_SLOT).innerGap).toBeLessThanOrEqual(
      barLayout(40).innerGap,
    )
    expect(barLayout(MIN_BAR_SLOT).outerGap).toBeLessThan(
      barLayout(40).outerGap,
    )
    // Cresce com o intervalo de forma monotônica (sem saltos para trás).
    let last = 0
    for (let slot = MIN_BAR_SLOT; slot <= 120; slot += 1) {
      const { barWidth } = barLayout(slot)
      expect(barWidth).toBeGreaterThanOrEqual(last - 1e-9)
      last = barWidth
    }
  })

  it('zero não desenha barra; contagem positiva tem >= 1 px e a escala é proporcional', () => {
    expect(barHeight(0, 10, 176)).toBe(0)
    expect(barHeight(-1, 10, 176)).toBe(0)
    expect(barHeight(5, 0, 176)).toBe(0)
    expect(barHeight(10, 10, 176)).toBe(176)
    expect(barHeight(5, 10, 176)).toBe(88)
    expect(barHeight(1, 1000, 176)).toBe(1)
  })
})
