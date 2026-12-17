export const AUTH_STATUSES = ['success', 'failure'] as const

export type AuthStatus = (typeof AUTH_STATUSES)[number]
export type EventId = string

export interface AuthEvent {
  id: EventId
  /** ISO 8601 timestamp with an explicit timezone. */
  timestamp: string
  source_ip: string
  username: string
  status: AuthStatus
}
