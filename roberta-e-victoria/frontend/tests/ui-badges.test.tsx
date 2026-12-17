import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EventStatusBadge } from '@/components/ui/event-status-badge'
import { RuleBadge } from '@/components/ui/rule-badge'

describe('RuleBadge', () => {
  it.each([
    ['AUTH-001', 'Possível força bruta'],
    ['AUTH-002', 'Sucesso após falhas'],
    ['AUTH-003', 'Login fora do horário'],
  ] as const)('mostra o ID exato e o rótulo de %s', (ruleId, name) => {
    const { container } = render(<RuleBadge ruleId={ruleId} showName />)

    expect(screen.getByText(ruleId)).toBeInTheDocument()
    expect(container.firstElementChild).toHaveTextContent(`${ruleId} · ${name}`)
  })

  it('sem showName exibe só o ID e continua neutro e não focável', () => {
    const { container } = render(<RuleBadge ruleId="AUTH-003" />)
    const badge = container.firstElementChild as HTMLElement

    expect(badge).toHaveTextContent(/^AUTH-003$/)
    expect(badge).toHaveClass('bg-inset', 'border-border', 'text-fg')
    expect(badge).not.toHaveAttribute('tabindex')
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('usa o mesmo visual neutro nas três regras', () => {
    const { container } = render(
      <>
        <RuleBadge ruleId="AUTH-001" />
        <RuleBadge ruleId="AUTH-002" />
        <RuleBadge ruleId="AUTH-003" />
      </>,
    )
    const classes = Array.from(container.children).map((el) => el.className)

    expect(new Set(classes).size).toBe(1)
    expect(classes[0]).not.toMatch(/sev-|text-(ok|err|warn)/)
  })
})

describe('EventStatusBadge', () => {
  it('sucesso: texto e ícone com tokens ok', () => {
    const { container } = render(<EventStatusBadge status="success" />)
    const badge = container.firstElementChild as HTMLElement

    expect(screen.getByText('Sucesso')).toBeVisible()
    expect(badge).toHaveClass('bg-ok-bg', 'text-ok')
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('falha: texto e ícone com tokens err', () => {
    const { container } = render(<EventStatusBadge status="failure" />)
    const badge = container.firstElementChild as HTMLElement

    expect(screen.getByText('Falha')).toBeVisible()
    expect(badge).toHaveClass('bg-err-bg', 'text-err')
    expect(badge.querySelector('svg')).toBeInTheDocument()
  })
})
