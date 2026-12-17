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
vi.mock('react-force-graph-2d', () => ({
  default: () => <div data-testid="force-graph" />,
}))
registerShellCleanup()

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'r-demo' },
  })

function installFetch(options: { apiOnline: boolean }) {
  const mock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input)
    if (!options.apiOnline) return Promise.reject(new TypeError('offline'))
    if (url.endsWith('/api/health'))
      return Promise.resolve(json({ status: 'ok', version: '0.1.0' }))
    return Promise.resolve(
      json(readExample('responses', '04_cenario_completo_com_validacao.json')),
    )
  })
  vi.stubGlobal('fetch', mock)
  return mock
}
const analyzeCalls = (mock: ReturnType<typeof installFetch>) =>
  mock.mock.calls.filter(([url]) => String(url).endsWith('/analyze')).length

const nav = () =>
  screen.getByRole('navigation', { name: 'Navegação principal' })

beforeEach(() => mockViewport(1440))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// O canvas do Observatório carrega por import dinâmico; sob carga, a primeira
// importação a frio estourava a espera padrão (1 s). Pré-carregar tira esse
// custo do tempo das asserções, sem afrouxar os limites.
beforeAll(async () => {
  await import('@/features/observatory/components/graph-canvas-inner')
}, 20_000)

describe('Experiência inicial · demonstração', () => {
  it('abre no Painel, carrega a amostra 04, executa uma vez e identifica dados sintéticos', async () => {
    const fetchMock = installFetch({ apiOnline: true })
    render(<AnalysisPage autoStartDemo />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Painel' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Dados sintéticos de demonstração'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Cenário de demonstração')).toHaveValue(
      '04_cenario_completo_com_validacao',
    )
    await waitFor(() =>
      expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0),
    )
    expect(analyzeCalls(fetchMock)).toBe(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('a execução é compartilhada e a navegação não reexecuta nem perde o resultado', async () => {
    const fetchMock = installFetch({ apiOnline: true })
    render(<AnalysisPage autoStartDemo />)
    await waitFor(() =>
      expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0),
    )
    for (const name of [
      /^Alertas/,
      /^Eventos/,
      /^Observatório/,
      /^Regras de detecção/,
      /^Amostras e importação/,
      /^Painel/,
    ]) {
      fireEvent.click(within(nav()).getByRole('button', { name }))
    }
    // Troca de tema: nenhuma nova análise.
    fireEvent.click(screen.getByRole('radio', { name: /Escuro/ }))
    expect(analyzeCalls(fetchMock)).toBe(1)
    expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0)
    // Alertas e Painel mostram a mesma execução.
    fireEvent.click(within(nav()).getByRole('button', { name: /^Alertas/ }))
    expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0)
    expect(
      await screen.findByRole('button', { name: /AUTH-001/ }),
    ).toBeInTheDocument()
  })

  it('trocar de cenário carrega o lote, descarta o resultado e não executa sozinho', async () => {
    const fetchMock = installFetch({ apiOnline: true })
    render(<AnalysisPage autoStartDemo />)
    await waitFor(() =>
      expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0),
    )
    fireEvent.change(screen.getByLabelText('Cenário de demonstração'), {
      target: { value: '05_sem_alertas' },
    })
    expect(screen.getByLabelText('Cenário de demonstração')).toHaveValue(
      '05_sem_alertas',
    )
    expect(
      await screen.findByText('Lote pronto, sem execução'),
    ).toBeInTheDocument()
    expect(analyzeCalls(fetchMock)).toBe(1)
    // Execução manual disponível.
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    await waitFor(() => expect(analyzeCalls(fetchMock)).toBe(2))
  })

  it('API indisponível: nada é executado nem inventado, com aviso e execução manual', async () => {
    const fetchMock = installFetch({ apiOnline: false })
    render(<AnalysisPage autoStartDemo />)
    expect(
      await screen.findByText(
        /API indisponível: nenhuma análise foi executada/,
      ),
    ).toBeInTheDocument()
    expect(analyzeCalls(fetchMock)).toBe(0)
    expect(screen.queryByText(/Execução #1/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Cenário de demonstração')).toHaveValue(
      '04_cenario_completo_com_validacao',
    )
  })

  it('sem a opção, a página continua vazia até a pessoa escolher um lote', () => {
    const fetchMock = installFetch({ apiOnline: true })
    render(<AnalysisPage />)
    expect(screen.getByText('Nenhuma análise executada')).toBeInTheDocument()
    expect(analyzeCalls(fetchMock)).toBe(0)
  })
})
