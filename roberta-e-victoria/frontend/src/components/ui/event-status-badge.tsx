import { CircleCheck, CircleX } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AuthStatus } from '@/types/events'

/* Ícone e texto sempre visíveis: a cor nunca comunica o estado sozinha. */
const STATUSES = {
  success: {
    icon: CircleCheck,
    label: 'Sucesso',
    tone: 'bg-ok-bg text-ok',
  },
  failure: {
    icon: CircleX,
    label: 'Falha',
    tone: 'bg-err-bg text-err',
  },
} as const satisfies Record<AuthStatus, unknown>

export interface EventStatusBadgeProps {
  status: AuthStatus
  className?: string
}

export function EventStatusBadge({ status, className }: EventStatusBadgeProps) {
  const { icon: Icon, label, tone } = STATUSES[status]

  return (
    <span
      data-slot="event-status-badge"
      className={cn(
        'type-badge inline-flex h-[22px] items-center gap-1.5 rounded-sm px-2 whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon
        className="size-3.5 shrink-0"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  )
}
