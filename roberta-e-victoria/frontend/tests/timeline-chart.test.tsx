import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResultsOverview } from '@/features/analysis/components'
import type { TimelineGeometry } from '@/features/analysis/timeline'
import type { Alert } from '@/types/analysis'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

afterEach(cleanup)

/* Lotes SINTÉTICOS montados aqui, só para exercitar o gráfico. */

type Status = 'success' | 'failure'

function event(id: string, timestamp: string, status: Status) {
  return {
    id,
    timestamp,
    source_ip: '10.0.0.1',
    username: 'sintetico',
    status,
  }
}

function alertWith(evidenceIds: string[], index = 0): Alert {
  const template = resultFromSample('04').response.alerts[index]!
  return { ...template, evidence_ids: evidenceIds }
}

function view(
  events: ReturnType<typeof event>[],
  alertIds: string[][] = [],
  props: { geometry?: TimelineGeometry } = {},
) {
  const base = resultFromSample('04', 4)
  const alerts = alertIds.map((ids, i) => alertWith(ids, i))
  return render(
    <ResultsOverview
      state={completedState(withAlerts(base, alerts, { events }))}
      {...props}
    />,
  )
}

/** Quatro intervalos de 1 minuto; o primeiro tem 2 sucessos e 1 falha. */
const MIXED = [
  event('A1', '2026-03-01T08:00:05Z', 'success'),
  event('A2', '2026-03-01T08:00:20Z', 'failure'),
  event('A3', '2026-03-01T08:00:40Z', 'success'),
  event('A4', '2026-03-01T08:03:10Z', 'failure'),
]

const chartEl = (root: ParentNode) =>
  root.querySelector<HTMLElement>('[data-slot="timeline-chart"]')!
const bins = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLElement>('[data-slot="timeline-bin"]'),
]
const svgOf = (root: ParentNode) =>
  root.querySelector<SVGSVGElement>('[data-slot="timeline-chart"] svg')!

/** Assinatura estrutural do cabeçalho: tags, slots e textos, sem estado. */
function headerSignature(root: ParentNode): unknown {
  // As amostras da legenda (svg) mudam de desenho com o modo, mas não de tamanho.
  const walk = (el: Element): unknown =>
    el.tagName.toLowerCase() === 'svg'
      ? {
          tag: 'svg',
          slot: el.getAttribute('data-slot'),
          size: `${el.getAttribute('width')}x${el.getAttribute('height')}`,
        }
      : {
          tag: el.tagName,
          slot: el.getAttribute('data-slot'),
          text: el.children.length === 0 ? el.textContent : undefined,
          kids: [...el.children].map(walk),
        }
  const header = root.querySelector('[data-slot="auth-timeline"] > div')!
  return walk(header)
}

describe('Cabeçalho estável entre os modos', () => {
  it.each([
    ['sem evidência', []],
    ['com evidência', [['A1']]],
  ])('a árvore de itens do cabeçalho não muda (%s)', (_, alertIds) => {
    const { container } = view(MIXED, alertIds as string[][])
    const before = headerSignature(container)
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(headerSignature(container)).toEqual(before)
    fireEvent.click(screen.getByRole('button', { name: 'Evolução' }))
    expect(headerSignature(container)).toEqual(before)
  })

  it('legenda com os mesmos itens e amostras do mesmo tamanho nos dois modos', () => {
    const { container } = view(MIXED, [['A1']])
    const read = () => {
      const legend = container.querySelector('[data-slot="timeline-legend"]')!
      return {
        items: [...legend.querySelectorAll('li')].map((li) => li.textContent),
        sizes: [...legend.querySelectorAll('svg')].map(
          (svg) => `${svg.getAttribute('width')}x${svg.getAttribute('height')}`,
        ),
      }
    }
    const evolution = read()
    expect(evolution.items).toEqual(['Sucessos', 'Falhas', 'Evidências'])
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(read()).toEqual(evolution)
  })

  it('o seletor não muda de peso de fonte ao alternar (largura constante)', () => {
    const { container } = view(MIXED)
    const group = container.querySelector('[data-slot="timeline-mode"]')!
    const weights = () =>
      [...group.querySelectorAll('button')].map((b) =>
        /font-(semibold|bold|medium)/.test(b.className),
      )
    expect(weights()).toEqual([false, false])
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(weights()).toEqual([false, false])
  })

  it('legenda e seletor ficam no mesmo bloco, nessa ordem', () => {
    const { container } = view(MIXED)
    const controls = container.querySelector('[data-slot="timeline-controls"]')!
    expect(
      [...controls.children].map((c) => c.getAttribute('data-slot')),
    ).toEqual(['timeline-legend', 'timeline-mode'])
    expect(controls).toHaveClass('flex-wrap')
  })
})

