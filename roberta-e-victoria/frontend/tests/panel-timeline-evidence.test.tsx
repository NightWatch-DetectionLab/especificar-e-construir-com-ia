import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResultsOverview } from '@/features/analysis/components'
import {
  collectEvidenceEvents,
  collectEvidenceMarks,
} from '@/features/analysis/evidence-timeline'
import type { Alert } from '@/types/analysis'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

afterEach(cleanup)

const payload = {
  events: [
    {
      id: 'E1',
      timestamp: '2026-03-01T08:00:00Z',
      source_ip: '1.1.1.1',
      username: 'a',
      status: 'failure',
    },
    {
      id: 'E2',
      timestamp: '2026-03-01T08:07:00Z',
      source_ip: '1.1.1.1',
      username: 'a',
      status: 'success',
    },
  ],
}

/** Regras dos dois primeiros alertas do exemplo 04 (usados como modelo). */
const RULE_0 = resultFromSample('04').response.alerts[0]!.rule_id
const RULE_1 = resultFromSample('04').response.alerts[1]!.rule_id

function alertWith(evidenceIds: string[], index = 0): Alert {
  const template = resultFromSample('04').response.alerts[index]!
  return { ...template, evidence_ids: evidenceIds }
}

function view(alerts: Alert[]) {
  const base = resultFromSample('04', 4)
  return render(
    <ResultsOverview
      state={completedState(withAlerts(base, alerts, payload))}
    />,
  )
}

const stars = (root: ParentNode) =>
  root.querySelectorAll('[data-slot="timeline-evidence"]')

describe('Gráfico · Evolução como padrão, Volume como alternativa', () => {
  it('abre em Evolução, com "Evolução | Volume" nessa ordem e aria-pressed', () => {
    const { container } = view([alertWith(['E1'])])
    const group = screen.getByRole('group', { name: 'Tipo de gráfico' })
    const buttons = within(group).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['Evolução', 'Volume'])
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Evolução' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volume' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Linhas' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Barras' })).toBeNull()
    expect(
      container.querySelector('[data-slot="timeline-chart"]'),
    ).toHaveAttribute('data-mode', 'evolution')
  })

  it('Evolução: sucesso contínuo (--d1, 2 px) com área translúcida; falha tracejada (--d2, 1,75 px)', () => {
    const { container } = view([])
    const success = container.querySelector(
      '[data-slot="timeline-line-success"]',
    )!
    const failure = container.querySelector(
      '[data-slot="timeline-line-failure"]',
    )!
    const area = container.querySelector('[data-slot="timeline-area"]')!

    expect(success).toHaveClass('stroke-(--d1)')
    expect(success).toHaveAttribute('stroke-width', '2')
    expect(success).not.toHaveAttribute('stroke-dasharray')
    expect(failure).toHaveClass('stroke-(--d2)')
    expect(failure).toHaveAttribute('stroke-width', '1.75')
    expect(failure).toHaveAttribute('stroke-dasharray')
    expect(area).toHaveClass('fill-(--d1)')
    const opacity = Number(area.getAttribute('fill-opacity'))
    expect(opacity).toBeGreaterThanOrEqual(0.12)
    expect(opacity).toBeLessThanOrEqual(0.18)
  })

  it('geometria linear (padrão): só M e L, um vértice por intervalo (nenhum omitido), sem marcadores permanentes', () => {
    const { container } = view([])
    expect(
      container.querySelector('[data-slot="timeline-chart"]'),
    ).toHaveAttribute('data-geometry', 'linear')
    const paths = container.querySelectorAll<SVGPathElement>(
      '[data-slot="timeline-line-success"], [data-slot="timeline-line-failure"]',
    )
    expect(paths).toHaveLength(2)
    paths.forEach((path) => {
      const d = path.getAttribute('d')!
      expect(d).toMatch(/^M[\d. -]+( L[\d. -]+)+$/)
      expect(d).not.toMatch(/[CQSTAZHV]/i)
      // 8 intervalos (inclusive os 6 vazios): 8 vértices.
      expect(d.match(/[ML]/g)).toHaveLength(8)
    })
    const area = container
      .querySelector('[data-slot="timeline-area"]')!
      .getAttribute('d')!
    expect(area).not.toMatch(/[CQST]/i)
    expect(area).toMatch(/Z$/)
    // Nada de círculos ou quadrados em todos os intervalos.
    expect(
      container.querySelectorAll('[data-slot="timeline-point"]'),
    ).toHaveLength(0)
    expect(
      container.querySelectorAll('[data-slot="timeline-chart"] svg circle'),
    ).toHaveLength(0)
  })

  it('legenda no cabeçalho do gráfico: Sucessos, Falhas, com amostra do traço', () => {
    const { container } = view([])
    const header = container.querySelector('[data-slot="timeline-controls"]')!
    const legend = container.querySelector('[data-slot="timeline-legend"]')!
    expect(header).toContainElement(legend as HTMLElement)
    expect(header).toContainElement(
      container.querySelector('[data-slot="timeline-mode"]'),
    )
    expect(
      [...legend.querySelectorAll('li')].map((li) => li.textContent),
    ).toEqual(['Sucessos', 'Falhas'])
    expect(legend).toHaveAccessibleName('Legenda do gráfico')
    expect(legend.querySelector('line[stroke-dasharray]')).not.toBeNull()
  })

  it('Volume: barras agrupadas (sólido x contorno) com as mesmas cores, sem listras nem marca de zero', () => {
    const { container } = view([])
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(
      container.querySelector('[data-slot="timeline-chart"]'),
    ).toHaveAttribute('data-mode', 'volume')
    expect(container.querySelector('[data-slot="timeline-lines"]')).toBeNull()
    // Um intervalo só com falha e outro só com sucesso: uma barra de cada.
    const success = container.querySelectorAll('[data-slot="bar-success"]')
    const failure = container.querySelectorAll('[data-slot="bar-failure"]')
    expect(success).toHaveLength(1)
    expect(failure).toHaveLength(1)
    expect(success[0]).toHaveClass('fill-(--d1)')
    expect(failure[0]).toHaveClass('stroke-(--d2)')
    expect(failure[0]).toHaveAttribute('fill-opacity', '0.14')
    expect(container.querySelector('pattern')).toBeNull()
    expect(container.querySelector('[fill^="url("]')).toBeNull()
    expect(
      container.querySelectorAll('[data-slot="timeline-zero"]'),
    ).toHaveLength(0)
    expect(
      container.querySelectorAll('[data-slot="timeline-bin"]'),
    ).toHaveLength(8)

    fireEvent.click(screen.getByRole('button', { name: 'Evolução' }))
    expect(
      container.querySelector('[data-slot="timeline-chart"]'),
    ).toHaveAttribute('data-mode', 'evolution')
  })
})

