import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ScenarioValidationPanel } from '@/features/scenario-validation'
import type { AnalysisState } from '@/features/analysis/state'
import type { ScenarioValidation } from '@/types/scenario'
import {
  completed,
  failed,
  idle,
  loadResponse,
  ready,
  running,
} from './results-helpers'

const divergentFixture = '04_cenario_completo_com_validacao.json'

function view(state: AnalysisState) {
  return render(<ScenarioValidationPanel state={state} />)
}

function withValidation(validation: ScenarioValidation | null, id = 3) {
  return completed({ ...loadResponse(divergentFixture), validation }, id)
}

describe('ScenarioValidationPanel', () => {
  it('idle e ready: aguardando execução, como status', () => {
    const { unmount } = view(idle)
    expect(
      screen.getByRole('status', { name: 'Nenhuma análise executada' }),
    ).toBeInTheDocument()
    unmount()
    view(ready)
    expect(
      screen.getByRole('status', { name: 'Nenhuma análise executada' }),
    ).toBeInTheDocument()
  })

  it('running: região ocupada com "Analisando…" e execução', () => {
    const { container } = view(running)
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Analisando…')
    expect(screen.getByText('Execução #5')).toBeInTheDocument()
  })

  it('validação ausente: informativo, não é erro', () => {
    view(completed(loadResponse('01_forca_bruta.json'), 2))

    expect(
      screen.getByRole('status', { name: 'Sem validação de cenário' }),
    ).toHaveTextContent('Nenhuma expectativa informada')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Execução #2')).toBeInTheDocument()
  })

  it('divergente (caso 04): AUTH-003 com ausente e inesperado, status e não alerta', () => {
    const { container } = view(completed(loadResponse(divergentFixture), 8))

    const status = screen.getByRole('status', { name: 'Cenário divergente' })
    expect(status).toHaveTextContent('não uma falha de execução')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Execução #8')).toBeInTheDocument()

    const auth003 = container.querySelector('[data-rule="AUTH-003"]')
    expect(auth003).toHaveAttribute('data-outcome', 'diverged')
    const scope = within(auth003 as HTMLElement)
    expect(scope.getByText('Diverge')).toBeInTheDocument()
    const missing = scope.getByText(/^Ausentes/).closest('div') as HTMLElement
    expect(within(missing).getByText('carla')).toBeInTheDocument()
    const unexpected = scope
      .getByText(/^Inesperados/)
      .closest('div') as HTMLElement
    expect(within(unexpected).getByText('admin')).toBeInTheDocument()

    expect(container.querySelector('[data-rule="AUTH-001"]')).toHaveAttribute(
      'data-outcome',
      'passed',
    )
    expect(scope.getByText('Alvo: Conta')).toBeInTheDocument()
  })

  it('aprovada: texto de confere e sem divergência', () => {
    const response = loadResponse(divergentFixture)
    const passing = response.validation
    if (!passing) throw new Error('fixture sem validação')
    view(
      withValidation({
        passed: true,
        rules: passing.rules.filter((rule) => rule.passed),
      }),
    )

    expect(
      screen.getByRole('status', { name: 'Cenário confere' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Diverge')).not.toBeInTheDocument()
  })

  it('regra omitida é "não avaliada"; lista vazia é "esperava zero alvos"', () => {
    const { container } = view(
      withValidation({
        passed: false,
        rules: [
          {
            rule_id: 'AUTH-001',
            passed: false,
            expected: [],
            detected: ['203.0.113.99'],
            missing: [],
            unexpected: ['203.0.113.99'],
          },
        ],
      }),
    )

    const auth001 = within(
      container.querySelector('[data-rule="AUTH-001"]') as HTMLElement,
    )
    expect(auth001.getByText('Esperava zero alvos')).toBeInTheDocument()
    for (const ruleId of ['AUTH-002', 'AUTH-003']) {
      const row = container.querySelector(`[data-rule="${ruleId}"]`)
      expect(row).toHaveAttribute('data-outcome', 'not-evaluated')
      expect(row).toHaveTextContent('Não avaliada')
    }
  })

  it('AUTH-002 mostra pares IP e conta', () => {
    const { container } = view(completed(loadResponse(divergentFixture)))

    const auth002 = container.querySelector('[data-rule="AUTH-002"]')
    expect(auth002).toHaveTextContent('Alvo: IP de origem e conta')
    const expected = within(auth002 as HTMLElement)
      .getByText('Esperados')
      .closest('div') as HTMLElement
    expect(within(expected).getByText('198.51.100.23')).toBeInTheDocument()
    expect(within(expected).getByText('carla')).toBeInTheDocument()
    expect(within(expected).getByText('e conta')).toHaveClass('sr-only')
  })

  it.each(['rejected', 'failed'] as const)(
    '%s: validação indisponível por falha de execução, role alert e execução vinculada',
    (status) => {
      view(
        failed(
          { kind: 'network', message: 'Falha de comunicação com a API.' },
          status,
          6,
        ),
      )

      const alert = screen.getByRole('alert', {
        name: 'Validação indisponível: a execução falhou',
      })
      expect(alert).toHaveTextContent('execução #6')
      expect(alert).toHaveTextContent('diferente de uma divergência')
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    },
  )

  it('falha sem execução (rejeição local) não cita número de execução', () => {
    view(failed({ kind: 'event-limit', message: 'Limite.' }, 'rejected', null))
    expect(screen.getByRole('alert')).not.toHaveTextContent('#')
  })
})
