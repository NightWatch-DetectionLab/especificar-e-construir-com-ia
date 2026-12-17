import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISCLAIMER, ObservatoryView } from '@/features/observatory'
import type { ObservatoryViewProps } from '@/features/observatory'
import type { AnalysisState } from '@/features/analysis/state'
import type { Alert } from '@/types/analysis'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'
import { manyIps } from './observatory-helpers'

/* O canvas não renderiza em jsdom: a biblioteca de grafos é substituída por um
   componente que expõe as props recebidas e os métodos imperativos. */
interface GraphProps {
  graphData: {
    nodes: { id: string; kind: string; label: string }[]
    links: { id: string; kind: string }[]
  }
  backgroundColor: string
  warmupTicks: number
  cooldownTicks: number
  cooldownTime: number
  enableNodeDrag: boolean
  linkDirectionalParticles: number
  nodeLabel: (node: unknown) => string
  linkLabel: (link: unknown) => string
  onNodeClick: (node: { id: string }) => void
  ref?: { current: unknown }
}

const mock = vi.hoisted(() => ({
  props: null as unknown,
  fail: false,
  methods: {
    zoomToFit: vi.fn(),
    zoom: vi.fn(() => 1),
    centerAt: vi.fn(),
  },
}))

vi.mock('react-force-graph-2d', async () => {
  const { useImperativeHandle } = await import('react')
  return {
    default: (props: GraphProps) => {
      if (mock.fail) throw new Error('falha simulada do canvas')
      mock.props = props
      useImperativeHandle(props.ref, () => mock.methods)
      return (
        <div
          data-testid="force-graph"
          data-nodes={props.graphData.nodes.length}
        />
      )
    },
  }
})

const graph = () => mock.props as GraphProps
const nodesOf = (kind: string) =>
  graph().graphData.nodes.filter((node) => node.kind === kind)

function setReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

const readingToggle = () =>
  screen.getByRole('button', { name: 'Leitura alternativa' })

/** A leitura alternativa vem recolhida: os testes que a usam a abrem. */
function openReading() {
  if (readingToggle().getAttribute('aria-expanded') === 'false')
    fireEvent.click(readingToggle())
}

function openFilters() {
  const toggle = screen.getByRole('button', { name: /^Filtros/ })
  if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle)
}

const kindChip = (name: RegExp | string) =>
  within(screen.getByRole('group', { name: 'Tipos de entidade' })).getByRole(
    'button',
    { name },
  )

async function show(
  state: AnalysisState,
  props: Partial<ObservatoryViewProps> = {},
  { reading = true }: { reading?: boolean } = {},
) {
  const view = render(<ObservatoryView state={state} {...props} />)
  await screen.findByTestId('force-graph')
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Ajustar à tela' }),
    ).toBeEnabled(),
  )
  mock.methods.zoomToFit.mockClear()
  mock.methods.zoom.mockClear()
  if (reading) openReading()
  return view
}

const sample = (id: Parameters<typeof resultFromSample>[0]) =>
  completedState(resultFromSample(id))

beforeEach(() => {
  mock.fail = false
  mock.props = null
  vi.clearAllMocks()
  setReducedMotion(false)
})

afterEach(() => {
  document.documentElement.className = ''
  document.documentElement.removeAttribute('style')
})

