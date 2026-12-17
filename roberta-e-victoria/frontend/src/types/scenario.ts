export interface TargetPair {
  source_ip: string
  username: string
}

/** Omission or null skips comparison. An empty array expects zero detected targets. */
export interface ExpectedTargets {
  auth_001?: string[] | null
  auth_002?: TargetPair[] | null
  auth_003?: string[] | null
}

interface TargetComparison<Target> {
  passed: boolean
  expected: Target[]
  detected: Target[]
  missing: Target[]
  unexpected: Target[]
}

export type RuleValidation =
  | ({ rule_id: 'AUTH-001' } & TargetComparison<string>)
  | ({ rule_id: 'AUTH-002' } & TargetComparison<TargetPair>)
  | ({ rule_id: 'AUTH-003' } & TargetComparison<string>)

export interface ScenarioValidation {
  passed: boolean
  rules: RuleValidation[]
}
