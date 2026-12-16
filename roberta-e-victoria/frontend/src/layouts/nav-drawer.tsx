import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'

export interface NavDrawerProps {
  open: boolean
  /** Identificador do painel (alvo do `aria-controls` do botão no cabeçalho). */
  id: string
  /** `restoreFocus`: devolve o foco ao botão do cabeçalho que abriu o drawer. */
  onClose: (restoreFocus: boolean) => void
  children: ReactNode
}

function DrawerPanel({ id, onClose, children }: Omit<NavDrawerProps, 'open'>) {
  const ref = useRef<HTMLDivElement>(null)

  // O foco entra no drawer: item ativo da navegação ou, na falta, o primeiro.
  useEffect(() => {
    const root = ref.current
    const target =
      root?.querySelector<HTMLElement>('[aria-current="page"]') ??
      root?.querySelector<HTMLElement>('button')
    target?.focus()
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose(true)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const transition = { duration: DURATION.base, ease: EASE_OUT_STD }

  return (
    <div
      className="fixed inset-x-0 top-(--app-header-h) bottom-0 z-40"
      data-slot="nav-drawer"
    >
      <motion.div
        aria-hidden="true"
        data-slot="nav-drawer-scrim"
        className="absolute inset-0 bg-foreground/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={transition}
        onClick={() => onClose(true)}
      />
      {/*
        Diálogo NÃO modal (sem aria-modal): o botão ✕ do cabeçalho global
        precisa continuar operável, então o cabeçalho fica fora do escopo. O
        resto da página fica inerte, de modo que o Tab circula apenas entre o
        cabeçalho e o drawer; Esc, ✕ e toque no fundo fecham.
      */}
      <motion.div
        ref={ref}
        id={id}
        role="dialog"
        aria-label="Menu de navegação"
        className="absolute inset-y-0 left-0 w-(--sidebar-w) max-w-[85vw] shadow-(--shadow-overlay)"
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -16 }}
        transition={transition}
      >
        {children}
      </motion.div>
    </div>
  )
}

/** Drawer à esquerda, abaixo do cabeçalho global: Esc, toque no fundo e item fecham. */
export function NavDrawer({ open, id, onClose, children }: NavDrawerProps) {
  return (
    <AnimatePresence>
      {open ? (
        <DrawerPanel id={id} onClose={onClose}>
          {children}
        </DrawerPanel>
      ) : null}
    </AnimatePresence>
  )
}
