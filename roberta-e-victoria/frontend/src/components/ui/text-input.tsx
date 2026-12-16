import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export interface TextInputProps extends ComponentProps<'input'> {
  /** Marca o valor como fora do esperado (borda e aria-invalid); o aviso em texto fica no Field. */
  invalid?: boolean
}

export function TextInput({
  invalid = false,
  className,
  type = 'text',
  ...props
}: TextInputProps) {
  return (
    <input
      data-slot="text-input"
      type={type}
      aria-invalid={invalid || undefined}
      className={cn(
        'type-code min-h-9 w-full rounded-md border bg-surface px-3 py-1.5 text-fg transition-colors duration-(--dur-fast) ease-out placeholder:text-fg-3 hover:bg-raised disabled:cursor-not-allowed disabled:bg-inset disabled:text-fg-3',
        invalid ? 'border-warn' : 'border-border-strong',
        className,
      )}
      {...props}
    />
  )
}
