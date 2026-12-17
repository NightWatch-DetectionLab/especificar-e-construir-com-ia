import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { draftFromJson } from '@/features/ingestion/draft'
import { draftBody } from '@/features/ingestion'
import { useAnalysis } from '@/features/analysis/useAnalysis'
import { createApiClient, type ApiClient } from '@/services/api/client'
import type { HttpResult } from '@/services/api/http'
import type { AnalyzeResponse } from '@/types/analysis'
import { readExample } from './fixtures/api-examples'

/*
  QA (Onda 3): cancelamento, concorrência e vínculo resultado ↔ snapshot,
  exercitados no hook `useAnalysis` com um cliente cujas respostas são
  resolvidas manualmente.
*/

const request01 = readExample('requests', '01_forca_bruta.json')
const request05 = readExample('requests', '05_sem_alertas.json')
const response01 = readExample(
  'responses',
  '01_forca_bruta.json',
) as AnalyzeResponse
const response05 = readExample(
  'responses',
  '05_sem_alertas.json',
) as AnalyzeResponse

type Analyze = ApiClient['analyze']
type Result = HttpResult<AnalyzeResponse>

function ok(data: AnalyzeResponse, requestId = 'req-x'): Result {
  return { ok: true, data, status: 200, requestId }
}

interface Pending {
  resolve: (value: Result) => void
  signal: AbortSignal | undefined
  body: string
}

/** Cliente que deixa cada chamada pendente até o teste resolvê-la. */
function deferredClient() {
  const calls: Pending[] = []
  const analyze = vi.fn<Analyze>((request, signal) => {
    return new Promise<Result>((resolve) => {
      calls.push({
        resolve,
        signal,
        body: 'json' in request ? request.json : JSON.stringify(request),
      })
    })
  })
  return { client: { analyze }, calls, analyze }
}

afterEach(cleanup)

describe('useAnalysis · concorrência e cancelamento', () => {
  it('resposta obsoleta (execução #1) não sobrescreve a execução #2', async () => {
    const { client, calls } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))

    let first!: Promise<void>
    let second!: Promise<void>
    act(() => {
      first = result.current.run()
    })
    act(() => {
      second = result.current.run()
    })
    expect(calls).toHaveLength(2)
    // a execução #1 foi abortada ao iniciar a #2
    expect(calls[0]!.signal?.aborted).toBe(true)
    expect(calls[1]!.signal?.aborted).toBe(false)

    // a resposta da #2 chega primeiro; a da #1 (obsoleta) chega depois
    await act(async () => {
      calls[1]!.resolve(ok(response05, 'req-2'))
      await second
    })
    await act(async () => {
      calls[0]!.resolve(ok(response01, 'req-1'))
      await first
    })

    const { state } = result.current
    expect(state.status).toBe('completed')
    if (state.status !== 'completed') return
    expect(state.result.snapshot.executionId).toBe(2)
    expect(state.result.requestId).toBe('req-2')
    expect(state.result.response.summary.total_alerts).toBe(0)
  })

  it('resposta obsoleta que chega ANTES da vigente também é ignorada', async () => {
    const { client, calls } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    let first!: Promise<void>
    act(() => {
      first = result.current.run()
    })
    act(() => {
      void result.current.run()
    })

    await act(async () => {
      calls[0]!.resolve(ok(response01))
      await first
    })
    expect(result.current.state.status).toBe('running')
    if (result.current.state.status === 'running')
      expect(result.current.state.snapshot.executionId).toBe(2)
  })

  it('cancelar descarta a resposta tardia e volta a "ready" sem erro', async () => {
    const { client, calls } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    let pending!: Promise<void>
    act(() => {
      pending = result.current.run()
    })
    act(() => result.current.cancel())

    expect(calls[0]!.signal?.aborted).toBe(true)
    expect(result.current.state.status).toBe('ready')

    await act(async () => {
      calls[0]!.resolve(ok(response01))
      await pending
    })
    expect(result.current.state.status).toBe('ready')
  })

  it('cancelar sem execução em andamento não altera o estado', () => {
    const { client } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    const before = result.current.state
    act(() => result.current.cancel())
    expect(result.current.state).toBe(before)
  })

  it('resultado "cancelled" do cliente nunca vira falha', async () => {
    const analyze = vi.fn<Analyze>(() =>
      Promise.resolve({
        ok: false,
        error: { kind: 'cancelled', message: 'Requisição cancelada.' },
      } as Result),
    )
    const { result } = renderHook(() => useAnalysis({ analyze }))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    await act(async () => {
      await result.current.run()
    })
    expect(result.current.state.status).toBe('ready')
  })

  it('trocar o lote durante a execução invalida a requisição e o resultado', async () => {
    const { client, calls } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    let pending!: Promise<void>
    act(() => {
      pending = result.current.run()
    })
    const other = draftFromJson(request05)
    act(() => result.current.replaceDraft(other))
    expect(calls[0]!.signal?.aborted).toBe(true)

    await act(async () => {
      calls[0]!.resolve(ok(response01))
      await pending
    })
    expect(result.current.state.status).toBe('ready')
    expect(result.current.state.draft).toBe(other)
  })

  it('desmontar durante a execução aborta a requisição', () => {
    const { client, calls } = deferredClient()
    const { result, unmount } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    act(() => {
      void result.current.run()
    })
    unmount()
    expect(calls[0]!.signal?.aborted).toBe(true)
  })

  it('editar o rascunho depois de concluir não altera o snapshot enviado', async () => {
    const { client, calls } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    let pending!: Promise<void>
    act(() => {
      pending = result.current.run()
    })
    await act(async () => {
      calls[0]!.resolve(ok(response01))
      await pending
    })

    const sentBefore = calls[0]!.body
    const edited = draftFromJson({
      ...(request01 as object),
      rules: { auth_001: { min_failures: 9, window_seconds: 60 } },
    })
    act(() => result.current.updateDraft(edited))

    const { state } = result.current
    expect(state.status).toBe('completed')
    if (state.status !== 'completed') return
    expect(JSON.stringify(state.result.snapshot.payload)).toBe(sentBefore)
    expect(JSON.stringify(draftBody(state.draft))).not.toBe(sentBefore)
    expect(Object.isFrozen(state.result.snapshot.payload)).toBe(true)
  })

  it('reexecutar após editar envia o rascunho novo e gera #2 vinculado a ele', async () => {
    const { client, calls } = deferredClient()
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    let first!: Promise<void>
    act(() => {
      first = result.current.run()
    })
    await act(async () => {
      calls[0]!.resolve(ok(response01))
      await first
    })
    const edited = draftFromJson({
      ...(request01 as object),
      rules: { auth_001: { min_failures: 9, window_seconds: 60 } },
    })
    act(() => result.current.updateDraft(edited))
    let second!: Promise<void>
    act(() => {
      second = result.current.run()
    })
    // enquanto roda, o estado já aponta para o snapshot #2 (não o resultado #1)
    expect(result.current.state.status).toBe('running')
    expect(calls[1]!.body).toContain('"min_failures":9')
    await act(async () => {
      calls[1]!.resolve(ok(response05))
      await second
    })
    const { state } = result.current
    if (state.status !== 'completed') throw new Error('esperava completed')
    expect(state.result.snapshot.executionId).toBe(2)
    expect(JSON.stringify(state.result.snapshot.payload)).toContain(
      '"min_failures":9',
    )
  })
})

