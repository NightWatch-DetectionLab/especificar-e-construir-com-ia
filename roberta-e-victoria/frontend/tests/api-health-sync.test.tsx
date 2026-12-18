import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useApiHealth } from '@/features/health/useApiHealth'
import { AnalysisPage } from '@/pages/AnalysisPage'
import type { ApiClient } from '@/services/api/client'
import { readExample } from './fixtures/api-examples'
import { mockViewport, registerShellCleanup } from './shell-helpers'

/*
  QA-01: o cabeçalho acompanha falhas reais de comunicação sem polling.
  Transporte (`network`) marca offline; 4xx/422/5xx com corpo de contrato e
  cancelamento não alteram a saúde; retry ou análise válida a restabelecem.
*/

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})

registerShellCleanup()

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const okHealth = () => json({ status: 'ok', version: '0.1.0' })

type Handler = () => Response | Promise<Response>

function installFetch(handlers: { health: Handler; analyze: Handler }) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const handler = url.endsWith('/api/health')
      ? handlers.health
      : handlers.analyze
    const signal = init?.signal
    return new Promise<Response>((resolve, reject) => {
      signal?.addEventListener('abort', () =>
        reject(new DOMException('abortada', 'AbortError')),
      )
      Promise.resolve().then(handler).then(resolve, reject)
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const networkError = () => Promise.reject(new TypeError('Failed to fetch'))
const hang = () => new Promise<Response>(() => undefined)

const apiStatuses = () =>
  Array.from(document.querySelectorAll('[data-slot="api-status"]')).map(
    (node) => node.getAttribute('data-status'),
  )

const expectApi = async (status: 'online' | 'offline') =>
  waitFor(() => {
    const all = apiStatuses()
    expect(all.length).toBeGreaterThan(0)
    expect(all.every((value) => value === status)).toBe(true)
  })

function pickSampleAndRun(sample: RegExp) {
  fireEvent.click(
    within(
      screen.getByRole('navigation', { name: 'Navegação principal' }),
    ).getByRole('button', { name: /^Amostras e importação/ }),
  )
  fireEvent.click(screen.getByRole('radio', { name: sample }))
  fireEvent.click(
    screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
  )
}

beforeEach(() => mockViewport(1440))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('AnalysisPage · saúde da API acompanha a análise (QA-01)', () => {
  it('falha de rede durante a análise marca a API como indisponível', async () => {
    installFetch({ health: okHealth, analyze: networkError })
    render(<AnalysisPage />)
    await expectApi('online')

    pickSampleAndRun(/Força bruta/)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await expectApi('offline')
  })

  it('erro 422 com corpo de contrato mantém a API conectada', async () => {
    installFetch({
      health: okHealth,
      analyze: () =>
        json(readExample('responses', '06_lote_invalido.json'), 422),
    })
    render(<AnalysisPage />)
    await expectApi('online')

    pickSampleAndRun(/Força bruta/)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/VALIDATION_ERROR/)).toBeInTheDocument()
    await expectApi('online')
  })

  it('erro HTTP 500 com corpo de contrato mantém a API conectada', async () => {
    installFetch({
      health: okHealth,
      analyze: () =>
        json(
          { error: { code: 'INTERNAL_ERROR', message: 'Erro interno.' } },
          500,
        ),
    })
    render(<AnalysisPage />)
    await expectApi('online')

    pickSampleAndRun(/Força bruta/)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await expectApi('online')
  })

  it('cancelar a análise mantém a API conectada', async () => {
    installFetch({ health: okHealth, analyze: hang })
    render(<AnalysisPage />)
    await expectApi('online')

    pickSampleAndRun(/Força bruta/)
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(
      (await screen.findAllByRole('button', { name: /Executar análise/ }))[0]!,
    ).toBeEnabled()
    await expectApi('online')
  })

  it('"Tentar novamente" restabelece a API depois de uma falha de rede', async () => {
    let apiUp = true
    installFetch({
      health: () => (apiUp ? okHealth() : networkError()),
      analyze: networkError,
    })
    render(<AnalysisPage />)
    await expectApi('online')

    apiUp = false
    pickSampleAndRun(/Força bruta/)
    await expectApi('offline')

    apiUp = true
    const status = document.querySelector('[data-slot="api-status"]')!
    fireEvent.click(
      within(status as HTMLElement).getByRole('button', {
        name: 'Tentar novamente',
      }),
    )
    await expectApi('online')
  })

  it('uma análise válida restabelece a API tida como indisponível', async () => {
    let apiUp = false
    installFetch({
      health: () => (apiUp ? okHealth() : networkError()),
      analyze: () => json(readExample('responses', '01_forca_bruta.json')),
    })
    render(<AnalysisPage />)
    await expectApi('offline')

    apiUp = true
    pickSampleAndRun(/Força bruta/)
    expect((await screen.findAllByText(/Execução #1/)).length).toBeGreaterThan(
      0,
    )
    await expectApi('online')
  })
})

describe('useApiHealth · reportOffline (QA-01)', () => {
  const ok = {
    ok: true,
    status: 200,
    requestId: null,
    data: { status: 'ok', version: '1.0.0' },
  } as const

  it('marca offline e a resposta de saúde mais antiga não a sobrescreve', async () => {
    const resolvers: Array<(value: unknown) => void> = []
    const health = vi.fn(
      () => new Promise((resolve) => resolvers.push(resolve)),
    ) as unknown as ApiClient['health']
    const { result } = renderHook(() => useApiHealth({ health }))

    act(() => result.current.reportOffline())
    expect(result.current.health).toEqual({ status: 'offline' })

    await act(async () => {
      resolvers[0]?.(ok)
      await Promise.resolve()
    })
    expect(result.current.health).toEqual({ status: 'offline' })
  })

  it('um retry posterior ainda restabelece o estado online', async () => {
    const health = vi
      .fn()
      .mockResolvedValue(ok) as unknown as ApiClient['health']
    const { result } = renderHook(() => useApiHealth({ health }))
    await waitFor(() => expect(result.current.health.status).toBe('online'))

    act(() => result.current.reportOffline())
    expect(result.current.health).toEqual({ status: 'offline' })

    act(() => result.current.retry())
    await waitFor(() =>
      expect(result.current.health).toEqual({
        status: 'online',
        version: '1.0.0',
      }),
    )
  })
})
