import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AlertsView } from '@/features/alerts'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import type { AnalysisResult, AnalysisState } from '@/features/analysis/state'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'
import { failed, idle, ready, running } from './results-helpers'

function Harness({
  state,
  initial = null,
  onShowEvents = () => undefined,
}: {
  state: AnalysisState
  initial?: string | null
  onShowEvents?: (selection: EvidenceSelection) => void
}) {
  const [selected, setSelected] = useState<string | null>(initial)
  return (
    <AlertsView
      state={state}
      selectedAlertId={selected}
      onSelectAlert={setSelected}
      onShowEvents={onShowEvents}
    />
  )
}

function renderResult(result: AnalysisResult, initial: string | null = null) {
  const onShowEvents = vi.fn()
  render(
    <Harness
      state={completedState(result)}
      initial={initial}
      onShowEvents={onShowEvents}
    />,
  )
  return onShowEvents
}

describe('AlertsView estados', () => {
  it('idle e ready não são "sem alertas"', () => {
    const { unmount } = render(<Harness state={idle} />)
    expect(screen.getByText('Nenhuma análise executada')).toBeTruthy()
    unmount()
    render(<Harness state={ready} />)
    expect(screen.getByText('Lote pronto, sem execução')).toBeTruthy()
    expect(screen.queryByText('Nenhum alerta gerado')).toBeNull()
  })

  it('running mostra skeleton com aria-busy', () => {
    const { container } = render(<Harness state={running} />)
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeNull()
    expect(screen.getByText('Analisando…')).toBeTruthy()
  })

  it('rejeitado e falhado exibem o alerta de erro, não "sem alertas"', () => {
    const error = {
      kind: 'unexpected',
      message: 'quebrou',
    } as const
    render(<Harness state={failed(error, 'failed')} />)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByText('Nenhum alerta gerado')).toBeNull()
  })

  it('concluído sem alertas é resultado válido (amostra 05)', () => {
    renderResult(resultFromSample('05'))
    const panel = screen.getByText('Nenhum alerta gerado').closest('section')
    expect(panel?.getAttribute('data-variant')).toBe('no-alerts')
  })

  it('lote vazio é distinto de sem alertas', () => {
    const base = resultFromSample('05')
    const result: AnalysisResult = {
      ...base,
      response: {
        ...base.response,
        summary: { ...base.response.summary, total_events: 0 },
      },
    }
    renderResult(result)
    expect(screen.getByText('Lote vazio')).toBeTruthy()
    expect(screen.queryByText('Nenhum alerta gerado')).toBeNull()
  })

  it('filtros sem resultado oferecem limpar filtros', () => {
    renderResult(resultFromSample('04'))
    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'zzz-nada' },
    })
    expect(
      screen.getByText('Nenhum alerta corresponde aos filtros'),
    ).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Alertas' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(screen.getAllByRole('button', { name: /AUTH-/ })).toHaveLength(3)
  })

  it('filtra por regra e reordena a lista', () => {
    renderResult(resultFromSample('04'))
    fireEvent.change(screen.getByLabelText('Regra'), {
      target: { value: 'AUTH-003' },
    })
    expect(screen.getAllByRole('button', { name: /AUTH-/ })).toHaveLength(1)
    fireEvent.change(screen.getByLabelText('Regra'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Ordenar por'), {
      target: { value: 'start' },
    })
    fireEvent.change(screen.getByLabelText('Direção'), {
      target: { value: 'desc' },
    })
    const rules = within(screen.getByRole('list', { name: 'Alertas' }))
      .getAllByRole('button')
      .map((b) => /AUTH-00\d/.exec(b.textContent ?? '')?.[0])
    expect(rules).toEqual(['AUTH-001', 'AUTH-003', 'AUTH-002'])
  })
})

