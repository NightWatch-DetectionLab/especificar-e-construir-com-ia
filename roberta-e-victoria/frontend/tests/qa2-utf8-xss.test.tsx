import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AlertsView } from '@/features/alerts'
import { ResultsOverview } from '@/features/analysis/components'
import { prepareSubmission } from '@/features/analysis/submission'
import { buildTimeline } from '@/features/analysis/timeline'
import { EventsExplorer } from '@/features/events'
import { importJsonFile, MAX_REQUEST_BODY_BYTES } from '@/features/ingestion'
import { ObservatoryView } from '@/features/observatory'
import type { Alert } from '@/types/analysis'
import { completedState, resultFromSample, withAlerts } from './alerts-helpers'

// O canvas não renderiza em jsdom.
vi.mock('react-force-graph-2d', () => ({
  default: () => <div data-testid="force-graph" />,
}))

/*
  QA (Onda 5): dados não ASCII e hostis atravessam importação → payload →
  exibição como texto puro. O React escapa o texto; estes testes travam isso
  contra regressões (HTML dinâmico, rótulos HTML do grafo).
*/

afterEach(cleanup)

const XSS = '<img src=x onerror="window.__xss=1">'
const NAMES = [
  'joão',
  'müller',
  '李雷',
  'ana😀',
  XSS,
  '"><script>window.__xss=1</script>',
]

function event(i: number, username: string, ip = `10.0.0.${i + 1}`) {
  return {
    id: `E${i}`,
    timestamp: `2026-12-09T12:0${i}:00Z`,
    source_ip: ip,
    username,
    status: i % 2 === 0 ? 'failure' : 'success',
  }
}

function hostileResult() {
  const events = NAMES.map((name, i) => event(i, name))
  const alerts: Alert[] = NAMES.map((name, i) => ({
    rule_id: 'AUTH-002',
    rule_name: 'Success After Failures',
    message: `Sucesso após falhas da conta ${name}`,
    source_ip: `10.0.0.${i + 1}`,
    username: name,
    start_time: '2026-12-09T12:00:00Z',
    end_time: '2026-12-09T12:05:00Z',
    failure_count: 1,
    evidence_ids: [`E${i}`],
  }))
  return withAlerts(resultFromSample('05'), alerts, { events })
}

function expectInert(container: HTMLElement) {
  expect(container.querySelector('img')).toBeNull()
  expect(container.querySelector('script')).toBeNull()
  expect(container.querySelector('[onerror]')).toBeNull()
  expect((window as unknown as { __xss?: number }).__xss).toBeUndefined()
}

