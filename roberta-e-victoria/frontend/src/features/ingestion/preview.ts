import type { AnalysisDraft } from '@/features/analysis/submission'
import type { AuthEvent } from '@/types/events'
import { canonicalIp } from '@/lib/ip'
import { draftBody, isTypedEvent } from './draft'
import { isJsonObject } from './json-shape'
import type { BatchOrigin } from './types'

export interface BatchPreviewData {
  origin: BatchOrigin | null
  totalEvents: number
  /** Eventos que não têm a forma de AuthEvent; a API dirá o que há de errado. */
  unrecognizedEvents: number
  failedEvents: number
  successfulEvents: number
  /** Horários (texto original) do primeiro e do último evento com timestamp legível. */
  firstTimestamp: string | null
  lastTimestamp: string | null
  distinctIps: number
  distinctAccounts: number
  bodyBytes: number
}

function eventsOf(draft: AnalysisDraft): unknown[] {
  const body = draftBody(draft)
  return isJsonObject(body) && Array.isArray(body.events) ? body.events : []
}

/** Métricas calculadas só do lote em memória. Tolera eventos malformados. */
export function buildBatchPreview(
  draft: AnalysisDraft,
  origin: BatchOrigin | null,
): BatchPreviewData {
  const events = eventsOf(draft)
  const ips = new Set<string>()
  const accounts = new Set<string>()
  let failed = 0
  let succeeded = 0
  let unrecognized = 0
  let first: { ms: number; text: string } | null = null
  let last: { ms: number; text: string } | null = null

  for (const item of events) {
    if (!isTypedEvent(item)) {
      unrecognized += 1
      continue
    }
    const event = item as AuthEvent
    if (event.status === 'failure') failed += 1
    else succeeded += 1
    ips.add(canonicalIp(event.source_ip))
    accounts.add(event.username)
    const ms = Date.parse(event.timestamp)
    if (Number.isNaN(ms)) continue
    if (first === null || ms < first.ms) first = { ms, text: event.timestamp }
    if (last === null || ms > last.ms) last = { ms, text: event.timestamp }
  }

  const json = JSON.stringify(draftBody(draft)) as string | undefined
  const bodyBytes =
    json === undefined ? 0 : new TextEncoder().encode(json).byteLength

  return {
    origin,
    totalEvents: events.length,
    unrecognizedEvents: unrecognized,
    failedEvents: failed,
    successfulEvents: succeeded,
    firstTimestamp: first?.text ?? null,
    lastTimestamp: last?.text ?? null,
    distinctIps: ips.size,
    distinctAccounts: accounts.size,
    bodyBytes,
  }
}

const UNITS = ['B', 'KiB', 'MiB'] as const

export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  const text = unit === 0 ? String(value) : value.toFixed(1).replace('.', ',')
  return `${text} ${UNITS[unit]}`
}
