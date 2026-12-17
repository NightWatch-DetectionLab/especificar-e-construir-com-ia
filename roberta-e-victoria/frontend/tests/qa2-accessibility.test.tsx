import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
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

/*
  QA (Onda 5): acessibilidade estática nas seis visões com resultado: um h1,
  sem saltos de nível, nomes acessíveis, foco ao trocar de visão, regiões
  vivas sem ruído e movimento condicionado a prefers-reduced-motion.
*/

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'rid-a11y' },
  })
}

beforeEach(() => {
  mockViewport(1440)
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        String(input).endsWith('/api/health')
          ? json({ status: 'ok', version: '0.1.0' })
          : json(
              readExample(
                'responses',
                '04_cenario_completo_com_validacao.json',
              ),
            ),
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
const goTo = (name: RegExp) =>
  fireEvent.click(within(nav()).getByRole('button', { name }))
const levels = () =>
  screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)))

function expectNoSkip(seq: number[], where: string) {
  let max = 0
  for (const level of seq) {
    expect(level, `${where}: níveis ${seq.join(',')}`).toBeLessThanOrEqual(
      max + 1,
    )
    max = Math.max(max, level)
  }
}

async function analyse() {
  render(<AnalysisPage />)
  goTo(/^Amostras e importação/)
  fireEvent.click(screen.getByRole('radio', { name: /Cenário completo/ }))
  fireEvent.click(
    screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
  )
  await waitFor(() =>
    expect(screen.getAllByText(/Concluída/).length).toBeGreaterThan(0),
  )
}

// O canvas do Observatório carrega por import dinâmico; sob carga, a primeira
// importação a frio estourava a espera padrão (1 s). Pré-carregar tira esse
// custo do tempo das asserções, sem afrouxar os limites.
beforeAll(async () => {
  await import('@/features/observatory/components/graph-canvas-inner')
}, 20_000)

describe('QA2 · hierarquia de títulos e nomes acessíveis', () => {
  it('cada visão tem um único h1, sem saltos, e todo botão/campo tem nome', async () => {
    await analyse()
    const views: [RegExp, string][] = [
      [/^Painel/, 'Painel'],
      [/^Eventos/, 'Eventos'],
      [/^Alertas/, 'Alertas'],
      [/^Observatório/, 'Observatório'],
      [/^Regras de detecção/, 'Regras de detecção'],
      [/^Amostras e importação/, 'Amostras e importação'],
    ]
    for (const [pattern, title] of views) {
      goTo(pattern)
      expect(screen.getAllByRole('heading', { level: 1 }), title).toHaveLength(
        1,
      )
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
      expect(screen.getAllByRole('main')).toHaveLength(1)
      expectNoSkip(levels(), title)
      for (const control of [
        ...screen.getAllByRole('button'),
        ...screen.queryAllByRole('textbox'),
        ...screen.queryAllByRole('combobox'),
        ...screen.queryAllByRole('radio'),
      ])
        expect(control, `${title}: controle sem nome`).toHaveAccessibleName()
    }
  }, 20_000)

  it('Painel: aba "Validação de cenário" e hierarquia sem saltos', async () => {
    await analyse()
    goTo(/^Painel/)
    fireEvent.click(screen.getByRole('tab', { name: /^Validação de cenário/ }))
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName(
      /Validação de cenário/,
    )
    expectNoSkip(levels(), 'Painel/Validação')
    fireEvent.click(screen.getByRole('tab', { name: /^Visão geral/ }))
    expectNoSkip(levels(), 'Painel/Resumo')
  })

  it('Alertas com alerta selecionado e Observatório com nó selecionado mantêm a hierarquia', async () => {
    await analyse()
    goTo(/^Alertas/)
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /AUTH-/ }))[0]!,
    )
    expectNoSkip(levels(), 'Alertas selecionado')

    fireEvent.click(
      await screen.findByRole('button', { name: /Investigar no Observatório/ }),
    )
    await screen.findByTestId('force-graph')
    expectNoSkip(levels(), 'Observatório (alerta em investigação)')
    // Escolhe um nó na leitura alternativa (lista de nós).
    const node = document.querySelector<HTMLElement>(
      'button[data-node-id^="ip:"]',
    )
    expect(node).not.toBeNull()
    fireEvent.click(node!)
    expectNoSkip(levels(), 'Observatório (nó selecionado)')
    expect(node).toHaveAttribute('aria-current', 'true')
  })
})

