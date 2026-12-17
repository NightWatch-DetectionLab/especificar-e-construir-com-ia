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
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// O cliente padrão lê a URL-base ao importar a página.
vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})

registerShellCleanup()

/*
  QA (Onda 3): fluxo completo na página com fetch simulado, casos de borda,
  privacidade e hierarquia de títulos nas cinco visões.
*/

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'rid-qa' },
  })
}

function installFetch(analyze: (init: RequestInit) => Response) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('/api/health'))
      return Promise.resolve(json({ status: 'ok', version: '0.1.0' }))
    return Promise.resolve(analyze(init ?? {}))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const respond01 = () => json(readExample('responses', '01_forca_bruta.json'))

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
const run = () =>
  fireEvent.click(
    screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
  )

function chooseFile(content: string, name = 'lote.json') {
  navTo(/^Amostras e importação/)
  fireEvent.change(screen.getByLabelText(/Importar arquivo JSON/), {
    target: {
      files: [new File([content], name, { type: 'application/json' })],
    },
  })
}

beforeEach(() => mockViewport(1440))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function completeSample01() {
  pickSample(/Força bruta/)
  run()
  await screen.findAllByText(/Execução #1/)
  await waitFor(() =>
    expect(screen.queryByText('Analisando…')).not.toBeInTheDocument(),
  )
}

describe('QA · hierarquia de títulos nas cinco visões', () => {
  function headingLevels(): number[] {
    return screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)))
  }
  function expectNoSkip(levels: number[]) {
    expect(levels.filter((l) => l === 1)).toHaveLength(1)
    expect(levels[0]).toBe(1)
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]!).toBeLessThanOrEqual(1)
    })
  }

  it('um único h1 em todas as visões, depois da execução', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    for (const view of [
      'Lote',
      'Resultado',
      'Alertas e evidências',
      'Eventos',
      'Validação de cenário',
    ]) {
      goTo(view)
      expect(
        screen.getAllByRole('heading', { level: 1 }),
        `visão ${view}`,
      ).toHaveLength(1)
    }
  })

  // ACHADO (média): salto de nível h1 → h3 nas visões Lote e Resultado
  // (batch-preview.tsx:38 e results-overview.tsx:52/121 usam <h3> sem h2
  // intermediário sob o <h1> do RunHeader). Quando corrigido, remova `.fails`.
  it('Lote: sem saltos de nível sob o h1', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    pickSample(/Força bruta/)
    await screen.findByText('Prévia do lote')
    expectNoSkip(headingLevels())
  })

  it('Resultado: sem saltos de nível sob o h1', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    goTo('Resultado')
    expectNoSkip(headingLevels())
  })

  it('Eventos e Validação: sem saltos de nível', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    goTo('Eventos')
    expectNoSkip(headingLevels())
    goTo('Validação de cenário')
    expectNoSkip(headingLevels())
  })

  // ACHADO (média): alert-detail.tsx:49 usa <h3> (e :101 <h4>) sob o <h1>
  // do RunHeader sem <h2>; sequência observada 1,3,4. Remova `.fails` ao corrigir.
  it('Alertas: sem saltos de nível com um alerta selecionado', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    goTo('Alertas e evidências')
    fireEvent.click(await screen.findByRole('button', { name: /AUTH-001/ }))
    expectNoSkip(headingLevels())
  })
})

describe('QA · foco ao trocar de visão e landmarks', () => {
  it('o foco vai ao h1 ao trocar de visão e há exatamente um <main>', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    expect(screen.getAllByRole('main')).toHaveLength(1)
    pickSample(/Força bruta/)
    await screen.findByText('Prévia do lote')
    goTo('Eventos')
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    )
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0)
  })
})

