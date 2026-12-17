import { cn } from '@/lib/utils'
import type { RuleId } from '@/types/rules'
import { RULE_NAMES } from '../rule-display'

export interface RuleLabelProps {
  ruleId: RuleId
  className?: string
}

/** `AUTH-001  Possível força bruta`, numa linha. */
export function RuleLabel({ ruleId, className }: RuleLabelProps) {
  return (
    <span
      data-slot="rule-label"
      data-rule-id={ruleId}
      className={cn('inline-flex min-w-0 items-baseline gap-2', className)}
    >
      <span className="type-code font-medium whitespace-nowrap text-fg">
        {ruleId}
      </span>
      <span className="sr-only"> · </span>
      <span className="type-body-secondary min-w-0 text-fg-2">
        {RULE_NAMES[ruleId]}
      </span>
    </span>
  )
}
