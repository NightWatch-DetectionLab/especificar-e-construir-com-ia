import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { ApiStatus, type ApiStatusProps } from '@/components/shared/api-status'
import { BrandMark } from '@/components/shared/brand-mark'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { NavTooltip } from '@/components/ui/nav-tooltip'
import type { Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { NavItem, type ValidationStatus } from './nav-item'
import { NAV_GROUPS, VIEWS, type ViewId } from './views'

export const SIDEBAR_ID = 'app-sidebar'

export interface SidebarNavProps {
  /** `rail`: coluna fixa (expandida ou recolhida). `drawer`: dentro do Sheet móvel. */
  variant: 'rail' | 'drawer'
  collapsed: boolean
  activeView: ViewId
  onSelect: (view: ViewId) => void
  onToggleCollapsed?: () => void
  onClose?: () => void
  alertCount?: number
  validationStatus?: ValidationStatus
  apiStatus: Omit<ApiStatusProps, 'collapsed' | 'tone' | 'className'>
  theme: Theme
  onThemeChange: (theme: Theme) => void
}

const ALERT_NOUN = { singular: 'alerta', plural: 'alertas' }

const iconButton =
  'grid size-8 shrink-0 place-items-center rounded-md text-nav-icon transition-colors duration-(--dur-fast) ease-out hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus'

export function SidebarNav({
  variant,
  collapsed,
  activeView,
  onSelect,
  onToggleCollapsed,
  onClose,
  alertCount,
  validationStatus,
  apiStatus,
  theme,
  onThemeChange,
}: SidebarNavProps) {
  const drawer = variant === 'drawer'
  // O drawer sempre mostra a sidebar expandida.
  const compact = collapsed && !drawer
  const ToggleIcon = compact ? PanelLeftOpen : PanelLeftClose
  const toggleLabel = compact ? 'Expandir navegação' : 'Recolher navegação'

  return (
    <div
      id={drawer ? undefined : SIDEBAR_ID}
      data-slot="sidebar"
      data-collapsed={compact || undefined}
      data-theme-static
      className="flex h-full w-full flex-col border-r border-nav-edge bg-nav-bg text-nav-text [box-shadow:var(--nav-shadow)]"
    >
      <div
        className={cn(
          'flex shrink-0 border-b border-(--nav-header-edge) bg-(--nav-header-bg)',
          compact
            ? 'flex-col items-center gap-1 py-2'
            : 'h-(--header-h) items-center justify-between gap-2 px-4',
        )}
      >
        <BrandMark variant={compact ? 'symbol' : 'horizontal'} />
        {drawer ? (
          <button
            type="button"
            aria-label="Fechar navegação"
            data-autofocus
            onClick={onClose}
            className={iconButton}
          >
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <NavTooltip label={toggleLabel}>
            <button
              type="button"
              aria-label={toggleLabel}
              aria-expanded={!compact}
              aria-controls={SIDEBAR_ID}
              onClick={onToggleCollapsed}
              className={iconButton}
            >
              <ToggleIcon
                className="size-5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </NavTooltip>
        )}
      </div>

      <nav
        aria-label="Navegação principal"
        className={cn(
          'flex-1 px-3 py-3',
          compact ? 'flex flex-col items-center' : 'overflow-y-auto',
        )}
      >
        {NAV_GROUPS.map((group, index) => {
          const labelId = `nav-group-${group.id}`
          return (
            <div
              key={group.id}
              role="group"
              aria-labelledby={labelId}
              className={cn(
                index > 0 && 'mt-3 border-t border-nav-divider pt-3',
                compact && 'flex w-full flex-col items-center',
              )}
            >
              <p
                id={labelId}
                className={cn(
                  'type-nav-group text-nav-text-2',
                  compact ? 'sr-only' : 'px-2.5 pb-1.5',
                )}
              >
                {group.label}
              </p>
              <ul className="flex flex-col gap-0.5">
                {group.views.map((id) => (
                  <li key={id}>
                    <NavItem
                      view={VIEWS[id]}
                      active={activeView === id}
                      collapsed={compact}
                      onSelect={() => onSelect(id)}
                      count={id === 'alerts' ? alertCount : undefined}
                      countNoun={id === 'alerts' ? ALERT_NOUN : undefined}
                      status={
                        id === 'validation' ? validationStatus : undefined
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>

      <div
        className={cn(
          'flex shrink-0 flex-col gap-3 border-t border-nav-divider bg-nav-raised',
          compact ? 'items-center py-3' : 'p-4',
        )}
      >
        <ApiStatus {...apiStatus} collapsed={compact} tone="nav" />
        <ThemeToggle
          theme={theme}
          onThemeChange={onThemeChange}
          collapsed={compact}
          tone="nav"
        />
      </div>
    </div>
  )
}
