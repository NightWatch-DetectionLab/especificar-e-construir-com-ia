import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RuleLabel } from '@/features/analysis/components/rule-label'
import { ResultsOverview } from '@/features/analysis/components'
import { RuleBadge } from '@/components/ui/rule-badge'
import type { Alert } from '@/types/analysis'
import type { RuleId } from '@/types/rules'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'
import { failed, idle, ready, running } from './results-helpers'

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

function stateWith(alerts?: Alert[], executionId = 4) {
  const base = resultFromSample('04', executionId)
  return completedState(
    withAlerts(base, alerts ?? base.response.alerts, payload),
  )
}

function manyAlerts(count: number): Alert[] {
  const template = resultFromSample('04').response.alerts[0]!
  return Array.from({ length: count }, (_, i) => ({
    ...template,
    source_ip: `10.0.0.${i + 1}`,
  }))
}

describe('Painel · layout único (equilibrada consolidada)', () => {
  it('quatro métricas, gráfico 2:1 distribuição, alertas 2:1 lote e execução', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)

    // A variante foi removida: nenhum atributo de variante sobrou.
    expect(container.querySelector('[data-variant]')).toBeNull()
    expect(container.querySelector('[data-execution-id]')).toHaveClass('gap-5')

    expect(
      container.querySelectorAll('[data-slot="metric-tile"]'),
    ).toHaveLength(4)

    const chart = container.querySelector('[data-slot="auth-timeline"]')!
    const distribution = container.querySelector(
      '[data-slot="rule-distribution"]',
    )!
    expect(chart).toHaveClass('lg:col-span-2')
    expect(chart.parentElement).toBe(distribution.parentElement)
    expect(chart.parentElement).toHaveClass('lg:grid-cols-3')

    const aside = container.querySelector('[data-slot="batch-info"]')!
    const alerts = container.querySelector('[data-slot="alerts-panel"]')!
    expect(aside.parentElement).toHaveClass('lg:grid-cols-3')
    expect(alerts.parentElement!.parentElement).toBe(aside.parentElement)
  })

  it('ornamento: órbitas decorativas, estrelas aria-hidden e gráfico em Evolução', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    const orbits = container.querySelector('[data-slot="batch-orbits"]')!
    expect(orbits).toHaveAttribute('aria-hidden', 'true')
    expect(orbits).toHaveClass('pointer-events-none')
    const stars = container.querySelectorAll('[data-slot="star-marker"]')
    expect(stars.length).toBeGreaterThan(0)
    stars.forEach((star) => expect(star).toHaveAttribute('aria-hidden', 'true'))
    expect(
      container.querySelector('[data-slot="timeline-chart"]'),
    ).toHaveAttribute('data-mode', 'evolution')
  })

  it('ResultsOverview não tem mais a prop variant (código-fonte)', () => {
    const source = readFileSync(
      join(
        process.cwd(),
        'src/features/analysis/components/results-overview.tsx',
      ),
      'utf8',
    )
    expect(source).not.toMatch(/variant\??:\s*DashboardVariant/)
    expect(source).not.toContain('DashboardVariant')
  })
})

