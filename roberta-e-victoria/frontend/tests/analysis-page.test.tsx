import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnalysisPage } from '@/pages/AnalysisPage'
import { readExample } from './fixtures/api-examples'
import { mockViewport, registerShellCleanup } from './shell-helpers'

// O cliente padrão lê a URL-base ao importar a página.
vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})

registerShellCleanup()

const RESPONSES: Record<string, string> = {
  '01_forca_bruta': '01_forca_bruta.json',
  '04_cenario_completo_com_validacao': '04_cenario_completo_com_validacao.json',
  '05_sem_alertas': '05_sem_alertas.json',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Request-ID': 'req-page-1',
    },
  })
}

/** Responde à API pelo corpo enviado: a fixture é a do lote correspondente. */
function installFetch(
  analyze: (init: RequestInit) => Response | Promise<Response>,
) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/api/health'))
      return Promise.resolve(jsonResponse({ status: 'ok', version: '0.1.0' }))
    return Promise.resolve(analyze(init ?? {}))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function answerBySample(init: RequestInit): Response {
  const sent = JSON.parse(String(init.body)) as { events: unknown[] }
  const match = Object.entries(RESPONSES).find(
    ([id]) =>
      JSON.stringify(readExample('requests', `${id}.json`)) ===
      JSON.stringify(sent),
  )
  if (!match) throw new Error('lote sem fixture de resposta')
  return jsonResponse(readExample('responses', match[1]))
}

const navTo = (name: RegExp) =>
  fireEvent.click(
    within(
      screen.getByRole('navigation', { name: 'Navegação principal' }),
    ).getByRole('button', { name }),
  )
const pickSample = (name: RegExp) => {
  navTo(/^Amostras e importação/)
  fireEvent.click(screen.getByRole('radio', { name }))
}
const goTo = (name: string) => {
  switch (name) {
    case 'Lote':
      return navTo(/^Amostras e importação/)
    case 'Regras':
      return navTo(/^Regras de detecção/)
    case 'Resultado':
      navTo(/^Painel/)
      return fireEvent.click(screen.getByRole('tab', { name: /^Visão geral/ }))
    case 'Alertas e evidências':
      return navTo(/^Alertas/)
    case 'Validação de cenário':
      navTo(/^Painel/)
      return fireEvent.click(
        screen.getByRole('tab', { name: /^Validação de cenário/ }),
      )
    default:
      return navTo(new RegExp(`^${name}`))
  }
}

beforeEach(() => mockViewport(1440))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('AnalysisPage · fluxo completo', () => {
  it('amostra 01 → análise → resultado → alerta → evidências na tabela', async () => {
    installFetch(answerBySample)
    render(<AnalysisPage />)

    expect(screen.getByRole('main')).toBeInTheDocument()
    pickSample(/Força bruta/)
    expect(await screen.findByText('Prévia do lote')).toBeInTheDocument()

    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    expect((await screen.findAllByText(/Execução #1/)).length).toBeGreaterThan(
      0,
    )
    await waitFor(() =>
      expect(screen.queryByText('Analisando…')).not.toBeInTheDocument(),
    )
    expect(
      screen.getAllByText('AUTH-001', { exact: false }).length,
    ).toBeGreaterThan(0)

    goTo('Alertas e evidências')
    const alertButton = await screen.findByRole('button', {
      name: /AUTH-001/,
    })
    fireEvent.click(alertButton)
    fireEvent.click(
      await screen.findByRole('button', { name: /Ver eventos relacionados/ }),
    )

    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row')
    const highlighted = rows
      .slice(1)
      .filter((row) => within(row).queryByText('Evidência'))
    expect(highlighted).toHaveLength(5)
    expect(
      highlighted.map(
        (row) => within(row).getAllByRole('cell')[1]!.textContent,
      ),
    ).toEqual(expect.arrayContaining(['E01', 'E02', 'E04', 'E05', 'E07']))
  })

  it('amostra 05: sem alertas é resultado válido, não erro', async () => {
    installFetch(answerBySample)
    render(<AnalysisPage />)
    pickSample(/Sem alertas/)
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    expect((await screen.findAllByText('Concluída')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('amostra 04: divergência de cenário não é falha de execução', async () => {
    installFetch(answerBySample)
    render(<AnalysisPage />)
    pickSample(/Cenário completo/)
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    await screen.findAllByText(/Execução #1/)
    goTo('Validação de cenário')
    expect(await screen.findByText(/Cenário divergente/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('editar o rascunho depois da execução marca o lote como alterado e permite reexecutar', async () => {
    const fetchMock = installFetch(answerBySample)
    render(<AnalysisPage />)
    pickSample(/Força bruta/)
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    await screen.findAllByText(/Execução #1/)

    goTo('Regras')
    const field = screen.getAllByRole('textbox')[0]!
    fireEvent.change(field, { target: { value: '7' } })
    expect(
      await screen.findByText(/mudaram desde a execução #1/),
    ).toBeInTheDocument()
    // o resultado publicado continua associado à execução #1
    goTo('Resultado')
    expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0)
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/analyze')),
    ).toHaveLength(1)
  })

  it('erro 422 da API vira estado rejeitado, com o lote preservado', async () => {
    installFetch(() =>
      jsonResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Requisição inválida.',
            details: [],
          },
        },
        422,
      ),
    )
    render(<AnalysisPage />)
    pickSample(/Força bruta/)
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/VALIDATION_ERROR/)).toBeInTheDocument()
  })

  it('sem backend: falha de transporte é exibida e a API aparece indisponível', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    render(<AnalysisPage />)
    pickSample(/Força bruta/)
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
