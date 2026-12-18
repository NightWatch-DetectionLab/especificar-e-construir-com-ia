import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BatchSelector } from '@/features/ingestion'
import { AnalysisPage } from '@/pages/AnalysisPage'
import { readExample } from './fixtures/api-examples'
import { mockViewport } from './shell-helpers'

// O cliente padrão lê a URL-base ao importar a página.
vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})

const validBatch = JSON.stringify([
  {
    id: 'A',
    timestamp: '2026-12-10T05:00:00Z',
    source_ip: '203.0.113.1',
    username: 'ana',
    status: 'failure',
  },
])
const deepBatch = `{"events":[],"extra":${'['.repeat(10000)}${']'.repeat(10000)}}`

function setup() {
  const onDraftReplaced = vi.fn()
  const { container } = render(
    <BatchSelector
      draft={null}
      origin={null}
      onDraftReplaced={onDraftReplaced}
    />,
  )
  const input = container.querySelector('input[type=file]') as HTMLInputElement
  const zone = container.querySelector('[data-slot="file-drop"]') as Element
  const file = (content: string, name: string) =>
    new File([content], name, { type: 'application/json' })
  return { onDraftReplaced, input, zone, file }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('BatchSelector · JSON profundamente aninhado (SEC-01)', () => {
  it('mostra erro de importação, encerra "Lendo…" e aceita um arquivo válido depois', async () => {
    const { onDraftReplaced, input, file } = setup()

    fireEvent.change(input, {
      target: { files: [file(deepBatch, 'fundo.json')] },
    })
    expect(await screen.findByText('Formato não reconhecido')).toBeVisible()
    expect(screen.getByText(/aninhad/i)).toBeVisible()
    expect(screen.queryByText(/Lendo/)).not.toBeInTheDocument()
    expect(onDraftReplaced).not.toHaveBeenCalled()
    expect(input).toBeEnabled()

    fireEvent.change(input, {
      target: { files: [file(validBatch, 'valido.json')] },
    })
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'valido.json importado: 1 evento.',
      ),
    )
    expect(
      screen.queryByText('Formato não reconhecido'),
    ).not.toBeInTheDocument()
    expect(onDraftReplaced).toHaveBeenCalledTimes(1)
  })

  it('trata o mesmo arquivo solto por arrastar e soltar', async () => {
    const { onDraftReplaced, zone, file } = setup()
    fireEvent.drop(zone, {
      dataTransfer: { files: [file(deepBatch, 'fundo.json')] },
    })
    expect(await screen.findByText('Formato não reconhecido')).toBeVisible()
    expect(screen.queryByText(/Lendo/)).not.toBeInTheDocument()
    expect(onDraftReplaced).not.toHaveBeenCalled()
  })

  it('encerra "Lendo…" mesmo com falha inesperada na importação', async () => {
    const { input } = setup()
    const broken = new File(['x'], 'quebrado.json')
    Object.defineProperty(broken, 'text', {
      value: () => Promise.reject(new Error('falha de leitura')),
    })
    fireEvent.change(input, { target: { files: [broken] } })
    expect(
      await screen.findByText('Não foi possível ler o arquivo'),
    ).toBeVisible()
    expect(screen.queryByText(/Lendo/)).not.toBeInTheDocument()
  })
})

describe('AnalysisPage · importação profunda que falha (SEC-01)', () => {
  it('preserva o resultado e a origem da execução anterior', async () => {
    mockViewport(1440)
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              String(input).endsWith('/api/health')
                ? { status: 'ok', version: '0.1.0' }
                : readExample('responses', '01_forca_bruta.json'),
            ),
            { headers: { 'Content-Type': 'application/json' } },
          ),
        ),
      ),
    )
    render(<AnalysisPage />)
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    fireEvent.click(
      within(nav).getByRole('button', { name: /^Amostras e importação/ }),
    )
    fireEvent.click(screen.getByRole('radio', { name: /Força bruta/ }))
    fireEvent.click(
      screen.getAllByRole('button', { name: /Executar análise/ })[0]!,
    )
    expect((await screen.findAllByText(/Execução #1/)).length).toBeGreaterThan(
      0,
    )

    fireEvent.click(
      within(nav).getByRole('button', { name: /^Amostras e importação/ }),
    )
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    fireEvent.change(input, {
      target: {
        files: [
          new File([deepBatch], 'fundo.json', { type: 'application/json' }),
        ],
      },
    })
    expect(
      await screen.findByText('Formato não reconhecido'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Lendo/)).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Força bruta/ })).toBeChecked()
    fireEvent.click(within(nav).getByRole('button', { name: /^Painel/ }))
    expect(screen.getAllByText(/Execução #1/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/AUTH-001/).length).toBeGreaterThan(0)
  })
})