describe('useAnalysis · códigos HTTP do contrato', () => {
  const sampleError = (code: string, message = 'x') => ({
    error: { code, message, details: [] },
  })
  const cases: [number, string, 'rejected' | 'failed'][] = [
    [400, 'INVALID_JSON', 'rejected'],
    [413, 'PAYLOAD_TOO_LARGE', 'rejected'],
    [422, 'VALIDATION_ERROR', 'rejected'],
    [404, 'NOT_FOUND', 'failed'],
    [405, 'METHOD_NOT_ALLOWED', 'failed'],
    [500, 'INTERNAL_ERROR', 'failed'],
  ]

  afterEach(() => vi.unstubAllGlobals())

  it.each(cases)(
    'HTTP %i (%s) vira estado %s e preserva X-Request-ID e rascunho',
    async (status, code, expected) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            new Response(JSON.stringify(sampleError(code)), {
              status,
              headers: {
                'Content-Type': 'application/json',
                'X-Request-ID': 'rid-42',
              },
            }),
          ),
        ),
      )
      const client = createApiClient('http://localhost:8000')
      const { result } = renderHook(() => useAnalysis(client))
      const draft = draftFromJson(request01)
      act(() => result.current.replaceDraft(draft))
      await act(async () => {
        await result.current.run()
      })
      const { state } = result.current
      expect(state.status).toBe(expected)
      expect(state.draft).toBe(draft)
      if (state.status !== 'rejected' && state.status !== 'failed')
        throw new Error('esperava erro')
      expect(state.error).toMatchObject({
        kind: 'api',
        code,
        status,
        requestId: 'rid-42',
      })
    },
  )

  it('falha de rede é "failed/network", distinta de validação da API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    const client = createApiClient('http://localhost:8000')
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    await act(async () => {
      await result.current.run()
    })
    const { state } = result.current
    expect(state.status).toBe('failed')
    if (state.status === 'failed') expect(state.error.kind).toBe('network')
  })

  it('HTTP 502 com corpo HTML vira falha "http", não "rejected"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response('<html>Bad gateway</html>', { status: 502 }),
        ),
      ),
    )
    const client = createApiClient('http://localhost:8000')
    const { result } = renderHook(() => useAnalysis(client))
    act(() => result.current.replaceDraft(draftFromJson(request01)))
    await act(async () => {
      await result.current.run()
    })
    const { state } = result.current
    expect(state.status).toBe('failed')
    if (state.status === 'failed') expect(state.error.kind).toBe('http')
  })
})
