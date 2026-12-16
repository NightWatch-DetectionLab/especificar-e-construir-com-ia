import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'

export interface NavDrawerProps {
  open: boolean
  /** `restoreFocus`: devolve o foco ao botão que abriu o drawer. */
  onClose: (restoreFocus: boolean) => void
  children: ReactNode
}

function DrawerPanel({ onClose, children }: Omit<NavDrawerProps, 'open'>) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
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
    <div className="fixed inset-0 z-50" data-slot="nav-drawer">
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-foreground/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={transition}
        onClick={() => onClose(true)}
      />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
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

/** Sheet à esquerda da sidebar móvel: Esc, toque no fundo e item fecham. */
export function NavDrawer({ open, onClose, children }: NavDrawerProps) {
  return (
    <AnimatePresence>
      {open ? <DrawerPanel onClose={onClose}>{children}</DrawerPanel> : null}
    </AnimatePresence>
  )
}
