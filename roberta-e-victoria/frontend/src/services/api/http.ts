import type { ApiErrorCode, ErrorDetail } from '@/types/api'
import { isApiError } from './response-guards'

export interface ResponseMetadata {
  status: number
  requestId: string | null
}

export type HttpFailure =
  | ({
      kind: 'api'
      code: ApiErrorCode
      message: string
      details: ErrorDetail[]
    } & ResponseMetadata)
  | ({ kind: 'http' | 'invalid-response'; message: string } & ResponseMetadata)
  | ({
      kind: 'network' | 'cancelled'
      message: string
    } & Partial<ResponseMetadata>)
  | { kind: 'configuration' | 'invalid-request'; message: string }

export type HttpResult<T> =
  ({ ok: true; data: T } & ResponseMetadata) | { ok: false; error: HttpFailure }

function normalizeBaseUrl(baseUrl: string | undefined): string | null {
  const value = baseUrl?.trim()
  if (!value || !/^https?:\/\//i.test(value) || /[?#]/.test(value)) return null

  try {
    const parsed = new URL(value)
    return parsed.username || parsed.password
      ? null
      : parsed.href.replace(/\/+$/, '')
  } catch {
    return null
  }
}

function interrupted(
  error: unknown,
  signal: AbortSignal | null | undefined,
  metadata?: ResponseMetadata,
): { ok: false; error: HttpFailure } {
  if (
    signal?.aborted ||
    (error instanceof Error && error.name === 'AbortError')
  ) {
    return {
      ok: false,
      error: {
        kind: 'cancelled',
        message: 'Requisição cancelada.',
        ...metadata,
      },
    }
  }
  return {
    ok: false,
    error: {
      kind: 'network',
      message: 'Falha de comunicação com a API.',
      ...metadata,
    },
  }
}

function unreadableResponse(
  isSuccessful: boolean,
  metadata: ResponseMetadata,
): { ok: false; error: HttpFailure } {
  return isSuccessful
    ? {
        ok: false,
        error: {
          kind: 'invalid-response',
          message: 'A API retornou uma resposta incompatível.',
          ...metadata,
        },
      }
    : {
        ok: false,
        error: {
          kind: 'http',
          message: `A API respondeu com HTTP ${metadata.status}.`,
          ...metadata,
        },
      }
}

export function createHttpClient(configuredBaseUrl: string | undefined) {
  const baseUrl = normalizeBaseUrl(configuredBaseUrl)

  return async function requestJson<T>(
    path: string,
    options: RequestInit,
    isExpected: (value: unknown) => value is T,
  ): Promise<HttpResult<T>> {
    if (options.signal?.aborted) return interrupted(undefined, options.signal)
    if (!baseUrl) {
      return {
        ok: false,
        error: {
          kind: 'configuration',
          message:
            'Configure VITE_API_BASE_URL com uma URL HTTP ou HTTPS válida.',
        },
      }
    }

    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}`, {
        ...options,
        credentials: 'omit',
        cache: 'no-store',
      })
    } catch (error) {
      return interrupted(error, options.signal)
    }

    const metadata = {
      status: response.status,
      requestId: response.headers.get('X-Request-ID'),
    }
    if (options.signal?.aborted)
      return interrupted(undefined, options.signal, metadata)

    let bytes: ArrayBuffer
    try {
      bytes = await response.arrayBuffer()
    } catch (error) {
      const result = interrupted(error, options.signal, metadata)
      return response.ok || result.error.kind === 'cancelled'
        ? result
        : unreadableResponse(false, metadata)
    }
    if (options.signal?.aborted)
      return interrupted(undefined, options.signal, metadata)

    let payload: unknown
    try {
      payload = JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(bytes),
      )
    } catch {
      return unreadableResponse(response.ok, metadata)
    }

    if (!response.ok) {
      return isApiError(payload)
        ? { ok: false, error: { kind: 'api', ...payload.error, ...metadata } }
        : unreadableResponse(false, metadata)
    }

    return isExpected(payload)
      ? { ok: true, data: payload, ...metadata }
      : unreadableResponse(true, metadata)
  }
}
