import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface AlertDisclaimerProps {
  className?: string
}

/**
 * Aviso exigido pela constituição (princípio 1) e por CS-32: um alerta é um
 * possível comportamento suspeito, não uma invasão confirmada. Texto fixo,
 * sem dados da execução; mostrado onde há alertas (Painel e Alertas).
 */
export function AlertDisclaimer({ className }: AlertDisclaimerProps) {
  return (
    <p
      role="note"
      data-slot="alert-disclaimer"
      className={cn(
        'type-helper flex items-start gap-1.5 text-fg-2',
        className,
      )}
    >
      <Info
        className="mt-px size-3.5 shrink-0"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span>
        <strong className="font-semibold text-fg">
          Um alerta indica um possível comportamento suspeito, não uma invasão
          confirmada.
        </strong>{' '}
        A conclusão depende da investigação humana.
      </span>
    </p>
  )
}
