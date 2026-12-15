export const RULE_IDS_BY_KEY = {
  auth_001: 'AUTH-001',
  auth_002: 'AUTH-002',
  auth_003: 'AUTH-003',
} as const

export type RuleKey = keyof typeof RULE_IDS_BY_KEY
export type RuleId = (typeof RULE_IDS_BY_KEY)[RuleKey]

export interface CountRuleParams {
  min_failures: number
  window_seconds: number
}

export interface HoursRuleParams {
  start_time: string
  end_time: string
  timezone: string
}

export interface RulesConfig {
  auth_001: CountRuleParams
  auth_002: CountRuleParams
  auth_003: HoursRuleParams
}

export type RulesInput = {
  [Key in RuleKey]?: Partial<RulesConfig[Key]>
}

export const DEFAULT_RULES = {
  auth_001: { min_failures: 5, window_seconds: 300 },
  auth_002: { min_failures: 5, window_seconds: 600 },
  auth_003: {
    start_time: '08:00',
    end_time: '18:00',
    timezone: 'America/Sao_Paulo',
  },
} as const satisfies RulesConfig
