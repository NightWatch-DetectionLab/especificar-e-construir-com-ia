import type { AnalysisDraft } from '@/features/analysis/submission'
import { draftBody, draftFromJson } from '@/features/ingestion/draft'
import { isJsonObject, type JsonObject } from '@/features/ingestion/json-shape'
import {
  DEFAULT_RULES,
  RULE_IDS_BY_KEY,
  type RuleId,
  type RuleKey,
} from '@/types/rules'

/** Limites documentados em docs/api.md (espelham backend/config.py). */
export const MIN_FAILURES_RANGE = { min: 2, max: 100 } as const
export const WINDOW_SECONDS_RANGE = { min: 1, max: 3600 } as const

export const RULE_KEYS = Object.keys(RULE_IDS_BY_KEY) as RuleKey[]

export type RuleParamName =
  'min_failures' | 'window_seconds' | 'start_time' | 'end_time' | 'timezone'

export const RULE_PARAMS: Record<RuleKey, readonly RuleParamName[]> = {
  auth_001: ['min_failures', 'window_seconds'],
  auth_002: ['min_failures', 'window_seconds'],
  auth_003: ['start_time', 'end_time', 'timezone'],
}

export interface RuleFieldModel {
  name: RuleParamName
  /** Texto exibido: o valor do rascunho ou, se omitido, o padrão. */
  display: string
  /** Falso quando o parâmetro foi omitido e vale o padrão da API. */
  present: boolean
  /** Aviso em português quando o valor parece fora do esperado; null se está ok. */
  warning: string | null
}

export interface RuleModel {
  ruleKey: RuleKey
  ruleId: RuleId
  fields: RuleFieldModel[]
  /** Aviso quando a seção da regra não é um objeto. */
  sectionWarning: string | null
}

const HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/

function defaultOf(key: RuleKey, name: RuleParamName): string | number {
  const defaults: Record<string, string | number> = DEFAULT_RULES[key]
  return defaults[name] ?? ''
}

function displayOf(value: unknown): string {
  if (value === null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return JSON.stringify(value) ?? ''
}

function validTimezone(value: string): boolean {
  if (value === '' || value !== value.trim()) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function minutes(value: unknown): number | null {
  return typeof value === 'string' && HHMM.test(value)
    ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
    : null
}

function warningFor(
  name: RuleParamName,
  value: unknown,
  rule: JsonObject,
): string | null {
  const countRange =
    name === 'min_failures'
      ? MIN_FAILURES_RANGE
      : name === 'window_seconds'
        ? WINDOW_SECONDS_RANGE
        : null
  if (countRange) {
    const ok =
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= countRange.min &&
      value <= countRange.max
    return ok
      ? null
      : `Valor fora do esperado: use um número inteiro de ${countRange.min} a ${countRange.max}.`
  }
  if (name === 'timezone') {
    return typeof value === 'string' && validTimezone(value)
      ? null
      : 'Valor fora do esperado: use um nome de fuso IANA, como America/Sao_Paulo.'
  }
  if (minutes(value) === null) {
    return 'Valor fora do esperado: use o formato HH:MM, de 00:00 a 23:59.'
  }
  if (name === 'end_time') {
    const start = minutes(rule.start_time ?? DEFAULT_RULES.auth_003.start_time)
    const end = minutes(value)
    if (start !== null && end !== null && end <= start) {
      return 'Valor fora do esperado: o fim precisa ser maior que o início.'
    }
  }
  return null
}

export function bodyOf(draft: AnalysisDraft): JsonObject | null {
  const body = draftBody(draft)
  return isJsonObject(body) ? body : null
}

function rulesSection(body: JsonObject): JsonObject | null {
  return isJsonObject(body.rules) ? body.rules : null
}

/** Estado exibível das três regras a partir do rascunho (padrões nas omissões). */
export function readRules(draft: AnalysisDraft): RuleModel[] {
  const body = bodyOf(draft)
  const rules = body ? rulesSection(body) : null
  const rulesMalformed = body !== null && body.rules !== undefined && !rules

  return RULE_KEYS.map((ruleKey) => {
    const raw = rules?.[ruleKey]
    const rule = isJsonObject(raw) ? raw : null
    const malformed =
      rulesMalformed || (rules !== null && raw !== undefined && !rule)
    return {
      ruleKey,
      ruleId: RULE_IDS_BY_KEY[ruleKey],
      sectionWarning: malformed
        ? 'A configuração desta regra não está no formato esperado e será enviada como está.'
        : null,
      fields: RULE_PARAMS[ruleKey].map((name) => {
        const present = rule !== null && rule[name] !== undefined
        const value = present ? rule[name] : defaultOf(ruleKey, name)
        return {
          name,
          present,
          display: malformed
            ? String(defaultOf(ruleKey, name))
            : displayOf(value),
          warning: malformed ? null : warningFor(name, value, rule ?? {}),
        }
      }),
    }
  })
}

/** Texto digitado vira número quando é numérico; vazio vira null; o resto fica como texto. */
export function parseFieldText(name: RuleParamName, text: string): unknown {
  if (name === 'min_failures' || name === 'window_seconds') {
    if (text.trim() === '') return null
    const number = Number(text)
    return Number.isFinite(number) ? number : text
  }
  return text
}

function withRules(
  draft: AnalysisDraft,
  change: (rules: JsonObject) => JsonObject,
): AnalysisDraft {
  const body = bodyOf(draft)
  if (!body) return draft
  const rules = rulesSection(body) ?? {}
  return draftFromJson({ ...body, rules: change(rules) })
}

function ruleObject(rules: JsonObject, key: RuleKey): JsonObject {
  const current = rules[key]
  return isJsonObject(current) ? current : {}
}

/** Altera um parâmetro e preserva o restante do material do rascunho. */
export function setRuleParam(
  draft: AnalysisDraft,
  ruleKey: RuleKey,
  name: RuleParamName,
  text: string,
): AnalysisDraft {
  return withRules(draft, (rules) => ({
    ...rules,
    [ruleKey]: {
      ...ruleObject(rules, ruleKey),
      [name]: parseFieldText(name, text),
    },
  }))
}

export function restoreRule(
  draft: AnalysisDraft,
  ruleKey: RuleKey,
): AnalysisDraft {
  return withRules(draft, (rules) => ({
    ...rules,
    [ruleKey]: { ...ruleObject(rules, ruleKey), ...DEFAULT_RULES[ruleKey] },
  }))
}

export function restoreAllRules(draft: AnalysisDraft): AnalysisDraft {
  return withRules(draft, (rules) => {
    const next: JsonObject = { ...rules }
    for (const key of RULE_KEYS) {
      next[key] = { ...ruleObject(rules, key), ...DEFAULT_RULES[key] }
    }
    return next
  })
}