describe('Painel · Lote e execução', () => {
  it('execução e origem em destaque; HTTP e X-Request-ID em linha secundária com copiar', () => {
    const { container } = render(
      <ResultsOverview state={stateWith()} batchLabel="Amostra 04" />,
    )
    expect(screen.queryByText('Execução #4')).not.toBeInTheDocument()
    expect(screen.queryByText('Eventos no lote')).not.toBeInTheDocument()

    const card = container.querySelector<HTMLElement>(
      '[data-slot="batch-info"]',
    )!
    const primary = card.querySelector('[data-slot="batch-execution"]')!
    expect(primary).toHaveTextContent('Execução')
    expect(primary).toHaveTextContent('#4')
    expect(primary.querySelector('dd')).toHaveClass('type-section-title')
    expect(card.querySelector('[data-slot="batch-origin"]')).toHaveTextContent(
      'Amostra 04',
    )

    const technical = card.querySelector('[data-slot="batch-technical"]')!
    expect(technical).toHaveClass('type-helper')
    expect(technical).toHaveTextContent('HTTP')
    expect(technical).toHaveTextContent('200')
    expect(technical).toHaveTextContent('X-Request-ID')
    expect(
      within(technical as HTMLElement).getByText('req-alerts'),
    ).toBeInTheDocument()
    expect(
      within(technical as HTMLElement).getByRole('button', {
        name: /Copiar ID da requisição req-alerts/,
      }),
    ).toBeInTheDocument()
    // O status HTTP não está no bloco principal.
    expect(primary.parentElement).not.toHaveTextContent('HTTP')
  })

  it('sem origem informada, o bloco de origem não aparece', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    expect(container.querySelector('[data-slot="batch-origin"]')).toBeNull()
  })
})

