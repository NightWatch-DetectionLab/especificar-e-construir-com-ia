import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatePanel } from '@/components/ui/state-panel'
import type { ErrorDetail } from '@/types/api'

describe('StatePanel', () => {
  it.each([
    'import-error',
    'validation-error',
    'communication-error',
    'unexpected-error',
  ] as const)('%s usa role="alert"', (variant) => {
    render(<StatePanel variant={variant} title="Falhou" />)

    expect(screen.getByRole('alert', { name: 'Falhou' })).toBeInTheDocument()
  })

  it.each(['empty', 'no-alerts', 'cancelled'] as const)(
    '%s usa role="status"',
    (variant) => {
      render(<StatePanel variant={variant} title="Informação" />)

      expect(
        screen.getByRole('status', { name: 'Informação' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    },
  )

  it('título é h2 por padrão e aceita h3; descrição e ações são exibidas', () => {
    const { rerender } = render(
      <StatePanel
        variant="empty"
        title="Nenhuma análise executada"
        description="Carregue um lote."
        actions={<button type="button">Escolher amostra</button>}
      />,
    )

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Nenhuma análise executada',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Carregue um lote.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Escolher amostra' }),
    ).toBeInTheDocument()

    rerender(
      <StatePanel
        variant="empty"
        headingLevel={3}
        title="Nenhuma análise executada"
      />,
    )
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'Nenhuma análise executada',
      }),
    ).toBeInTheDocument()
  })

  it('lista os details no formato do contrato, com identificadores em mono', () => {
    const details: ErrorDetail[] = [
      {
        index: 2,
        event_id: 'E03',
        field: 'source_ip',
        message: 'IP inválido.',
      },
      { index: 4, event_id: null, field: 'username', message: 'Obrigatório.' },
      {
        index: null,
        event_id: null,
        field: 'rules.auth_001.min_failures',
        message: 'Deve ser maior que zero.',
      },
      { index: null, event_id: null, field: null, message: 'Corpo inválido.' },
    ]
    render(
      <StatePanel
        variant="validation-error"
        title="Lote recusado"
        details={details}
      />,
    )

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent(
      'Posição 3 · E03 · source_ip: IP inválido.',
    )
    expect(within(items[0]).getByText('E03')).toHaveClass('type-code')
    expect(within(items[0]).getByText('source_ip')).toHaveClass('type-code')
    expect(items[1]).toHaveTextContent(
      'Posição 5 · sem ID · username: Obrigatório.',
    )
    expect(items[2]).toHaveTextContent(
      'rules.auth_001.min_failures: Deve ser maior que zero.',
    )
    expect(items[3]).toHaveTextContent('Corpo da requisição: Corpo inválido.')
  })

  it('exibe o ID da requisição com botão de copiar', () => {
    render(
      <StatePanel
        variant="unexpected-error"
        title="Erro inesperado"
        requestId="req-0d6f2a1b"
      />,
    )

    expect(screen.getByText('ID da requisição')).toBeInTheDocument()
    expect(screen.getByText('req-0d6f2a1b')).toHaveClass('type-code')
    expect(
      screen.getByRole('button', { name: 'Copiar parâmetro req-0d6f2a1b' }),
    ).toBeInTheDocument()
  })

  it('não renderiza lista nem ID quando não há details nem requestId', () => {
    render(<StatePanel variant="no-alerts" title="Sem alertas" details={[]} />)

    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByText('ID da requisição')).not.toBeInTheDocument()
  })
})
