import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useApiHealth } from '@/features/health/useApiHealth'
import type { ApiClient } from '@/services/api/client'

const okResult = {
  ok: true,
  status: 200,
  requestId: null,
  data: { status: 'ok', version: '1.0.0' },
} as const

const cancelled = {
  ok: false,
  error: { kind: 'cancelled', message: 'cancelada' },
} as const

/** Cliente cuja chamada só termina quando o sinal é abortado (resultado "cancelled"). */
function hangingClient() {
  const signals: AbortSignal[] = []
  const health = vi.fn(
    (signal?: AbortSignal) =>
      new Promise((resolve) => {
        if (signal) signals.push(signal)
        signal?.addEventListener('abort', () => resolve(cancelled))
      }),
  ) as unknown as ApiClient['health']
  return { client: { health }, signals }
}

describe('useApiHealth · tempo e cancelamento', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('trata a API como indisponível ao estourar o tempo limite', async () => {
    const { client } = hangingClient()
    const { result } = renderHook(() => useApiHealth(client))
    expect(result.current.health).toEqual({ status: 'checking' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000)
    })
    expect(result.current.health).toEqual({ status: 'offline' })
  })

  it('não deixa timer pendente nem muda o estado ao desmontar', async () => {
    const { client, signals } = hangingClient()
    const { unmount } = renderHook(() => useApiHealth(client))
    unmount()

    expect(signals[0]?.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('aborta a verificação anterior ao tentar de novo', async () => {
    const { client, signals } = hangingClient()
    const { result } = renderHook(() => useApiHealth(client))

    act(() => result.current.retry())
    expect(signals).toHaveLength(2)
    expect(signals[0]?.aborted).toBe(true)
    expect(signals[1]?.aborted).toBe(false)
    expect(result.current.health).toEqual({ status: 'checking' })
    // Resultado cancelado da primeira tentativa não vira "offline".
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.health).toEqual({ status: 'checking' })
  })

  it('um sucesso tardio da tentativa anterior não sobrepõe a nova verificação', async () => {
    const resolvers: Array<(value: unknown) => void> = []
    const health = vi.fn(
      () => new Promise((resolve) => resolvers.push(resolve)),
    ) as unknown as ApiClient['health']
    const { result } = renderHook(() => useApiHealth({ health }))

    act(() => result.current.retry())
    await act(async () => {
      resolvers[0]?.(okResult)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.health).toEqual({ status: 'checking' })
  })
})
