import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import type { Ref } from 'react'
import { ApiStatus, type ApiStatusProps } from '@/components/shared/api-status'
import { BrandMark } from '@/components/shared/brand-mark'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { NavTooltip } from '@/components/ui/nav-tooltip'
import type { Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'

export const SIDEBAR_ID = 'app-sidebar'
export const DRAWER_ID = 'app-drawer'

export interface AppHeaderProps {
  /** `rail`: sidebar fixa (recolher/expandir). `drawer`: sidebar como drawer (< 768 px). */
  navMode: 'rail' | 'drawer'
  /** Sidebar recolhida (só em `rail`). */
  collapsed: boolean
  /** Drawer aberto (só em `drawer`). */
  drawerOpen: boolean
  onToggleNav: () => void
  navButtonRef?: Ref<HTMLButtonElement>
  /** API e tema como botões de ícone (cabeçalho estreito ou texto ampliado). */
  compactControls: boolean
  apiStatus: Omit<ApiStatusProps, 'compact' | 'tone' | 'className'>
  theme: Theme
  onThemeChange: (theme: Theme) => void
}

const iconButton =
  'grid size-8 shrink-0 place-items-center rounded-md text-nav-icon transition-colors duration-(--dur-fast) ease-out hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus'

/*
  Cabeçalho global: largura total, 68 px (--app-header-h), azul orbital
  (--nav-bg) nos dois temas, independente da sidebar. É o contêiner de
  consulta `app-header` que escolhe a variante da marca. Só reúne o que já
  existe: recolher/menu, marca, estado da API e tema.
*/
export function AppHeader({
  navMode,
  collapsed,
  drawerOpen,
  onToggleNav,
  navButtonRef,
  compactControls,
  apiStatus,
  theme,
  onThemeChange,
}: AppHeaderProps) {
  const drawer = navMode === 'drawer'
  const label = drawer
    ? drawerOpen
      ? 'Fechar navegação'
      : 'Abrir navegação'
    : collapsed
      ? 'Expandir navegação'
      : 'Recolher navegação'
  const Icon = drawer
    ? drawerOpen
      ? X
      : Menu
    : collapsed
      ? PanelLeftOpen
      : PanelLeftClose

  const toggle = (
    <button
      ref={navButtonRef}
      type="button"
      aria-label={label}
      aria-expanded={drawer ? drawerOpen : !collapsed}
      aria-controls={drawer ? DRAWER_ID : SIDEBAR_ID}
      onClick={onToggleNav}
      className={iconButton}
    >
      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
    </button>
  )

  return (
    <header
      data-slot="app-header"
      data-theme-static
      className="sticky top-0 z-50 h-(--app-header-h) border-b border-nav-divider bg-nav-bg text-nav-text [container-name:app-header] [container-type:inline-size]"
    >
      {/* Eixo do botão em x = 32 px (padding 16 + 32/2), o mesmo dos ícones da sidebar recolhida. */}
      <div
        className={cn(
          'flex h-full items-center gap-3',
          drawer ? 'px-3' : 'px-4',
        )}
      >
        {drawer ? toggle : <NavTooltip label={label}>{toggle}</NavTooltip>}
        <BrandMark />
        <div
          className={cn(
            'ml-auto flex shrink-0 items-center',
            compactControls ? 'gap-1' : 'gap-4',
          )}
        >
          <ApiStatus {...apiStatus} compact={compactControls} tone="nav" />
          <ThemeToggle
            theme={theme}
            onThemeChange={onThemeChange}
            compact={compactControls}
            tone="nav"
          />
        </div>
      </div>
    </header>
  )
}
