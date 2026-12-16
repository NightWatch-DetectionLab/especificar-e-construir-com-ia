import orbitsUrl from '@/assets/illustrations/orbitas-operacional-escuro.svg'
import { cn } from '@/lib/utils'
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
  couber) e a composição do universo visual fica com o espaço que sobra, só na
  sidebar expandida fixa (regras de ocultação em styles/index.css).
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
  const showUniverse = !drawer && !compact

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
                      status={
                        viewId === 'validation' ? validationStatus : undefined
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>

      {showUniverse ? (
        // Decorativo: fora da árvore de acessibilidade, sem foco nem ponteiro.
        <div
          aria-hidden="true"
          data-slot="nav-universe"
          className="pointer-events-none min-h-0 flex-[1_1_0] [container-type:size] overflow-hidden px-4 pb-4 select-none"
        >
          <img
            src={orbitsUrl}
            alt=""
            draggable={false}
            className="pointer-events-none size-full object-contain object-bottom opacity-50 select-none"
          />
        </div>
      ) : null}
    </div>
  )
}
