import { useCallback, useEffect, useRef, useState } from 'react'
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
 * Só lê a disponibilidade; não toca no estado da análise. Sem polling:
 * `reportOffline` deixa quem observa uma falha real de comunicação (por
 * exemplo, a análise) marcar a API como indisponível sem nova consulta.
 */
export function useApiHealth(
  client: Pick<ApiClient, 'health'> = defaultClient,
) {
  const [health, setHealth] = useState<ApiHealth>({ status: 'checking' })
  const [attempt, setAttempt] = useState(0)
  const current = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    current.current = controller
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
      if (current.current === controller) current.current = null
    }
  }, [client, attempt])

  const retry = useCallback(() => {
    setHealth({ status: 'checking' })
    setAttempt((value) => value + 1)
  }, [])

  /**
   * Falha real de comunicação observada fora da verificação. Cancela a
   * consulta em andamento (o resultado dela é mais antigo que esta
   * observação e não pode sobrescrevê-la) e marca a API como indisponível.
   */
  const reportOffline = useCallback(() => {
    current.current?.abort()
    setHealth({ status: 'offline' })
  }, [])

  return { health, retry, reportOffline }
}
