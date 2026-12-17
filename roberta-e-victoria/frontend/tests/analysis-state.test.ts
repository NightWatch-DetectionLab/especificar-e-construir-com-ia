import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  analysisReducer,
  initialAnalysisState,
  summarizeResult,
} from '@/features/analysis/state'
import {
  prepareSubmission,
  type AnalysisDraft,
} from '@/features/analysis/submission'
import { useAnalysis } from '@/features/analysis/useAnalysis'
import type { ApiClient } from '@/services/api/client'
import type { HttpResult } from '@/services/api/http'
import { isAnalyzeResponse } from '@/services/api/response-guards'
import type { AnalyzeResponse } from '@/types/analysis'
import { readExample } from './fixtures/api-examples'

const bruteForce = '01_forca_bruta.json'
const noAlerts = '05_sem_alertas.json'
const divergent = '04_cenario_completo_com_validacao.json'
const emptyDraft: AnalysisDraft = {
  kind: 'compatible',
  request: { events: [] },
}

function draftFor(filename: string): AnalysisDraft {
  return { kind: 'imported', payload: readExample('requests', filename) }
}

function success(filename: string) {
  const data = readExample('responses', filename)
  if (!isAnalyzeResponse(data)) throw new Error('Invalid response fixture')
  return { ok: true, data, status: 200, requestId: 'analysis-7' } as const
}

function start(run: () => Promise<void>) {
  let running = Promise.resolve()
  act(() => {
    running = run()
  })
  return running
}

function deferred() {
  let resolve!: (value: HttpResult<AnalyzeResponse>) => void
  const promise = new Promise<HttpResult<AnalyzeResponse>>((finish) => {
    resolve = finish
  })
  return { promise, resolve }
}

