import { NavTooltip } from '@/components/ui/nav-tooltip'
import { StarMarker } from '@/components/shared/star-marker'
import { cn } from '@/lib/utils'
import type { ViewDefinition } from './views'

export type ValidationStatus = 'passed' | 'diverged'

export interface NavItemProps {
  view: ViewDefinition
  active: boolean
  collapsed: boolean
  onSelect: () => void
  /** Contador opcional (ex.: alertas). Zero é um valor válido e aparece. */
  count?: number
  countNoun?: { singular: string; plural: string }
  /** Resultado da validação de cenário, sempre em texto. */
  status?: ValidationStatus
}

const STATUS_TEXT: Record<ValidationStatus, string> = {
  passed: 'Aprovada',
  diverged: 'Divergente',
}

export function NavItem({
  view,
  active,
  collapsed,
  onSelect,
  count,
  countNoun,
  status,
}: NavItemProps) {
  const Icon = view.icon
  const countText =
    count === undefined
      ? undefined
      : `${count} ${count === 1 ? (countNoun?.singular ?? 'item') : (countNoun?.plural ?? 'itens')}`
  const statusText = status ? STATUS_TEXT[status] : undefined
  // O selo é do cenário (validação), não do Painel inteiro: o texto longo
  // desfaz a ambiguidade para leitores de tela e para o tooltip.
  const statusLong = statusText
    ? `cenário ${statusText.toLowerCase()}`
    : undefined
  const tooltip = [view.title, countText, statusLong]
    .filter(Boolean)
    .join(' · ')

  const button = (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={onSelect}
      data-slot="nav-item"
      className={cn(
        'type-nav group relative flex items-center rounded-md text-nav-text transition-colors duration-(--dur-fast) ease-out hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus aria-[current=page]:bg-nav-active-bg aria-[current=page]:text-nav-active-text',
        collapsed
          ? 'size-10 justify-center'
          : 'min-h-9 w-full gap-2.5 px-2.5 py-1 text-left',
      )}
    >
      <Icon
        className="size-5 shrink-0 text-nav-icon group-hover:text-nav-hover-text group-aria-[current=page]:text-nav-icon-active"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className={cn(collapsed ? 'sr-only' : 'min-w-0 flex-1')}>
        {view.title}
        {countText ? <span className="sr-only">, {countText}</span> : null}
        {statusLong ? <span className="sr-only">, {statusLong}</span> : null}
      </span>

      {!collapsed && count !== undefined ? (
        <span
          aria-hidden="true"
          className="type-badge inline-flex min-w-5 items-center justify-center rounded-sm bg-nav-badge-bg px-1.5 text-nav-badge-text"
        >
          {count}
        </span>
      ) : null}
      {!collapsed && statusText ? (
        <span
          aria-hidden="true"
          className="type-badge rounded-sm bg-nav-badge-bg px-1.5 text-nav-badge-text"
        >
          {statusText}
        </span>
      ) : null}
      {collapsed && (count !== undefined || status) ? (
        <span
          aria-hidden="true"
          data-slot="nav-dot"
          className="absolute right-1.5 bottom-1.5 size-2 rounded-full bg-nav-badge-text ring-2 ring-nav-bg"
        />
      ) : null}

      {active ? (
        <StarMarker
          className={cn(
            'text-nav-marker',
            collapsed && 'absolute top-1 right-1',
          )}
        />
      ) : null}
    </button>
  )

  return collapsed ? <NavTooltip label={tooltip}>{button}</NavTooltip> : button
}