describe('ObservatoryView · estrutura e alternativa textual', () => {
  it('mostra o aviso, a execução, o grafo e a leitura alternativa', async () => {
    await show(sample('04'))
    expect(
      screen.getByText(/Relação visual não é comprovação de invasão/),
    ).toBeTruthy()
    expect(
      screen.getAllByText(new RegExp(DISCLAIMER.slice(0, 40))),
    ).toHaveLength(1)
    // A execução já está no cabeçalho da página: aqui só para leitores de tela.
    const execution = screen.getByText('Execução #1')
    expect(execution.className).toContain('sr-only')
    expect(
      execution.closest('[data-slot="observatory-workspace"]'),
    ).not.toBeNull()
    expect(graph().graphData.nodes.length).toBeGreaterThan(10)
    expect(nodesOf('alert')).toHaveLength(3)
  })

  it('o canvas fica fora da árvore de acessibilidade', async () => {
    await show(sample('01'))
    const hidden = screen.getByTestId('force-graph').closest('[aria-hidden]')
    expect(hidden?.getAttribute('aria-hidden')).toBe('true')
  })

  it('usa títulos h2 sem h1 e sem saltos de nível', async () => {
    const { container } = await show(sample('04'))
    expect(container.querySelector('h1')).toBeNull()
    const levels = [...container.querySelectorAll('h2,h3,h4,h5')].map((h) =>
      Number(h.tagName[1]),
    )
    expect(levels[0]).toBe(2)
    levels.forEach((level, index) => {
      if (index > 0) expect(level - levels[index - 1]!).toBeLessThanOrEqual(1)
    })
    // O texto de apoio do título da leitura alternativa é aria-hidden.
    const h2 = [...container.querySelectorAll('h2')].map((heading) => {
      const clone = heading.cloneNode(true) as HTMLElement
      clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
      return clone.textContent
    })
    expect(h2).toEqual([
      'Grafo de relações',
      'Detalhes da seleção',
      'Leitura alternativa',
    ])
  })

  it('descreve o grafo e lista entidades por tipo com contagens reais', async () => {
    await show(sample('04'))
    const description = screen.getByRole('region', {
      name: 'Descrição textual do grafo',
    })
    expect(description.textContent).toMatch(/Grafo de relações com 3 alertas/)
    expect(description.textContent).not.toContain(DISCLAIMER)
    const reading = screen.getByRole('heading', { name: 'Leitura alternativa' })
      .parentElement as HTMLElement
    expect(within(reading).getByText('Alertas (3)')).toBeTruthy()
    expect(within(reading).getByText('Eventos (12)')).toBeTruthy()
    const ips = within(reading).getByRole('list', { name: 'IPs' })
    expect(ips.textContent).toMatch(/\d+ eventos? · \d+ falhas?/)
    const table = within(reading).getByRole('table')
    expect(
      within(table).getByText('Alerta cita evento como evidência'),
    ).toBeTruthy()
    expect(within(reading).getByText(/Nenhuma evidência ausente/)).toBeTruthy()
  })

  it('a legenda compacta fica sobre o canvas, com forma e textura por tipo', async () => {
    const { container } = await show(sample('01'))
    const legend = container.querySelector(
      '[data-slot="canvas-legend"]',
    ) as HTMLElement
    // Dentro do quadro do canvas, não num cartão abaixo dele.
    expect(legend.closest('[data-slot="observatory-canvas"]')).not.toBeNull()
    expect(
      container.querySelector('[data-slot="observatory-legend"]'),
    ).toBeNull()
    for (const name of ['Alerta', 'Endereço IP', 'Conta', 'Evento'])
      expect(within(legend).getByText(name)).toBeTruthy()
    const shapes = [
      ...legend.querySelectorAll('ul:first-of-type svg[data-shape]'),
    ].map(
      (svg) =>
        `${svg.getAttribute('data-shape')}/${svg.getAttribute('data-texture')}`,
    )
    expect(shapes).toEqual([
      'diamond/solid',
      'circle/ring',
      'square/dots',
      'triangle/stripes',
    ])
    expect(
      [...legend.querySelectorAll('[data-dash]')].map((li) =>
        li.getAttribute('data-dash'),
      ),
    ).toEqual(['solid', 'dashed', 'dotted'])
  })

  it('"Como ler o grafo" abre a explicação detalhada e fecha com Esc', async () => {
    await show(sample('01'))
    const trigger = screen.getByRole('button', { name: 'Como ler o grafo' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(
      screen.queryByRole('region', { name: 'Como ler o grafo' }),
    ).toBeNull()
    fireEvent.click(trigger)
    const panel = screen.getByRole('region', { name: 'Como ler o grafo' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(panel)
    expect(
      within(panel).getByRole('list', { name: 'Tipos de entidade' }),
    ).toBeTruthy()
    expect(
      within(panel).getByRole('list', { name: 'Tipos de relação' }),
    ).toBeTruthy()
    expect(within(panel).getByText('Relações')).toBeTruthy()
    expect(within(panel).getByText(/losango, preenchimento liso/)).toBeTruthy()
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(
      screen.queryByRole('region', { name: 'Como ler o grafo' }),
    ).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
  })

  it('lista evidências ausentes sem criar nó fictício', async () => {
    const base = resultFromSample('01')
    const alert: Alert = {
      ...base.response.alerts[0]!,
      evidence_ids: [...base.response.alerts[0]!.evidence_ids, 'GHOST'],
    }
    await show(completedState(withAlerts(base, [alert])))
    const missing = document.querySelector(
      '[data-slot="observatory-missing"]',
    ) as HTMLElement
    expect(missing.textContent).toContain('GHOST')
    expect(missing.textContent).toContain('Evidências ausentes do lote (1)')
    expect(graph().graphData.nodes.some((n) => n.label === 'GHOST')).toBe(false)
  })

  it('trata nomes de conta e IDs como texto puro', async () => {
    const payloadEvents = [
      {
        id: 'E1',
        timestamp: '2026-12-09T12:00:00Z',
        source_ip: '10.0.0.1',
        username: '<img src=x onerror=alert(1)>',
        status: 'failure',
      },
    ]
    const base = resultFromSample('05')
    const alert: Alert = {
      rule_id: 'AUTH-002',
      rule_name: 'x',
      message: '<b>m</b>',
      source_ip: '10.0.0.1',
      username: '<img src=x onerror=alert(1)>',
      start_time: '2026-12-09T12:00:00Z',
      end_time: '2026-12-09T12:01:00Z',
      failure_count: 1,
      evidence_ids: ['E1'],
    }
    const { container } = await show(
      completedState(withAlerts(base, [alert], { events: payloadEvents })),
    )
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
    expect(
      screen.getAllByText('<img src=x onerror=alert(1)>').length,
    ).toBeGreaterThan(0)
    // As dicas da biblioteca interpretam HTML: ficam desligadas.
    expect(graph().nodeLabel({ label: '<img>' })).toBe('')
    expect(graph().linkLabel({})).toBe('')
  })
})

describe('ObservatoryView · seleção e teclado', () => {
  it('seleciona pela lista sem roubar o foco e atualiza o painel', async () => {
    await show(sample('01'))
    const ips = screen.getByRole('list', { name: 'IPs' })
    const first = within(ips).getAllByRole('button')[0]!
    first.focus()
    fireEvent.click(first)
    expect(document.activeElement).toBe(first)
    expect(first.getAttribute('aria-current')).toBe('true')
    const detail = document.querySelector(
      '[data-slot="observatory-detail"]',
    ) as HTMLElement
    expect(within(detail).getByRole('heading', { level: 3 }).textContent).toBe(
      first.querySelector('.type-code')?.textContent,
    )
    expect(within(detail).getByText('Eventos no lote')).toBeTruthy()
    expect(
      document.querySelector('[data-slot="observatory-announcer"]')
        ?.textContent,
    ).toMatch(/^IP .* selecionado\./)
  })

  it('usa um único ponto de tabulação, setas, Home e End', async () => {
    await show(sample('04'))
    const list = document.querySelector(
      '[data-slot="node-list"]',
    ) as HTMLElement
    const buttons = [...list.querySelectorAll<HTMLElement>('[data-node-id]')]
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1)
    buttons[0]!.focus()
    fireEvent.keyDown(buttons[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(buttons[1])
    expect(buttons[1]!.tabIndex).toBe(0)
    expect(buttons[0]!.tabIndex).toBe(-1)
    fireEvent.keyDown(buttons[1]!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(buttons[0])
    fireEvent.keyDown(buttons[0]!, { key: 'End' })
    expect(document.activeElement).toBe(buttons[buttons.length - 1])
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(buttons[0])
    // Sem armadilha: Tab não é interceptado.
    const tab = fireEvent.keyDown(buttons[0]!, { key: 'Tab' })
    expect(tab).toBe(true)
  })

  it('o clique no nó do canvas seleciona e avisa o alerta', async () => {
    const onSelectAlert = vi.fn()
    await show(sample('01'), { onSelectAlert })
    act(() => graph().onNodeClick({ id: 'alert:1:0' }))
    expect(onSelectAlert).toHaveBeenCalledWith('1:0')
    expect(screen.getByText('Evidências declaradas')).toBeTruthy()
    act(() => graph().onNodeClick({ id: 'ip:192.0.2.45' }))
    expect(onSelectAlert).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Eventos no lote')).toBeTruthy()
  })

  it('navega para uma entidade relacionada e leva o foco ao título', async () => {
    await show(sample('01'), { selectedAlertId: '1:0' })
    const related = document.querySelector<HTMLElement>(
      '[data-related-id^="ip:"]',
    )!
    fireEvent.click(related)
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H3'))
    expect(
      screen.getByRole('heading', { level: 3, name: '192.0.2.45' }),
    ).toBeTruthy()
  })

  it('"Limpar seleção" limpa o nó e o alerta em investigação', async () => {
    const onSelectAlert = vi.fn()
    function Page() {
      const [alertId, setAlertId] = useState<string | null>('1:0')
      return (
        <ObservatoryView
          state={sample('01')}
          selectedAlertId={alertId}
          onSelectAlert={(id) => {
            onSelectAlert(id)
            setAlertId(id)
          }}
        />
      )
    }
    render(<Page />)
    await screen.findByTestId('force-graph')
    fireEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }))
    expect(onSelectAlert).toHaveBeenCalledWith(null)
    expect(screen.queryByRole('button', { name: 'Limpar seleção' })).toBeNull()
    expect(screen.getByText(/Nenhum nó selecionado/)).toBeTruthy()
  })
})

describe('ObservatoryView · investigação de um alerta', () => {
  it('abre o alerta vindo da visão Alertas, com ações contextuais', async () => {
    const onShowEvents = vi.fn()
    const onOpenAlert = vi.fn()
    await show(sample('01'), {
      selectedAlertId: '1:0',
      onShowEvents,
      onOpenAlert,
    })
    expect(
      document.querySelector('[data-slot="observatory-investigating"]'),
    ).not.toBeNull()
    const result = resultFromSample('01')
    fireEvent.click(
      screen.getByRole('button', { name: 'Ver eventos relacionados' }),
    )
    expect(onShowEvents).toHaveBeenCalledWith({
      alertLocalId: '1:0',
      eventIds: result.response.alerts[0]!.evidence_ids,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir em Alertas' }))
    expect(onOpenAlert).toHaveBeenCalledWith('1:0')
  })

  it('sem callbacks não mostra os botões de navegação', async () => {
    await show(sample('01'), { selectedAlertId: '1:0' })
    expect(
      screen.queryByRole('button', { name: 'Ver eventos relacionados' }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Abrir em Alertas' }),
    ).toBeNull()
  })

  it('avisa quando o alerta informado não pertence à execução', async () => {
    await show(sample('01'), { selectedAlertId: '99:7' })
    expect(screen.getByText(/não pertence a esta execução/)).toBeTruthy()
  })

  it('mostra o evento com horário e resultado e o alerta que o cita', async () => {
    await show(sample('01'))
    const evidence = screen
      .getByRole('list', { name: 'Eventos' })
      .querySelector<HTMLElement>('[data-evidence="true"]')!
    fireEvent.click(evidence)
    const detail = document.querySelector(
      '[data-slot="observatory-detail"]',
    ) as HTMLElement
    expect(within(detail).getByText('Horário (UTC)')).toBeTruthy()
    expect(within(detail).getByText('Evidência de alerta')).toBeTruthy()
    expect(
      within(detail).getByText('Alerta cita evento como evidência'),
    ).toBeTruthy()
  })
})

describe('ObservatoryView · filtros', () => {
  it('filtra por tipo de entidade', async () => {
    await show(sample('04'))
    expect(kindChip(/Eventos/).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(kindChip(/Eventos/))
    expect(kindChip(/Eventos/).getAttribute('aria-pressed')).toBe('false')
    expect(nodesOf('event')).toHaveLength(0)
    expect(nodesOf('alert')).toHaveLength(3)
    expect(screen.queryByRole('list', { name: 'Eventos' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(nodesOf('event')).toHaveLength(12)
  })

  it('filtra por regra, resultado do evento e somente evidências', async () => {
    await show(sample('04'))
    openFilters()
    fireEvent.change(screen.getByLabelText('Regra'), {
      target: { value: 'AUTH-003' },
    })
    expect(nodesOf('alert')).toHaveLength(1)
    fireEvent.change(screen.getByLabelText('Regra'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Resultado do evento'), {
      target: { value: 'success' },
    })
    expect(screen.getAllByText(/Filtros ativos/).length).toBeGreaterThan(0)
    expect(nodesOf('event').length).toBeLessThan(12)
    fireEvent.change(screen.getByLabelText('Resultado do evento'), {
      target: { value: 'all' },
    })
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Somente evidências' }),
    )
    expect(
      within(screen.getByRole('button', { name: /^Filtros/ })).getByText(
        /ativos/,
      ),
    ).toBeTruthy()
    expect(nodesOf('event').every((n) => n.id.startsWith('event:'))).toBe(true)
  })

  it('sem nós após os filtros mostra aviso com ação de limpar', async () => {
    await show(sample('01'))
    for (const name of [/Alertas/, /IPs/, /Contas/, /Eventos/])
      fireEvent.click(kindChip(name))
    expect(screen.queryByTestId('force-graph')).toBeNull()
    expect(screen.getByText('Nenhum nó corresponde aos filtros')).toBeTruthy()
    const panel = screen
      .getByText('Nenhum nó corresponde aos filtros')
      .closest('section') as HTMLElement
    fireEvent.click(
      within(panel).getByRole('button', { name: 'Limpar filtros' }),
    )
    expect(screen.getByTestId('force-graph')).toBeTruthy()
  })
})

describe('ObservatoryView · recortes visíveis', () => {
  it('informa o corte de eventos acima do teto, com evidências incluídas', async () => {
    await show(completedState(manyIps(600, ['E0', 'E1'])))
    const cuts = document.querySelector('[data-cut="events"]') as HTMLElement
    expect(cuts.textContent).toMatch(
      /Exibindo 2 de 600 eventos; evidências sempre incluídas/,
    )
    expect(nodesOf('event')).toHaveLength(2)
  })

  it('limita IPs a 150 e libera mais sob demanda', async () => {
    await show(completedState(manyIps(400, ['E0', 'E1'])))
    expect(nodesOf('ip')).toHaveLength(150)
    const cut = document.querySelector('[data-cut="ip"]') as HTMLElement
    expect(cut.textContent).toMatch(/Exibindo 150 de 401 IPs/)
    expect(document.querySelector('[data-cut="account"]')).toBeNull()
    fireEvent.click(
      within(cut).getByRole('button', { name: /Mostrar mais IPs/ }),
    )
    expect(nodesOf('ip')).toHaveLength(300)
    fireEvent.click(
      within(
        document.querySelector('[data-cut="ip"]') as HTMLElement,
      ).getByRole('button', { name: /Mostrar mais IPs/ }),
    )
    expect(nodesOf('ip')).toHaveLength(401)
    expect(document.querySelector('[data-cut="ip"]')).toBeNull()
  })

  it('a lista de eventos mostra 50 por vez', async () => {
    await show(completedState(manyIps(200, ['E0'])))
    const list = screen.getByRole('list', { name: 'Eventos' })
    expect(within(list).getAllByRole('button')).toHaveLength(50)
    fireEvent.click(
      screen.getByRole('button', { name: /Mostrar mais eventos/ }),
    )
    expect(
      within(screen.getByRole('list', { name: 'Eventos' })).getAllByRole(
        'button',
      ),
    ).toHaveLength(100)
  })
})

describe('ObservatoryView · estados vazios', () => {
  const cases: [string, AnalysisState, string, string][] = [
    [
      'no-result',
      { status: 'idle', draft: null },
      'no-result',
      'Nenhuma análise concluída',
    ],
    [
      'execution-failed',
      {
        status: 'failed',
        draft: { kind: 'compatible', request: { events: [] } },
        error: { kind: 'unexpected', message: 'x' },
        snapshot: null,
      },
      'execution-failed',
      'Sem resultado para exibir',
    ],
    [
      'empty-batch',
      (() => {
        const base = resultFromSample('05')
        return completedState({
          ...base,
          response: {
            ...base.response,
            summary: { ...base.response.summary, total_events: 0 },
          },
        })
      })(),
      'empty-batch',
      'Lote vazio',
    ],
    ['no-alerts', sample('05'), 'no-alerts', 'Nenhum alerta gerado'],
  ]

  it.each(cases)(
    '%s tem texto próprio e mantém o aviso',
    (_n, state, reason, title) => {
      render(<ObservatoryView state={state} />)
      const empty = document.querySelector('[data-slot="observatory-empty"]')
      expect(empty?.getAttribute('data-empty')).toBe(reason)
      expect(
        screen.getByRole('heading', { level: 2, name: title }),
      ).toBeTruthy()
      expect(screen.getByText(/Relação visual não é comprovação/)).toBeTruthy()
      expect(screen.queryByTestId('force-graph')).toBeNull()
      const art = empty?.querySelector('img')
      expect(art?.getAttribute('alt')).toBe('')
      expect(art?.getAttribute('aria-hidden')).toBe('true')
    },
  )

  it('ausência de alertas é resultado válido, não erro', () => {
    render(<ObservatoryView state={sample('05')} />)
    const panel = document.querySelector('[data-variant="no-alerts"]')
    expect(panel?.getAttribute('role')).toBe('status')
    expect(panel?.textContent).toMatch(/resultado válido/)
  })

  it('execução em andamento é distinta de "nenhuma análise"', () => {
    render(
      <ObservatoryView
        state={{
          status: 'running',
          draft: { kind: 'compatible', request: { events: [] } },
          snapshot: { executionId: 4, payload: {} },
        }}
      />,
    )
    expect(screen.getByText('Análise em andamento')).toBeTruthy()
  })
})

describe('ObservatoryView · movimento reduzido', () => {
  it('as posições são fixas e pré-calculadas, sem arrasto, motor nem partículas', async () => {
    setReducedMotion(true)
    const { container } = await show(sample('04'))
    expect(graph().cooldownTicks).toBe(0)
    expect(graph().cooldownTime).toBe(0)
    expect(graph().warmupTicks).toBe(0)
    expect(graph().enableNodeDrag).toBe(false)
    expect(graph().linkDirectionalParticles).toBe(0)
    expect(
      container
        .querySelector('[data-slot="observatory-workspace"]')
        ?.getAttribute('data-reduced-motion'),
    ).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar à tela' }))
    expect(mock.methods.zoomToFit).toHaveBeenLastCalledWith(0, 36)
  })

  it('sem a preferência o layout também é fixo; só a câmera anima, por tempo limitado', async () => {
    await show(sample('04'))
    expect(graph().cooldownTicks).toBe(0)
    expect(graph().warmupTicks).toBe(0)
    expect(graph().enableNodeDrag).toBe(false)
    expect(graph().linkDirectionalParticles).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar à tela' }))
    expect(mock.methods.zoomToFit).toHaveBeenLastCalledWith(350, 36)
  })
})

describe('ObservatoryView · controles do grafo', () => {
  it('aproxima, afasta e centraliza a seleção pelo controlador', async () => {
    await show(sample('01'), { selectedAlertId: '1:0' })
    const nodes = graph().graphData.nodes as unknown as {
      id: string
      x?: number
      y?: number
    }[]
    const alert = nodes.find((n) => n.id === 'alert:1:0')!
    expect(Number.isFinite(alert.x)).toBe(true)
    expect(Number.isFinite(alert.y)).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Aproximar' }))
    expect(mock.methods.zoom).toHaveBeenLastCalledWith(1.4, 350)
    fireEvent.click(screen.getByRole('button', { name: 'Afastar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Centralizar seleção' }))
    expect(mock.methods.centerAt).toHaveBeenCalledWith(alert.x, alert.y, 350)
  })

  it('"Centralizar seleção" fica desabilitado sem seleção', async () => {
    await show(sample('01'))
    expect(
      screen
        .getByRole('button', { name: 'Centralizar seleção' })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  it('alterna o modo de destaque com aria-pressed', async () => {
    await show(sample('01'))
    const evidence = screen.getByRole('button', { name: 'Evidência' })
    const near = screen.getByRole('button', { name: 'Vizinhança' })
    expect(evidence.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(near)
    expect(near.getAttribute('aria-pressed')).toBe('true')
    expect(evidence.getAttribute('aria-pressed')).toBe('false')
  })
})

describe('ObservatoryView · tema e falha do canvas', () => {
  it('relê as cores quando o tema muda', async () => {
    document.documentElement.style.setProperty('--obs-bg', '#111111')
    await show(sample('01'))
    // O canvas de dados é transparente; o campo do tema vive na camada atmosférica.
    expect(graph().backgroundColor).toBe('transparent')
    await act(async () => {
      document.documentElement.style.setProperty('--obs-bg', '#222222')
      document.documentElement.classList.add('dark')
    })
    expect(graph().backgroundColor).toBe('transparent')
  })

  it('mostra erro tratado e mantém a leitura alternativa', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mock.fail = true
    render(<ObservatoryView state={sample('04')} />)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/Não foi possível exibir o grafo visual/)
    // A leitura alternativa abre sozinha e a legenda e a barra saem de cima
    // do painel de erro.
    expect(readingToggle().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('list', { name: 'Alertas' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ajustar à tela' })).toBeNull()
    expect(document.querySelector('[data-slot="canvas-legend"]')).toBeNull()
    mock.fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByTestId('force-graph')).toBeTruthy()
    await waitFor(() =>
      expect(
        screen
          .getByRole('button', { name: 'Ajustar à tela' })
          .hasAttribute('disabled'),
      ).toBe(false),
    )
    expect(readingToggle().getAttribute('aria-expanded')).toBe('false')
    spy.mockRestore()
  })

  it('troca de execução reinicia seleção e filtros', async () => {
    const { rerender } = await show(sample('01'))
    fireEvent.click(kindChip(/Eventos/))
    expect(nodesOf('event')).toHaveLength(0)
    rerender(
      <ObservatoryView state={completedState(resultFromSample('01', 2))} />,
    )
    expect(screen.getByText('Execução #2')).toBeTruthy()
    await waitFor(() => expect(nodesOf('event').length).toBeGreaterThan(0))
  })
})
