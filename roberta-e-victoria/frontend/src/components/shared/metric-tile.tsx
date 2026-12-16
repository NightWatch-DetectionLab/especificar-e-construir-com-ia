import { cn } from '@/lib/utils'

export interface MetricTileProps {
  label: string
  value: number
  /** Complemento textual curto, opcional. */
  hint?: string
  className?: string
}

/** Métrica numérica em lista de definição: rótulo e valor lidos juntos. */
export function MetricTile({ label, value, hint, className }: MetricTileProps) {
  return (
    <div
      data-slot="metric-tile"
      className={cn(
        'rounded-lg border border-border bg-card p-4 text-card-foreground',
        className,
      )}
    >
      <dt className="type-label text-fg-2">{label}</dt>
      <dd className="mt-1">
        <span className="type-metric text-fg">{value}</span>
        {hint ? (
          <span className="type-helper mt-1 block text-fg-2">{hint}</span>
        ) : null}
      </dd>
    </div>
  )
}
