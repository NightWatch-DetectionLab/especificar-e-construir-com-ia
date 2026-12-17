import { TriangleAlert } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface FieldControlProps {
  id: string
  'aria-describedby': string | undefined
  invalid: boolean
}

export interface FieldProps {
  label: string
  /** Texto de apoio permanente. */
  help?: string
  /** Aviso de valor fora do esperado, em texto, com ícone. */
  warning?: string
  className?: string
  children: (control: FieldControlProps) => ReactNode
}

/** Rótulo, ajuda e aviso associados ao controle por id e aria-describedby. */
export function Field({
  label,
  help,
  warning,
  className,
  children,
}: FieldProps) {
  const base = useId()
  const id = `${base}-control`
  const helpId = `${base}-help`
  const warningId = `${base}-warning`
  const describedBy = [help ? helpId : null, warning ? warningId : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div data-slot="field" className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="type-label text-fg">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        invalid: Boolean(warning),
      })}
      {help ? (
        <p id={helpId} className="type-helper text-fg-2">
          {help}
        </p>
      ) : null}
      {warning ? (
        <p
          id={warningId}
          className="type-helper flex items-start gap-1.5 text-fg"
        >
          <TriangleAlert
            className="mt-px size-4 shrink-0 text-warn"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{warning}</span>
        </p>
      ) : null}
    </div>
  )
}
