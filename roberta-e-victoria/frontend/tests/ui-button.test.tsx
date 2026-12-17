import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/button'

describe('Button', () => {
  it('usa type="button" por padrão e expõe o nome acessível do rótulo', () => {
    render(<Button icon={<svg data-testid="icon" />}>Importar</Button>)

    const button = screen.getByRole('button', { name: 'Importar' })
    expect(button).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('aplica as variantes e os tamanhos dos tokens semânticos', () => {
    render(
      <>
        <Button variant="primary" size="lg">
          Principal
        </Button>
        <Button variant="secondary" size="sm">
          Secundário
        </Button>
        <Button variant="ghost">Fantasma</Button>
        <Button variant="danger-outline">Cancelar</Button>
      </>,
    )

    const primary = screen.getByRole('button', { name: 'Principal' })
    expect(primary).toHaveClass('bg-primary', 'text-primary-foreground', 'h-10')
    expect(primary.className).toContain('hover:bg-accent-hover')
    expect(screen.getByRole('button', { name: 'Secundário' })).toHaveClass(
      'bg-surface',
      'border-border-strong',
      'h-8',
    )
    expect(screen.getByRole('button', { name: 'Fantasma' })).toHaveClass(
      'bg-transparent',
    )
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveClass(
      'border-err',
      'text-err',
    )
    expect(
      screen.getByRole('button', { name: 'Principal' }).className,
    ).not.toMatch(/#[0-9a-f]{3,8}|var\(--accent\)/i)
  })

  it('não dispara onClick quando desabilitado', () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Executar
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Executar' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('carregando: troca o rótulo, marca aria-busy e bloqueia a ação sem perder o foco', () => {
    const onClick = vi.fn()
    render(
      <Button loading loadingLabel="Analisando…" onClick={onClick}>
        Executar análise
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Analisando…' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toBeDisabled()
    button.focus()
    expect(button).toHaveFocus()
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', { name: 'Executar análise' }),
    ).not.toBeInTheDocument()
  })

  it('sem carregar, mantém o rótulo normal e permite o clique', () => {
    const onClick = vi.fn()
    render(
      <Button loadingLabel="Analisando…" onClick={onClick}>
        Executar análise
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Executar análise' })
    expect(button).not.toHaveAttribute('aria-busy')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })
})