describe('Estado da análise', () => {
  it('distingue ausência de lote de um lote vazio e permite reinicializar', async () => {
    const analyze = vi.fn<ApiClient['analyze']>()
    const { result } = renderHook(() => useAnalysis({ analyze }))
    expect(result.current.state).toEqual(initialAnalysisState)

    await act(result.current.run)
    expect(analyze).not.toHaveBeenCalled()
    act(() => result.current.replaceDraft(emptyDraft))
    expect(result.current.state).toEqual({ status: 'ready', draft: emptyDraft })
    act(result.current.reset)
    expect(result.current.state).toEqual(initialAnalysisState)
  })

  it('registra execução e conclusão com o snapshot original após editar a configuração', async () => {
    const response = deferred()
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockReturnValueOnce(response.promise)
    const { result } = renderHook(() => useAnalysis({ analyze }))
    const original = draftFor(bruteForce)
    const edited: AnalysisDraft = {
      kind: 'imported',
      payload: { events: [], rules: { auth_001: { min_failures: 3 } } },
    }

    const pending = start(() => {
      result.current.replaceDraft(original)
      return result.current.run()
    })
    expect(result.current.state).toMatchObject({
      status: 'running',
      snapshot: { executionId: 1 },
    })
    act(() => result.current.updateDraft(edited))
    await act(async () => {
      response.resolve(success(bruteForce))
      await pending
    })

    expect(result.current.state).toMatchObject({
      status: 'completed',
      draft: edited,
      result: {
        snapshot: {
          executionId: 1,
          payload: readExample('requests', bruteForce),
        },
        requestId: 'analysis-7',
      },
    })
    const { state } = result.current
    if (state.status !== 'completed')
      throw new Error('Expected completed analysis')
    act(() => result.current.updateDraft(emptyDraft))
    expect(result.current.state).toMatchObject({
      status: 'completed',
      result: state.result,
      draft: emptyDraft,
    })
  })

  it('classifica lote vazio, lote sem alertas e divergência HTTP 200', async () => {
    const noAlertsResponse = success(noAlerts)
    const emptyResponse = {
      ...noAlertsResponse,
      data: {
        ...noAlertsResponse.data,
        summary: {
          ...noAlertsResponse.data.summary,
          total_events: 0,
          failed_events: 0,
          successful_events: 0,
        },
        validation: {
          passed: true,
          rules: [
            {
              rule_id: 'AUTH-001',
              passed: true,
              expected: [],
              detected: [],
              missing: [],
              unexpected: [],
            },
          ],
        },
      },
    } satisfies HttpResult<AnalyzeResponse>
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockResolvedValueOnce(emptyResponse)
      .mockResolvedValueOnce(noAlertsResponse)
      .mockResolvedValueOnce(success(divergent))
    const { result } = renderHook(() => useAnalysis({ analyze }))

    for (const [draft, expected] of [
      [emptyDraft, { alerts: 'empty-batch', validation: 'passed' }],
      [draftFor(noAlerts), { alerts: 'no-alerts', validation: 'absent' }],
      [draftFor(divergent), { alerts: 'with-alerts', validation: 'diverged' }],
    ] as const) {
      act(() => result.current.replaceDraft(draft))
      await act(result.current.run)
      const { state } = result.current
      if (state.status !== 'completed')
        throw new Error('Expected completed analysis')
      expect(summarizeResult(state.result.response)).toEqual(expected)
    }
  })

  it('distingue rejeição da API, falha de comunicação e rejeição local', async () => {
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockResolvedValueOnce({
        ok: false,
        error: {
          kind: 'api',
          code: 'VALIDATION_ERROR',
          status: 422,
          requestId: 'err',
          message: 'Lote rejeitado.',
          details: [],
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        error: { kind: 'network', message: 'Falha de comunicação.' },
      })
    const { result } = renderHook(() => useAnalysis({ analyze }))

    act(() => result.current.replaceDraft(draftFor('06_lote_invalido.json')))
    await act(result.current.run)
    expect(result.current.state).toMatchObject({
      status: 'rejected',
      error: { kind: 'api', status: 422 },
      snapshot: { executionId: 1 },
    })
    expect(analyze.mock.calls[0]?.[0]).toEqual({
      json: JSON.stringify(readExample('requests', '06_lote_invalido.json')),
    })

    await act(result.current.run)
    expect(result.current.state).toMatchObject({
      status: 'failed',
      error: { kind: 'network' },
    })

    const circular: { events: []; reference?: unknown } = { events: [] }
    circular.reference = circular
    act(() =>
      result.current.replaceDraft({ kind: 'imported', payload: circular }),
    )
    await act(result.current.run)
    expect(result.current.state).toMatchObject({
      status: 'rejected',
      error: { kind: 'invalid-request' },
      snapshot: null,
    })
    expect(analyze).toHaveBeenCalledTimes(2)
  })

  it('cancela e ignora uma resposta tardia mesmo se o transporte ignorar o sinal', async () => {
    const late = deferred()
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockReturnValueOnce(late.promise)
    const { result } = renderHook(() => useAnalysis({ analyze }))
    act(() => result.current.replaceDraft(draftFor(bruteForce)))
    const running = start(result.current.run)

    act(result.current.cancel)
    expect(analyze.mock.calls[0]?.[1]?.aborted).toBe(true)
    await act(async () => {
      late.resolve(success(bruteForce))
      await running
    })
    expect(result.current.state.status).toBe('ready')
  })

  it('invalida a execução anterior ao trocar de lote ou reinicializar', async () => {
    const beforeReplacement = deferred()
    const beforeReset = deferred()
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockReturnValueOnce(beforeReplacement.promise)
      .mockReturnValueOnce(beforeReset.promise)
    const { result } = renderHook(() => useAnalysis({ analyze }))
    act(() => result.current.replaceDraft(draftFor(bruteForce)))
    const first = start(result.current.run)
    act(() => result.current.replaceDraft(emptyDraft))
    expect(analyze.mock.calls[0]?.[1]?.aborted).toBe(true)
    await act(async () => {
      beforeReplacement.resolve(success(bruteForce))
      await first
    })
    expect(result.current.state).toEqual({ status: 'ready', draft: emptyDraft })

    const second = start(result.current.run)
    act(result.current.reset)
    expect(analyze.mock.calls[1]?.[1]?.aborted).toBe(true)
    await act(async () => {
      beforeReset.resolve(success(noAlerts))
      await second
    })
    expect(result.current.state).toEqual(initialAnalysisState)
  })

  it('publica apenas o reenvio quando as respostas chegam fora de ordem', async () => {
    const first = deferred()
    const second = deferred()
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { result } = renderHook(() => useAnalysis({ analyze }))
    act(() => result.current.replaceDraft(draftFor(bruteForce)))
    const previous = start(result.current.run)
    act(() => result.current.updateDraft(draftFor(divergent)))
    const current = start(result.current.run)
    expect(analyze.mock.calls[0]?.[1]?.aborted).toBe(true)
    expect(analyze.mock.calls[1]?.[1]?.aborted).toBe(false)

    await act(async () => {
      second.resolve(success(divergent))
      await current
    })
    const published = result.current.state
    expect(published).toMatchObject({
      status: 'completed',
      result: {
        snapshot: { executionId: 2 },
        response: { validation: { passed: false } },
      },
    })
    await act(async () => {
      first.resolve(success(bruteForce))
      await previous
    })
    expect(result.current.state).toBe(published)
  })

  it('aborta o envio pendente ao desmontar o hook', async () => {
    const response = deferred()
    const analyze = vi
      .fn<ApiClient['analyze']>()
      .mockReturnValueOnce(response.promise)
    const { result, unmount } = renderHook(() => useAnalysis({ analyze }))
    act(() => result.current.replaceDraft(draftFor(bruteForce)))
    const running = start(result.current.run)
    const lastState = result.current.state

    unmount()
    expect(analyze.mock.calls[0]?.[1]?.aborted).toBe(true)
    response.resolve(success(bruteForce))
    await running
    expect(result.current.state).toBe(lastState)
  })

  it('ignora até uma action tardia entregue diretamente ao reducer', () => {
    const ready = analysisReducer(initialAnalysisState, {
      type: 'draft/replaced',
      draft: emptyDraft,
    })
    const submission = prepareSubmission(emptyDraft, 2)
    if (!submission.ok) throw new Error('Expected valid submission')
    const running = analysisReducer(ready, {
      type: 'analysis/started',
      snapshot: submission.snapshot,
    })
    const oldResult = success(bruteForce)
    expect(
      analysisReducer(running, {
        type: 'analysis/completed',
        executionId: 1,
        response: oldResult.data,
        status: oldResult.status,
        requestId: oldResult.requestId,
      }),
    ).toBe(running)
  })
})
