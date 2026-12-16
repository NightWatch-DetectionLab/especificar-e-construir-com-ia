import { useId, useState, type ReactNode } from 'react'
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
*/
export function NavTooltip({ label, children, className }: NavTooltipProps) {
  const id = useId()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const visible = (hovered || focused) && !dismissed

  return (
    <span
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
      {visible ? (
        <span
          id={id}
          aria-hidden="true"
          data-slot="nav-tooltip-content"
          className="absolute top-1/2 left-full z-50 -translate-y-1/2 pl-2"
        >
          <span className="type-tooltip block w-max max-w-56 rounded-md bg-nav-tooltip-bg px-2 py-1.5 text-nav-tooltip-text shadow-(--shadow-overlay)">
            {label}
          </span>
        </span>
      ) : null}
    </span>
  )
}
