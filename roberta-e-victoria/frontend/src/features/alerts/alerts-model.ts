import {
  identifyAlerts,
  indexSnapshotEvents,
  resolveEvidence,
  type Evidence,
} from '@/features/analysis/evidence'
import type { AnalysisResult } from '@/features/analysis/state'
import type { Alert } from '@/types/analysis'
import type { EventId } from '@/types/events'
import type { RuleId } from '@/types/rules'

export interface AlertItem {
  /** `<executionId>:<posição original>`, de `identifyAlerts`. */
  readonly localId: string
  /** Posição original na resposta da API (base 0). */
  readonly position: number
  readonly alert: Alert
}

export type AlertSortKey = 'original' | 'start' | 'end' | 'failures'
export type SortDirection = 'asc' | 'desc'

export interface AlertFilters {
  readonly query: string
  readonly ruleId: RuleId | null
}

export const EMPTY_FILTERS: AlertFilters = { query: '', ruleId: null }

export interface AlertSort {
  readonly key: AlertSortKey
  readonly direction: SortDirection
}

export const DEFAULT_SORT: AlertSort = { key: 'original', direction: 'asc' }

export function listAlerts(result: AnalysisResult): AlertItem[] {
  return identifyAlerts(result).map(({ localId, alert }, position) => ({
    localId,
    position,
    alert,
  }))
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase('pt-BR')
}

export function hasActiveFilters(filters: AlertFilters): boolean {
  return normalize(filters.query) !== '' || filters.ruleId !== null
}

/** Busca textual local (IP, conta, mensagem, ID da regra) e filtro por regra. */
export function filterAlerts(
  items: readonly AlertItem[],
  filters: AlertFilters,
): AlertItem[] {
  const query = normalize(filters.query)
  return items.filter(({ alert }) => {
    if (filters.ruleId !== null && alert.rule_id !== filters.ruleId)
      return false
    if (query === '') return true
    return [alert.source_ip, alert.username, alert.message, alert.rule_id].some(
      (field) => field !== null && normalize(field).includes(query),
    )
  })
}

function sortValue(item: AlertItem, key: AlertSortKey): number | string | null {
  switch (key) {
    case 'original':
      return item.position
    case 'start':
      return item.alert.start_time
    case 'end':
      return item.alert.end_time
    case 'failures':
      return item.alert.failure_count
  }
}

function compareValues(a: number | string, b: number | string): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  // Timestamps ISO com fuso: compara pelo instante quando válidos.
  const ta = Date.parse(String(a))
  const tb = Date.parse(String(b))
  if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0
}

/**
 * Ordenação local sem mutar a entrada. Valores nulos ficam sempre por último
 * (em qualquer direção) e o desempate é a posição original, então é estável.
 */
export function sortAlerts(
  items: readonly AlertItem[],
  sort: AlertSort,
): AlertItem[] {
  const sign = sort.direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    const va = sortValue(a, sort.key)
    const vb = sortValue(b, sort.key)
    if (va === null && vb === null) return a.position - b.position
    if (va === null) return 1
    if (vb === null) return -1
    const order = compareValues(va, vb) * sign
    return order !== 0 ? order : a.position - b.position
  })
}

export function visibleAlerts(
  items: readonly AlertItem[],
  filters: AlertFilters,
  sort: AlertSort,
): AlertItem[] {
  return sortAlerts(filterAlerts(items, filters), sort)
}

export type ResolvedEvidence = Evidence & {
  /** Quantos OUTROS alertas do mesmo resultado citam este evento. */
  readonly sharedWith: number
}

/**
 * Resolve as evidências de um alerta com o snapshot do MESMO resultado.
 * `event: null` significa "não encontrado no lote enviado".
 */
export function resolveAlertEvidence(
  result: AnalysisResult,
  localId: string,
): ResolvedEvidence[] {
  const items = listAlerts(result)
  const target = items.find((item) => item.localId === localId)
  if (!target) return []

  const usage = new Map<EventId, number>()
  for (const { alert } of items) {
    for (const id of new Set(alert.evidence_ids)) {
      usage.set(id, (usage.get(id) ?? 0) + 1)
    }
  }

  const index = indexSnapshotEvents(result.snapshot)
  return resolveEvidence(target.alert.evidence_ids, index).map((evidence) => ({
    ...evidence,
    sharedWith: Math.max(0, (usage.get(evidence.id) ?? 1) - 1),
  }))
}