describe('Evolução · geometria linear x degraus', () => {
  function paths(root: ParentNode) {
    return {
      success: root
        .querySelector('[data-slot="timeline-line-success"]')!
        .getAttribute('d')!,
      failure: root
        .querySelector('[data-slot="timeline-line-failure"]')!
        .getAttribute('d')!,
      area: root
        .querySelector('[data-slot="timeline-area"]')!
        .getAttribute('d')!,
    }
  }
  const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

  it('linear: um vértice por intervalo, nos centros, sem ponto inventado', () => {
    const { container } = view(MIXED, [], { geometry: 'linear' })
    expect(chartEl(container)).toHaveAttribute('data-geometry', 'linear')
    const { success, failure } = paths(container)
    for (const d of [success, failure]) {
      expect(d).toMatch(/^M[\d. -]+( L[\d. -]+)+$/)
      expect(d.match(/[ML]/g)).toHaveLength(4)
    }
    // x dos vértices: centros dos 4 intervalos, equidistantes.
    const xs = numbers(success).filter((_, i) => i % 2 === 0)
    expect(xs).toHaveLength(4)
    const step = xs[1]! - xs[0]!
    xs.forEach((x, i) => expect(x - xs[0]!).toBeCloseTo(i * step, 1))
    // y dos vértices: só os valores reais (sucessos 2,0,0,0). Zero na base.
    const ys = numbers(success).filter((_, i) => i % 2 === 1)
    expect(ys[1]).toBe(ys[2])
    expect(ys[2]).toBe(ys[3])
    expect(ys[0]!).toBeLessThan(ys[1]!)
  })

  it('degraus: só M, H e V; um trecho horizontal por intervalo', () => {
    const { container } = view(MIXED, [], { geometry: 'step' })
    expect(chartEl(container)).toHaveAttribute('data-geometry', 'step')
    const { success, failure, area } = paths(container)
    for (const d of [success, failure]) {
      expect(d).toMatch(/^M[\d. -]+( [HV][\d. -]+)+$/)
      expect(d).not.toMatch(/[LCQSTAZ]/i)
      expect(d.match(/H/g)).toHaveLength(4)
    }
    expect(area).toMatch(/Z$/)
    expect(area).not.toMatch(/L/)
  })

  it('as duas geometrias mostram os mesmos intervalos e os mesmos valores', () => {
    const linear = view(MIXED, [], { geometry: 'linear' })
    const a = bins(linear.container).map((b) => b.getAttribute('aria-label'))
    linear.unmount()
    const step = view(MIXED, [], { geometry: 'step' })
    const b = bins(step.container).map((x) => x.getAttribute('aria-label'))
    expect(a).toEqual(b)
    expect(a).toHaveLength(4)
  })

  it('um único intervalo: a linear não forma segmento e cai nos degraus', () => {
    const { container } = view(
      [
        event('U1', '2026-03-01T08:00:05Z', 'success'),
        event('U2', '2026-03-01T08:00:30Z', 'failure'),
      ],
      [],
      { geometry: 'linear' },
    )
    expect(bins(container)).toHaveLength(1)
    expect(chartEl(container)).toHaveAttribute('data-geometry', 'step')
    expect(
      container
        .querySelector('[data-slot="timeline-line-success"]')!
        .getAttribute('d'),
    ).toMatch(/^M[\d. -]+( [HV][\d. -]+)+$/)
  })

  it('séries sobrepostas (mesmos valores) geram o mesmo traçado e os dois marcadores no mesmo ponto', () => {
    const same = [
      event('S1', '2026-03-01T08:00:10Z', 'success'),
      event('S2', '2026-03-01T08:00:20Z', 'failure'),
      event('S3', '2026-03-01T08:01:10Z', 'success'),
      event('S4', '2026-03-01T08:01:20Z', 'failure'),
    ]
    const { container } = view(same)
    const { success, failure } = paths(container)
    expect(success).toBe(failure)
    fireEvent.mouseEnter(bins(container)[1]!)
    const circle = container.querySelector(
      '[data-slot="timeline-point-success"]',
    )!
    const diamond = container.querySelector(
      '[data-slot="timeline-point-failure"]',
    )!
    expect(circle).not.toBeNull()
    expect(diamond).not.toBeNull()
    // Forma distinta por série (círculo x losango): não depende da cor.
    expect(circle.tagName.toLowerCase()).toBe('circle')
    expect(diamond.tagName.toLowerCase()).toBe('path')
    expect(Number(circle.getAttribute('cx'))).toBeGreaterThan(0)
  })
})

