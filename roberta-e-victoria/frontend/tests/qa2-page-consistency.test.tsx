import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  act,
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

/*
  QA (Onda 5): consistência entre visões. O fetch de /api/analyze fica
  pendente até o teste resolvê-lo, e respeita o AbortSignal como o navegador.
*/

const response01 = readExample('responses', '01_forca_bruta.json')
const response05 = readExample('responses', '05_sem_alertas.json')

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'rid-q2' },
  })
}

interface Call {
  body: string
  signal: AbortSignal | undefined
  resolve: (response: Response) => void
  reject: (error: unknown) => void
}
let calls: Call[] = []

beforeEach(() => {
  calls = []
  mockViewport(1440)
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/api/health'))
        return Promise.resolve(json({ status: 'ok', version: '0.1.0' }))
      return new Promise<Response>((resolve, reject) => {
        const signal = init?.signal ?? undefined
        signal?.addEventListener('abort', () =>
          reject(new DOMException('Aborted', 'AbortError')),
        )
        calls.push({ body: String(init?.body), signal, resolve, reject })
      })
    }),
  )
  render(<AnalysisPage />)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const nav = () =>
  screen.getByRole('navigation', { name: 'Navegação principal' })
const goTo = (name: RegExp | string) =>
  fireEvent.click(within(nav()).getByRole('button', { name }))
const h1 = () => screen.getByRole('heading', { level: 1 })
const headerText = () =>
  document.querySelector('[data-slot="run-header"]')?.textContent ?? ''
const runButton = () =>
  screen.getAllByRole('button', { name: /Executar análise/ })[0]!

async function respond(index: number, body: unknown, status = 200) {
  await act(async () => {
    calls[index]!.resolve(json(body, status))
    await Promise.resolve()
  })
}

function loadSample(name: RegExp) {
  goTo(/^Amostras e importação/)
  fireEvent.click(screen.getByRole('radio', { name }))
}

async function runFirst(body: unknown = response01) {
  loadSample(/Força bruta/)
  fireEvent.click(runButton())
  await waitFor(() => expect(calls).toHaveLength(1))
  await respond(0, body)
  await waitFor(() =>
    expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0),
  )
}

// O canvas do Observatório carrega por import dinâmico; sob carga, a primeira
// importação a frio estourava a espera padrão (1 s). Pré-carregar tira esse
// custo do tempo das asserções, sem afrouxar os limites.
beforeAll(async () => {
  await import('@/features/observatory/components/graph-canvas-inner')
}, 20_000)

