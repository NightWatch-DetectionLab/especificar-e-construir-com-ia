import { useCallback, useEffect, useState } from 'react'
import { createApiClient, type ApiClient } from '@/services/api/client'

export type ApiHealth =
  | { status: 'checking' }
  | { status: 'online'; version: string }
  | { status: 'offline' }

/** Tempo máximo de espera da verificação antes de tratar a API como indisponível. */
const HEALTH_TIMEOUT_MS = 8000

const defaultClient = createApiClient()

/**
 * Consulta `GET /api/health` pelo cliente existente ao montar e sob demanda.
 * Só lê a disponibilidade; não toca no estado da análise.
 */
export function useApiHealth(
  client: Pick<ApiClient, 'health'> = defaultClient,
) {
  const [health, setHealth] = useState<ApiHealth>({ status: 'checking' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, HEALTH_TIMEOUT_MS)

    client
      .health(controller.signal)
      .then((result) => {
        // Resultado de uma tentativa já cancelada (retry/desmonte) não vale.
        if (controller.signal.aborted && !timedOut) return
        if (result.ok) {
          setHealth({ status: 'online', version: result.data.version })
        } else if (result.error.kind !== 'cancelled' || timedOut) {
          setHealth({ status: 'offline' })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted || timedOut) {
          setHealth({ status: 'offline' })
        }
      })
      .finally(() => clearTimeout(timer))

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [client, attempt])

  const retry = useCallback(() => {
    setHealth({ status: 'checking' })
    setAttempt((value) => value + 1)
  }, [])

  return { health, retry }
}