describe('Evolução · marcadores só em hover, foco ou seleção', () => {
  const points = (root: ParentNode) =>
    root.querySelectorAll('[data-slot="timeline-point"]')

  it('nenhum marcador em repouso; aparece com ponteiro e some ao sair', () => {
    const { container } = view(MIXED)
    expect(points(container)).toHaveLength(0)
    fireEvent.mouseEnter(bins(container)[0]!)
    expect(points(container)).toHaveLength(1)
    fireEvent.mouseLeave(bins(container)[0]!)
    expect(points(container)).toHaveLength(0)
  })

  it('aparece com o foco do teclado', () => {
    const { container } = view(MIXED)
    act(() => bins(container)[2]!.focus())
    expect(points(container)).toHaveLength(1)
    act(() => bins(container)[2]!.blur())
    expect(points(container)).toHaveLength(0)
  })

  it('a seleção (toque) mantém o marcador após o ponteiro sair', () => {
    const { container } = view(MIXED)
    fireEvent.mouseEnter(bins(container)[1]!)
    fireEvent.click(bins(container)[1]!)
    fireEvent.mouseLeave(bins(container)[1]!)
    expect(points(container)).toHaveLength(1)
  })

  it('o marcador do intervalo ativo fica no x do centro dele, nos dois eixos', () => {
    const { container } = view(MIXED)
    const index = 3
    fireEvent.mouseEnter(bins(container)[index]!)
    const circle = container.querySelector(
      '[data-slot="timeline-point-success"]',
    )!
    const xs = (
      container
        .querySelector('[data-slot="timeline-line-success"]')!
        .getAttribute('d')!
        .match(/-?\d+(?:\.\d+)?/g) ?? []
    )
      .map(Number)
      .filter((_, i) => i % 2 === 0)
    expect(Number(circle.getAttribute('cx'))).toBeCloseTo(xs[index]!, 1)
  })
})