describe('QA2 · texto puro: nenhum dado do usuário vira HTML', () => {
  it('Eventos exibe contas não ASCII e HTML hostil como texto', () => {
    const { container } = render(
      <EventsExplorer state={completedState(hostileResult())} />,
    )
    expectInert(container)
    expect(container.textContent).toContain('joão')
    expect(container.textContent).toContain('müller')
    expect(container.textContent).toContain('李雷')
    expect(container.textContent).toContain('ana😀')
    expect(container.textContent).toContain(XSS)
  })

  it('Alertas (lista e detalhe com evidências) exibe tudo como texto', () => {
    const result = hostileResult()
    const { container } = render(
      <AlertsView
        state={completedState(result)}
        selectedAlertId={`${result.snapshot.executionId}:4`}
        onSelectAlert={() => undefined}
        onShowEvents={() => undefined}
      />,
    )
    expectInert(container)
    expect(container.textContent).toContain(XSS)
    expect(container.textContent).toContain('李雷')
  })

  it('Painel (resumo) não interpreta mensagens nem contas hostis', () => {
    const { container } = render(
      <ResultsOverview state={completedState(hostileResult())} />,
    )
    expectInert(container)
  })

  it('Observatório (nós, leitura alternativa e detalhe) é texto puro; o grafo não usa rótulo HTML', () => {
    const result = hostileResult()
    const { container } = render(
      <ObservatoryView
        state={completedState(result)}
        selectedAlertId={`${result.snapshot.executionId}:4`}
      />,
    )
    expectInert(container)
    expect(container.textContent).toContain(XSS)
    // Selecionar um nó pela leitura alternativa mantém tudo inerte.
    fireEvent.click(screen.getByRole('button', { name: 'Leitura alternativa' }))
    for (const button of screen.getAllByRole('button', { name: /李雷/ }))
      fireEvent.click(button)
    expectInert(container)
    expect(container.textContent).toContain('李雷')
  })

  it('o gráfico temporal ignora itens malformados sem quebrar e nunca renderiza dados brutos', () => {
    const payload = {
      events: [
        null,
        42,
        'texto',
        [],
        { timestamp: XSS, status: 'success' },
        { timestamp: '2026-12-09T12:00:00Z', status: XSS },
        { timestamp: '2026-12-09T12:00:00', status: 'success' }, // sem fuso
        { timestamp: '2026-12-09T12:00:00Z', status: 'success' },
        { timestamp: '2026-12-09T12:07:00+00:00', status: 'failure' },
      ],
    }
    const timeline = buildTimeline(payload)
    expect(timeline.counted).toBe(2)
    expect(timeline.ignored).toBe(7)

    const result = withAlerts(resultFromSample('05'), [], payload)
    const { container } = render(
      <ResultsOverview state={completedState(result)} />,
    )
    expectInert(container)
    expect(
      container.querySelector('[data-slot="timeline-ignored"]'),
    ).toHaveTextContent('7 eventos ignorados')
  })

  it.each([
    ['sem events', {}],
    ['events não é lista', { events: 'x' }],
    ['payload nulo', null],
    ['payload é lista', [1, 2]],
    ['lote vazio', { events: [] }],
  ])('gráfico temporal com %s mostra estado vazio, não erro', (_, payload) => {
    const result = withAlerts(resultFromSample('05'), [], payload)
    const { container } = render(
      <ResultsOverview state={completedState(result)} />,
    )
    expect(
      container.querySelector('[data-slot="timeline-empty"]'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('QA2 · UTF-8 da importação ao corpo da requisição', () => {
  const batch = {
    events: NAMES.slice(0, 4).map((name, i) => event(i, name, '203.0.113.7')),
  }

  function utf8File(text: string, withBom = false): File {
    const body = new TextEncoder().encode(text)
    const bytes = withBom ? new Uint8Array([0xef, 0xbb, 0xbf, ...body]) : body
    return new File([bytes], 'lote.json', { type: 'application/json' })
  }

  it.each([false, true])(
    'arquivo UTF-8 (BOM: %s) preserva joão, müller, 李雷 e emoji até o JSON enviado',
    async (bom) => {
      const imported = await importJsonFile(
        utf8File(JSON.stringify(batch), bom),
      )
      expect(imported.ok).toBe(true)
      if (!imported.ok) return
      const submission = prepareSubmission(imported.draft, 1)
      expect(submission.ok).toBe(true)
      if (!submission.ok) return
      const sent: { events: { username: string }[] } = JSON.parse(
        submission.request.json,
      )
      expect(sent.events.map((e) => e.username)).toEqual(NAMES.slice(0, 4))
      expect(submission.snapshot.payload).toEqual(batch)
      // A conta enviada é a mesma exibida: nada de normalização silenciosa.
      expect(submission.request.json).toContain('李雷')
      expect(submission.request.json).toContain('😀')
    },
  )

  it('o limite de 2 MiB conta bytes UTF-8, não caracteres', () => {
    // 800 mil caracteres CJK < 2 MiB em caracteres, mas ~2,4 MB em bytes.
    const username = '李'.repeat(800_000)
    expect(username.length).toBeLessThan(MAX_REQUEST_BODY_BYTES)
    const result = prepareSubmission(
      { kind: 'imported', payload: { events: [event(0, username)] } },
      1,
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('body-limit')
  })

  it('substitutos isolados não derrubam a preparação (JSON bem formado)', () => {
    const result = prepareSubmission(
      { kind: 'imported', payload: { events: [event(0, 'x\ud800y')] } },
      1,
    )
    expect(result.ok).toBe(true)
  })
})
