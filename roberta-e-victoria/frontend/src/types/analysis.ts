import type { AuthEvent, EventId } from './events'
import type { RuleId, RulesConfig, RulesInput } from './rules'
import type { ExpectedTargets, ScenarioValidation } from './scenario'

export interface AnalyzeRequest {
  events: AuthEvent[]
  rules?: RulesInput
  expected_targets?: ExpectedTargets | null
}

interface AlertFields {
  rule_name: string
  message: string
  source_ip: string
  /** UTC timestamps delimiting the evidence. */
  start_time: string
  end_time: string
  evidence_ids: EventId[]
}

export type Alert = AlertFields &
  (
    | { rule_id: 'AUTH-001'; username: null; failure_count: number }
    | { rule_id: 'AUTH-002'; username: string; failure_count: number }
    | { rule_id: 'AUTH-003'; username: string; failure_count: null }
  )

export interface AnalysisSummary {
  total_events: number
  failed_events: number
  successful_events: number
  total_alerts: number
  alerts_by_rule: Record<RuleId, number>
}

export interface AnalyzeResponse {
  summary: AnalysisSummary
  alerts: Alert[]
  message: string
  validation: ScenarioValidation | null
  rules: RulesConfig
}
