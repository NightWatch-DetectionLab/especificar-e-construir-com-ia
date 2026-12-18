import { cn } from '@/lib/utils'
import { OrbitalHorizon } from './orbital-horizon'
import { NavItem, type ValidationStatus } from './nav-item'
import { NAV_GROUPS, VIEWS, type ViewId } from './views'

export interface SidebarNavProps {
  /** `rail`: coluna fixa (expandida ou recolhida). `drawer`: dentro do drawer móvel. */
  variant: 'rail' | 'drawer'
  collapsed: boolean
  activeView: ViewId
  onSelect: (view: ViewId) => void
  alertCount?: number
  validationStatus?: ValidationStatus
  /** Identificador do elemento raiz (alvo do `aria-controls` do cabeçalho). */
  id?: string
}

const ALERT_NOUN = { singular: 'alerta', plural: 'alertas' }

/*
  Só navegação. Marca, recolher, estado da API e tema vivem no cabeçalho
  global. A coluna é flex: a navegação ocupa o que precisa (e rola só se não
  couber) e a composição do Horizonte Orbital fica com o espaço que sobra, nas duas
  larguras da sidebar fixa (regras de ocultação em styles/orbital-horizon.css).
*/
export function SidebarNav({
  variant,
  collapsed,
  activeView,
  onSelect,
  alertCount,
  validationStatus,
  id,
}: SidebarNavProps) {
  const drawer = variant === 'drawer'
  // O drawer sempre mostra a sidebar expandida.
  const compact = collapsed && !drawer
  const showUniverse = !drawer

  return (
    <div
      id={id}
      data-slot="sidebar"
      data-collapsed={compact || undefined}
      data-theme-static
      className="flex h-full w-full flex-col border-r border-nav-edge bg-nav-bg text-nav-text [box-shadow:var(--nav-shadow)]"
    >
      <nav
        aria-label="Navegação principal"
        className={cn(
          'min-h-0 shrink overflow-y-auto px-3 py-3',
          compact && 'flex flex-col items-center',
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
                {group.views.map((viewId) => (
                  <li key={viewId}>
                    <NavItem
                      view={VIEWS[viewId]}
                      active={activeView === viewId}
                      collapsed={compact}
                      onSelect={() => onSelect(viewId)}
                      count={viewId === 'alerts' ? alertCount : undefined}
                      countNoun={viewId === 'alerts' ? ALERT_NOUN : undefined}
                      status={viewId === 'panel' ? validationStatus : undefined}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>

      {/* Decorativo (Horizonte Orbital): fora da árvore de acessibilidade, sem foco nem ponteiro. */}
      {showUniverse ? <OrbitalHorizon collapsed={compact} /> : null}
    </div>
  )
}