describe('Gráfico · faixa de evidências', () => {
  it('um marcador (estrela pêssego --d4) só no intervalo que contém o evento de evidência', () => {
    const { container } = view([alertWith(['E1'])])
    const marks = stars(container)
    expect(marks).toHaveLength(1)
    expect(marks[0]!.querySelector('[data-slot="star-marker"]')).toHaveClass(
      'text-(--d4)',
    )
    // Decoração: a camada não é lida nem recebe o ponteiro.
    const layer = container.querySelector(
      '[data-slot="timeline-evidence-layer"]',
    )!
    expect(layer).toHaveAttribute('aria-hidden', 'true')
    expect(layer).toHaveClass('pointer-events-none')
    // A trilha fina acompanha a faixa; sem número dentro da estrela.
    expect(
      container.querySelector('[data-slot="timeline-evidence-track"]'),
    ).not.toBeNull()
    expect(marks[0]!.textContent).toBe('')
  })

  it('a informação vai para o texto: nome do intervalo (com a regra), tooltip, tabela, descrição e legenda', () => {
    const { container } = view([alertWith(['E1'])])
    const bins = container.querySelectorAll<HTMLElement>(
      '[data-slot="timeline-bin"]',
    )
    expect(bins[0]).toHaveAccessibleName(
      new RegExp(`, 1 evento de evidência, regra ${RULE_0}$`),
    )
    expect(bins[1]).not.toHaveAccessibleName(/evidência/)

    fireEvent.mouseEnter(bins[0]!)
    const tooltip = container.querySelector('[data-slot="timeline-tooltip"]')!
    expect(
      tooltip.querySelector('[data-slot="tooltip-evidence"]'),
    ).toHaveTextContent('1')
    expect(
      tooltip.querySelector('[data-slot="tooltip-rules"]'),
    ).toHaveTextContent(RULE_0)
    fireEvent.mouseLeave(bins[0]!)

    expect(
      screen.getByRole('img', {
        name: /1 intervalo contém eventos de evidência/,
      }),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="legend-evidence"]'),
    ).toHaveTextContent('Evidências')

    const rows = within(
      screen.getByRole('table', { hidden: true }),
    ).getAllByRole('row', { hidden: true })
    const cells = (row: HTMLElement) =>
      within(row)
        .getAllByRole('cell', { hidden: true })
        .map((c) => c.textContent)
    // Sucessos, Falhas, Total, Evidências de alertas, Regras.
    expect(cells(rows[1]!)).toEqual(['0', '1', '1', '1', RULE_0])
    expect(cells(rows[2]!)).toEqual(['0', '0', '0', '0', '–'])
  })

  it('evidências em dois intervalos; ids repetidos entre alertas contam uma vez e juntam as regras', () => {
    const { container } = view([
      alertWith(['E1', 'E2'], 0),
      alertWith(['E1'], 1),
    ])
    expect(stars(container)).toHaveLength(2)
    const bins = container.querySelectorAll<HTMLElement>(
      '[data-slot="timeline-bin"]',
    )
    expect(bins[0]).toHaveAccessibleName(/, 1 evento de evidência, regras /)
    expect(bins[0]).toHaveAccessibleName(new RegExp(RULE_0))
    expect(bins[0]).toHaveAccessibleName(new RegExp(RULE_1))
    expect(bins[7]).toHaveAccessibleName(
      new RegExp(`, 1 evento de evidência, regra ${RULE_0}$`),
    )
    expect(
      screen.getByRole('img', {
        name: /2 intervalos contêm eventos de evidência/,
      }),
    ).toBeInTheDocument()
  })

  it('o marcador acompanha a alternância para Volume', () => {
    const { container } = view([alertWith(['E2'])])
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(stars(container)).toHaveLength(1)
  })

  it('sem alertas: nenhuma estrela, faixa nem legenda de evidência, coluna em zero', () => {
    const { container } = view([])
    expect(stars(container)).toHaveLength(0)
    expect(container.querySelector('[data-slot="legend-evidence"]')).toBeNull()
    expect(
      container.querySelector('[data-slot="timeline-evidence-layer"]'),
    ).toBeNull()
    expect(
      container.querySelector('[data-slot="timeline-evidence-track"]'),
    ).toBeNull()
    const bins = container.querySelectorAll<HTMLElement>(
      '[data-slot="timeline-bin"]',
    )
    bins.forEach((bin) => expect(bin).not.toHaveAccessibleName(/evidência/))
    // Sem alertas, o tooltip não tem a linha de evidências nem as regras.
    fireEvent.mouseEnter(bins[0]!)
    const tooltip = container.querySelector('[data-slot="timeline-tooltip"]')!
    expect(tooltip.querySelector('[data-slot="tooltip-evidence"]')).toBeNull()
    expect(tooltip.querySelector('[data-slot="tooltip-rules"]')).toBeNull()
    expect(
      screen.getByRole('img', { name: /em 8 intervalos\.$/ }),
    ).toBeInTheDocument()
  })

  it('ids de evidência que não existem no snapshot não geram destaque', () => {
    const { container } = view([alertWith(['NAO-EXISTE', 'OUTRO'])])
    expect(stars(container)).toHaveLength(0)
    expect(container.querySelector('[data-slot="legend-evidence"]')).toBeNull()
  })

  it('o destaque não cria alerta, severidade nem classificação', () => {
    const { container } = view([alertWith(['E1'])])
    const chart = container.querySelector('[data-slot="auth-timeline"]')!
    fireEvent.mouseEnter(
      chart.querySelectorAll('[data-slot="timeline-bin"]')[0]!,
    )
    expect(chart.textContent).not.toMatch(
      /anomal|cr[ií]tic|severidade|suspeit|detect/i,
    )
  })
})

