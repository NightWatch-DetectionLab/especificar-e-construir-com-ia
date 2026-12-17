import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DISCLAIMER,
  EDGE_LEGEND,
  LEGEND,
  ObservatoryView,
} from '@/features/observatory'
import { ShapeIcon } from '@/features/observatory/components/shape-icon'
import { EDGE_DASH_SUMMARY } from '@/features/observatory/legend'
import { countByKind } from '@/features/observatory/view-model'
import { buildGraph } from '@/features/observatory'
import { completedState, resultFromSample } from './alerts-helpers'
import { manyIps } from './observatory-helpers'

/*
  Composição da interface em volta do canvas (legenda, barra, filtros, aviso,
  painel de detalhes, leitura alternativa, movimento do fundo). O `GraphCanvas` é um stub
  que cumpre o contrato (props `overlay`, `frameClassName`, `ambientMotion`,
  `onClearSelection`) e expõe o que recebeu: estes testes não dependem do
  layout nem do desenho do canvas.
*/
interface StubProps {
  overlay?: ReactNode
  frameClassName?: string
  ambientMotion?: boolean
  onClearSelection?: () => void
  onPickNode: (id: string) => void
  onStatusChange: (status: 'loading' | 'ready' | 'error') => void
  controllerRef: { current: unknown }
}

const stub = vi.hoisted(() => ({
  props: null as unknown,
  status: 'ready' as 'loading' | 'ready' | 'error',
  controller: {
    zoomToFit: vi.fn(),
    zoomBy: vi.fn(),
    centerOn: vi.fn(),
  },
}))

vi.mock('@/features/observatory/components/graph-canvas', () => ({
  GraphCanvas: function GraphCanvasStub(props: StubProps) {
    stub.props = props
    const { controllerRef, onStatusChange } = props
    useEffect(() => {
      controllerRef.current = stub.controller
      onStatusChange(stub.status)
    }, [controllerRef, onStatusChange])
    return (
      <div
        data-testid="canvas-stub"
        data-slot="observatory-canvas"
        className={props.frameClassName}
      >
        {stub.status === 'error' ? (
          <p role="alert">Não foi possível exibir o grafo visual</p>
        ) : null}
        <div className="absolute inset-0">{props.overlay}</div>
      </div>
    )
  },
}))

const canvas = () => stub.props as StubProps
const sample = (id: Parameters<typeof resultFromSample>[0]) =>
  completedState(resultFromSample(id))

function show(state = sample('04'), reading = false) {
  const view = render(<ObservatoryView state={state} />)
  if (reading)
    fireEvent.click(screen.getByRole('button', { name: 'Leitura alternativa' }))
  return view
}

const kindChip = (name: RegExp | string) =>
  within(screen.getByRole('group', { name: 'Tipos de entidade' })).getByRole(
    'button',
    { name },
  )

beforeEach(() => {
  stub.props = null
  stub.status = 'ready'
  vi.clearAllMocks()
})

afterEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('Observatório · contrato com o canvas', () => {
  it('passa altura, movimento do fundo e limpeza de seleção ao quadro do canvas', () => {
    show()
    expect(canvas().frameClassName).toMatch(/^h-\[clamp\(/)
    expect(canvas().ambientMotion).toBe(true)
    act(() => canvas().onPickNode('alert:1:0'))
    expect(screen.queryByText(/Nenhum nó selecionado/)).toBeNull()
    act(() => canvas().onClearSelection?.())
    expect(screen.getByText(/Nenhum nó selecionado/)).toBeTruthy()
  })

  it('legenda e barra vão no overlay, dentro do quadro', () => {
    show()
    const frame = screen.getByTestId('canvas-stub')
    expect(frame.querySelector('[data-slot="canvas-legend"]')).not.toBeNull()
    expect(frame.querySelector('[data-slot="canvas-toolbar"]')).not.toBeNull()
    expect(frame.querySelector('[data-slot="canvas-counts"]')).not.toBeNull()
  })

  it('em erro o overlay sai e a leitura alternativa abre sozinha', async () => {
    stub.status = 'error'
    show()
    await waitFor(() =>
      expect(
        screen
          .getByRole('button', { name: 'Leitura alternativa' })
          .getAttribute('aria-expanded'),
      ).toBe('true'),
    )
    expect(document.querySelector('[data-slot="canvas-overlay"]')).toBeNull()
    expect(screen.getByRole('list', { name: 'Alertas' })).toBeTruthy()
  })
})

describe('Observatório · barra de ferramentas', () => {
  it('tem nome acessível, alvo de 32 px e alvo maior em toque', () => {
    show()
    const toolbar = screen.getByRole('group', { name: 'Controles do grafo' })
    const buttons = within(toolbar).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Aproximar',
      'Afastar',
      'Ajustar à tela',
      'Centralizar seleção',
      'Movimento do fundo: ligado',
    ])
    for (const button of buttons) {
      expect(button.className).toContain('size-8')
      expect(button.className).toContain('pointer-coarse:size-11')
      expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
        'true',
      )
    }
  })

  it('aciona o controlador e só centraliza com seleção', () => {
    show()
    const centralize = screen.getByRole('button', {
      name: 'Centralizar seleção',
    })
    expect(centralize).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Aproximar' }))
    expect(stub.controller.zoomBy).toHaveBeenLastCalledWith(1.4)
    fireEvent.click(screen.getByRole('button', { name: 'Afastar' }))
    expect(stub.controller.zoomBy).toHaveBeenLastCalledWith(1 / 1.4)
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar à tela' }))
    expect(stub.controller.zoomToFit).toHaveBeenCalledTimes(1)
    act(() => canvas().onPickNode('alert:1:0'))
    expect(centralize).toBeEnabled()
    fireEvent.click(centralize)
    expect(stub.controller.centerOn).toHaveBeenCalledWith('alert:1:0')
  })

  it('fica desabilitada enquanto o canvas carrega', () => {
    stub.status = 'loading'
    show()
    for (const name of ['Aproximar', 'Afastar', 'Ajustar à tela'])
      expect(screen.getByRole('button', { name })).toBeDisabled()
  })

  it('o balão aparece no foco e some com Esc, sem ser lido em duplicidade', () => {
    show()
    const button = screen.getByRole('button', { name: 'Ajustar à tela' })
    expect(
      document.querySelector('[data-slot="canvas-toolbar-tip"]'),
    ).toBeNull()
    fireEvent.focus(button)
    const tip = document.querySelector('[data-slot="canvas-toolbar-tip"]')!
    expect(tip.textContent).toBe('Ajustar à tela')
    expect(tip.getAttribute('aria-hidden')).toBe('true')
    fireEvent.keyDown(button, { key: 'Escape' })
    expect(
      document.querySelector('[data-slot="canvas-toolbar-tip"]'),
    ).toBeNull()
  })
})

describe('Observatório · mesma forma em canvas, legenda, filtros e lista', () => {
  const shapeOf = (root: Element) =>
    [...root.querySelectorAll('svg[data-shape]')].map(
      (svg) =>
        `${svg.getAttribute('data-shape')}/${svg.getAttribute('data-texture')}`,
    )

  it.each(LEGEND)(
    '$kind usa $shape/$texture de LEGEND em todos os lugares',
    ({ kind, shape, texture }) => {
      show(sample('04'), true)
      const expected = `${shape}/${texture}`
      const chip = document.querySelector(
        `[data-slot="observatory-filters"] [data-kind="${kind}"]`,
      )!
      const legend = document.querySelector(
        `[data-slot="canvas-legend"] li[data-kind="${kind}"]`,
      )!
      const listItem = document.querySelector(
        `[data-slot="node-list"] [data-node-id^="${kind}:"]`,
      )!
      expect(shapeOf(chip)).toEqual([expected])
      expect(shapeOf(legend)).toEqual([expected])
      expect(shapeOf(listItem)).toEqual([expected])

      fireEvent.click(listItem)
      const detail = document.querySelector('[data-slot="observatory-detail"]')!
      expect(shapeOf(detail.querySelector('header')!)).toEqual([expected])

      fireEvent.click(screen.getByRole('button', { name: 'Como ler o grafo' }))
      const popover = screen.getByRole('region', { name: 'Como ler o grafo' })
      const row = within(
        within(popover).getByRole('list', { name: 'Tipos de entidade' }),
      )
        .getAllByRole('listitem')
        .find((li) =>
          li.textContent?.includes(LEGEND.find((e) => e.kind === kind)!.label),
        )!
      expect(shapeOf(row)).toEqual([expected])
    },
  )

  it('ShapeIcon deriva forma e textura só de LEGEND', () => {
    for (const entry of LEGEND) {
      const { container, unmount } = render(<ShapeIcon kind={entry.kind} />)
      const svg = container.querySelector('svg')!
      expect(svg.getAttribute('data-shape')).toBe(entry.shape)
      expect(svg.getAttribute('data-texture')).toBe(entry.texture)
      unmount()
    }
  })

  it('os filtros não usam ícones fora de LEGEND (só ShapeIcon)', () => {
    show()
    const chips = document.querySelectorAll(
      '[data-slot="observatory-filters"] [data-kind]',
    )
    expect(chips).toHaveLength(LEGEND.length)
    for (const chip of chips)
      expect(chip.querySelectorAll('svg[data-shape]')).toHaveLength(1)
  })

  it('cada traço de EDGE_LEGEND pertence a exatamente um grupo da legenda compacta', () => {
    const kinds = EDGE_DASH_SUMMARY.flatMap((group) => group.kinds)
    expect([...kinds].sort()).toEqual(Object.keys(EDGE_LEGEND).sort())
    for (const group of EDGE_DASH_SUMMARY)
      for (const kind of group.kinds)
        expect(EDGE_LEGEND[kind].dash).toBe(group.dash)
  })
})