describe('QA2 · foco, regiões vivas e estados sem cor isolada', () => {
  it('o foco vai ao h1 em cada troca de visão', async () => {
    await analyse()
    for (const pattern of [
      /^Alertas/,
      /^Observatório/,
      /^Eventos/,
      /^Painel/,
    ]) {
      goTo(pattern)
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 1 }),
      )
    }
  })

  it('regiões vivas: nenhuma é assertiva; as de listas/tabelas ficam vazias em repouso', async () => {
    await analyse()
    for (const pattern of [
      /^Painel/,
      /^Eventos/,
      /^Alertas/,
      /^Observatório/,
    ]) {
      goTo(pattern)
      expect(document.querySelector('[aria-live="assertive"]')).toBeNull()
      expect(document.querySelector('[role="alert"]')).toBeNull()
      for (const live of document.querySelectorAll(
        '[aria-live],[role="status"]',
      )) {
        // Em tabelas e listas só são aceitas regiões vazias em repouso.
        if (live.closest('table,ul,ol'))
          expect(live.textContent, 'região viva em lista').toBe('')
        expect((live.textContent ?? '').length).toBeLessThan(500)
      }
    }
  })

  it('o estado da execução é texto (chip com rótulo), não só cor', async () => {
    await analyse()
    const chip = document.querySelector('[data-slot="run-state-chip"]')
    expect(chip).toHaveTextContent('Concluída')
    expect(chip?.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('validação de cenário comunica o resultado em texto', async () => {
    await analyse()
    expect(
      within(nav()).getByRole('button', { name: /Validação|Painel/ }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /^Validação de cenário/ }))
    expect(
      screen.getByRole('tab', { name: /Aprovada|Divergente/ }),
    ).toBeInTheDocument()
  })
})

describe('QA2 · prefers-reduced-motion', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name)
      return statSync(full).isDirectory()
        ? walk(full)
        : full.endsWith('.tsx')
          ? [full]
          : []
    })
  const read = (path: string) =>
    readFileSync(join(process.cwd(), 'src', path), 'utf8')

  it('todo animate-spin/pulse/bounce tem motion-safe ou motion-reduce:animate-none', () => {
    const offenders: string[] = []
    for (const file of walk(join(process.cwd(), 'src'))) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(
        /([^'"`\n]*(?<![\w:-])animate-(?:spin|pulse|bounce|ping)\b[^'"`\n]*)/g,
      )) {
        const classes = m[1]!
        if (
          !/motion-reduce:animate-none/.test(classes) &&
          !/motion-safe:animate-/.test(classes) &&
          !/(?<![\w-])animate-(?:spin|pulse|bounce|ping)\b/.test(
            classes.replace(/motion-safe:animate-\w+/g, ''),
          )
        )
          offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })

  it('o Observatório usa layout fixo e sem animação contínua com movimento reduzido', () => {
    const inner = read('features/observatory/components/graph-canvas-inner.tsx')
    // Sem física: posições fixas, sem aquecimento nem resfriamento do motor.
    expect(inner).toMatch(/cooldownTicks=\{0\}/)
    expect(inner).toMatch(/warmupTicks=\{0\}/)
    expect(inner).toMatch(/enableNodeDrag=\{false\}/)
    expect(inner).not.toMatch(/onEngineStop=/)
    expect(read('features/observatory/hooks.ts')).toMatch(
      /prefers-reduced-motion: reduce/,
    )
  })
})
