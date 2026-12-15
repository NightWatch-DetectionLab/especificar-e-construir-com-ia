import { MAX_EVENTS, MAX_REQUEST_BODY_BYTES } from '@/features/ingestion/limits'
import type { SerializedAnalysisRequest } from '@/services/api/client'
import type { AnalyzeRequest } from '@/types/analysis'

export type AnalysisDraft =
  | { kind: 'compatible'; request: AnalyzeRequest }
  | { kind: 'imported'; payload: unknown }

export interface SubmittedSnapshot {
  readonly executionId: number
  readonly payload: unknown
}

export type SubmissionFailure = {
  kind: 'event-limit' | 'body-limit' | 'invalid-request'
  message: string
}

type PreparedSubmission =
  | {
      ok: true
      snapshot: SubmittedSnapshot
      request: SerializedAnalysisRequest
    }
  | { ok: false; error: SubmissionFailure }

function freezeJson(value: unknown): void {
  if (value === null || typeof value !== 'object') return
  const children: unknown[] = Object.values(value)
  for (const child of children) freezeJson(child)
  Object.freeze(value)
}

export function prepareSubmission(
  draft: AnalysisDraft,
  executionId: number,
): PreparedSubmission {
  try {
    const json = JSON.stringify(
      draft.kind === 'compatible' ? draft.request : draft.payload,
    )
    if (json === undefined) throw new Error('Missing JSON')

    if (new TextEncoder().encode(json).byteLength > MAX_REQUEST_BODY_BYTES) {
      return {
        ok: false,
        error: {
          kind: 'body-limit',
          message: 'O corpo JSON excede o limite de 2 MiB.',
        },
      }
    }

    const payload: unknown = JSON.parse(json)
    if (
      typeof payload === 'object' &&
      payload !== null &&
      'events' in payload &&
      Array.isArray(payload.events) &&
      payload.events.length > MAX_EVENTS
    ) {
      return {
        ok: false,
        error: {
          kind: 'event-limit',
          message: 'O lote excede o limite de 10.000 eventos.',
        },
      }
    }

    freezeJson(payload)
    return {
      ok: true,
      snapshot: Object.freeze({ executionId, payload }),
      request: { json },
    }
  } catch {
    return {
      ok: false,
      error: {
        kind: 'invalid-request',
        message: 'Os dados da análise não puderam ser convertidos em JSON.',
      },
    }
  }
}