describe('QA · estados válidos não usam role="alert"', () => {
  it('lote vazio (events: []) é resultado válido, sem alerta e sem erro', async () => {
    const empty = {
      summary: {
        total_events: 0,
        failed_events: 0,
        successful_events: 0,
        total_alerts: 0,
        alerts_by_rule: { 'AUTH-001': 0, 'AUTH-002': 0, 'AUTH-003': 0 },
      },
      alerts: [],
      message: 'Nenhum evento recebido.',
      validation: null,
      rules: (
        readExample('responses', '05_sem_alertas.json') as { rules: unknown }
      ).rules,
    }
    const fetchMock = installFetch(() => json(empty))
    render(<AnalysisPage />)
    chooseFile('{"events": []}', 'vazio.json')
    await screen.findByText('Prévia do lote')
    run()
    expect((await screen.findAllByText('Concluída')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    const sent = fetchMock.mock.calls.find(([u]) =>
      String(u).endsWith('/analyze'),
    )
    expect(JSON.parse(String(sent![1]!.body))).toEqual({ events: [] })
    for (const view of [
      'Alertas e evidências',
      'Eventos',
      'Validação de cenário',
    ]) {
      goTo(view)
      expect(screen.queryByRole('alert'), view).not.toBeInTheDocument()
    }
  })

  it('cancelar uma execução não deixa erro na tela', async () => {
    installFetch(
      () => new Promise<Response>(() => undefined) as unknown as Response,
    )
    render(<AnalysisPage />)
    pickSample(/Força bruta/)
    run()
    const cancel = await screen.findByRole('button', { name: 'Cancelar' })
    fireEvent.click(cancel)
    expect(
      (await screen.findAllByRole('button', { name: /Executar análise/ }))[0]!,
    ).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('QA · lote inválido importado como arquivo (amostra 06)', () => {
  it('a API rejeita com 422; a importação local aceita e a UI mostra os detalhes', async () => {
    const raw = readFileSync(
      resolve('..', 'examples', 'requests', '06_lote_invalido.json'),
      'utf8',
    )
    installFetch(() =>
      json(readExample('responses', '06_lote_invalido.json'), 422),
    )
    render(<AnalysisPage />)
    chooseFile(raw, '06_lote_invalido.json')
    // importação não rejeita: validar é papel da API
    await screen.findByText('Prévia do lote')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    run()
    const alert = await screen.findByRole('alert')
    expect(alert).toBeInTheDocument()
    expect(screen.getByText(/VALIDATION_ERROR/)).toBeInTheDocument()
    expect(document.body.textContent).toContain('Campo obrigatório ausente')
    // lote preservado: a prévia continua disponível ao voltar
    goTo('Lote')
    expect(screen.getByText('Prévia do lote')).toBeInTheDocument()
  })

  it('arquivo malformado é falha de importação, sem chamar /analyze', async () => {
    const fetchMock = installFetch(respond01)
    render(<AnalysisPage />)
    chooseFile('{ isto não é json', 'ruim.json')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/analyze')),
    ).toHaveLength(0)
    expect(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    ).toBeDisabled()
  })
})

describe('QA · seleção de evidências por execução', () => {
  it('a seleção da execução #1 não destaca nada na execução #2', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    goTo('Alertas e evidências')
    fireEvent.click(await screen.findByRole('button', { name: /AUTH-001/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: /Ver eventos relacionados/ }),
    )
    const table = await screen.findByRole('table')
    const highlighted = (t: HTMLElement) =>
      within(t)
        .getAllByRole('row')
        .slice(1)
        .filter((row) => within(row).queryByText('Evidência'))
    expect(highlighted(table)).toHaveLength(5)

    run() // execução #2 do mesmo rascunho
    await screen.findAllByText(/Execução #2/)
    await waitFor(() =>
      expect(screen.queryByText('Analisando…')).not.toBeInTheDocument(),
    )
    goTo('Eventos')
    expect(highlighted(await screen.findByRole('table'))).toHaveLength(0)
  })

  it('alerta AUTH-001 (username nulo) não exibe "null" nem "undefined"', async () => {
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    goTo('Alertas e evidências')
    fireEvent.click(await screen.findByRole('button', { name: /AUTH-001/ }))
    const main = screen.getByRole('main')
    expect(main.textContent).not.toMatch(/\bnull\b|\bundefined\b|NaN/)
  })

  it('AUTH-003 (failure_count nulo) não exibe "null" nem "NaN"', async () => {
    installFetch(() =>
      json(readExample('responses', '03_login_fora_do_horario.json')),
    )
    render(<AnalysisPage />)
    pickSample(/fora do horário/i)
    run()
    await screen.findAllByText(/Execução #1/)
    goTo('Alertas e evidências')
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /AUTH-003/ }))[0]!,
    )
    expect(screen.getByRole('main').textContent).not.toMatch(
      /\bnull\b|\bundefined\b|NaN/,
    )
  })
})

describe('QA · privacidade', () => {
  it('nenhum dado de análise é gravado em Storage, cookies ou IndexedDB', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const open = vi.fn()
    vi.stubGlobal('indexedDB', { open })
    installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    goTo('Alertas e evidências')
    fireEvent.click(await screen.findByRole('button', { name: /AUTH-001/ }))
    goTo('Eventos')
    goTo('Validação de cenário')

    // só a preferência de tema pode ser persistida
    for (const [key] of setItem.mock.calls) expect(key).toBe('nightwatch-theme')
    expect(open).not.toHaveBeenCalled()
    expect(document.cookie).toBe('')
    expect(window.sessionStorage.length).toBe(0)
    for (let i = 0; i < window.localStorage.length; i++)
      expect(window.localStorage.key(i)).toBe('nightwatch-theme')
  })

  it('requisição omite credenciais e não usa cache', async () => {
    const fetchMock = installFetch(respond01)
    render(<AnalysisPage />)
    await completeSample01()
    const call = fetchMock.mock.calls.find(([u]) =>
      String(u).endsWith('/analyze'),
    )
    expect(call![1]).toMatchObject({ credentials: 'omit', cache: 'no-store' })
  })
})