describe('Volume · barras agrupadas', () => {
  function volume(events = MIXED, alertIds: string[][] = []) {
    const utils = view(events, alertIds)
    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    return utils
  }
  const rects = (root: ParentNode, kind: 'success' | 'failure') => [
    ...root.querySelectorAll<SVGRectElement>(`[data-slot="bar-${kind}"]`),
  ]

  it('duas barras lado a lado por intervalo (sucesso à esquerda), zero não desenha barra', () => {
    const { container } = volume()
    const ok = rects(container, 'success')
    const bad = rects(container, 'failure')
    // Sucessos só no intervalo 0; falhas nos intervalos 0 e 3.
    expect(ok).toHaveLength(1)
    expect(bad).toHaveLength(2)
    expect(Number(ok[0]!.getAttribute('x'))).toBeLessThan(
      Number(bad[0]!.getAttribute('x')),
    )
    // Intervalos vazios (1 e 2) não têm elemento de barra algum.
    const indexes = [
      ...container.querySelectorAll('[data-slot="timeline-bar"]'),
    ].map((g) => g.getAttribute('data-index'))
    expect(indexes).toEqual(['0', '3'])
    for (const rect of [...ok, ...bad]) {
      expect(Number(rect.getAttribute('height'))).toBeGreaterThan(0)
    }
  })

  it('base comum e escala fiel: 2 sucessos têm o dobro da altura de 1 falha', () => {
    const { container } = volume()
    const ok = rects(container, 'success')[0]!
    const bad = rects(container, 'failure')[0]!
    const bottom = (r: SVGRectElement) =>
      Number(r.getAttribute('y')) + Number(r.getAttribute('height'))
    const heightOf = (r: SVGRectElement) => Number(r.getAttribute('height'))
    // A falha contornada é inset de 0,75 px nas bordas; o fundo coincide.
    expect(bottom(ok)).toBeCloseTo(bottom(bad) + 0.75, 1)
    // Mesma escala: (altura da falha + 1,5 de contorno) x 2 = altura dos sucessos.
    expect((heightOf(bad) + 1.5) * 2).toBeCloseTo(heightOf(ok), 0)
  })

  it('a escala é a maior série (não a soma): barras ocupam a altura quando há um só valor', () => {
    const { container } = volume()
    const labels = [
      ...container.querySelectorAll('[data-slot="timeline-grid"] text'),
    ].map((t) => Number(t.textContent))
    // Maior série = 2; o topo da escala cobre 2 sem passar do dobro.
    expect(Math.max(...labels)).toBeGreaterThanOrEqual(2)
    expect(Math.max(...labels)).toBeLessThanOrEqual(3)
  })

  it('falha: preenchimento translúcido + contorno (distinto do sólido dos sucessos sem depender da cor)', () => {
    const { container } = volume()
    const bad = rects(container, 'failure')[0]!
    expect(bad).toHaveAttribute('stroke-width', '1.5')
    expect(bad).toHaveAttribute('fill-opacity', '0.14')
    expect(rects(container, 'success')[0]).not.toHaveAttribute('stroke-width')
  })

  it('centro do par de barras = centro do intervalo = estrela da evidência (os dois modos)', () => {
    const { container } = view(MIXED, [['A1']])
    const svgW = Number(svgOf(container).getAttribute('width'))
    const group = container.querySelector<HTMLElement>(
      '[data-slot="timeline-bins"]',
    )!
    const pct = (value: string) => Number.parseFloat(value) / 100
    const plotLeft = pct(group.style.left) * svgW
    const plotW = pct(group.style.width) * svgW
    const centerOf = (i: number) => plotLeft + ((i + 0.5) * plotW) / 4

    const starX = () =>
      pct(
        container.querySelector<HTMLElement>('[data-slot="timeline-evidence"]')!
          .style.left,
      ) * svgW
    expect(starX()).toBeCloseTo(centerOf(0), 1)

    fireEvent.click(screen.getByRole('button', { name: 'Volume' }))
    expect(starX()).toBeCloseTo(centerOf(0), 1)
    const ok = rects(container, 'success')[0]!
    const bad = rects(container, 'failure')[0]!
    const left = Number(ok.getAttribute('x'))
    // O contorno da falha é inset de 0,75 px dos dois lados.
    const right =
      Number(bad.getAttribute('x')) -
      0.75 +
      (Number(bad.getAttribute('width')) + 1.5)
    expect((left + right) / 2).toBeCloseTo(centerOf(0), 0)
  })
})

