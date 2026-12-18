import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AppShell, type AppShellProps } from '@/layouts/app-shell'
import type { ViewId } from '@/layouts/views'
import { mockViewport, registerShellCleanup } from './shell-helpers'

registerShellCleanup()

const BASE: Omit<AppShellProps, 'activeView' | 'onViewChange' | 'children'> = {
  runHeader: {
    runState: 'idle',
    draftChanged: false,
    canRun: false,
    onRun: () => undefined,
    onCancel: () => undefined,
  },
  apiStatus: { status: 'online', version: '0.1.0', onRetry: () => undefined },
}

function Harness(
  props: Partial<Pick<AppShellProps, 'alertCount' | 'validationStatus'>>,
) {
  const [view, setView] = useState<ViewId>('panel')
  const [draft, setDraft] = useState('')
  return (
    <AppShell {...BASE} {...props} activeView={view} onViewChange={setView}>
      <label>
        Rascunho fictício
        <input value={draft} onChange={(e) => setDraft(e.target.value)} />
      </label>
    </AppShell>
  )
}

const nav = () =>
  screen.getByRole('navigation', { name: 'Navegação principal' })

describe('AppShell · estrutura e navegação', () => {
  it('expõe landmarks, skip link e o <h1> da visão', () => {
    render(<Harness />)

    expect(screen.getAllByRole('banner')).toHaveLength(1)
    expect(nav()).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'conteudo')
    expect(main).toHaveAttribute('tabindex', '-1')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Painel' }),
    ).toBeInTheDocument()

    const skip = screen.getByRole('link', { name: 'Pular para o conteúdo' })
    expect(document.body.querySelector('a, button, input')).toBe(skip)
    fireEvent.click(skip)
    expect(main).toHaveFocus()
  })

  it('tem três grupos e seis itens, sem perfil, configurações ou "em breve"', () => {
    render(<Harness />)

    const groups = within(nav()).getAllByRole('group')
    expect(groups.map((g) => g.getAttribute('aria-labelledby'))).toHaveLength(3)
    expect(within(nav()).getByText('Análise')).toBeInTheDocument()
    expect(within(nav()).getByText('Investigação')).toBeInTheDocument()
    expect(within(nav()).getByText('Laboratório')).toBeInTheDocument()
    expect(within(nav()).getAllByRole('button')).toHaveLength(6)
    expect(
      within(nav()).getByRole('button', { name: 'Observatório' }),
    ).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/perfil|configura|em breve/i)
  })

  it('marca o item ativo com aria-current e a estrela oficial, e troca com foco no <h1>', () => {
    render(<Harness />)

    const panel = within(nav()).getByRole('button', { name: 'Painel' })
    expect(panel).toHaveAttribute('aria-current', 'page')
    expect(
      within(nav()).getAllByRole('button', { current: 'page' }),
    ).toHaveLength(1)
    expect(nav().querySelectorAll('[data-slot="star-marker"]')).toHaveLength(1)

    fireEvent.click(within(nav()).getByRole('button', { name: 'Eventos' }))

    const title = screen.getByRole('heading', { level: 1, name: 'Eventos' })
    expect(title).toHaveFocus()
    expect(panel).not.toHaveAttribute('aria-current')
    expect(
      within(nav()).getByRole('button', { name: 'Eventos' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('não move o foco na primeira carga e preserva o estado ao trocar de visão', () => {
    render(<Harness />)
    expect(document.body).toHaveFocus()

    fireEvent.change(screen.getByLabelText('Rascunho fictício'), {
      target: { value: 'em edição' },
    })
    fireEvent.click(within(nav()).getByRole('button', { name: 'Eventos' }))
    // O conteúdo da visão troca por fade, mas o estado acima do shell persiste.
    expect(screen.getByLabelText('Rascunho fictício')).toHaveValue('em edição')
  })

  it('mostra contador e status de validação com texto acessível', () => {
    render(<Harness alertCount={3} validationStatus="diverged" />)

    expect(
      within(nav()).getByRole('button', {
        name: 'Alertas, 3 alertas',
      }),
    ).toBeInTheDocument()
    expect(
      within(nav()).getByRole('button', {
        name: /Painel.*cenário divergente/,
      }),
    ).toBeInTheDocument()
  })

  it('mostra o contador zero como valor válido', () => {
    render(<Harness alertCount={0} />)
    expect(
      within(nav()).getByRole('button', {
        name: 'Alertas, 0 alertas',
      }),
    ).toBeInTheDocument()
  })
})

describe('AppShell · cabeçalho global', () => {
  it('é o único banner, fica fora da sidebar e tem a marca com nome único', () => {
    render(<Harness />)

    const banner = screen.getByRole('banner')
    const sidebar = document.querySelector('[data-slot="sidebar"]')!
    expect(sidebar.contains(banner)).toBe(false)
    expect(banner.contains(sidebar)).toBe(false)
    // A marca é a única identificação: um único nome acessível "NightWatch".
    expect(screen.getAllByRole('img', { name: 'NightWatch' })).toHaveLength(1)
    expect(within(banner).getByRole('img', { name: 'NightWatch' })).toBe(
      banner.querySelector('[data-slot="brand-mark"]'),
    )
    expect(screen.queryByAltText('NightWatch')).toBeNull()
    expect(
      banner.querySelectorAll('[data-slot="brand-mark"] img[alt=""]'),
    ).toHaveLength(4)
    // Sem elementos fictícios.
    expect(banner).not.toHaveTextContent(/perfil|notifica/i)
  })

  it('reúne API e tema no cabeçalho, não na sidebar', () => {
    render(<Harness />)
    const banner = screen.getByRole('banner')
    const sidebar = document.querySelector<HTMLElement>(
      '[data-slot="sidebar"]',
    )!

    expect(within(banner).getByRole('status')).toHaveTextContent(
      'API conectada · v0.1.0',
    )
    expect(
      within(banner).getByRole('radiogroup', { name: 'Tema' }),
    ).toBeInTheDocument()
    expect(within(sidebar).queryByRole('radiogroup')).toBeNull()
    expect(within(sidebar).queryByRole('status')).toBeNull()
    expect(within(sidebar).queryByText(/API/)).toBeNull()
  })

  it('a sidebar só tem navegação: sem marca nem botão de recolher', () => {
    render(<Harness />)
    const sidebar = document.querySelector<HTMLElement>(
      '[data-slot="sidebar"]',
    )!

    expect(sidebar.querySelector('[data-slot="brand-mark"]')).toBeNull()
    expect(sidebar.querySelector('img[alt="NightWatch"]')).toBeNull()
    expect(
      within(sidebar).queryByRole('button', { name: /navegação/i }),
    ).toBeNull()
    expect(within(sidebar).getAllByRole('button')).toHaveLength(6)
    expect(sidebar.children.length).toBeGreaterThanOrEqual(1)
    expect(sidebar.querySelector('nav')).toBe(nav())
  })
})

describe('AppShell · recolher e expandir', () => {
  it('alterna entre expandida e recolhida preservando os nomes acessíveis e a marca', () => {
    render(<Harness />)
    const sidebar = () => document.querySelector('[data-slot="sidebar"]')!
    const banner = screen.getByRole('banner')
    expect(sidebar()).not.toHaveAttribute('data-collapsed')

    const collapse = within(banner).getByRole('button', {
      name: 'Recolher navegação',
    })
    expect(collapse).toHaveAttribute('aria-expanded', 'true')
    expect(collapse).toHaveAttribute('aria-controls', 'app-sidebar')
    expect(sidebar()).toHaveAttribute('id', 'app-sidebar')
    expect(sidebar().contains(collapse)).toBe(false)
    fireEvent.click(collapse)

    expect(sidebar()).toHaveAttribute('data-collapsed')
    const expand = within(banner).getByRole('button', {
      name: 'Expandir navegação',
    })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(
      within(nav()).getByRole('button', { name: 'Alertas' }),
    ).toBeInTheDocument()
    // A marca continua no cabeçalho com a sidebar recolhida, uma única vez.
    expect(screen.getAllByRole('img', { name: 'NightWatch' })).toHaveLength(1)

    fireEvent.click(expand)
    expect(sidebar()).not.toHaveAttribute('data-collapsed')
    expect(
      within(banner).getByRole('button', { name: 'Recolher navegação' }),
    ).toBeInTheDocument()
  })

  it('mostra o tooltip do item recolhido no foco e fecha com Esc', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Recolher navegação' }))
    const item = within(nav()).getByRole('button', { name: 'Eventos' })

    expect(
      screen.queryByText('Eventos', { selector: '[aria-hidden]' }),
    ).toBeNull()
    fireEvent.focus(item)
    expect(
      screen.getByText('Eventos', {
        selector: '[data-slot="nav-tooltip-content"] span',
      }),
    ).toBeInTheDocument()
    fireEvent.keyDown(item, { key: 'Escape' })
    expect(
      document.querySelector('[data-slot="nav-tooltip-content"]'),
    ).toBeNull()
  })

  it('começa recolhida entre 768 e 1279 px', () => {
    mockViewport(1024)
    render(<Harness />)
    expect(document.querySelector('[data-slot="sidebar"]')).toHaveAttribute(
      'data-collapsed',
    )
  })
})

describe('AppShell · Horizonte Orbital (grafismo da sidebar)', () => {
  const universe = () =>
    document.querySelector<HTMLElement>('[data-slot="nav-universe"]')

  it('é decorativo: aria-hidden, sem foco, sem imagem e fora da navegação', () => {
    render(<Harness />)
    const block = universe()!
    expect(block).toHaveAttribute('aria-hidden', 'true')
    expect(block).not.toHaveAttribute('data-collapsed')
    expect(block.querySelectorAll('svg')).toHaveLength(1)
    expect(block.querySelectorAll('img, a, button, [tabindex]')).toHaveLength(0)
    expect(block.querySelector('svg')).toHaveAttribute('focusable', 'false')
    expect(block.querySelectorAll('[role], title, desc')).toHaveLength(0)
    expect(nav().contains(block)).toBe(false)
    expect(block.className).toMatch(/pointer-events-none/)
    expect(block.className).toMatch(/select-none/)
    expect(screen.queryByRole('img', { name: /órbita/i })).toBeNull()
  })

  it('existe também recolhida (mesmo nó, outro enquadramento) e não no drawer', () => {
    const { unmount } = render(<Harness />)
    const before = universe()!
    const bodies = [...before.querySelectorAll('.orbital-body')]
    fireEvent.click(screen.getByRole('button', { name: 'Recolher navegação' }))
    const after = universe()!
    expect(after).toBe(before)
    expect(after).toHaveAttribute('data-collapsed', 'true')
    expect([...after.querySelectorAll('.orbital-body')]).toEqual(bodies)
    expect(after).toHaveAttribute('aria-hidden', 'true')
    expect(after.querySelectorAll('img, a, button, [tabindex]')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Expandir navegação' }))
    expect(universe()).toBe(before)
    expect(universe()).not.toHaveAttribute('data-collapsed')
    unmount()

    mockViewport(375)
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegação' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(universe()).toBeNull()
  })
})

describe('AppShell · drawer móvel (< 768 px)', () => {
  const header = () => screen.getByRole('banner')
  const toggle = (name: string) =>
    within(header()).getByRole('button', { name })

  it('mantém o cabeçalho, não renderiza a sidebar fixa e abre o drawer com foco dentro', () => {
    mockViewport(375)
    render(<Harness />)
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(header()).toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: 'NightWatch' })).toHaveLength(1)

    const opener = toggle('Abrir navegação')
    expect(opener).toHaveAttribute('aria-expanded', 'false')
    expect(opener).toHaveAttribute('aria-controls', 'app-drawer')
    fireEvent.click(opener)

    const dialog = screen.getByRole('dialog', { name: 'Menu de navegação' })
    expect(dialog).toHaveAttribute('id', 'app-drawer')
    // Não modal: o cabeçalho (com o ✕) fica fora do diálogo e operável.
    expect(dialog).not.toHaveAttribute('aria-modal', 'true')
    expect(header().contains(dialog)).toBe(false)
    expect(within(dialog).getByRole('navigation')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Painel' })).toHaveFocus()
    expect(
      within(dialog).queryByRole('button', { name: /navegação/i }),
    ).toBeNull()
  })

  it('o drawer abre abaixo do cabeçalho, com o scrim também abaixo', () => {
    mockViewport(375)
    render(<Harness />)
    fireEvent.click(toggle('Abrir navegação'))

    const wrapper = document.querySelector<HTMLElement>(
      '[data-slot="nav-drawer"]',
    )!
    expect(wrapper.className).toContain('top-(--app-header-h)')
    expect(wrapper.contains(header())).toBe(false)
    expect(
      wrapper.querySelector('[data-slot="nav-drawer-scrim"]'),
    ).not.toBeNull()
    expect(screen.getByRole('dialog').className).toMatch(
      /w-\(--sidebar-w\).*max-w-\[85vw\]/,
    )
  })

  it('o hambúrguer vira ✕ e o próprio botão do cabeçalho fecha o drawer', async () => {
    mockViewport(375)
    render(<Harness />)
    const menuIcon = toggle('Abrir navegação').querySelector('svg')!
    expect(menuIcon).toHaveClass('lucide-menu')

    fireEvent.click(toggle('Abrir navegação'))
    const closer = toggle('Fechar navegação')
    expect(closer).toHaveAttribute('aria-expanded', 'true')
    expect(closer.querySelector('svg')).toHaveClass('lucide-x')

    fireEvent.click(closer)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(toggle('Abrir navegação')).toHaveFocus()
    expect(toggle('Abrir navegação')).toHaveAttribute('aria-expanded', 'false')
  })

  it('fecha com Esc e devolve o foco ao botão que abriu', async () => {
    mockViewport(375)
    render(<Harness />)
    const opener = toggle('Abrir navegação')
    fireEvent.click(opener)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(opener).toHaveFocus()
  })

  it('fecha ao tocar no fundo', async () => {
    mockViewport(375)
    render(<Harness />)
    const opener = toggle('Abrir navegação')
    fireEvent.click(opener)

    fireEvent.click(document.querySelector('[data-slot="nav-drawer-scrim"]')!)

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(opener).toHaveFocus()
  })

  it('fecha ao escolher um item e leva o foco ao <h1> da nova visão', async () => {
    mockViewport(375)
    render(<Harness />)
    fireEvent.click(toggle('Abrir navegação'))
    const dialog = screen.getByRole('dialog')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eventos' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(
      screen.getByRole('heading', { level: 1, name: 'Eventos' }),
    ).toHaveFocus()
  })

  it('devolve o foco ao botão quando o item escolhido já é o ativo', async () => {
    mockViewport(375)
    render(<Harness />)
    const opener = toggle('Abrir navegação')
    fireEvent.click(opener)

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Painel',
      }),
    )

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(opener).toHaveFocus()
  })

  it('torna o conteúdo inerte e deixa o cabeçalho operável com o drawer aberto', () => {
    mockViewport(375)
    render(<Harness />)
    fireEvent.click(toggle('Abrir navegação'))

    expect(screen.getByRole('main').closest('[inert]')).not.toBeNull()
    expect(
      screen
        .getByRole('link', { name: 'Pular para o conteúdo' })
        .closest('[inert]'),
    ).not.toBeNull()
    expect(header().closest('[inert]')).toBeNull()
    expect(screen.getByRole('dialog').closest('[inert]')).toBeNull()
  })

  it('usa API e tema compactos no cabeçalho móvel', () => {
    mockViewport(375)
    render(<Harness />)

    expect(
      within(header()).getByRole('button', { name: /^Status da API/ }),
    ).toBeInTheDocument()
    expect(within(header()).queryByRole('radiogroup')).toBeNull()
    expect(
      within(header()).getByRole('button', { name: 'Usar tema escuro' }),
    ).toBeInTheDocument()
  })
})