describe('Observatório · aviso e recortes', () => {
  it('o aviso compacto traz o texto integral e expande por botão', () => {
    show()
    const note = document.querySelector(
      '[data-slot="observatory-disclaimer"]',
    ) as HTMLElement
    expect(note.getAttribute('role')).toBe('note')
    expect(note.textContent).toContain(DISCLAIMER)
    expect(note.getAttribute('data-expanded')).toBe('false')
    const toggle = screen.getByRole('button', { name: 'Ler aviso completo' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(note.getAttribute('data-expanded')).toBe('true')
    expect(note.textContent).toContain(DISCLAIMER)
    expect(screen.getByRole('button', { name: /Recolher/ })).toBeTruthy()
  })

  it('o aviso integral continua nos estados vazios', () => {
    render(<ObservatoryView state={{ status: 'idle', draft: null }} />)
    expect(screen.getByText(new RegExp(DISCLAIMER.slice(0, 40)))).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: 'Ler aviso completo' }),
    ).toBeNull()
  })

  it('o corte de eventos vira uma linha compacta', () => {
    show(completedState(manyIps(600, ['E0', 'E1'])))
    const cuts = document.querySelector('[data-slot="observatory-cuts"]')!
    expect(cuts.getAttribute('role')).toBe('status')
    expect(cuts.textContent).toMatch(/Exibindo 2 de 600 eventos/)
  })
})

