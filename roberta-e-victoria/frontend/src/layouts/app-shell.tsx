import { motion } from 'motion/react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import type { ApiStatusProps } from '@/components/shared/api-status'
import { RunHeader, type RunHeaderProps } from '@/components/shared/run-header'
import { useTheme } from '@/lib/theme'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'
import { NavDrawer } from './nav-drawer'
import type { ValidationStatus } from './nav-item'
import { SidebarNav } from './sidebar-nav'
import { useViewport } from './use-viewport'
import { VIEWS, type ViewId } from './views'

export interface AppShellProps {
  activeView: ViewId
  onViewChange: (view: ViewId) => void
  /** Dados do cabeçalho de execução; o título vem da visão ativa. */
  runHeader: Omit<
    RunHeaderProps,
    'viewTitle' | 'onOpenNav' | 'navButtonRef' | 'titleRef'
  >
  apiStatus: Omit<ApiStatusProps, 'collapsed' | 'tone' | 'className'>
  alertCount?: number
  validationStatus?: ValidationStatus
  children: ReactNode
}

export function AppShell({
  activeView,
  onViewChange,
  runHeader,
  apiStatus,
  alertCount,
  validationStatus,
  children,
}: AppShellProps) {
  const { theme, setTheme } = useTheme()
  const viewport = useViewport()
  const [collapsedOverride, setCollapsedOverride] = useState<boolean | null>(
    null,
  )
  const [drawerOpen, setDrawerOpen] = useState(false)
  const mobile = viewport === 'mobile'
  // Recolhimento só da sessão: 768–1279 recolhida, >= 1280 expandida.
  const collapsed = collapsedOverride ?? viewport === 'tablet'
  const drawerVisible = drawerOpen && mobile

  const titleRef = useRef<HTMLHeadingElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const navButtonRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef(false)
  const previousView = useRef(activeView)

  // Ao trocar de visão, o foco vai para o <h1> (não na primeira carga).
  useEffect(() => {
    if (previousView.current === activeView) return
    previousView.current = activeView
    titleRef.current?.focus()
  }, [activeView])

  // Fecha o drawer e, se pedido, devolve o foco ao botão "Abrir navegação"
  // depois que o conteúdo deixa de estar inerte.
  const closeDrawer = useCallback((restoreFocus: boolean) => {
    restoreFocusRef.current = restoreFocus
    setDrawerOpen(false)
  }, [])

  useEffect(() => {
    if (!drawerVisible && restoreFocusRef.current) {
      restoreFocusRef.current = false
      navButtonRef.current?.focus()
    }
  }, [drawerVisible])

  function select(view: ViewId, fromDrawer: boolean) {
    if (view !== activeView) onViewChange(view)
    // Com troca de visão o foco vai ao <h1>; sem troca, volta ao botão do menu.
    if (fromDrawer) closeDrawer(view === activeView)
  }

  function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    mainRef.current?.focus()
  }

  const sidebarProps = {
    activeView,
    alertCount,
    validationStatus,
    apiStatus,
    theme,
    onThemeChange: setTheme,
  }

  return (
    <>
      <div
        inert={drawerVisible}
        className="min-h-dvh bg-background text-foreground"
      >
        <a
          href="#conteudo"
          onClick={skipToContent}
          className="type-button sr-only rounded-md border border-border-strong bg-surface px-3 py-2 text-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60]"
        >
          Pular para o conteúdo
        </a>
        <div className="flex min-h-dvh">
          {mobile ? null : (
            <div
              className="sticky top-0 z-30 h-dvh shrink-0"
              style={{
                width: collapsed
                  ? 'var(--sidebar-w-collapsed)'
                  : 'var(--sidebar-w)',
              }}
            >
              <SidebarNav
                {...sidebarProps}
                variant="rail"
                collapsed={collapsed}
                onSelect={(view) => select(view, false)}
                onToggleCollapsed={() => setCollapsedOverride(!collapsed)}
              />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <RunHeader
              {...runHeader}
              viewTitle={VIEWS[activeView].title}
              titleRef={titleRef}
              navButtonRef={navButtonRef}
              onOpenNav={mobile ? () => setDrawerOpen(true) : undefined}
            />
            <main
              id="conteudo"
              ref={mainRef}
              tabIndex={-1}
              className="min-w-0 flex-1 p-4 md:p-6"
            >
              {/* Só entra com fade: nada espera a animação para ficar disponível. */}
              <motion.div
                key={activeView}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DURATION.view, ease: EASE_OUT_STD }}
              >
                {children}
              </motion.div>
            </main>
          </div>
        </div>
      </div>

      <NavDrawer open={drawerVisible} onClose={closeDrawer}>
        <SidebarNav
          {...sidebarProps}
          variant="drawer"
          collapsed={false}
          onSelect={(view) => select(view, true)}
          onClose={() => closeDrawer(true)}
        />
      </NavDrawer>
    </>
  )
}
