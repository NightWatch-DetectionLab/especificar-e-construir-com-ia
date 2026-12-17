import type { ReactNode } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import type { BucketEvidence, TimelineBucket } from '../timeline'

/*
  Detalhe de um intervalo (tooltip). Só reforça o que já está no nome acessível
  do intervalo (`describeBucket`): por isso é `aria-hidden` e não recebe o
  ponteiro (`pointer-events-none`), então não rouba hover nem foco. Sem
  transição: aparece e some sem animar, o que também respeita
  `prefers-reduced-motion`. A posição vem do gráfico, que a prende à área
  visível.
*/

export const TOOLTIP_WIDTH = 252

function Row({
  label,
  value,
  slot,
  sample,
}: {
  label: string
  value: string | number
  slot: string
  sample?: ReactNode
}) {
  return (
    <>
      <dt className="flex items-center gap-1.5 text-fg-2">
        {sample}
        {label}
      </dt>
      <dd
        data-slot={slot}
        className="text-right font-medium text-fg tabular-nums"
      >
        {value}
      </dd>
    </>
  )
}

export function BucketTooltip({
  bucket,
  evidence,
  showEvidence,
  left,
  top,
  width,
}: {
  bucket: TimelineBucket
  evidence: BucketEvidence | undefined
  /** Há evidência em algum intervalo da série: mostra a linha (com zero). */
  showEvidence: boolean
  left: number
  top: number
  width: number
}) {
  const evidenceEvents = evidence?.events ?? 0
  const rules = evidence?.rules ?? []
  return (
    <div
      aria-hidden="true"
      data-slot="timeline-tooltip"
      className="pointer-events-none absolute z-10 rounded-md border border-border-strong bg-popover px-3 py-2 text-popover-foreground shadow-(--shadow-overlay)"
      style={{ left, top, width }}
    >
      <p
        data-slot="tooltip-range"
        className="type-helper font-mono text-fg tabular-nums [font-variant-ligatures:none]"
      >
        {bucket.range}
      </p>
      <dl className="type-helper mt-1.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
        <Row
          label="Total de eventos"
          value={bucket.success + bucket.failure}
          slot="tooltip-total"
        />
        <Row
          label="Sucessos"
          value={bucket.success}
          slot="tooltip-success"
          sample={
            <svg width="14" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="14"
                y1="4"
                y2="4"
                className="stroke-(--d1)"
                strokeWidth="2"
              />
            </svg>
          }
        />
        <Row
          label="Falhas"
          value={bucket.failure}
          slot="tooltip-failure"
          sample={
            <svg width="14" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="14"
                y1="4"
                y2="4"
                className="stroke-(--d2)"
                strokeWidth="1.75"
                strokeDasharray="4 2"
              />
            </svg>
          }
        />
        {showEvidence ? (
          <Row
            label="Eventos com evidência"
            value={evidenceEvents}
            slot="tooltip-evidence"
            sample={<StarMarker className="size-2.5 text-(--d4)" />}
          />
        ) : null}
      </dl>
      {rules.length > 0 ? (
        <p
          data-slot="tooltip-rules"
          className="type-helper mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-border pt-1.5 text-fg-2"
        >
          {rules.length === 1 ? 'Regra' : 'Regras'}
          {rules.map((rule) => (
            <span
              key={rule}
              data-slot="tooltip-rule"
              className="font-mono text-fg [font-variant-ligatures:none]"
            >
              {rule}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  )
}
