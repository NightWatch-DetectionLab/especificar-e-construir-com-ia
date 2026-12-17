import type { Alert } from '@/types/analysis'
import { AUTH_STATUSES, type AuthEvent, type EventId } from '@/types/events'
import type { AnalysisResult } from './state'
import type { SubmittedSnapshot } from './submission'

type EventIndex = ReadonlyMap<EventId, Readonly<AuthEvent>>

export type Evidence =
  { id: EventId; event: Readonly<AuthEvent> } | { id: EventId; event: null }

function isAuthEvent(value: unknown): value is AuthEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'timestamp' in value &&
    typeof value.timestamp === 'string' &&
    'source_ip' in value &&
    typeof value.source_ip === 'string' &&
    'username' in value &&
    typeof value.username === 'string' &&
    'status' in value &&
    AUTH_STATUSES.some((status) => status === value.status)
  )
}

export function indexSnapshotEvents({
  payload,
}: SubmittedSnapshot): EventIndex {
  const index = new Map<EventId, Readonly<AuthEvent>>()
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('events' in payload) ||
    !Array.isArray(payload.events)
  ) {
    return index
  }

  const events: unknown[] = payload.events
  for (const event of events) {
    if (isAuthEvent(event) && !index.has(event.id)) index.set(event.id, event)
  }
  return index
}

export function resolveEvidence(
  evidenceIds: readonly EventId[],
  index: EventIndex,
): Evidence[] {
  return evidenceIds.map((id) => ({ id, event: index.get(id) ?? null }))
}

export function identifyAlerts(
  result: AnalysisResult,
): { localId: string; alert: Alert }[] {
  return result.response.alerts.map((alert, originalIndex) => ({
    localId: `${result.snapshot.executionId}:${originalIndex}`,
    alert,
  }))
}
