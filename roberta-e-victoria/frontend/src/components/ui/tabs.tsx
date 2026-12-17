import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/utils'

export interface TabDefinition<T extends string> {
  id: T
  label: string
  /** Texto curto opcional ao lado do rótulo (ex.: selo de estado). */
  hint?: string
}

export interface TabsProps<T extends string> {
  /** Nome acessível da lista de abas. */
  label: string
  tabs: readonly TabDefinition<T>[]
  value: T
  onValueChange: (value: T) => void
  /** Conteúdo do painel ativo. */
  children: ReactNode
  className?: string
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])'

/*
  Painel e tabulação (WAI-ARIA): com controles focáveis dentro, o painel não
  entra na ordem de Tab (um `tabindex=0` desenhava o anel de foco em volta de
  toda a visão, o contorno lavanda apontado na revisão). Sem nenhum controle
  focável (conteúdo só de leitura), ele recebe `tabindex=0` para que quem usa
  teclado alcance o conteúdo. A decisão é reavaliada a cada renderização,
  direto no DOM, sem estado extra.

  Abas (padrão WAI-ARIA, ativação automática): setas, Home e End movem o foco e
  a seleção; só a aba ativa entra na ordem de tabulação. Controlado por props.
*/
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onValueChange,
  children,
  className,
}: TabsProps<T>) {
  const base = useId()
  const list = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const tabId = (id: string) => `${base}-tab-${id}`
  const panelId = `${base}-panel`

  useEffect(() => {
    const element = panel.current
    if (!element) return
    if (element.querySelector(FOCUSABLE)) element.removeAttribute('tabindex')
    else element.setAttribute('tabindex', '0')
  })

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.id === value)
    let next: number
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft')
      next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else return
    event.preventDefault()
    const target = tabs[next]
    if (!target) return
    onValueChange(target.id)
    list.current
      ?.querySelector<HTMLElement>(`[id="${tabId(target.id)}"]`)
      ?.focus()
  }

  return (
    <div className={className}>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1 border-b border-border"
      >
        {tabs.map((tab) => {
          const selected = tab.id === value
          return (
            <button
              key={tab.id}
              id={tabId(tab.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onValueChange(tab.id)}
              className={cn(
                'type-label -mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2 transition-colors duration-(--dur-fast) ease-out',
                selected
                  ? 'border-primary text-fg'
                  : 'border-transparent text-fg-2 hover:text-fg',
              )}
            >
              {tab.label}
              {tab.hint ? (
                <span className="type-badge rounded-sm bg-inset px-1.5 text-fg-2">
                  {tab.hint}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <div
        ref={panel}
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(value)}
        className="pt-4"
      >
        {children}
      </div>
    </div>
  )
}
