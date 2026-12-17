import { readFileSync } from 'node:fs'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NavTooltip } from '@/components/ui/nav-tooltip'
import { NAV_GROUPS, VIEWS } from '@/layouts/views'
import { SidebarNav } from '@/layouts/sidebar-nav'

const content = () =>
  document.querySelector<HTMLElement>('[data-slot="nav-tooltip-content"]')

function renderCollapsed() {
  return render(
    <SidebarNav
      variant="rail"
      collapsed
      activeView="panel"
      onSelect={() => {}}
      alertCount={3}
      validationStatus="diverged"
    />,
  )
}

describe('NavTooltip · BUG-001 (rolagem horizontal na sidebar recolhida)', () => {
  it('renderiza o balão por portal em document.body, fora da <nav> rolável', () => {
    renderCollapsed()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const item = within(nav).getAllByRole('button')[0]!
    fireEvent.mouseEnter(item.parentElement!)

    const tip = content()!
    expect(tip).toBeInTheDocument()
    expect(nav.contains(tip)).toBe(false)
    expect(tip.parentElement).toBe(document.body)
    expect(tip.className).toMatch(/\bfixed\b/)
    expect(tip.className).not.toMatch(/\babsolute\b/)
  })

  it('posiciona o balão ao lado do item (borda direita) e acompanha o resize', () => {
    render(
      <NavTooltip label="Eventos">
        <button type="button">x</button>
      </NavTooltip>,
    )
    const anchor = document.querySelector<HTMLElement>(
      '[data-slot="nav-tooltip"]',
    )!
    let right = 64
    anchor.getBoundingClientRect = () =>
      ({
        left: 12,
        right,
        top: 100,
        bottom: 140,
        width: 40,
        height: 40,
      }) as DOMRect
    fireEvent.focus(screen.getByRole('button'))
    expect(content()).toHaveStyle({ left: '64px', top: '120px' })

    right = 80
    fireEvent(window, new Event('resize'))
    expect(content()).toHaveStyle({ left: '80px' })
  })

  it('funciona em hover e em foco por teclado para todos os itens recolhidos', () => {
    renderCollapsed()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const ids = NAV_GROUPS.flatMap((g) => g.views)
    const buttons = within(nav).getAllByRole('button')
    expect(buttons).toHaveLength(ids.length)

    ids.forEach((id, i) => {
      const btn = buttons[i]!
      const wrapper = btn.parentElement!
      fireEvent.mouseEnter(wrapper)
      expect(content()).toHaveTextContent(VIEWS[id].title)
      expect(nav.contains(content())).toBe(false)
      fireEvent.mouseLeave(wrapper)
      expect(content()).toBeNull()

      fireEvent.focus(btn)
      expect(content()).toHaveTextContent(VIEWS[id].title)
      fireEvent.blur(btn)
      expect(content()).toBeNull()
    })
  })

  it('fecha com Esc e não deixa balão órfão ao desmontar', () => {
    const { unmount } = renderCollapsed()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const item = within(nav).getAllByRole('button')[0]!
    fireEvent.focus(item)
    fireEvent.keyDown(item, { key: 'Escape' })
    expect(content()).toBeNull()
    fireEvent.blur(item)
    fireEvent.focus(item)
    expect(content()).not.toBeNull()
    unmount()
    expect(content()).toBeNull()
  })

  it('mantém a rolagem vertical da <nav> e não mascara o overflow horizontal', () => {
    renderCollapsed()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(nav.className).toMatch(/overflow-y-auto/)
    expect(nav.className).not.toMatch(/overflow-x-hidden|overflow-hidden/)
    const css = readFileSync('src/styles/index.css', 'utf8')
    expect(css).not.toMatch(/overflow-x\s*:\s*hidden/)
  })

  it('a sidebar expandida e o drawer não usam tooltip', () => {
    const { rerender } = render(
      <SidebarNav
        variant="rail"
        collapsed={false}
        activeView="panel"
        onSelect={() => {}}
      />,
    )
    fireEvent.focus(screen.getAllByRole('button')[0]!)
    expect(content()).toBeNull()
    rerender(
      <SidebarNav
        variant="drawer"
        collapsed
        activeView="panel"
        onSelect={() => {}}
      />,
    )
    fireEvent.focus(screen.getAllByRole('button')[0]!)
    expect(content()).toBeNull()
  })
})
