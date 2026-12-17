import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AlertDisclaimer } from '@/components/shared/alert-disclaimer'
import { AlertsView } from '@/features/alerts'
import { ResultsOverview } from '@/features/analysis/components'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

afterEach(cleanup)

const NOTE = /possível comportamento suspeito, não uma invasão confirmada/

// CS-32 e princípio 1 da constituição: o aviso aparece onde há alertas.
describe('Aviso "alerta é uma possibilidade" (CS-32)', () => {
  it('é uma nota com texto fixo, sem depender de cor', () => {
    render(<AlertDisclaimer />)
    expect(screen.getByRole('note')).toHaveTextContent(NOTE)
    expect(screen.getByRole('note')).toHaveTextContent(
      'A conclusão depende da investigação humana.',
    )
  })

  it('aparece no Painel quando há alertas', () => {
    render(
      <ResultsOverview state={completedState(resultFromSample('01', 1))} />,
    )
    expect(
      screen.getAllByRole('note').some((n) => NOTE.test(n.textContent ?? '')),
    ).toBe(true)
  })

  it('não aparece no Painel sem alertas (resultado válido)', () => {
    const base = resultFromSample('01', 1)
    const empty = withAlerts(base, [], { events: [] })
    render(<ResultsOverview state={completedState(empty)} />)
    expect(screen.queryByText(NOTE)).toBeNull()
  })

  it('aparece em Alertas', () => {
    render(
      <AlertsView
        state={completedState(resultFromSample('01', 1))}
        selectedAlertId={null}
        onSelectAlert={() => undefined}
        onShowEvents={() => undefined}
      />,
    )
    expect(screen.getByText(NOTE)).toBeInTheDocument()
  })
})
