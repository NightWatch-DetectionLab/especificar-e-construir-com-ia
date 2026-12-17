import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { AnalysisPage } from '@/pages/AnalysisPage'
import { readExample } from './fixtures/api-examples'
import { mockViewport, registerShellCleanup } from './shell-helpers'

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})
// O canvas não renderiza em jsdom.
vi.mock('react-force-graph-2d', () => ({
  default: () => <div data-testid="force-graph" />,
}))
registerShellCleanup()

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'r1' },
  })

beforeEach(() => {
  mockViewport(1440)
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        String(input).endsWith('/api/health')
          ? json({ status: 'ok', version: '0.1.0' })
          : json(readExample('responses', '01_forca_bruta.json')),
      ),
    ),
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const nav = () =>
  screen.getByRole('navigation', { name: 'Navegação principal' })

// O canvas do Observatório carrega por import dinâmico; sob carga, a primeira
// importação a frio estourava a espera padrão (1 s). Pré-carregar tira esse
// custo do tempo das asserções, sem afrouxar os limites.
beforeAll(async () => {
  await import('@/features/observatory/components/graph-canvas-inner')
}, 20_000)

describe('AnalysisPage · Observatório', () => {
  it('alerta → Observatório (com o mesmo alerta) → de volta a Alertas', async () => {
    render(<AnalysisPage />)
    fireEvent.click(
      within(nav()).getByRole('button', { name: /^Amostras e importação/ }),
    )
    fireEvent.click(screen.getByRole('radio', { name: /Força bruta/ }))
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    await waitFor(() =>
      expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0),
    )

    fireEvent.click(within(nav()).getByRole('button', { name: /^Alertas/ }))
    fireEvent.click(await screen.findByRole('button', { name: /AUTH-001/ }))
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Investigar no Observatório/,
      }),
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'Observatório' }),
    ).toBeInTheDocument()
    expect(await screen.findByTestId('force-graph')).toBeInTheDocument()

    fireEvent.click(
      await screen.findByRole('button', { name: /Abrir em Alertas/ }),
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'Alertas' }),
    ).toBeInTheDocument()
  })

  it('sem análise, o Observatório mostra estado vazio (não erro)', () => {
    render(<AnalysisPage />)
    fireEvent.click(within(nav()).getByRole('button', { name: 'Observatório' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Observatório' }),
    ).toBeInTheDocument()
  })
})
