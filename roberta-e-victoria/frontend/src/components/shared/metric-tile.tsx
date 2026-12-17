import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface MetricTileProps {
  label: string
  value: number
  /** Complemento textual curto, opcional. */
  hint?: string
  /**
   * Destaque discreto: borda padrão, filete quente no topo e fundo levemente
   * tingido. Não muda a semântica nem depende só da cor (o rótulo e o valor
   * continuam sendo o conteúdo).
   */
  emphasis?: boolean
  /** Ícone discreto à direita do rótulo (decorativo, `aria-hidden`). */
  icon?: ReactNode
  /** Realce decorativo junto ao valor (ex.: estrela da marca), `aria-hidden`. */
  adornment?: ReactNode
  /** Escala do cartão: `compact` (padding 12), `default` (16) ou `roomy` (20). */
  size?: 'compact' | 'default' | 'roomy'
  className?: string
}

const PADDING = {
  compact: 'p-3',
  default: 'p-4',
  roomy: 'p-5',
} as const

/**
 * Métrica numérica em lista de definição: rótulo e valor lidos juntos. O
 * número usa a fonte de exibição (Space Grotesk) com algarismos tabulares.
 */
export function MetricTile({
  label,
  value,
  hint,
  emphasis = false,
  icon,
  adornment,
  size = 'default',
  className,
}: MetricTileProps) {
  return (
    <div
      data-slot="metric-tile"
      {...(emphasis ? { 'data-emphasis': 'true' } : {})}
      className={cn(
        'relative overflow-hidden rounded-lg border border-border bg-card text-card-foreground',
        PADDING[size],
        emphasis &&
          'bg-linear-to-b from-warm-soft/40 to-card to-60% before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-warm before:content-[""]',
        className,
      )}
    >
      <dt className="type-label flex items-center justify-between gap-2 text-fg-2">
        {label}
        {icon ? (
          <span aria-hidden="true" className="shrink-0 [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
      </dt>
      <dd className={cn(size === 'roomy' ? 'mt-2' : 'mt-0.5')}>
        <span className="flex items-center gap-2">
          <span className="type-metric tabular-nums text-fg">{value}</span>
          {adornment ? (
            <span aria-hidden="true" className="shrink-0">
              {adornment}
            </span>
          ) : null}
        </span>
        {hint ? (
          <span className="type-helper mt-0.5 block text-fg-2">{hint}</span>
        ) : null}
      </dd>
    </div>
  )
}
