import type { AnalysisDraft } from '@/features/analysis/submission'
import type { AnalyzeRequest } from '@/types/analysis'
import { AUTH_STATUSES } from '@/types/events'
import { RULE_IDS_BY_KEY } from '@/types/rules'
import { hasOnlyKeys, isJsonObject, type JsonObject } from './json-shape'

const EVENT_KEYS = ['id', 'timestamp', 'source_ip', 'username', 'status']
const REQUEST_KEYS = ['events', 'rules', 'expected_targets']
const RULE_KEYS = Object.keys(RULE_IDS_BY_KEY)
const RULE_PARAMS: Record<string, readonly string[]> = {
  auth_001: ['min_failures', 'window_seconds'],
  auth_002: ['min_failures', 'window_seconds'],
  auth_003: ['start_time', 'end_time', 'timezone'],
}

const isString = (value: unknown) => typeof value === 'string'
const isNumber = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value)

/** Evento tipável como AuthEvent (forma, não regras de negócio). */
export function isTypedEvent(value: unknown): boolean {
  return (
    isJsonObject(value) &&
    hasOnlyKeys(value, EVENT_KEYS) &&
    isString(value.id) &&
    isString(value.timestamp) &&
    isString(value.source_ip) &&
    isString(value.username) &&
    (AUTH_STATUSES as readonly unknown[]).includes(value.status)
  )
}

function isTypedRules(value: unknown): boolean {
  if (value === undefined) return true
  if (!isJsonObject(value) || !hasOnlyKeys(value, RULE_KEYS)) return false
  return Object.entries(value).every(([key, rule]) => {
    if (rule === undefined) return true
    if (!isJsonObject(rule)) return false
    const params = RULE_PARAMS[key] ?? []
    return Object.entries(rule).every(([name, param]) => {
      if (param === undefined) return true
      if (!params.includes(name)) return false
      return key === 'auth_003' ? isString(param) : isNumber(param)
    })
  })
}

function isTypedTargets(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (!isJsonObject(value) || !hasOnlyKeys(value, RULE_KEYS)) return false
  return Object.entries(value).every(([key, list]) => {
    if (list === undefined || list === null) return true
    if (!Array.isArray(list)) return false
    const items: unknown[] = list
    return items.every((item) =>
      key === 'auth_002'
        ? isJsonObject(item) &&
          hasOnlyKeys(item, ['source_ip', 'username']) &&
          isString(item.source_ip) &&
          isString(item.username)
        : isString(item),
    )
  })
}

function isCompatibleRequest(body: JsonObject): boolean {
  return (
    hasOnlyKeys(body, REQUEST_KEYS) &&
    Array.isArray(body.events) &&
    body.events.every(isTypedEvent) &&
    isTypedRules(body.rules) &&
    isTypedTargets(body.expected_targets)
  )
}

/**
 * Classifica um corpo JSON (já no formato envelope). Só vira "compatible"
 * quando é tipável como AnalyzeRequest; do contrário, o material é mantido
 * como está em "imported" para a API validar.
 */
export function draftFromJson(body: unknown): AnalysisDraft {
  if (isJsonObject(body) && isCompatibleRequest(body)) {
    // O teste estrutural acima garante a forma de AnalyzeRequest.
    return { kind: 'compatible', request: body as unknown as AnalyzeRequest }
  }
  return { kind: 'imported', payload: body }
}

/** Corpo atual do rascunho, seja qual for o tipo. */
export function draftBody(draft: AnalysisDraft): unknown {
  return draft.kind === 'compatible' ? draft.request : draft.payload
}
