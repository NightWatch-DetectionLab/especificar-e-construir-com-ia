import { render, screen, within } from '@testing-library/react'
import { MotionConfig } from 'motion/react'
import { describe, expect, it, vi } from 'vitest'
import { ResultsOverview } from '@/features/analysis/components'
import type { AnalysisState } from '@/features/analysis/state'
import {
  completed,
  failed,
  idle,
  loadResponse,
  ready,
  running,
} from './results-helpers'

function view(state: AnalysisState, onRetry?: () => void) {
  return render(
    <ResultsOverview state={state} {...(onRetry ? { onRetry } : {})} />,
  )
}

describe('ResultsOverview', () => {
  it('idle: mostra vazio sem execução, como status', () => {
    view(idle)
    expect(
      screen.getByRole('status', { name: 'Nenhuma análise executada' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Execução #/)).not.toBeInTheDocument()
  })

  it('ready: lote pronto, ainda sem execução', () => {
    view(ready)
    expect(
      screen.getByRole('status', { name: 'Lote pronto, sem execução' }),
    ).toBeInTheDocument()
  })

  it('running: região ocupada, status "Analisando…", skeletons decorativos e execução', () => {
    const { container } = view(running)
    const region = container.querySelector('[aria-busy="true"]')

    expect(region).not.toBeNull()
    expect(within(region as HTMLElement).getByRole('status')).toHaveTextContent(
      'Analisando…',
    )
    expect(screen.getByText('Execução #5')).toBeInTheDocument()
    const skeletons = container.querySelectorAll('[data-slot="skeleton"]')
    expect(skeletons.length).toBeGreaterThan(0)
    skeletons.forEach((item) =>
      expect(item).toHaveAttribute('aria-hidden', 'true'),
    )
  })

  it('concluído com alertas (caso 01): métricas e distribuição vinculadas à execução', () => {
    const response = loadResponse('01_forca_bruta.json')
    const { container } = view(completed(response, 12))

    expect(screen.getByText('Execução #12')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Métricas da execução #12' }),
    ).toBeInTheDocument()
    expect(screen.getByText(response.message)).toBeInTheDocument()
    expect(screen.getByText('req-ok-1')).toBeInTheDocument()
    const metrics = within(container.querySelector('dl') as HTMLElement)
    const { summary } = response
    expect(metrics.getByText('Eventos').nextSibling).toHaveTextContent(
      String(summary.total_events),
    )
    expect(metrics.getByText('Alertas').nextSibling).toHaveTextContent(
      String(summary.total_alerts),
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('distribuição: texto com contagem e zeros explícitos além da barra', () => {
    const { container } = view(completed(loadResponse('01_forca_bruta.json')))
    const items = container.querySelectorAll('[data-rule]')

    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('AUTH-001')
    expect(items[0]).toHaveTextContent('1 alerta')
    expect(items[1]).toHaveTextContent('0 alertas (nenhum)')
    expect(items[2]).toHaveTextContent('0 alertas (nenhum)')
    items.forEach((item) =>
      expect(
        item.querySelector('[data-slot="distribution-bar"]')?.parentElement,
      ).toHaveAttribute('aria-hidden', 'true'),
    )
  })

  it('sem alertas (caso 05): resultado válido, não é erro nem lote vazio', () => {
    view(completed(loadResponse('05_sem_alertas.json')))

    expect(
      screen.getByRole('status', { name: 'Nenhum alerta gerado' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/resultado válido/)).toBeInTheDocument()
    expect(screen.queryByText('Lote vazio')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getAllByText('0 alertas (nenhum)')).toHaveLength(3)
  })

  it('lote vazio (0 eventos): distinto de sem alertas', () => {
    const response = loadResponse('05_sem_alertas.json')
    const empty = {
      ...response,
      summary: {
        ...response.summary,
        total_events: 0,
        failed_events: 0,
        successful_events: 0,
      },
    }
    view(completed(empty))

    expect(
      screen.getByRole('status', { name: 'Lote vazio' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Nenhum alerta gerado')).not.toBeInTheDocument()
    expect(screen.queryByText('Alertas por regra')).not.toBeInTheDocument()
  })

  it('rejeitado 422: código, mensagem, detalhes, requisição e execução', () => {
    const retry = vi.fn()
    view(
      failed(
        {
          kind: 'api',
          status: 422,
          requestId: 'req-422',
          code: 'VALIDATION_ERROR',
          message: 'Lote rejeitado: 1 problema(s) de validação.',
          details: [
            {
              index: 0,
              event_id: 'E01',
              field: 'source_ip',
              message: 'Endereço IP inválido.',
            },
          ],
        },
        'rejected',
        7,
      ),
      retry,
    )

    const alert = screen.getByRole('alert', { name: 'A API rejeitou o lote' })
    expect(alert).toHaveTextContent('VALIDATION_ERROR')
    expect(alert).toHaveTextContent('HTTP 422')
    expect(alert).toHaveTextContent('Endereço IP inválido.')
    expect(alert).toHaveTextContent('E01')
    expect(alert).toHaveTextContent('req-422')
    expect(screen.getByText('Execução #7')).toBeInTheDocument()
    screen.getByRole('button', { name: 'Tentar novamente' }).click()
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('rejeitado 413: título próprio', () => {
    view(
      failed(
        {
          kind: 'api',
          status: 413,
          requestId: null,
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Corpo acima de 2 MiB.',
          details: [],
        },
        'rejected',
      ),
    )
    const alert = screen.getByRole('alert', {
      name: 'Lote grande demais para a API',
    })
    expect(alert).toHaveTextContent('PAYLOAD_TOO_LARGE')
  })

  it.each([
    [
      'event-limit',
      'Lote acima do limite de eventos',
      'O lote excede o limite de 10.000 eventos.',
    ],
    [
      'body-limit',
      'Lote acima do limite de tamanho',
      'O corpo JSON excede o limite de 2 MiB.',
    ],
    ['invalid-request', 'Requisição inválida', 'Não convertido.'],
  ] as const)(
    'rejeição local %s: sem execução e sem envio',
    (kind, title, message) => {
      view(failed({ kind, message }, 'rejected', null))

      const alert = screen.getByRole('alert', { name: title })
      expect(alert).toHaveTextContent(message)
      expect(alert).toHaveTextContent('não foi enviada')
      expect(screen.queryByText(/Execução #/)).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Tentar novamente' }),
      ).not.toBeInTheDocument()
    },
  )

  it('falha de transporte e 5xx são falhas, não rejeições', () => {
    const { unmount } = view(
      failed(
        { kind: 'network', message: 'Falha de comunicação com a API.' },
        'failed',
      ),
    )
    expect(
      screen.getByRole('alert', { name: 'Falha de comunicação com a API' }),
    ).toBeInTheDocument()
    unmount()

    view(
      failed(
        {
          kind: 'api',
          status: 500,
          requestId: 'req-500',
          code: 'INTERNAL_ERROR',
          message: 'Erro interno.',
          details: [],
        },
        'failed',
      ),
    )
    const alert = screen.getByRole('alert', {
      name: 'A API não conseguiu concluir a análise',
    })
    expect(alert).toHaveTextContent('INTERNAL_ERROR')
    expect(alert).toHaveTextContent('req-500')
  })

  it('transição só com opacidade: sem transform, também com movimento reduzido', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <ResultsOverview state={idle} />
      </MotionConfig>,
    )
    expect(container.innerHTML).not.toMatch(/transform/)
    expect(
      screen.getByRole('status', { name: 'Nenhuma análise executada' }),
    ).toBeInTheDocument()
  })
})