describe('AlertsView amostras', () => {
  it('amostra 01: AUTH-001 sem conta e evidências resolvidas', () => {
    renderResult(resultFromSample('01'), '1:0')
    const detail = screen.getByRole('article')
    expect(within(detail).getByText('Não se aplica a esta regra')).toBeTruthy()
    expect(within(detail).getAllByText('UTC').length).toBeGreaterThan(0)
    const rows = detail.querySelectorAll('[data-evidence-id]')
    expect([...rows].map((r) => r.getAttribute('data-evidence-id'))).toEqual([
      'E01',
      'E02',
      'E04',
      'E05',
      'E07',
    ])
    expect(
      [...rows].every((r) => r.getAttribute('data-resolved') === 'true'),
    ).toBe(true)
    expect(within(detail).getAllByText('Evidência').length).toBe(5)
    expect(within(detail).queryByText(/Não encontrado/)).toBeNull()
  })

  it('amostra 02: AUTH-002 com conta e contagem', () => {
    renderResult(resultFromSample('02'), '1:0')
    const detail = screen.getByRole('article')
    expect(within(detail).getByText('AUTH-002')).toBeTruthy()
    expect(within(detail).queryByText('Não se aplica a esta regra')).toBeNull()
  })

  it('amostra 03: AUTH-003 com failure_count nulo', () => {
    renderResult(resultFromSample('03'), '1:0')
    const detail = screen.getByRole('article')
    expect(within(detail).getByText('AUTH-003')).toBeTruthy()
    expect(within(detail).getByText('Não se aplica a esta regra')).toBeTruthy()
  })

  it('amostra 04: três alertas na ordem da API', () => {
    renderResult(resultFromSample('04'))
    const buttons = screen.getAllByRole('button', { name: /AUTH-/ })
    expect(buttons).toHaveLength(3)
    expect(screen.getByText('3 de 3 alertas')).toBeTruthy()
    expect(screen.getByText('Nenhum alerta selecionado')).toBeTruthy()
  })

  it('evidência ausente do snapshot e evidência compartilhada', () => {
    const result = withAlerts(resultFromSample('01'), [
      {
        ...resultFromSample('01').response.alerts[0]!,
        evidence_ids: ['E01', 'NOPE'],
      },
      {
        ...resultFromSample('01').response.alerts[0]!,
        evidence_ids: ['E01'],
      },
    ])
    renderResult(result, '1:0')
    const detail = screen.getByRole('article')
    expect(
      within(detail).getByText('Não encontrado no lote enviado'),
    ).toBeTruthy()
    expect(
      within(detail).getByText('Também usado em outro alerta'),
    ).toBeTruthy()
  })
})

describe('AlertsView interação', () => {
  it('seleciona por teclado/clique com aria-current e alterna', () => {
    renderResult(resultFromSample('04'))
    const [first, second] = screen.getAllByRole('button', { name: /AUTH-/ })
    expect(first?.getAttribute('aria-current')).toBeNull()
    second?.focus()
    fireEvent.click(second!)
    expect(
      screen
        .getAllByRole('button', { name: /AUTH-/ })[1]
        ?.getAttribute('aria-current'),
    ).toBe('true')
    expect(screen.getByRole('article')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /AUTH-/ })[1]!)
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('"Ver eventos relacionados" emite alertLocalId e eventIds na ordem da API', () => {
    const onShowEvents = renderResult(resultFromSample('01', 7), '7:0')
    fireEvent.click(
      screen.getByRole('button', { name: 'Ver eventos relacionados' }),
    )
    expect(onShowEvents).toHaveBeenCalledTimes(1)
    expect(onShowEvents).toHaveBeenCalledWith({
      alertLocalId: '7:0',
      eventIds: ['E01', 'E02', 'E04', 'E05', 'E07'],
    })
  })

  it('trocar de resultado não mistura evidências nem seleção', () => {
    const first = resultFromSample('01', 1)
    const second = withAlerts(
      resultFromSample('01', 2),
      first.response.alerts,
      { events: [] },
    )
    const { rerender } = render(
      <AlertsView
        state={completedState(first)}
        selectedAlertId="1:0"
        onSelectAlert={() => undefined}
        onShowEvents={() => undefined}
      />,
    )
    expect(
      screen.getByRole('article').querySelectorAll('[data-resolved="true"]'),
    ).toHaveLength(5)

    rerender(
      <AlertsView
        state={completedState(second)}
        selectedAlertId="1:0"
        onSelectAlert={() => undefined}
        onShowEvents={() => undefined}
      />,
    )
    // O ID da execução anterior não pertence ao novo resultado.
    expect(screen.queryByRole('article')).toBeNull()

    rerender(
      <AlertsView
        state={completedState(second)}
        selectedAlertId="2:0"
        onSelectAlert={() => undefined}
        onShowEvents={() => undefined}
      />,
    )
    const detail = screen.getByRole('article')
    expect(detail.querySelectorAll('[data-resolved="true"]')).toHaveLength(0)
    expect(
      within(detail).getAllByText('Não encontrado no lote enviado'),
    ).toHaveLength(5)
  })
})
