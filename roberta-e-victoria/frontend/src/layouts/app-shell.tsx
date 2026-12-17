import { motion } from 'motion/react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { AlertDisclaimer } from '@/components/shared/alert-disclaimer'
import type { ApiStatusProps } from '@/components/shared/api-status'
import { RunHeader, type RunHeaderProps } from '@/components/shared/run-header'
import { useTheme } from '@/lib/theme'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'
import { AppHeader, DRAWER_ID, SIDEBAR_ID } from './app-header'
import { NavDrawer } from './nav-drawer'
import type { ValidationStatus } from './nav-item'
import { SidebarNav } from './sidebar-nav'
import { useCompactHeader, useViewport } from './use-viewport'
import { VIEWS, type ViewId } from './views'

export interface AppShellProps {
  activeView: ViewId
  onViewChange: (view: ViewId) => void
  /** Dados do cabeçalho de execução; o título vem da visão ativa. */
  runHeader: Omit<RunHeaderProps, 'viewTitle' | 'titleRef'>
  apiStatus: Omit<ApiStatusProps, 'compact' | 'tone' | 'className'>
  alertCount?: number
  validationStatus?: ValidationStatus
  children: ReactNode
}

/*
  Estrutura: cabeçalho global (68 px, largura total, sticky) acima de duas
  colunas: sidebar (só navegação, sticky logo abaixo do cabeçalho) e conteúdo
  (RunHeader sticky de 56 px + visão). No móvel a sidebar vira drawer aberto
  abaixo do cabeçalho.
*/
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
  const compactControls = useCompactHeader()
  const [collapsedOverride, setCollapsedOverride] = useState<boolean | null>(
    null,
  )
  const [drawerOpen, setDrawerOpen] = useState(false)
  const mobile = viewport === 'mobile'
  // Recolhimento só da sessão: 768–1279 recolhida, >= 1280 expandida.
  const collapsed = collapsedOverride ?? viewport === 'tablet'
  const drawerVisible = drawerOpen && mobile

  // Saindo do móvel (rotação, redimensionamento), o drawer deixa de existir:
  // zera o estado durante a renderização para não reabrir sozinho ao voltar.
  if (!mobile && drawerOpen) setDrawerOpen(false)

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

  // Fecha o drawer e, se pedido, devolve o foco ao botão do cabeçalho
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

  function toggleNav() {
    if (mobile) {
      if (drawerVisible) closeDrawer(true)
      else setDrawerOpen(true)
    } else {
      setCollapsedOverride(!collapsed)
    }
  }

  function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    mainRef.current?.focus()
  }

  const sidebarProps = { activeView, alertCount, validationStatus }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div inert={drawerVisible}>
        <a
          href="#conteudo"
          onClick={skipToContent}
          className="type-button sr-only rounded-md border border-border-strong bg-surface px-3 py-2 text-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60]"
        >
          Pular para o conteúdo
        </a>
      </div>

      {/* Fora do inert: o botão ☰/✕ continua operável com o drawer aberto. */}
      <AppHeader
        navMode={mobile ? 'drawer' : 'rail'}
        collapsed={collapsed}
        drawerOpen={drawerVisible}
        onToggleNav={toggleNav}
        navButtonRef={navButtonRef}
        compactControls={compactControls || mobile}
        apiStatus={apiStatus}
        theme={theme}
        onThemeChange={setTheme}
      />

      <div inert={drawerVisible} className="flex items-start">
        {mobile ? null : (
          <div
            className="sticky top-(--app-header-h) z-30 h-[calc(100dvh-var(--app-header-h))] shrink-0 self-start"
            style={{
              width: collapsed
                ? 'var(--sidebar-w-collapsed)'
                : 'var(--sidebar-w)',
            }}
          >
            <SidebarNav
              {...sidebarProps}
              id={SIDEBAR_ID}
              variant="rail"
              collapsed={collapsed}
              onSelect={(view) => select(view, false)}
            />
          </div>
        )}
        <div className="flex min-h-[calc(100dvh-var(--app-header-h))] min-w-0 flex-1 flex-col">
          <main
            id="conteudo"
            ref={mainRef}
            tabIndex={-1}
            className="min-w-0 flex-1"
          >
            <RunHeader
              {...runHeader}
              viewTitle={VIEWS[activeView].title}
              titleRef={titleRef}
            />
            <div className="p-4 md:p-6">
              {/* Só entra com fade: nada espera a animação para ficar disponível. */}
              <motion.div
                key={activeView}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DURATION.view, ease: EASE_OUT_STD }}
              >
                {children}
              </motion.div>
            </div>
            {/* Aviso CS-32 comum às seis visões; no fim do conteúdo, sem altura extra no cabeçalho. */}
            <div className="px-4 pb-4 md:px-6 md:pb-6">
              <AlertDisclaimer />
            </div>
          </main>
        </div>
      </div>

      <NavDrawer open={drawerVisible} id={DRAWER_ID} onClose={closeDrawer}>
        <SidebarNav
          {...sidebarProps}
          variant="drawer"
          collapsed={false}
          onSelect={(view) => select(view, true)}
        />
      </NavDrawer>
    </div>
  )
}
