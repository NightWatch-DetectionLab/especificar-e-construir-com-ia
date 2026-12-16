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
  const [view, setView] = useState<ViewId>('batch')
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

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(nav()).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'conteudo')
    expect(main).toHaveAttribute('tabindex', '-1')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lote' }),
    ).toBeInTheDocument()

    const skip = screen.getByRole('link', { name: 'Pular para o conteúdo' })
    expect(document.body.querySelector('a, button, input')).toBe(skip)
    fireEvent.click(skip)
    expect(main).toHaveFocus()
  })

  it('tem três grupos e cinco itens, sem perfil, configurações ou "em breve"', () => {
    render(<Harness />)

    const groups = within(nav()).getAllByRole('group')
    expect(groups.map((g) => g.getAttribute('aria-labelledby'))).toHaveLength(3)
    expect(within(nav()).getByText('Análise')).toBeInTheDocument()
    expect(within(nav()).getByText('Investigação')).toBeInTheDocument()
    expect(within(nav()).getByText('Verificação')).toBeInTheDocument()
    expect(within(nav()).getAllByRole('button')).toHaveLength(5)
    expect(document.body).not.toHaveTextContent(/perfil|configura|em breve/i)
  })

  it('marca o item ativo com aria-current e a estrela oficial, e troca com foco no <h1>', () => {
    render(<Harness />)

    const batch = within(nav()).getByRole('button', { name: 'Lote' })
    expect(batch).toHaveAttribute('aria-current', 'page')
    expect(
      within(nav()).getAllByRole('button', { current: 'page' }),
    ).toHaveLength(1)
    expect(nav().querySelectorAll('[data-slot="star-marker"]')).toHaveLength(1)

    fireEvent.click(within(nav()).getByRole('button', { name: 'Resultado' }))

    const title = screen.getByRole('heading', { level: 1, name: 'Resultado' })
    expect(title).toHaveFocus()
    expect(batch).not.toHaveAttribute('aria-current')
    expect(
      within(nav()).getByRole('button', { name: 'Resultado' }),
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
        name: 'Alertas e evidências, 3 alertas',
      }),
    ).toBeInTheDocument()
    expect(
      within(nav()).getByRole('button', {
        name: /Validação de cenário.*Divergente/,
      }),
    ).toBeInTheDocument()
  })

  it('mostra o contador zero como valor válido', () => {
    render(<Harness alertCount={0} />)
    expect(
      within(nav()).getByRole('button', {
        name: 'Alertas e evidências, 0 alertas',
      }),
    ).toBeInTheDocument()
  })
})

describe('AppShell · recolher e expandir', () => {
  it('alterna entre expandida e recolhida preservando os nomes acessíveis', () => {
    render(<Harness />)
    const sidebar = () => document.querySelector('[data-slot="sidebar"]')!
    expect(sidebar()).not.toHaveAttribute('data-collapsed')

    const collapse = screen.getByRole('button', { name: 'Recolher navegação' })
    expect(collapse).toHaveAttribute('aria-expanded', 'true')
    expect(collapse).toHaveAttribute('aria-controls', 'app-sidebar')
    fireEvent.click(collapse)

    expect(sidebar()).toHaveAttribute('data-collapsed')
    const expand = screen.getByRole('button', { name: 'Expandir navegação' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(
      within(nav()).getByRole('button', { name: 'Alertas e evidências' }),
    ).toBeInTheDocument()
    expect(screen.getByAltText('NightWatch')).toHaveAttribute('width', '24')

    fireEvent.click(expand)
    expect(sidebar()).not.toHaveAttribute('data-collapsed')
    expect(screen.getByAltText('NightWatch')).toHaveAttribute('width', '138.2')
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

describe('AppShell · drawer móvel (< 768 px)', () => {
  it('não renderiza a sidebar fixa e abre o drawer com foco dentro', () => {
    mockViewport(375)
    render(<Harness />)
    expect(screen.queryByRole('navigation')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegação' }))

    const dialog = screen.getByRole('dialog', { name: 'Menu de navegação' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByRole('navigation')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Fechar navegação' }),
    ).toHaveFocus()
  })

  it('fecha com Esc e devolve o foco ao botão que abriu', async () => {
    mockViewport(375)
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Abrir navegação' })
    fireEvent.click(opener)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(opener).toHaveFocus()
  })

  it('fecha ao escolher um item e leva o foco ao <h1> da nova visão', async () => {
    mockViewport(375)
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegação' }))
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
    const opener = screen.getByRole('button', { name: 'Abrir navegação' })
    fireEvent.click(opener)

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Lote' }),
    )

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(opener).toHaveFocus()
  })

  it('torna o conteúdo inerte enquanto o drawer está aberto', () => {
    mockViewport(375)
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegação' }))
    expect(screen.getByRole('main').closest('[inert]')).not.toBeNull()
  })
})

describe('AppShell · tema', () => {
  it('troca o tema pelo ThemeToggle da sidebar e grava só light/dark', () => {
    render(<Harness />)
    const dark = within(nav().parentElement!).getByRole('radio', {
      name: 'Escuro',
    })

    fireEvent.click(dark)

    expect(document.documentElement).toHaveClass('dark')
    expect(window.localStorage.getItem('nightwatch-theme')).toBe('dark')
    expect(window.localStorage).toHaveLength(1)
    expect(dark).toHaveAttribute('aria-checked', 'true')
  })

  it('usa o botão único "Usar tema escuro" com a sidebar recolhida', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Recolher navegação' }))

    fireEvent.click(screen.getByRole('button', { name: 'Usar tema escuro' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(
      screen.getByRole('button', { name: 'Usar tema claro' }),
    ).toBeInTheDocument()
  })
})

describe('AppShell · mocks de viewport não vazam', () => {
  it('volta ao desktop sem matchMedia', () => {
    expect(vi.isMockFunction(window.matchMedia)).toBe(false)
  })
})
