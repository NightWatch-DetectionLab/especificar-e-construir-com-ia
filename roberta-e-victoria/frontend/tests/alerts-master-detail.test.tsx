import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AlertsView } from '@/features/alerts'
import {
  buildEvidenceTimeline,
  collectEntities,
  filterAlerts,
  listAlerts,
  resolveAlertEvidence,
} from '@/features/alerts'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

function view(
  sample: Parameters<typeof resultFromSample>[0],
  selected: string | null,
  extra: { onOpenInObservatory?: (id: string) => void } = {},
  onSelect: (id: string | null) => void = () => undefined,
) {
  return render(
    <AlertsView
      state={completedState(resultFromSample(sample))}
      selectedAlertId={selected}
      onSelectAlert={onSelect}
      onShowEvents={() => undefined}
      {...extra}
    />,
  )
}

describe('AlertsView master-detail', () => {
  it('não mostra "Investigar no Observatório" sem a prop', () => {
    view('01', '1:0')
    expect(
      screen.queryByRole('button', { name: 'Investigar no Observatório' }),
    ).toBeNull()
  })

  it('emite o localId ao investigar no Observatório', () => {
    const open = vi.fn()
    view('01', '1:0', { onOpenInObservatory: open })
    fireEvent.click(
      screen.getByRole('button', { name: 'Investigar no Observatório' }),
    )
    expect(open).toHaveBeenCalledWith('1:0')
  })

  it('Voltar à lista limpa a seleção', () => {
    const select = vi.fn()
    view('04', '1:0', {}, select)
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à lista' }))
    expect(select).toHaveBeenCalledWith(null)
  })

  it('busca por ID de evento de evidência', () => {
    view('04', null)
    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'e01' },
    })
    expect(screen.queryByText(/de 3 alertas/)).not.toBeNull()
  })

  it('trajetória e entidades vêm só dos dados do alerta', () => {
    view('01', '1:0')
    const detail = screen.getByRole('article')
    expect(within(detail).getByText('Entidades envolvidas')).toBeTruthy()
    expect(within(detail).getByText('Posição 1')).toBeTruthy()
    expect(within(detail).getByText('Comportamento detectado')).toBeTruthy()
    expect(within(detail).getByText('Detalhes técnicos')).toBeTruthy()
    expect(detail.textContent).not.toMatch(/null|undefined/)
  })
})

describe('alerts-model trajetória e entidades', () => {
  it('ordena por horário e deixa eventos ausentes sem posição', () => {
    const base = resultFromSample('01')
    const alert = {
      ...base.response.alerts[0]!,
      evidence_ids: ['E07', 'NOPE', 'E01'],
    }
    const result = withAlerts(base, [alert])
    const timeline = buildEvidenceTimeline(resolveAlertEvidence(result, '1:0'))
    expect(timeline.map((t) => [t.evidence.id, t.position])).toEqual([
      ['E01', 1],
      ['E07', 2],
      ['NOPE', null],
    ])
  })

  it('deduplica IPs e contas', () => {
    const result = resultFromSample('01')
    const evidence = resolveAlertEvidence(result, '1:0')
    const { ips, accounts } = collectEntities(
      result.response.alerts[0]!,
      evidence,
    )
    expect(new Set(ips).size).toBe(ips.length)
    expect(new Set(accounts).size).toBe(accounts.length)
    expect(ips).toContain(result.response.alerts[0]!.source_ip)
  })

  it('filtro por ID de evento', () => {
    const items = listAlerts(resultFromSample('01'))
    expect(filterAlerts(items, { query: 'e01', ruleId: null })).toHaveLength(1)
    expect(filterAlerts(items, { query: 'zzz', ruleId: null })).toHaveLength(0)
  })
})