describe('Evidências · um marcador por intervalo', () => {
  it('vários eventos de evidência no mesmo intervalo geram um único marcador', () => {
    const { container } = view(MIXED, [['A1', 'A2', 'A3']])
    expect(
      container.querySelectorAll('[data-slot="timeline-evidence"]'),
    ).toHaveLength(1)
    fireEvent.mouseEnter(bins(container)[0]!)
    expect(
      container.querySelector('[data-slot="tooltip-evidence"]'),
    ).toHaveTextContent('3')
    // Total do intervalo: 3 eventos (2 sucessos e 1 falha).
    expect(
      container.querySelector('[data-slot="tooltip-total"]'),
    ).toHaveTextContent('3')
  })

  it('evidências em intervalos diferentes: um marcador em cada', () => {
    const { container } = view(MIXED, [['A1', 'A4']])
    const marks = [
      ...container.querySelectorAll<HTMLElement>(
        '[data-slot="timeline-evidence"]',
      ),
    ]
    expect(marks.map((m) => m.getAttribute('data-index'))).toEqual(['0', '3'])
  })

  it('a faixa liga o marcador ao intervalo ativo (faixa vertical que começa na trilha)', () => {
    const { container } = view(MIXED, [['A1']])
    fireEvent.mouseEnter(bins(container)[0]!)
    const band = container.querySelector('[data-slot="timeline-active"]')!
    const track = container.querySelector(
      '[data-slot="timeline-evidence-track"]',
    )!
    expect(Number(band.getAttribute('y'))).toBeLessThan(
      Number(track.getAttribute('y1')),
    )
  })
})