describe('collectEvidenceEvents e collectEvidenceMarks', () => {
  it('resolve os ids dos alertas no snapshot, sem repetir e ignorando ausentes', () => {
    const base = resultFromSample('04', 9)
    const result = withAlerts(
      base,
      [alertWith(['E2', 'E1', 'X']), alertWith(['E1'])],
      payload,
    )
    expect(collectEvidenceEvents(result).map((e) => e.id)).toEqual(['E2', 'E1'])
  })

  it('marcas: cada evento uma vez, com as regras (ordenadas) dos alertas que o citam', () => {
    const base = resultFromSample('04', 9)
    const result = withAlerts(
      base,
      [alertWith(['E2', 'E1', 'X'], 1), alertWith(['E1'], 0)],
      payload,
    )
    const marks = collectEvidenceMarks(result)
    expect(marks.map((m) => m.id)).toEqual(['E2', 'E1'])
    expect(marks.find((m) => m.id === 'E1')!.ruleIds).toEqual(
      [RULE_0, RULE_1].sort(),
    )
    expect(marks.find((m) => m.id === 'E2')!.ruleIds).toEqual([RULE_1])
    expect(marks[0]!.timestamp).toBe('2026-03-01T08:07:00Z')
  })

  it('sem alertas ou sem evidências: lista vazia', () => {
    const base = resultFromSample('04', 9)
    expect(collectEvidenceEvents(withAlerts(base, [], payload))).toEqual([])
    expect(
      collectEvidenceEvents(withAlerts(base, [alertWith([])], payload)),
    ).toEqual([])
    expect(collectEvidenceMarks(withAlerts(base, [], payload))).toEqual([])
    expect(
      collectEvidenceMarks(withAlerts(base, [alertWith([])], payload)),
    ).toEqual([])
  })

  it('payload inesperado não lança', () => {
    const base = resultFromSample('04', 9)
    expect(
      collectEvidenceEvents(withAlerts(base, [alertWith(['E1'])], null)),
    ).toEqual([])
    expect(
      collectEvidenceMarks(withAlerts(base, [alertWith(['E1'])], null)),
    ).toEqual([])
  })
})
