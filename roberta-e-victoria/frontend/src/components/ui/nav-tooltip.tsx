import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export interface NavTooltipProps {
  /** Texto do tooltip. O nome acessível do controle vem do próprio controle. */
  label: string
  children: ReactNode
  className?: string
}

/*
  Tooltip da sidebar recolhida (--nav-tooltip-*). Aparece no hover e no foco,
  some com Esc e fica ao alcance do ponteiro (sem vão entre o item e o balão).
  É decorativo para leitores de tela: o controle já se nomeia sozinho.

  O balão é renderizado por portal em document.body, com position: fixed a
  partir do retângulo do item. Assim ele não participa do overflow da <nav>
  (que rola na vertical e, por regra do CSS, também vira rolável na
  horizontal se um filho absoluto ultrapassar a borda) nem é cortado por ela.
  Eventos do portal borbulham pela árvore do React, então o ponteiro pode ir
  do item ao balão sem fechá-lo.
*/
export function NavTooltip({ label, children, className }: NavTooltipProps) {
  const id = useId()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const visible = (hovered || focused) && !dismissed
  const anchor = useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useLayoutEffect(() => {
    if (!visible) return
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect()
      if (rect) setPos({ left: rect.right, top: rect.top + rect.height / 2 })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [visible])

  return (
    <span
      ref={anchor}
      data-slot="nav-tooltip"
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => {
        setHovered(true)
        setDismissed(false)
      }}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => {
        setFocused(true)
        setDismissed(false)
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && visible) {
          event.stopPropagation()
          setDismissed(true)
        }
      }}
    >
      {children}
      {visible && pos
        ? createPortal(
            <span
              id={id}
              aria-hidden="true"
              data-slot="nav-tooltip-content"
              style={{ left: pos.left, top: pos.top }}
              className="fixed z-50 -translate-y-1/2 pl-2"
            >
              <span className="type-tooltip block w-max max-w-56 rounded-md bg-nav-tooltip-bg px-2 py-1.5 text-nav-tooltip-text shadow-(--shadow-overlay)">
                {label}
              </span>
            </span>,
            document.body,
          )
        : null}
    </span>
  )
}
