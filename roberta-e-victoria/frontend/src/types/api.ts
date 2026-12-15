import type { EventId } from './events'

export type ApiErrorCode =
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'PROCESSING_ERROR'
  | 'INTERNAL_ERROR'
  | 'HTTP_ERROR'

export interface ErrorDetail {
  index: number | null
  event_id: EventId | null
  field: string | null
  message: string
}

export interface ApiError {
  error: {
    code: ApiErrorCode
    message: string
    details: ErrorDetail[]
  }
}

export interface HealthResponse {
  status: 'ok'
  version: string
}