describe('QA2 · trocar de visão durante a execução e a resposta chegar', () => {
  it.each([
    ['Alertas', /^Alertas/],
    ['Eventos', /^Eventos/],
    ['Observatório', /^Observatório/],
  ] as const)(
    'executar → %s → resposta chega: a visão exibe a execução #1',
    async (title, pattern) => {
      loadSample(/Força bruta/)
      fireEvent.click(runButton())
      await waitFor(() => expect(calls).toHaveLength(1))

      goTo(pattern)
      expect(h1()).toHaveTextContent(title)
      // Em andamento nenhuma visão mostra resultado nem erro.
      expect(screen.queryByRole('alert')).toBeNull()
      expect(screen.queryByRole('table')).toBeNull()
      expect(screen.queryByTestId('force-graph')).toBeNull()

      await respond(0, response01)
      await waitFor(() =>
        expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0),
      )
      expect(h1()).toHaveTextContent(title)
      if (title === 'Observatório')
        expect(await screen.findByTestId('force-graph')).toBeInTheDocument()
      if (title === 'Alertas')
        expect(
          await screen.findByRole('button', { name: /AUTH-001/ }),
        ).toBeInTheDocument()
    },
  )

  it('cancelar e depois a resposta tardia chegar não publica resultado em nenhuma visão', async () => {
    loadSample(/Força bruta/)
    fireEvent.click(runButton())
    await waitFor(() => expect(calls).toHaveLength(1))
    goTo(/^Observatório/)
    fireEvent.click(screen.getByRole('button', { name: /^Cancelar/ }))
    expect(calls[0]!.signal?.aborted).toBe(true)

    // Resposta tardia (já abortada) não pode ressuscitar a execução.
    await act(async () => {
      calls[0]!.resolve(json(response01))
      await Promise.resolve()
    })
    expect(screen.queryByText(/Execução #1/)).toBeNull()
    expect(screen.queryByTestId('force-graph')).toBeNull()
    goTo(/^Alertas/)
    expect(
      await screen.findByText('Lote pronto, sem execução'),
    ).toBeInTheDocument()
    goTo(/^Painel/)
    expect(screen.getAllByText('Pronto para análise').length).toBeGreaterThan(0)
  })

  it('com a execução em andamento, lote e regras ficam bloqueados (não há troca de rascunho no meio)', async () => {
    loadSample(/Força bruta/)
    fireEvent.click(runButton())
    await waitFor(() => expect(calls).toHaveLength(1))
    goTo(/^Amostras e importação/)
    expect(screen.getByRole('radio', { name: /Sem alertas/ })).toBeDisabled()
  })
})

describe('QA2 · snapshot, reexecução e edição do rascunho', () => {
  it('editar as regras depois de executar não altera o resultado publicado', async () => {
    await runFirst()
    goTo(/^Alertas/)
    const before = (await screen.findAllByRole('button', { name: /AUTH-/ }))
      .length

    goTo(/^Regras de detecção/)
    const field = screen.getAllByRole('textbox', {
      name: /Mínimo de falhas/,
    })[0]!
    fireEvent.change(field, { target: { value: '9' } })

    // Aviso de divergência no cabeçalho; resultado e execução intactos.
    expect(
      screen.getByText(/O lote ou os parâmetros mudaram desde a execução #1/),
    ).toBeInTheDocument()
    expect(headerText()).toMatch(/Execução #1/)
    goTo(/^Alertas/)
    expect(
      (await screen.findAllByRole('button', { name: /AUTH-/ })).length,
    ).toBe(before)
    expect(calls).toHaveLength(1)

    // Reexecutar envia o rascunho editado e substitui o resultado (#2).
    fireEvent.click(runButton())
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(calls[1]!.body).toContain('"min_failures":9')
    expect(calls[0]!.body).not.toContain('"min_failures":9')
    await respond(1, response05)
    await waitFor(() =>
      expect(screen.getAllByText(/Execução #2/).length).toBeGreaterThan(0),
    )
    expect(headerText()).not.toMatch(/Execução #1/)
    expect(headerText()).toMatch(/Execução #2/)
    expect(
      screen.queryByText(/mudaram desde a execução/),
    ).not.toBeInTheDocument()
    goTo(/^Alertas/)
    expect(await screen.findByText('Nenhum alerta gerado')).toBeInTheDocument()
  })

  it('seleção de alerta e destaque de eventos da execução #1 não vazam para a #2 (Alertas, Eventos e Observatório)', async () => {
    await runFirst()
    goTo(/^Alertas/)
    fireEvent.click(await screen.findByRole('button', { name: /AUTH-001/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: /Ver eventos relacionados/ }),
    )
    expect(h1()).toHaveTextContent('Eventos')
    expect(screen.getByText(/evento(s)? destacado/)).toBeInTheDocument()

    // Reexecuta o mesmo lote: nova execução (#2) com a mesma resposta.
    fireEvent.click(runButton())
    await waitFor(() => expect(calls).toHaveLength(2))
    await respond(1, response01)
    await waitFor(() =>
      expect(screen.getAllByText(/Execução #2/).length).toBeGreaterThan(0),
    )

    goTo(/^Eventos/)
    expect(screen.queryByText(/evento(s)? destacado/)).toBeNull()

    goTo(/^Alertas/)
    expect(
      await screen.findByText('Nenhum alerta selecionado'),
    ).toBeInTheDocument()
    for (const item of screen.getAllByRole('button', { name: /AUTH-001/ }))
      expect(item).not.toHaveAttribute('aria-current')

    goTo(/^Observatório/)
    expect(
      screen.queryByText(/não pertence a esta execução/),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/Alerta em investigação/)).toBeNull()
  })

  it('execução rejeitada (422) após um resultado remove o resultado antigo de todas as visões', async () => {
    await runFirst()
    fireEvent.click(runButton())
    await waitFor(() => expect(calls).toHaveLength(2))
    await respond(1, readExample('responses', '06_lote_invalido.json'), 422)
    await screen.findAllByRole('heading', { name: /rejeit|inválid|validação/i })

    for (const name of [/^Alertas/, /^Observatório/, /^Eventos/]) {
      goTo(name)
      expect(screen.queryByText(/Execução #1/)).toBeNull()
      expect(screen.queryByTestId('force-graph')).toBeNull()
    }
  })

  it('falha de transporte vira estado de erro com ação de nova tentativa, sem resultado', async () => {
    loadSample(/Força bruta/)
    fireEvent.click(runButton())
    await waitFor(() => expect(calls).toHaveLength(1))
    await act(async () => {
      calls[0]!.reject(new TypeError('Failed to fetch'))
      await Promise.resolve()
    })
    expect(
      await screen.findByText('Falha de comunicação com a API'),
    ).toBeInTheDocument()
    goTo(/^Observatório/)
    expect(screen.queryByTestId('force-graph')).toBeNull()
    expect(h1()).toHaveTextContent('Observatório')
  })
})
