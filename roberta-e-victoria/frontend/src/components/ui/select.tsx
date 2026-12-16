import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export type SelectProps = ComponentProps<'select'>

/**
 * `<select>` nativo estilizado (teclado, leitores de tela e lista do sistema
 * ficam por conta do navegador). A seta é decorativa; o foco usa o anel global.
 * Use dentro de um `Field`, que fornece o rótulo.
 */
export function Select({ className, children, ...props }: SelectProps) {
  return (
    <span data-slot="select" className="relative block">
      <select
        className={cn(
          'type-body min-h-9 w-full appearance-none rounded-md border border-border-strong bg-surface py-1.5 pr-9 pl-3 text-fg transition-colors duration-(--dur-fast) ease-out hover:bg-raised disabled:cursor-not-allowed disabled:bg-inset disabled:text-fg-3',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-2"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </span>
  )
}
