import { ChevronDown, Info } from 'lucide-react'
import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { DISCLAIMER } from '../legend'

export interface DisclaimerNoteProps {
  /**
   * Compacto: uma linha, com o título em destaque e o restante cortado com
   * reticências, e um botão que expande o aviso. O texto integral está sempre
   * no DOM, então leitores de tela o leem completo nos dois modos.
   */
  compact?: boolean
  className?: string
}

/** Aviso obrigatório do Observatório (relação visual não confirma invasão). */
export function DisclaimerNote({
  compact = false,
  className,
}: DisclaimerNoteProps) {
  const [expanded, setExpanded] = useState(false)
  const textId = useId()

  const text = (
    <>
      <strong className="font-semibold">
        Relação visual não é comprovação de invasão.
      </strong>{' '}
      {DISCLAIMER}
    </>
  )

  if (!compact) {
    return (
      <p
        role="note"
        data-slot="observatory-disclaimer"
        className={cn(
          'type-body flex items-start gap-2 rounded-md border border-border-strong bg-inset p-3 text-fg',
          className,
        )}
      >
        <Info
          className="mt-0.5 size-4 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>{text}</span>
      </p>
    )
  }

  return (
    <div
      data-slot="observatory-disclaimer-bar"
      className={cn('flex min-w-0 items-start gap-1', className)}
    >
      <p
        id={textId}
        role="note"
        data-slot="observatory-disclaimer"
        data-expanded={expanded}
        className="type-helper flex min-w-0 flex-1 items-start gap-1.5 py-1 text-fg"
      >
        <Info
          className="mt-px size-3.5 shrink-0 text-fg-2"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className={cn('min-w-0', !expanded && 'truncate')}>{text}</span>
      </p>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={textId}
        onClick={() => setExpanded(!expanded)}
        className="type-label inline-flex h-6 shrink-0 items-center gap-1 rounded-sm px-1.5 whitespace-nowrap text-accent-text transition-colors duration-(--dur-fast) ease-out hover:bg-raised pointer-coarse:h-11"
      >
        {expanded ? 'Recolher' : 'Ler aviso completo'}
        <ChevronDown
          className={cn(
            'size-3.5',
            expanded && 'rotate-180',
            'transition-transform duration-(--dur-fast) motion-reduce:transition-none',
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>
    </div>
  )
}
