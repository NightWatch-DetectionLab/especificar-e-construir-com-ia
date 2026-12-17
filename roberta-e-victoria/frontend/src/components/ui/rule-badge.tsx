import { Clock, KeyRound, Layers, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RuleId } from '@/types/rules'

/* Visual neutro e igual para as três regras: sem cor por regra e sem sugerir severidade. */
const RULES: Record<RuleId, { icon: LucideIcon; name: string }> = {
  'AUTH-001': { icon: Layers, name: 'Possível força bruta' },
  'AUTH-002': { icon: KeyRound, name: 'Sucesso após falhas' },
  'AUTH-003': { icon: Clock, name: 'Login fora do horário' },
}

export interface RuleBadgeProps {
  ruleId: RuleId
  /** Mostra também o rótulo em português ("Possível força bruta"). */
  showName?: boolean
  className?: string
}

/** Badge informativo de regra. Não é focável e não recebe anel de foco. */
export function RuleBadge({
  ruleId,
  showName = false,
  className,
}: RuleBadgeProps) {
  const { icon: Icon, name } = RULES[ruleId]

  return (
    <span
      data-slot="rule-badge"
      className={cn(
        'type-badge inline-flex h-[22px] items-center gap-1.5 rounded-sm border border-border bg-inset px-2 whitespace-nowrap text-fg',
        className,
      )}
    >
      <Icon
        className="size-3.5 shrink-0"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="type-code font-semibold">{ruleId}</span>
      {showName ? (
        <>
          <span className="sr-only"> · </span>
          <span>{name}</span>
        </>
      ) : null}
    </span>
  )
}
