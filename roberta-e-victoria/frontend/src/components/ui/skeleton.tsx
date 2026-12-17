import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * Bloco de carregamento puramente decorativo. A região que o contém deve
 * indicar `aria-busy="true"` e um texto de status ("Analisando…").
 * O pulso respeita prefers-reduced-motion (motion-safe).
 */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('rounded-md bg-inset motion-safe:animate-pulse', className)}
      {...props}
    />
  )
}
