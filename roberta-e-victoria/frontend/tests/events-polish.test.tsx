import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisState } from '@/features/analysis/state'
import { EventsExplorer } from '@/features/events'
import { loadResponse, completed, draft } from './results-helpers'

function state(payload: unknown): AnalysisState {
  const response = loadResponse('05_sem_alertas.json')
  return {
    ...completed(response, 4),
    status: 'completed',
    draft,
    result: {
      snapshot: { executionId: 4, payload },
      response,
      status: 200,
      requestId: 'req-polish',
    },
  }
}

function synthetic(count: number) {
  return {
    events: Array.from({ length: count }, (_, i) => ({
      id: `S${String(i + 1).padStart(5, '0')}`,
      timestamp: '2026-12-09T14:00:00Z',
      source_ip: `192.0.2.${i % 250}`,
      username: `user${i % 10}`,
      status: i % 2 === 0 ? 'success' : 'failure',
    })),
  }
}

afterEach(() => vi.useRealTimers())

describe('EventsExplorer: lote grande e anúncios', () => {
  it(
    'renderiza só a página atual e filtra 10.000 eventos em tempo folgado',
    { timeout: 20_000 },
    () => {
      render(<EventsExplorer state={state(synthetic(10_000))} />)
      const [, body] = screen.getAllByRole('rowgroup')
      expect(within(body as HTMLElement).getAllByRole('row')).toHaveLength(50)

      const started = performance.now()
      fireEvent.change(screen.getByLabelText('Buscar por ID, IP ou conta'), {
        target: { value: 'user3' },
      })
      expect(performance.now() - started).toBeLessThan(5000)
      const [, filtered] = screen.getAllByRole('rowgroup')
      expect(within(filtered as HTMLElement).getAllByRole('row')).toHaveLength(
        50,
      )
      expect(screen.getByText(/Mostrando 1–50 de 1000/)).toBeInTheDocument()
    },
  )

  it(
    'anuncia só o total filtrado, após pausa, e não na troca de página',
    { timeout: 20_000 },
    () => {
      vi.useFakeTimers()
      render(<EventsExplorer state={state(synthetic(200))} />)
      const announcer = () =>
        document.querySelector('[data-slot="events-result-announcer"]')

      expect(announcer()).toBeEmptyDOMElement()
      fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
      act(() => void vi.advanceTimersByTime(2000))
      expect(announcer()).toBeEmptyDOMElement()

      const search = screen.getByLabelText('Buscar por ID, IP ou conta')
      fireEvent.change(search, { target: { value: 'u' } })
      fireEvent.change(search, { target: { value: 'user1' } })
      expect(announcer()).toBeEmptyDOMElement()
      act(() => void vi.advanceTimersByTime(1000))
      expect(announcer()).toHaveTextContent('20 eventos encontrados')

      fireEvent.change(search, { target: { value: 'zzz' } })
      act(() => void vi.advanceTimersByTime(1000))
      expect(announcer()).toHaveTextContent('Nenhum evento corresponde')
    },
  )

  it('o resumo de paginação visível não é região viva', () => {
    render(<EventsExplorer state={state(synthetic(30))} />)
    const summary = screen.getByText('Mostrando 1–30 de 30')
    expect(summary.closest('[aria-live]')).toBeNull()
  })

  it('com ID, só o copiar do ID é parada de Tab e as setas percorrem os botões', () => {
    render(<EventsExplorer state={state(synthetic(3))} />)
    const row = screen.getAllByRole('row')[1] as HTMLElement
    const buttons = within(row).getAllByRole('button')
    expect(buttons[0]).not.toHaveAttribute('tabindex', '-1')
    for (const other of buttons.slice(1))
      expect(other).toHaveAttribute('tabindex', '-1')
    buttons[0]?.focus()
    fireEvent.keyDown(buttons[0] as HTMLElement, { key: 'ArrowRight' })
    expect(buttons[1]).toHaveFocus()
    fireEvent.keyDown(buttons[1] as HTMLElement, { key: 'ArrowLeft' })
    expect(buttons[0]).toHaveFocus()
  })
})

describe('EventsExplorer: contenção da rolagem horizontal', () => {
  it('a região rolável é o bloco de contenção (relative): elementos absolutos das células não vazam para a página', () => {
    render(<EventsExplorer state={state(synthetic(3))} />)
    const region = screen.getByRole('region', { name: /Tabela de eventos/ })
    expect(region.className).toMatch(/\brelative\b/)
    expect(region.className).toMatch(/overflow-x-auto/)
  })
})
