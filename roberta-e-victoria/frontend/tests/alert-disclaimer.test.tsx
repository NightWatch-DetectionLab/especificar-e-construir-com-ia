import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AlertDisclaimer } from '@/components/shared/alert-disclaimer'
import { AlertsView } from '@/features/alerts'
import { ResultsOverview } from '@/features/analysis/components'
import { VIEWS } from '@/layouts/views'
import { AnalysisPage } from '@/pages/AnalysisPage'
import { completedState, resultFromSample } from './alerts-helpers'
import { mockViewport, registerShellCleanup } from './shell-helpers'

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})
registerShellCleanup()
afterEach(cleanup)

const NOTE =
  /Alertas indicam possíveis atividades suspeitas e não confirmam, isoladamente, um incidente de segurança\./

const sharedNotes = () =>
  screen
    .queryAllByRole('note')
    .filter((note) => NOTE.test(note.textContent ?? ''))

// CS-32 e princípio 1 da constituição: o aviso é do App Shell, comum às seis
// visões, e as telas não o repetem.
describe('Aviso "alerta é uma possibilidade" (CS-32)', () => {
  it('é uma nota discreta com texto fixo, sem depender de cor', () => {
    render(<AlertDisclaimer />)
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent(NOTE)
    expect(note).toHaveClass('type-helper')
  })

  it.each(['01', '05'] as const)(
    'o Painel (amostra %s) e Alertas não repetem o aviso do shell',
    (sample) => {
      const state = completedState(resultFromSample(sample, 1))
      render(<ResultsOverview state={state} />)
      render(
        <AlertsView
          state={state}
          selectedAlertId={null}
          onSelectAlert={() => undefined}
          onShowEvents={() => undefined}
        />,
      )
      expect(sharedNotes()).toHaveLength(0)
    },
  )

  it.each([1440, 375, 320])(
    'aparece uma vez em cada uma das seis visões a %s px',
    (width) => {
      mockViewport(width)
      render(<AnalysisPage />)
      const nav =
        width >= 768
          ? within(
              screen.getByRole('navigation', { name: 'Navegação principal' }),
            )
          : null
      for (const view of Object.values(VIEWS)) {
        if (nav) {
          fireEvent.click(nav.getByRole('button', { name: view.title }))
        } else {
          fireEvent.click(
            screen.getByRole('button', { name: 'Abrir navegação' }),
          )
          fireEvent.click(
            within(screen.getByRole('dialog')).getByRole('button', {
              name: view.title,
            }),
          )
        }
        expect(
          screen.getByRole('heading', { level: 1, name: view.title }),
        ).toBeInTheDocument()
        expect(sharedNotes()).toHaveLength(1)
        // Dentro da região principal, depois do conteúdo da visão.
        expect(screen.getByRole('main')).toContainElement(sharedNotes()[0]!)
      }
    },
  )
})