describe('AppShell · conteúdo e cabeçalho de execução', () => {
  it('o RunHeader fica no <main>, não é um segundo banner e mantém Executar', () => {
    mockViewport(375)
    render(<Harness />)
    const main = screen.getByRole('main')
    const run = main.querySelector('[data-slot="run-header"]')!

    expect(run).not.toBeNull()
    expect(run.tagName).not.toBe('HEADER')
    expect(run.className).toContain('top-(--app-header-h)')
    expect(run.className).toContain('min-h-(--header-h)')
    expect(run.className).toContain('flex-wrap')
    expect(
      within(run as HTMLElement).getByRole('button', {
        name: 'Executar análise',
      }),
    ).toBeInTheDocument()
    expect(
      within(run as HTMLElement).getByRole('heading', { level: 1 }),
    ).toBeInTheDocument()
  })
})

describe('AppShell · tema', () => {
  it('troca o tema pelo ThemeToggle do cabeçalho e grava só light/dark', () => {
    render(<Harness />)
    const dark = within(screen.getByRole('banner')).getByRole('radio', {
      name: 'Escuro',
    })

    fireEvent.click(dark)

    expect(document.documentElement).toHaveClass('dark')
    expect(window.localStorage.getItem('nightwatch-theme')).toBe('dark')
    expect(window.localStorage).toHaveLength(1)
    expect(dark).toHaveAttribute('aria-checked', 'true')
  })

  it('usa o botão único "Usar tema escuro" quando o cabeçalho é compacto', () => {
    mockViewport(375)
    render(<Harness />)

    fireEvent.click(screen.getByRole('button', { name: 'Usar tema escuro' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(
      screen.getByRole('button', { name: 'Usar tema claro' }),
    ).toBeInTheDocument()
  })

  it('amplia o texto: abaixo de 48 rem o cabeçalho vira compacto mesmo com sidebar fixa', () => {
    // 700 px = 43,75 rem: a sidebar fixa não existe (< 768), então simule 800 px
    // com fonte padrão ampliada: 48 rem passa a ser > 800 px.
    mockViewport(800)
    window.matchMedia = vi.fn((query: string) => ({
      matches: query.includes('48rem') ? false : query.includes('768px'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia
    render(<Harness />)

    expect(document.querySelector('[data-slot="sidebar"]')).not.toBeNull()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(
      screen.getByRole('button', { name: /^Status da API/ }),
    ).toBeInTheDocument()
  })
})

describe('AppShell · mocks de viewport não vazam', () => {
  it('volta ao desktop sem matchMedia', () => {
    expect(vi.isMockFunction(window.matchMedia)).toBe(false)
  })
})

describe('AppShell · drawer e mudança de largura', () => {
  it('sair do móvel fecha o drawer e voltar a ele não o reabre sozinho', async () => {
    mockViewport(500)
    const { rerender } = render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegação' }))
    expect(
      screen.getByRole('dialog', { name: 'Menu de navegação' }),
    ).toBeInTheDocument()

    mockViewport(800)
    rerender(<Harness />)
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    mockViewport(500)
    rerender(<Harness />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Abrir navegação' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })
})