describe('Painel · estados', () => {
  it('idle e ready mostram a ação recebida e nenhuma métrica', () => {
    const { unmount } = render(
      <ResultsOverview
        state={idle}
        idleAction={<button type="button">Carregar</button>}
      />,
    )
    expect(
      screen.getByRole('status', { name: 'Nenhuma análise executada' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Carregar' })).toBeInTheDocument()
    unmount()

    render(
      <ResultsOverview
        state={ready}
        readyAction={<button type="button">Executar</button>}
      />,
    )
    expect(
      screen.getByRole('status', { name: 'Lote pronto, sem execução' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Executar' })).toBeInTheDocument()
    expect(document.querySelector('[data-slot="metric-tile"]')).toBeNull()
  })

  it('running: skeletons com a forma do layout, status e região ocupada', () => {
    const { container } = render(<ResultsOverview state={running} />)
    const region = container.querySelector('[aria-busy="true"]')!
    expect(within(region as HTMLElement).getByRole('status')).toHaveTextContent(
      'Analisando…',
    )
    const skeletons = container.querySelectorAll('[data-slot="skeleton"]')
    expect(skeletons).toHaveLength(8)
    skeletons.forEach((s) => expect(s).toHaveAttribute('aria-hidden', 'true'))
    expect(
      container.querySelectorAll('[data-slot="skeleton"].lg\\:col-span-2'),
    ).toHaveLength(2)
  })

  it('rejeitado: FailurePanel com tentar novamente', () => {
    const onRetry = vi.fn()
    render(
      <ResultsOverview
        onRetry={onRetry}
        state={failed(
          {
            kind: 'api',
            status: 422,
            requestId: 'req-422',
            code: 'VALIDATION_ERROR',
            message: 'Lote rejeitado.',
            details: [],
          },
          'rejected',
        )}
      />,
    )
    expect(
      screen.getByRole('alert', { name: 'A API rejeitou o lote' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('sem alertas é resultado válido: painel, distribuição com zeros, sem lista e sem estrela de evidência', () => {
    const { container } = render(
      <ResultsOverview state={completedState(resultFromSample('05'))} />,
    )
    expect(
      screen.getByRole('status', { name: 'Nenhum alerta gerado' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getAllByText('0 alertas (nenhum)')).toHaveLength(3)
    expect(container.querySelector('[data-slot="alerts-panel"]')).toBeNull()
    expect(container.querySelector('[data-slot="metric-tile"]')).not.toBeNull()
    expect(
      container.querySelector('[data-slot="timeline-evidence"]'),
    ).toBeNull()
    expect(container.querySelector('[data-slot="legend-evidence"]')).toBeNull()
  })

  it('lote vazio: aviso próprio, sem gráfico nem distribuição', () => {
    const base = resultFromSample('05')
    const empty = {
      ...base,
      response: {
        ...base.response,
        summary: {
          ...base.response.summary,
          total_events: 0,
          failed_events: 0,
          successful_events: 0,
        },
      },
      snapshot: { ...base.snapshot, payload: { events: [] } },
    }
    const { container } = render(
      <ResultsOverview state={completedState(empty)} />,
    )
    expect(
      screen.getByRole('status', { name: 'Lote vazio' }),
    ).toBeInTheDocument()
    expect(container.querySelector('[data-slot="auth-timeline"]')).toBeNull()
    expect(
      container.querySelector('[data-slot="rule-distribution"]'),
    ).toBeNull()
    expect(container.querySelector('[data-slot="batch-info"]')).not.toBeNull()
  })

  it('títulos h2 sem h1 interno e nomes acessíveis nos botões', () => {
    const { container } = render(
      <ResultsOverview
        state={stateWith()}
        onOpenAlerts={() => undefined}
        onOpenAlert={() => undefined}
      />,
    )
    expect(container.querySelector('h1')).toBeNull()
    expect(container.querySelector('h3')).toBeNull()
    const headings = screen
      .getAllByRole('heading')
      .map((h) => h.textContent?.replace(/\s+/g, ' ').trim())
    expect(headings).toEqual(
      expect.arrayContaining([
        'Indicadores da análise',
        'Autenticações ao longo do tempo',
        'Alertas por regra',
        'Lote e execução',
      ]),
    )
    container.querySelectorAll('button').forEach((button) => {
      expect(button).toHaveAccessibleName()
    })
  })
})

describe('Painel · distribuição por regra', () => {
  it('contagem e fração reais; regra sem alerta aparece com zero', () => {
    const { container } = render(
      <ResultsOverview state={completedState(resultFromSample('01'))} />,
    )
    const items = container.querySelectorAll('[data-rule]')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('AUTH-001')
    expect(items[0]).toHaveTextContent('1 alerta · 100%')
    expect(items[1]).toHaveTextContent('0 alertas (nenhum)')
    expect(items[1]).not.toHaveTextContent('%')
    expect(
      items[0]!.querySelector<HTMLElement>('[data-slot="distribution-bar"]')!
        .style.width,
    ).toBe('100%')
    expect(
      items[1]!.querySelector<HTMLElement>('[data-slot="distribution-bar"]')!
        .style.width,
    ).toBe('0%')
  })

  it('caso 04: um terço cada', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    container
      .querySelectorAll('[data-rule]')
      .forEach((item) => expect(item).toHaveTextContent('1 alerta · 33,3%'))
  })

  it('barras finas (6 px) sobre trilho inset, uma só cor de visualização (--d2), sem --cat-* nem HEX', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    for (const ruleId of ['AUTH-001', 'AUTH-002', 'AUTH-003']) {
      const item = container.querySelector(`[data-rule="${ruleId}"]`)!
      const bar = item.querySelector('[data-slot="distribution-bar"]')!
      const track = bar.parentElement!
      // A mesma cor nas três: a regra não tem cor própria.
      expect(bar).toHaveClass('bg-(--d2)')
      expect(track).toHaveClass('h-1.5', 'bg-inset')
      expect(item.outerHTML).not.toMatch(/--cat-/)
      expect(bar.className).not.toMatch(/#[0-9a-f]{3,8}/i)
      // Sem pontinho colorido por regra.
      expect(item.querySelector('[data-slot="rule-dot"]')).toBeNull()
    }
  })

  it('os tokens --cat-* (entidades do universo visual) não são usados para regras', () => {
    const dir = join(process.cwd(), 'src/features/analysis')
    const files = [
      join(dir, 'rule-display.ts'),
      join(dir, 'components/rule-label.tsx'),
      join(dir, 'components/dashboard-blocks.tsx'),
    ]
    for (const file of files) {
      const code = readFileSync(file, 'utf8')
        // Só o código: o comentário de atribuição cita os tokens para vetá-los.
        .replace(/\/\*[\s\S]*?\*\//g, '')
      expect(code, file).not.toMatch(/--cat-|RULE_COLORS|rule-dot/)
    }
  })

  it('a cor nunca é o único sinal: ID e nome em texto, sem o badge pesado', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    expect(container.querySelector('[data-slot="rule-badge"]')).toBeNull()
    const labels = [
      ...container.querySelectorAll(
        '[data-slot="rule-distribution"] [data-slot="rule-label"]',
      ),
    ]
    expect(labels.map((l) => l.textContent)).toEqual([
      'AUTH-001 · Possível força bruta',
      'AUTH-002 · Sucesso após falhas',
      'AUTH-003 · Login fora do horário',
    ])
  })
})

describe('RuleLabel', () => {
  it('ID técnico em mono e nome descritivo em texto normal, separados', () => {
    const { container } = render(<RuleLabel ruleId="AUTH-001" />)
    const id = screen.getByText('AUTH-001')
    const name = screen.getByText('Possível força bruta')
    expect(id).toHaveClass('type-code')
    expect(name).toHaveClass('type-body-secondary', 'text-fg-2')
    expect(name).not.toHaveClass('type-code')
    expect(id).not.toBe(name)
    // Sem caixa, borda nem fundo forte.
    const root = container.firstElementChild as HTMLElement
    expect(root.className).not.toMatch(/\b(border|bg-)/)
  })

  it.each<RuleId>(['AUTH-001', 'AUTH-002', 'AUTH-003'])(
    '%s: o nome é o mesmo do RuleBadge (que segue intacto)',
    (ruleId) => {
      const badge = render(<RuleBadge ruleId={ruleId} showName />)
      const badgeText = badge.container.textContent!
      badge.unmount()
      const label = render(<RuleLabel ruleId={ruleId} />)
      const name = label.container.querySelector(
        '.type-body-secondary',
      )!.textContent!
      expect(badgeText).toContain(name)
    },
  )
})

describe('Painel · cartões de métricas', () => {
  it('rótulo, valor e complemento derivado; ícones decorativos', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    const tiles = [...container.querySelectorAll('[data-slot="metric-tile"]')]
    expect(tiles[0]).toHaveTextContent('Total de eventos')
    expect(tiles[0]).toHaveTextContent('1 IP distinto · 1 conta')
    expect(tiles[1]).toHaveTextContent('Falhas de autenticação')
    expect(tiles[1]).toHaveTextContent('83,3% dos eventos')
    expect(tiles[2]).toHaveTextContent('16,7% dos eventos')
    expect(tiles[3]).toHaveTextContent('3 de 3 regras acionadas')
    tiles.forEach((tile) => {
      expect(tile.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    })
  })

  it('números em fonte de exibição tabular', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    container
      .querySelectorAll('[data-slot="metric-tile"] .type-metric')
      .forEach((value) => expect(value).toHaveClass('tabular-nums'))
  })

  it('Alertas gerados: estrela pêssego e realce discreto, sem a borda grossa', () => {
    const { container } = render(<ResultsOverview state={stateWith()} />)
    const tiles = [...container.querySelectorAll('[data-slot="metric-tile"]')]
    const alerts = tiles[3] as HTMLElement
    expect(alerts).toHaveAttribute('data-emphasis', 'true')
    expect(alerts.querySelector('[data-slot="star-marker"]')).not.toBeNull()
    expect(alerts).toHaveClass('border')
    expect(alerts.className).not.toMatch(/\bborder-2\b/)
    expect(alerts.className).toContain('before:bg-warm')
    // Os demais cartões não têm realce nem estrela.
    tiles.slice(0, 3).forEach((tile) => {
      expect(tile).not.toHaveAttribute('data-emphasis')
      expect(tile.querySelector('[data-slot="star-marker"]')).toBeNull()
    })
  })

  it('sem alertas: o cartão mantém o realce, mas sem a estrela', () => {
    const { container } = render(
      <ResultsOverview state={completedState(resultFromSample('05'))} />,
    )
    const alerts = container.querySelectorAll('[data-slot="metric-tile"]')[3]!
    expect(alerts).toHaveTextContent('0')
    expect(alerts.querySelector('[data-slot="star-marker"]')).toBeNull()
  })
})

describe('Painel · lista simplificada de alertas', () => {
  it('até 5 itens, "ver todos" e indicação dos ocultos', () => {
    const onOpenAlerts = vi.fn()
    const { container } = render(
      <ResultsOverview
        state={stateWith(manyAlerts(8), 6)}
        onOpenAlerts={onOpenAlerts}
      />,
    )
    expect(
      container.querySelectorAll('[data-slot="alert-summary-item"]'),
    ).toHaveLength(5)
    expect(
      screen.getByRole('heading', { name: /Alertas da execução.*8 alertas/ }),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="alerts-hidden"]'),
    ).toHaveTextContent('Mostrando 5 de 8 alertas')
    fireEvent.click(
      screen.getByRole('button', { name: 'Ver todos os alertas' }),
    )
    expect(onOpenAlerts).toHaveBeenCalledTimes(1)
  })

  it('cada linha abre o alerta pelo localId de identifyAlerts', () => {
    const onOpenAlert = vi.fn()
    const onOpenAlerts = vi.fn()
    render(
      <ResultsOverview
        state={stateWith(manyAlerts(3), 6)}
        onOpenAlert={onOpenAlert}
        onOpenAlerts={onOpenAlerts}
      />,
    )
    const rows = screen.getAllByRole('button', { name: /^Abrir alerta:/ })
    expect(rows).toHaveLength(3)
    fireEvent.click(rows[1]!)
    expect(onOpenAlert).toHaveBeenCalledWith('6:1')
    expect(onOpenAlerts).not.toHaveBeenCalled()
  })

  it('sem onOpenAlert, a linha usa onOpenAlerts; sem nenhum, não é acionável', () => {
    const onOpenAlerts = vi.fn()
    const { unmount } = render(
      <ResultsOverview state={stateWith()} onOpenAlerts={onOpenAlerts} />,
    )
    fireEvent.click(
      screen.getAllByRole('button', { name: /^Abrir alerta:/ })[0]!,
    )
    expect(onOpenAlerts).toHaveBeenCalledTimes(1)
    unmount()

    render(<ResultsOverview state={stateWith()} />)
    expect(
      screen.queryByRole('button', { name: /^Abrir alerta:/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Ver todos os alertas' }),
    ).not.toBeInTheDocument()
  })

  it('cada linha: ID + nome, IP · conta em mono, uma linha de mensagem truncada; sem colunas', () => {
    const { container } = render(
      <ResultsOverview state={stateWith()} onOpenAlerts={() => undefined} />,
    )
    const rows = container.querySelectorAll('[data-slot="alert-summary-item"]')
    // Caso 04: AUTH-002 (conta), AUTH-003 (conta), AUTH-001 (sem conta).
    expect(rows[0]).toHaveTextContent('AUTH-002')
    expect(rows[0]).toHaveTextContent('Sucesso após falhas')
    expect(rows[0]).toHaveTextContent('198.51.100.23')
    expect(rows[0]).toHaveTextContent('carla')
    expect(
      rows[0]!.querySelector('[data-slot="alert-origin"]')!.textContent,
    ).toMatch(/198\.51\.100\.23\s*·\s*conta carla$/)
    expect(
      rows[0]!.querySelector('[data-slot="alert-origin"] .font-mono'),
    ).not.toBeNull()
    const message = rows[0]!.querySelector('[data-slot="alert-message"]')!
    expect(message).toHaveClass('truncate')
    expect(message).toHaveTextContent('Possível comprometimento de conta')
    expect(rows[1]).toHaveTextContent('AUTH-003')
    expect(rows[2]).toHaveTextContent('AUTH-001')
    expect(rows[2]).not.toHaveTextContent('carla')
    expect(
      rows[2]!.querySelector('[data-slot="alert-origin"]')!.textContent,
    ).not.toContain('·')

    // Sem cabeçalho de colunas, sem contagem de falhas repetida.
    const panel = within(
      container.querySelector<HTMLElement>('[data-slot="alerts-panel"]')!,
    )
    expect(panel.queryByText('Regra')).not.toBeInTheDocument()
    expect(panel.queryByText('Mensagem')).not.toBeInTheDocument()
    expect(panel.queryByText('Falhas')).not.toBeInTheDocument()
    expect(container.querySelector('[data-slot="rule-badge"]')).toBeNull()
    // Chevron em cada linha acionável.
    rows.forEach((row) => expect(row.querySelector('svg')).not.toBeNull())
  })
})

describe('Painel · gráfico temporal', () => {
  function chartView() {
    return render(<ResultsOverview state={stateWith()} />)
  }

  it('um ponto de foco por intervalo, com "intervalo, N sucessos, N falhas"', () => {
    const { container } = chartView()
    const bins = [
      ...container.querySelectorAll<HTMLElement>('[data-slot="timeline-bin"]'),
    ]
    expect(bins).toHaveLength(8)
    expect(bins[0]).toHaveAccessibleName(
      /^2026-03-01 08:00 a 2026-03-01 08:01 UTC, 0 sucessos, 1 falha/,
    )
    expect(bins[7]).toHaveAccessibleName(
      /^2026-03-01 08:07 a 2026-03-01 08:08 UTC, 1 sucesso, 0 falhas/,
    )
    expect(bins[3]).toHaveAccessibleName(/0 sucessos, 0 falhas$/)
    expect(bins.filter((b) => b.tabIndex === 0)).toHaveLength(1)
  })

  it('role img com descrição; a tabela alternativa tem a coluna de evidências', () => {
    chartView()
    expect(
      screen.getByRole('img', {
        name: /Autenticações por intervalo de 1 minuto/,
      }),
    ).toHaveAccessibleName(/1 sucesso e 1 falha em 8 intervalos/)
    expect(
      screen.getByText('Ver dados do gráfico em tabela'),
    ).toBeInTheDocument()
    const table = screen.getByRole('table', { hidden: true })
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(9)
    expect(
      within(table).getByRole('columnheader', {
        name: 'Evidências de alertas',
        hidden: true,
      }),
    ).toBeInTheDocument()
  })

  it('setas, Home e End movem o foco e o tooltip mostra o intervalo', () => {
    const { container } = chartView()
    const bins = [
      ...container.querySelectorAll<HTMLElement>('[data-slot="timeline-bin"]'),
    ]
    const group = container.querySelector('[data-slot="timeline-bins"]')!
    const tooltip = () =>
      container.querySelector('[data-slot="timeline-tooltip"]')

    expect(tooltip()).toBeNull()
    act(() => bins[0]!.focus())
    expect(tooltip()).toHaveTextContent(
      '2026-03-01 08:00 a 2026-03-01 08:01 UTC',
    )
    expect(tooltip()).toHaveTextContent('Sucessos0')
    expect(tooltip()).toHaveTextContent('Falhas1')

    fireEvent.keyDown(group, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(bins[1])
    expect(bins[1]!.tabIndex).toBe(0)
    expect(bins[0]!.tabIndex).toBe(-1)
    expect(tooltip()).toHaveTextContent('08:01 a 2026-03-01 08:02 UTC')
    expect(tooltip()).toHaveTextContent('Total de eventos0')

    fireEvent.keyDown(group, { key: 'End' })
    expect(document.activeElement).toBe(bins[7])
    fireEvent.keyDown(group, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(bins[7])
    fireEvent.keyDown(group, { key: 'Home' })
    expect(document.activeElement).toBe(bins[0])

    act(() => bins[0]!.blur())
    expect(tooltip()).toBeNull()
  })

  it('o ponteiro também mostra o tooltip', () => {
    const { container } = chartView()
    const bins = container.querySelectorAll('[data-slot="timeline-bin"]')
    const tooltip = () =>
      container.querySelector('[data-slot="timeline-tooltip"]')
    fireEvent.mouseEnter(bins[7]!)
    expect(tooltip()).toHaveTextContent('Sucessos1')
    expect(tooltip()).toHaveTextContent('Falhas0')
    expect(tooltip()).toHaveTextContent('Total de eventos1')
    fireEvent.mouseLeave(bins[7]!)
    expect(tooltip()).toBeNull()
  })

  it('eixo Y com valores e retícula horizontal e vertical; rótulos X adaptativos com o primeiro e o último', () => {
    const { container } = chartView()
    const grid = container.querySelectorAll('[data-slot="timeline-grid"]')
    expect(grid.length).toBeGreaterThanOrEqual(2)
    expect(grid[0]!.querySelector('text')!.textContent).toBe('0')
    expect(grid[0]!.querySelector('text')).toHaveClass('font-mono')
    const labels = [
      ...container.querySelectorAll('[data-slot="timeline-axis-label"]'),
    ]
    const texts = labels.map((el) => el.textContent)
    expect(texts[0]).toBe('08:00')
    expect(texts[texts.length - 1]).toBe('08:07')
    expect(new Set(texts).size).toBe(texts.length)
    labels.forEach((el) => expect(el).toHaveClass('font-mono'))
    // Uma vertical por rótulo exibido.
    expect(
      container.querySelectorAll('[data-slot="timeline-vgrid"]'),
    ).toHaveLength(labels.length)
  })

  it('o gráfico fica dentro de um contêiner com rolagem própria', () => {
    const { container } = chartView()
    const chart = container.querySelector('[data-slot="timeline-chart"]')!
    expect(chart.querySelector('.overflow-x-auto')).not.toBeNull()
  })

  it('payload sem horários válidos: mensagem, sem controles de gráfico', () => {
    const base = resultFromSample('04')
    render(
      <ResultsOverview
        state={completedState(
          withAlerts(base, base.response.alerts, { events: [{}] }),
        )}
      />,
    )
    expect(
      document.querySelector('[data-slot="timeline-empty"]'),
    ).not.toBeNull()
    expect(screen.queryByRole('group', { name: 'Tipo de gráfico' })).toBeNull()
    expect(document.querySelector('[data-slot="timeline-bin"]')).toBeNull()
  })

  it('subtítulo curto (granularidade e fuso), sem repetir execução, cenário nem contagens', () => {
    const { container } = chartView()
    const subtitle = container.querySelector('[data-slot="timeline-subtitle"]')!
    // A execução fica só para leitores de tela; o texto visível não a repete.
    const visible = [...subtitle.childNodes]
      .filter(
        (node) =>
          !(node instanceof HTMLElement) || !node.classList.contains('sr-only'),
      )
      .map((node) => node.textContent)
      .join('')
      .trim()
    expect(visible).toBe('Eventos por intervalo de 1 minuto · horário UTC')
    expect(visible).not.toMatch(/Execução|cenário|\d+ eventos/i)
    expect(
      container.querySelector('[data-slot="timeline-execution"]'),
    ).toHaveClass('sr-only')
  })
})

describe('Painel · sem cores fixas nos componentes', () => {
  it('componentes do Painel não têm HEX nem rgb/hsl/oklch', () => {
    const dir = join(process.cwd(), 'src/features/analysis/components')
    const files = readdirSync(dir)
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => join(dir, f))
    files.push(join(process.cwd(), 'src/components/shared/metric-tile.tsx'))
    expect(files.length).toBeGreaterThan(5)
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(source, file).not.toMatch(/\b(?:rgb|hsl|oklch)a?\(/)
    }
  })
})