describe('Tooltip e inspeção', () => {
  it('traz intervalo, total, sucessos, falhas, evidências e regras', () => {
    const { container } = view(MIXED, [['A1']])
    fireEvent.mouseEnter(bins(container)[0]!)
    const tooltip = container.querySelector('[data-slot="timeline-tooltip"]')!
    expect(tooltip).toHaveAttribute('aria-hidden', 'true')
    expect(tooltip).toHaveClass('pointer-events-none')
    expect(
      tooltip.querySelector('[data-slot="tooltip-range"]'),
    ).toHaveTextContent('2026-03-01 08:00 a 2026-03-01 08:01 UTC')
    expect(
      tooltip.querySelector('[data-slot="tooltip-total"]'),
    ).toHaveTextContent('3')
    expect(
      tooltip.querySelector('[data-slot="tooltip-success"]'),
    ).toHaveTextContent('2')
    expect(
      tooltip.querySelector('[data-slot="tooltip-failure"]'),
    ).toHaveTextContent('1')
    expect(
      tooltip.querySelector('[data-slot="tooltip-evidence"]'),
    ).toHaveTextContent('1')
    expect(
      [...tooltip.querySelectorAll('[data-slot="tooltip-rule"]')].map(
        (el) => el.textContent,
      ),
    ).toEqual([resultFromSample('04').response.alerts[0]!.rule_id])
  })

  it('teclado: o foco abre, as setas trocam de intervalo e Esc fecha (o foco continua)', () => {
    const { container } = view(MIXED)
    const all = bins(container)
    const group = container.querySelector('[data-slot="timeline-bins"]')!
    act(() => all[0]!.focus())
    expect(
      container.querySelector('[data-slot="timeline-tooltip"]'),
    ).not.toBeNull()
    fireEvent.keyDown(group, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(all[1])
    expect(
      container.querySelector('[data-slot="tooltip-range"]'),
    ).toHaveTextContent('08:01 a 2026-03-01 08:02')
    fireEvent.keyDown(group, { key: 'Escape' })
    expect(container.querySelector('[data-slot="timeline-tooltip"]')).toBeNull()
    expect(document.activeElement).toBe(all[1])
    // Voltar a navegar reabre.
    fireEvent.keyDown(group, { key: 'ArrowRight' })
    expect(
      container.querySelector('[data-slot="timeline-tooltip"]'),
    ).not.toBeNull()
  })

  it('toque: seleciona e fixa; toque fora fecha', () => {
    const { container } = view(MIXED)
    const all = bins(container)
    fireEvent.click(all[3]!)
    expect(
      container.querySelector('[data-slot="tooltip-range"]'),
    ).toHaveTextContent('08:03 a 2026-03-01 08:04')
    fireEvent.mouseLeave(all[3]!)
    expect(
      container.querySelector('[data-slot="timeline-tooltip"]'),
    ).not.toBeNull()
    // Toque em outro intervalo troca a seleção.
    fireEvent.click(all[0]!)
    expect(
      container.querySelector('[data-slot="tooltip-range"]'),
    ).toHaveTextContent('2026-03-01 08:00 a')
    fireEvent.pointerDown(document.body)
    expect(container.querySelector('[data-slot="timeline-tooltip"]')).toBeNull()
  })

  it('Esc fecha a seleção fixada mesmo sem foco no gráfico', () => {
    const { container } = view(MIXED)
    fireEvent.click(bins(container)[0]!)
    expect(
      container.querySelector('[data-slot="timeline-tooltip"]'),
    ).not.toBeNull()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(container.querySelector('[data-slot="timeline-tooltip"]')).toBeNull()
  })

  it.each([0, 3])(
    'o tooltip do intervalo %i fica dentro da área do gráfico (sem clipping nas bordas)',
    (index) => {
      const { container } = view(MIXED, [['A1']])
      fireEvent.mouseEnter(bins(container)[index]!)
      const tooltip = container.querySelector<HTMLElement>(
        '[data-slot="timeline-tooltip"]',
      )!
      const left = Number.parseFloat(tooltip.style.left)
      const width = Number.parseFloat(tooltip.style.width)
      // jsdom não mede o contêiner: a largura de reserva do gráfico é 640 px.
      expect(left).toBeGreaterThanOrEqual(0)
      expect(left + width).toBeLessThanOrEqual(640)
      // Fica fora do contêiner com rolagem, então não é cortado por ele.
      expect(tooltip.closest('.overflow-x-auto')).toBeNull()
    },
  )

  it('o texto auxiliar não muda com a inspeção (sem deslocamento de layout)', () => {
    const { container } = view(MIXED)
    const hint = () =>
      container.querySelector('[data-slot="timeline-hint"]')!.textContent
    const before = hint()
    fireEvent.mouseEnter(bins(container)[0]!)
    expect(hint()).toBe(before)
  })

  it('role img, descrição e foco preservados; um só ponto de tabulação', () => {
    const { container } = view(MIXED, [['A1']])
    expect(
      screen.getByRole('img', {
        name: /Autenticações por intervalo de 1 minuto/,
      }),
    ).toBeInTheDocument()
    expect(bins(container).filter((b) => b.tabIndex === 0)).toHaveLength(1)
    bins(container).forEach((b) => expect(b).toHaveAttribute('role', 'img'))
  })

  it('sem animação própria: nada de transition ou animate no gráfico', () => {
    const { container } = view(MIXED, [['A1']])
    fireEvent.mouseEnter(bins(container)[0]!)
    const html = chartEl(container).outerHTML
    expect(html).not.toMatch(/transition|animate-|<animate/)
  })
})

describe('Poucos eventos e períodos sem eventos', () => {
  it('um evento: um intervalo, tooltip e tabela coerentes', () => {
    const { container } = view([event('O1', '2026-03-01T08:00:00Z', 'failure')])
    expect(bins(container)).toHaveLength(1)
    fireEvent.mouseEnter(bins(container)[0]!)
    expect(
      container.querySelector('[data-slot="tooltip-total"]'),
    ).toHaveTextContent('1')
    expect(
      container.querySelector('[data-slot="tooltip-success"]'),
    ).toHaveTextContent('0')
  })

  it('períodos sem eventos aparecem como intervalos com zero explícito', () => {
    const { container } = view(MIXED)
    expect(bins(container)).toHaveLength(4)
    expect(bins(container)[1]).toHaveAccessibleName(/0 sucessos, 0 falhas$/)
    fireEvent.mouseEnter(bins(container)[1]!)
    expect(
      container.querySelector('[data-slot="tooltip-total"]'),
    ).toHaveTextContent('0')
  })
})

describe('Estilo do gráfico (sem cores fixas)', () => {
  it('o gráfico só usa tokens: nenhum HEX/rgb/hsl no HTML renderizado', () => {
    const { container } = view(MIXED, [['A1']])
    fireEvent.mouseEnter(bins(container)[0]!)
    for (const html of [container.innerHTML]) {
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(html).not.toMatch(/\b(?:rgb|hsl|oklch)a?\(/)
    }
  })
})
