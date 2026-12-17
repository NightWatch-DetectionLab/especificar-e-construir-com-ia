import type { Alert, AnalysisSummary, AnalyzeResponse } from '@/types/analysis'
import type {
  ApiError,
  ApiErrorCode,
  ErrorDetail,
  HealthResponse,
} from '@/types/api'
import {
  RULE_IDS_BY_KEY,
  type CountRuleParams,
  type RulesConfig,
} from '@/types/rules'
import type {
  RuleValidation,
  ScenarioValidation,
  TargetPair,
} from '@/types/scenario'

const { auth_001, auth_002, auth_003 } = RULE_IDS_BY_KEY

const apiErrorCodes = {
  INVALID_JSON: true,
  PAYLOAD_TOO_LARGE: true,
  VALIDATION_ERROR: true,
  NOT_FOUND: true,
  METHOD_NOT_ALLOWED: true,
  PROCESSING_ERROR: true,
  INTERNAL_ERROR: true,
  HTTP_ERROR: true,
} satisfies Record<ApiErrorCode, true>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isArrayOf<T>(
  value: unknown,
  check: (item: unknown) => item is T,
): value is T[] {
  return Array.isArray(value) && value.every(check)
}

function isCountRule(value: unknown): value is CountRuleParams {
  return (
    isRecord(value) &&
    isCount(value.min_failures) &&
    isCount(value.window_seconds)
  )
}

function isRulesConfig(value: unknown): value is RulesConfig {
  return (
    isRecord(value) &&
    isCountRule(value.auth_001) &&
    isCountRule(value.auth_002) &&
    isRecord(value.auth_003) &&
    isString(value.auth_003.start_time) &&
    isString(value.auth_003.end_time) &&
    isString(value.auth_003.timezone)
  )
}

function isSummary(value: unknown): value is AnalysisSummary {
  return (
    isRecord(value) &&
    isCount(value.total_events) &&
    isCount(value.failed_events) &&
    isCount(value.successful_events) &&
    isCount(value.total_alerts) &&
    isRecord(value.alerts_by_rule) &&
    isCount(value.alerts_by_rule[auth_001]) &&
    isCount(value.alerts_by_rule[auth_002]) &&
    isCount(value.alerts_by_rule[auth_003])
  )
}

function isAlert(value: unknown): value is Alert {
  if (
    !isRecord(value) ||
    !isString(value.rule_name) ||
    !isString(value.message) ||
    !isString(value.source_ip) ||
    !isString(value.start_time) ||
    !isString(value.end_time) ||
    !isArrayOf(value.evidence_ids, isString)
  ) {
    return false
  }

  switch (value.rule_id) {
    case auth_001:
      return value.username === null && isCount(value.failure_count)
    case auth_002:
      return isString(value.username) && isCount(value.failure_count)
    case auth_003:
      return isString(value.username) && value.failure_count === null
    default:
      return false
  }
}

function isTargetPair(value: unknown): value is TargetPair {
  return (
    isRecord(value) && isString(value.source_ip) && isString(value.username)
  )
}

function isRuleValidation(value: unknown): value is RuleValidation {
  if (!isRecord(value) || typeof value.passed !== 'boolean') return false

  const lists = [
    value.expected,
    value.detected,
    value.missing,
    value.unexpected,
  ]
  switch (value.rule_id) {
    case auth_001:
    case auth_003:
      return lists.every((list) => isArrayOf(list, isString))
    case auth_002:
      return lists.every((list) => isArrayOf(list, isTargetPair))
    default:
      return false
  }
}

function isScenarioValidation(value: unknown): value is ScenarioValidation {
  return (
    isRecord(value) &&
    typeof value.passed === 'boolean' &&
    isArrayOf(value.rules, isRuleValidation)
  )
}

export function isAnalyzeResponse(value: unknown): value is AnalyzeResponse {
  return (
    isRecord(value) &&
    isSummary(value.summary) &&
    isArrayOf(value.alerts, isAlert) &&
    isString(value.message) &&
    (value.validation === null || isScenarioValidation(value.validation)) &&
    isRulesConfig(value.rules)
  )
}

function isErrorDetail(value: unknown): value is ErrorDetail {
  return (
    isRecord(value) &&
    (value.index === null || isCount(value.index)) &&
    (value.event_id === null || isString(value.event_id)) &&
    (value.field === null || isString(value.field)) &&
    isString(value.message)
  )
}

export function isApiError(value: unknown): value is ApiError {
  if (!isRecord(value) || !isRecord(value.error)) return false

  const { code, message, details } = value.error
  return (
    isString(code) &&
    Object.hasOwn(apiErrorCodes, code) &&
    isString(message) &&
    isArrayOf(details, isErrorDetail)
  )
}

export function isHealthResponse(value: unknown): value is HealthResponse {
  return isRecord(value) && value.status === 'ok' && isString(value.version)
}
