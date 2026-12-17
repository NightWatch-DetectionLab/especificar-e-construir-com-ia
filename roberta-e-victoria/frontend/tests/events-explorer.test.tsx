import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AnalysisState } from '@/features/analysis/state'
import { EventsExplorer } from '@/features/events'
import { readExample } from './fixtures/api-examples'
import {
  completed,
  draft,
  failed,
  idle,
  loadResponse,
  ready,
  running,
} from './results-helpers'

function completedWith(
  payload: unknown,
  executionId = 3,
  response = loadResponse('05_sem_alertas.json'),
): AnalysisState {
  return {
    ...completed(response, executionId),
    status: 'completed',
    draft,
    result: {
      snapshot: { executionId, payload },
      response,
      status: 200,
      requestId: 'req-ok-1',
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

function bodyRows() {
  const [, body] = screen.getAllByRole('rowgroup')
  if (!body) throw new Error('tbody ausente')
  return within(body).getAllByRole('row')
}

describe('EventsExplorer: estados', () => {
  it('idle e ready explicam de onde vem a tabela', () => {
    for (const state of [idle, ready]) {
      const { unmount } = render(<EventsExplorer state={state} />)
      expect(
        screen.getByText(/A tabela mostra o lote enviado na última análise/),
      ).toBeInTheDocument()
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      unmount()
    }
  })

  it('running mostra skeleton com aria-busy e a execução', () => {
    const { container } = render(<EventsExplorer state={running} />)
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.getByText('Execução #5')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('rejeitado e falhado não mostram tabela', () => {
    const error = { kind: 'unexpected', message: 'x' } as const
    const { unmount } = render(
      <EventsExplorer state={failed(error, 'rejected', 7)} />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(/rejeitou o lote/)
    expect(screen.getByText('Execução #7')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    unmount()

    render(<EventsExplorer state={failed(error, 'failed', null)} />)
    expect(screen.getByRole('alert')).toHaveTextContent(/não há lote enviado/)
    expect(screen.queryByText(/Execução #/)).not.toBeInTheDocument()
  })

  it('lote vazio é um resultado válido', () => {
    render(<EventsExplorer state={completedWith({ events: [] }, 9)} />)
    expect(screen.getByText('Lote vazio')).toBeInTheDocument()
    expect(screen.getByText('Execução #9')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('filtros sem resultado oferecem Limpar filtros', () => {
    render(
      <EventsExplorer
        state={completedWith(readExample('requests', '01_forca_bruta.json'))}
      />,
    )
    fireEvent.change(screen.getByLabelText('Buscar por ID, IP ou conta'), {
      target: { value: 'nada-assim' },
    })
    expect(screen.getByText('Nenhum evento encontrado')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(bodyRows()).toHaveLength(7)
  })
})

describe('EventsExplorer: tabela', () => {
  const state = completedWith(readExample('requests', '01_forca_bruta.json'), 3)

  it('é semântica, rolável e sem colunas ocultas', () => {
    const { container } = render(<EventsExplorer state={state} />)
    const region = screen.getByRole('region', {
      name: 'Tabela de eventos da execução #3',
    })
    expect(region).toHaveAttribute('tabindex', '0')
    expect(region.className).toContain('overflow-x-auto')
    const table = within(region).getByRole('table', {
      name: /Eventos do lote enviado na execução #3/,
    })
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((h) => h.textContent?.trim())).toEqual([
      'Posição',
      'ID',
      'Horário',
      'IP de origem',
      'Conta',
      'Status',
      'Evidência',
    ])
    expect(container.innerHTML).not.toMatch(/hidden md:table-cell/)
    expect(screen.getByText('Execução #3')).toBeInTheDocument()
  })

  it('coluna ID é fixa com fundo opaco', () => {
    render(<EventsExplorer state={state} />)
    const idHeader = screen.getByRole('columnheader', { name: /^ID/ })
    expect(idHeader.className).toContain('sticky')
    expect(idHeader.className).toContain('left-0')
    expect(idHeader.className).toContain('bg-inset')
    const cell = bodyRows()[0]?.querySelectorAll('td')[1]
    expect(cell?.className).toContain('sticky')
    expect(cell?.className).toContain('bg-surface')
  })

  it('mostra posição e índice original no title', () => {
    render(<EventsExplorer state={state} />)
    const cell = bodyRows()[2]?.querySelector('td')
    expect(cell).toHaveTextContent('3')
    expect(cell).toHaveAttribute('title', 'Posição 3 · índice original 2')
  })

  it('ordenação por teclado alterna aria-sort e ordem', () => {
    render(<EventsExplorer state={state} />)
    const header = screen.getByRole('columnheader', { name: /^ID/ })
    expect(header).toHaveAttribute('aria-sort', 'none')
    expect(
      screen.getByRole('columnheader', { name: /^Posição/ }),
    ).toHaveAttribute('aria-sort', 'ascending')

    const button = within(header).getByRole('button', { name: 'ID' })
    button.focus()
    expect(button).toHaveFocus()
    fireEvent.click(button)
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.click(button)
    expect(header).toHaveAttribute('aria-sort', 'descending')
    expect(bodyRows()[0]).toHaveTextContent('E07')
    expect(
      screen.getByRole('columnheader', { name: /^Posição/ }),
    ).toHaveAttribute('aria-sort', 'none')
  })

  it('busca e filtro de status atualizam o resumo', () => {
    render(<EventsExplorer state={state} />)
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'success' },
    })
    expect(bodyRows().length).toBeLessThan(7)
    expect(
      screen.getByText(/Mostrando 1–\d de \d \(lote com 7\)/),
    ).toBeVisible()
  })
})

describe('EventsExplorer: destaque', () => {
  it('amostra 01 destaca E01, E02, E04, E05 e E07', () => {
    const onClear = vi.fn()
    render(
      <EventsExplorer
        state={completedWith(readExample('requests', '01_forca_bruta.json'))}
        highlightedIds={['E01', 'E02', 'E04', 'E05', 'E07']}
        highlightLabel="Alerta AUTH-001 · evidências"
        onClearHighlight={onClear}
      />,
    )
    const marked = bodyRows().filter(
      (row) => row.getAttribute('data-highlighted') === 'true',
    )
    expect(marked).toHaveLength(5)
    for (const row of marked) {
      expect(row).toHaveTextContent('Evidência do alerta selecionado')
    }
    expect(
      bodyRows()
        .filter((row) => row.getAttribute('data-highlighted') !== 'true')
        .every((row) => !/Evidência/.test(row.textContent ?? '')),
    ).toBe(true)
    expect(screen.getByText('5 eventos destacados')).toBeInTheDocument()
    expect(
      screen.getByText('(Alerta AUTH-001 · evidências)'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar destaque' }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('amostras 02 e 03 destacam as evidências conhecidas', () => {
    const cases: [string, string[]][] = [
      ['02_sucesso_apos_falhas.json', ['E01', 'E02', 'E04']],
      ['03_login_fora_do_horario.json', ['E03']],
    ]
    for (const [file, ids] of cases) {
      const { unmount } = render(
        <EventsExplorer
          state={completedWith(readExample('requests', file))}
          highlightedIds={ids}
        />,
      )
      const marked = bodyRows().filter(
        (row) => row.getAttribute('data-highlighted') === 'true',
      )
      expect(marked).toHaveLength(ids.length)
      unmount()
    }
  })

  it('informa IDs ausentes e duplicados', () => {
    const event = (id: string) => ({
      id,
      timestamp: '2026-12-09T14:00:00Z',
      source_ip: '192.0.2.1',
      username: 'a',
      status: 'failure',
    })
    render(
      <EventsExplorer
        state={completedWith({ events: [event('E01'), event('E01')] })}
        highlightedIds={['E01', 'E99']}
      />,
    )
    expect(screen.getByText(/ID não encontrado no lote enviado/)).toBeVisible()
    expect(screen.getByText(/ID repetido no lote/)).toBeVisible()
    expect(screen.getByText('2 eventos destacados')).toBeInTheDocument()
  })

  it('linha malformada é exibida e contada sem quebrar', () => {
    render(
      <EventsExplorer
        state={completedWith({
          events: [
            {
              id: 'E01',
              timestamp: '2026-12-09T14:00:00Z',
              source_ip: '192.0.2.1',
              username: 'a',
              status: 'failure',
            },
            { id: 'E02' },
            42,
          ],
        })}
      />,
    )
    expect(bodyRows()).toHaveLength(3)
    expect(screen.getAllByText('Linha não reconhecida')).toHaveLength(2)
    expect(screen.getByText(/2 linhas não reconhecidas/)).toBeInTheDocument()
  })

  it(
    'Ir para o primeiro abre a página do primeiro destacado',
    { timeout: 20_000 },
    () => {
      render(
        <EventsExplorer
          state={completedWith(synthetic(120))}
          highlightedIds={['S00060']}
        />,
      )
      expect(screen.getByText(/Página 2 de 3/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Primeira' }))
      expect(screen.getByText(/Página 1 de 3/)).toBeInTheDocument()
      fireEvent.click(
        screen.getByRole('button', { name: 'Ir para o primeiro' }),
      )
      expect(screen.getByText(/Página 2 de 3/)).toBeInTheDocument()
    },
  )
})

describe('EventsExplorer: 10.000 eventos', () => {
  it('renderiza só a página atual e pagina', () => {
    render(<EventsExplorer state={completedWith(synthetic(10_000))} />)
    expect(bodyRows()).toHaveLength(50)
    expect(screen.getByText('Mostrando 1–50 de 10000')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Eventos por página'), {
      target: { value: '100' },
    })
    expect(bodyRows()).toHaveLength(100)
    fireEvent.click(screen.getByRole('button', { name: 'Última' }))
    expect(
      screen.getByText('Mostrando 9901–10000 de 10000'),
    ).toBeInTheDocument()
    expect(bodyRows()).toHaveLength(100)
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled()
  }, 30_000)
})

describe('EventsExplorer: cópia por teclado (TechValue na tabela)', () => {
  const copyButtons = (row: HTMLElement) =>
    Array.from(
      row.querySelectorAll<HTMLButtonElement>('[data-slot="copy-button"]'),
    )

  it('com ID: só o botão do ID entra no Tab e as setas percorrem os demais', () => {
    render(<EventsExplorer state={completedWith(synthetic(2))} />)
    const [row] = bodyRows()
    const [id, ...others] = copyButtons(row!)
    expect(others).toHaveLength(3)
    expect(id).not.toHaveAttribute('tabindex', '-1')
    others.forEach((b) => expect(b).toHaveAttribute('tabindex', '-1'))

    id!.focus()
    fireEvent.keyDown(id!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(others[0])
    fireEvent.keyDown(others[0]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(others[1])
    fireEvent.keyDown(others[1]!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(others[0])
    // Todos têm nome acessível e continuam alcançáveis por script/teclado.
    copyButtons(row!).forEach((b) =>
      expect(b.getAttribute('aria-label')).toMatch(/^Copiar /),
    )
  })

  it('sem ID: os botões de copiar da linha continuam alcançáveis pelo Tab', () => {
    const payload = {
      events: [
        {
          timestamp: '2026-12-09T14:00:00Z',
          source_ip: '192.0.2.1',
          username: 'ana',
          status: 'failure',
        },
      ],
    }
    render(<EventsExplorer state={completedWith(payload)} />)
    const [row] = bodyRows()
    const buttons = copyButtons(row!)
    expect(buttons.length).toBeGreaterThan(0)
    buttons.forEach((b) => expect(b).not.toHaveAttribute('tabindex', '-1'))
  })
})
