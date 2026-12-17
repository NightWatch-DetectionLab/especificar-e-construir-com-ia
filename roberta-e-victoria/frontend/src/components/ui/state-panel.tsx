import {
  CircleAlert,
  CircleCheck,
  Inbox,
  Square,
  type LucideIcon,
} from 'lucide-react'
import { createElement, useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { ErrorDetail } from '@/types/api'
import { TechValue } from './tech-value'

export type StatePanelVariant =
  | 'empty'
  | 'no-alerts'
  | 'import-error'
  | 'validation-error'
  | 'communication-error'
  | 'unexpected-error'
  | 'cancelled'

const ERROR_VARIANTS: readonly StatePanelVariant[] = [
  'import-error',
  'validation-error',
  'communication-error',
  'unexpected-error',
]

export interface StatePanelProps {
  variant: StatePanelVariant
  title: string
  description?: string
  actions?: ReactNode
  /** Detalhes de validação da API, na ordem recebida. */
  details?: ErrorDetail[]
  /** X-Request-ID da resposta, exibido para suporte e cópia. */
  requestId?: string
  headingLevel?: 2 | 3
  /** Ícone da visão, usado só pela variante "empty". */
  icon?: LucideIcon
  className?: string
}

function DetailItem({ detail }: { detail: ErrorDetail }) {
  const { index, event_id: eventId, field, message } = detail

  if (index === null) {
    return (
      <li>
        {field ? (
          <span className="type-code">{field}</span>
        ) : (
          'Corpo da requisição'
        )}
        : {message}
      </li>
    )
  }

  return (
    <li>
      Posição {index + 1} ·{' '}
      {eventId ? <span className="type-code">{eventId}</span> : 'sem ID'}
      {field ? (
        <>
          {' '}
          · <span className="type-code">{field}</span>
        </>
      ) : null}
      : {message}
    </li>
  )
}

export function StatePanel({
  variant,
  title,
  description,
  actions,
  details,
  requestId,
  headingLevel = 2,
  icon,
  className,
}: StatePanelProps) {
  const headingId = useId()
  const isError = ERROR_VARIANTS.includes(variant)
  const Icon: LucideIcon = isError
    ? CircleAlert
    : variant === 'no-alerts'
      ? CircleCheck
      : variant === 'cancelled'
        ? Square
        : (icon ?? Inbox)

  return (
    <section
      data-slot="state-panel"
      data-variant={variant}
      role={isError ? 'alert' : 'status'}
      aria-labelledby={headingId}
      className={cn(
        'flex gap-3 rounded-lg border bg-card p-4 text-card-foreground',
        isError ? 'border-err' : 'border-border',
        className,
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 size-5 shrink-0',
          isError ? 'text-err' : 'text-fg-2',
        )}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {createElement(
          `h${headingLevel}`,
          { id: headingId, className: 'type-section-title text-fg' },
          title,
        )}
        {description ? (
          <p className="type-body mt-1 text-fg-2">{description}</p>
        ) : null}
        {details && details.length > 0 ? (
          <ul className="type-body-secondary mt-3 list-disc space-y-1.5 pl-5 text-fg [overflow-wrap:anywhere]">
            {details.map((detail, position) => (
              <DetailItem key={position} detail={detail} />
            ))}
          </ul>
        ) : null}
        {requestId ? (
          <p className="type-helper mt-3 flex flex-wrap items-center gap-x-2 text-fg-2">
            <span>ID da requisição</span>
            <TechValue value={requestId} kind="param" context="detail" />
          </p>
        ) : null}
        {actions ? (
          <div className="mt-4 flex flex-wrap gap-2">{actions}</div>
        ) : null}
      </div>
    </section>
  )
}