describe('Observatório · filtros em uma faixa', () => {
  it('chips de tipo mostram a contagem real e alternam com aria-pressed', () => {
    show()
    const graph = buildGraph(resultFromSample('04'))
    const counts = countByKind(graph)
    expect(kindChip(/Alertas/).textContent).toContain(String(counts.alert))
    expect(kindChip(/Eventos/).textContent).toContain(String(counts.event))
    expect(kindChip(/Eventos/).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(kindChip(/Eventos/))
    expect(kindChip(/Eventos/).getAttribute('aria-pressed')).toBe('false')
    // A contagem do chip não muda com o filtro.
    expect(kindChip(/Eventos/).textContent).toContain(String(counts.event))
  })

  it('"Limpar" só aparece com filtro ativo e restaura tudo', () => {
    show()
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
    fireEvent.click(kindChip(/IPs/))
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(kindChip(/IPs/).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
  })

  it('os filtros secundários ficam num painel que fecha com Esc e devolve o foco', () => {
    show()
    expect(screen.queryByLabelText('Regra')).toBeNull()
    const trigger = screen.getByRole('button', { name: /^Filtros/ })
    fireEvent.click(trigger)
    const panel = screen.getByRole('region', {
      name: 'Filtros secundários do grafo',
    })
    expect(within(panel).getByLabelText('Regra')).toBeTruthy()
    expect(within(panel).getByLabelText('Resultado do evento')).toBeTruthy()
    expect(
      within(panel).getByRole('checkbox', { name: 'Somente evidências' }),
    ).toBeTruthy()
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(screen.queryByLabelText('Regra')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('o painel fecha ao mover o foco para fora', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }))
    const panel = screen.getByRole('region', {
      name: 'Filtros secundários do grafo',
    })
    fireEvent.blur(panel, { relatedTarget: document.body })
    expect(
      screen.queryByRole('region', { name: 'Filtros secundários do grafo' }),
    ).toBeNull()
  })

  it('o modo de destaque é um grupo rotulado com aria-pressed', () => {
    show()
    const group = screen.getByRole('group', { name: 'Destaque da seleção' })
    const [evidence, near] = within(group).getAllByRole('button')
    expect(evidence!.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(near!)
    expect(near!.getAttribute('aria-pressed')).toBe('true')
    expect(evidence!.getAttribute('aria-pressed')).toBe('false')
  })
})

describe('Observatório · detalhes e leitura alternativa', () => {
  it('a coluna de detalhes tem altura e rolagem próprias em telas largas', () => {
    show()
    const detail = document.querySelector(
      '[data-slot="observatory-detail"]',
    ) as HTMLElement
    expect(detail.className).toContain('lg:h-[clamp(')
    expect(detail.className).toContain('lg:overflow-y-auto')
    expect(screen.getByText(/Nenhum nó selecionado/)).toBeTruthy()
  })

  it('a leitura alternativa vem recolhida e abre pelo teclado/clique', () => {
    show()
    const toggle = screen.getByRole('button', { name: 'Leitura alternativa' })
    const body = document.getElementById('observatory-reading-body')!
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.getAttribute('aria-controls')).toBe(body.id)
    expect(body.hasAttribute('hidden')).toBe(true)
    // Recolhida, a lista não entra na ordem de tabulação nem na árvore.
    expect(screen.queryByRole('list', { name: 'Alertas' })).toBeNull()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(body.hasAttribute('hidden')).toBe(false)
    expect(screen.getByRole('list', { name: 'Alertas' })).toBeTruthy()
    expect(
      screen.getByRole('region', { name: 'Descrição textual do grafo' }),
    ).toBeTruthy()
  })

  it('recolher e abrir de novo preserva a seleção', () => {
    show(sample('01'), true)
    const first = within(
      screen.getByRole('list', { name: 'IPs' }),
    ).getAllByRole('button')[0]!
    fireEvent.click(first)
    const toggle = screen.getByRole('button', { name: 'Leitura alternativa' })
    fireEvent.click(toggle)
    fireEvent.click(toggle)
    expect(
      within(screen.getByRole('list', { name: 'IPs' }))
        .getAllByRole('button')[0]!
        .getAttribute('aria-current'),
    ).toBe('true')
  })
})

describe('Observatório · fundo único e movimento ambiente', () => {
  const motionButton = () =>
    screen.getByRole('button', { name: /^Movimento do fundo/ })

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia')
  })

  it('não há seletor de fundo nem leitura de ?fundo= (composição única)', () => {
    window.history.replaceState(null, '', '/?fundo=estelar')
    show()
    expect(document.querySelector('[data-slot="backdrop-selector"]')).toBeNull()
    expect(screen.queryByText(/Fundo \(revisão temporária\)/)).toBeNull()
    expect(canvas()).not.toHaveProperty('backdrop')
    expect(window.location.search).toBe('?fundo=estelar')
  })

  it('o botão de movimento começa ligado e alterna com aria-pressed e nome acessível', () => {
    show()
    const button = motionButton()
    expect(button.getAttribute('aria-label')).toBe('Movimento do fundo: ligado')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button).toBeEnabled()
    expect(canvas().ambientMotion).toBe(true)
    fireEvent.click(button)
    expect(motionButton().getAttribute('aria-label')).toBe(
      'Movimento do fundo: desligado',
    )
    expect(motionButton().getAttribute('aria-pressed')).toBe('false')
    expect(canvas().ambientMotion).toBe(false)
    fireEvent.click(motionButton())
    expect(canvas().ambientMotion).toBe(true)
    // Estado só em memória: nada é gravado.
    expect(window.localStorage.getItem('nightwatch-motion')).toBeNull()
  })

  it('o botão de movimento fica por último, com alvo de 32 px e balão no foco', () => {
    show()
    const toolbar = screen.getByRole('group', { name: 'Controles do grafo' })
    const buttons = within(toolbar).getAllByRole('button')
    expect(buttons.at(-1)).toBe(motionButton())
    expect(buttons.at(-1)!.className).toContain('size-8')
    expect(buttons.at(-1)!.className).toContain('pointer-coarse:size-11')
    fireEvent.focus(motionButton())
    const tip = document.querySelector('[data-slot="canvas-toolbar-tip"]')!
    expect(tip.textContent).toBe('Movimento do fundo: ligado')
    expect(tip.getAttribute('aria-hidden')).toBe('true')
  })

  it('com movimento reduzido pelo sistema, o botão fica desligado e indica o motivo', () => {
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as never
    show()
    const button = motionButton()
    expect(button).toBeDisabled()
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.getAttribute('aria-label')).toBe(
      'Movimento do fundo: desligado (movimento reduzido pelo sistema)',
    )
  })

  it('o botão de movimento não depende de o canvas estar pronto', () => {
    stub.status = 'loading'
    show()
    expect(motionButton()).toBeEnabled()
  })
})
