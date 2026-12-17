import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/utils'

export interface PopoverDisclosureProps {
  /** Texto visível do botão (também é o nome acessível). */
  label: string
  icon?: ReactNode
  /** Complemento visível depois do rótulo (ex.: contagem de filtros ativos). */
  badge?: ReactNode
  /** Nome acessível do painel. */
  panelLabel: string
  /** Identificador `data-slot` do painel, para testes e estilos. */
  panelSlot: string
  /** Classes da raiz (decide se o painel ancora no botão ou num ancestral). */
  className?: string
  triggerClassName?: string
  panelClassName?: string
  children: ReactNode
}

const TRIGGER_BASE =
  'type-button inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border whitespace-nowrap transition-colors duration-(--dur-fast) ease-out'

/*
  Disclosure não modal (mesmo padrão do painel do ApiStatus): o botão leva
  aria-expanded e aria-controls; ao abrir, o foco vai ao painel; Esc fecha e
  devolve o foco ao botão; clique fora ou Tab para outro controle também
  fecham. Sem dependência nova e sem animação (vale para reduced-motion).
*/
export function PopoverDisclosure({
  label,
  icon,
  badge,
  panelLabel,
  panelSlot,
  className,
  triggerClassName,
  panelClassName,
  children,
}: PopoverDisclosureProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) panelRef.current?.focus()
  }, [open])

  // Clique ou toque fora do painel fecha, sem mexer no foco.
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || !open) return
    event.stopPropagation()
    setOpen(false)
    buttonRef.current?.focus()
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget
    // Foco indo para outro controle (Tab) fecha; sem destino (clique) não.
    if (next instanceof Node && !rootRef.current?.contains(next)) {
      setOpen(false)
    }
  }

  return (
    <div
      ref={rootRef}
      data-slot="popover-disclosure"
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      className={className}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        className={cn(TRIGGER_BASE, triggerClassName)}
      >
        {icon ? <span aria-hidden="true">{icon}</span> : null}
        <span>{label}</span>
        {badge}
      </button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label={panelLabel}
          tabIndex={-1}
          data-slot={panelSlot}
          className={cn('pointer-events-auto z-30', panelClassName)}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
