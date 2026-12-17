import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface AlertDisclaimerProps {
  className?: string
}

/**
 * Aviso exigido pela constituição (princípio 1) e por CS-32: um alerta é uma
 * possível atividade suspeita, não um incidente confirmado. Texto fixo, sem
 * dados da execução. Fica no App Shell, presente nas seis visões; as telas
 * não repetem este aviso.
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
        Alertas indicam possíveis atividades suspeitas e não confirmam,
        isoladamente, um incidente de segurança.
      </span>
    </p>
  )
}
