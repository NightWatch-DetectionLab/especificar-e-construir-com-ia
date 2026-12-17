import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TechValue } from '@/components/ui/tech-value'

const IPV6 = '2001:db8:85a3::8a2e:370:7334'
const LONG = 'a'.repeat(40)

function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: undefined,
    configurable: true,
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('TechValue', () => {
  it('na tabela mostra valor curto inteiro, em mono, sem botão', () => {
    render(<TechValue value="192.0.2.45" kind="ip" context="table" />)

    expect(screen.getByText('192.0.2.45')).toHaveClass('type-code')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('na tabela mantém inteiro o valor de até 32 caracteres', () => {
    const exact = 'b'.repeat(32)
    render(<TechValue value={exact} kind="param" context="table" />)

    expect(screen.getByText(exact)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('na tabela trunca acima de 32 caracteres no meio e preserva o valor completo para leitores de tela', () => {
    render(<TechValue value={LONG} kind="event-id" context="table" />)

    const visible = screen.getByText(`${'a'.repeat(16)}…${'a'.repeat(12)}`)
    expect(visible).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByText(LONG)).toHaveClass('sr-only')
    expect(
      screen.getByRole('button', { name: `Copiar ID do evento ${LONG}` }),
    ).toBeInTheDocument()
  })

  it('no detalhe mostra o valor inteiro, o sufixo e o botão de copiar por padrão', () => {
    render(
      <TechValue
        value="2026-12-15T10:00:00Z"
        kind="timestamp"
        context="detail"
        suffix="UTC"
      />,
    )

    expect(screen.getByText('2026-12-15T10:00:00Z')).toHaveClass(
      '[overflow-wrap:anywhere]',
    )
    expect(screen.getByText('UTC')).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Copiar horário 2026-12-15T10:00:00Z',
      }),
    ).toBeInTheDocument()
  })

  it('copyable={false} oculta o botão no detalhe', () => {
    render(
      <TechValue
        value="E01"
        kind="event-id"
        context="detail"
        copyable={false}
      />,
    )

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('mostra o valor completo no tooltip ao focar e fecha com Esc', () => {
    render(<TechValue value={IPV6 + IPV6} kind="ip" context="table" />)

    const button = screen.getByRole('button', { name: /^Copiar IP/ })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    fireEvent.focus(button)
    expect(screen.getByRole('tooltip')).toHaveTextContent(IPV6 + IPV6)

    fireEvent.keyDown(button, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    fireEvent.blur(button)
    fireEvent.mouseEnter(button.parentElement as HTMLElement)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
  })

  it('copia o valor completo e anuncia o resultado', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    mockClipboard(writeText)
    render(<TechValue value={IPV6 + IPV6} kind="ip" context="table" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Copiar IP/ }))
    })

    expect(writeText).toHaveBeenCalledWith(IPV6 + IPV6)
    expect(screen.getByRole('status')).toHaveTextContent('Valor copiado')
  })

  it('anuncia a falha e mantém o valor visível e selecionável', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('negado')))
    render(<TechValue value={LONG} kind="param" context="table" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Copiar parâmetro/ }))
    })

    expect(screen.getByRole('status')).toHaveTextContent(
      'Não foi possível copiar',
    )
    expect(screen.getByRole('tooltip')).toHaveTextContent(LONG)
  })

  it('falha também sem a Clipboard API disponível', async () => {
    render(<TechValue value="usuario1" kind="username" context="detail" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Copiar conta/ }))
    })

    expect(screen.getByRole('status')).toHaveTextContent(
      'Não foi possível copiar',
    )
  })

  it('limpa o anúncio depois do intervalo de feedback', async () => {
    vi.useFakeTimers()
    mockClipboard(vi.fn().mockResolvedValue(undefined))
    render(<TechValue value="usuario1" kind="username" context="detail" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Copiar conta/ }))
    })
    expect(screen.getByRole('status')).toHaveTextContent('Valor copiado')

    await act(async () => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})

describe('TechValue · rótulo acessível contextual', () => {
  it('usa o rótulo contextual no botão e no anúncio, sem alterar o padrão', () => {
    const { rerender } = render(
      <TechValue
        value="abc-123"
        kind="param"
        context="detail"
        accessibleLabel="ID da requisição"
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Copiar ID da requisição abc-123' }),
    ).toBeInTheDocument()
    rerender(<TechValue value="abc-123" kind="param" context="detail" />)
    expect(
      screen.getByRole('button', { name: 'Copiar parâmetro abc-123' }),
    ).toBeInTheDocument()
  })
})
