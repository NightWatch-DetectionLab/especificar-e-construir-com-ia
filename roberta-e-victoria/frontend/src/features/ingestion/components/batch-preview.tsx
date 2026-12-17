import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { TechValue } from '@/components/ui/tech-value'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { cn } from '@/lib/utils'
import {
  MAX_EVENTS,
  MAX_EVENTS_LABEL,
  MAX_REQUEST_BODY_BYTES,
  MAX_REQUEST_BODY_LABEL,
  formatCount,
} from '../limits'
import { buildBatchPreview, formatBytes } from '../preview'
import type { BatchOrigin } from '../types'

export interface BatchPreviewProps {
  draft: AnalysisDraft | null
  origin: BatchOrigin | null
}

function originLabel(origin: BatchOrigin | null): string {
  if (!origin) return 'Não informada'
  return origin.kind === 'sample'
    ? `Amostra: ${origin.title}`
    : `Arquivo: ${origin.fileName}`
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="type-helper text-fg-2">{label}</dt>
      <dd className="type-body text-fg [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

interface LimitMeterProps {
  label: string
  used: number
  max: number
  usedText: string
  maxText: string
}

/** Uso de um limite do envio: texto "X de Y" e barra decorativa; acima do limite vira aviso em texto. */
function LimitMeter({ label, used, max, usedText, maxText }: LimitMeterProps) {
  const over = used > max
  const percent = Math.min(100, (used / max) * 100)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <dt className="type-helper text-fg-2">{label}</dt>
        <dd className="type-body text-fg">
          <span className="type-code">{usedText}</span> de{' '}
          <span className="type-code">{maxText}</span>
        </dd>
      </div>
      <div
        aria-hidden="true"
        className="h-1.5 overflow-hidden rounded-sm bg-inset"
      >
        <div
          className={cn('h-full', over ? 'bg-err' : 'bg-primary')}
          style={{ width: `${percent}%` }}
        />
      </div>
      {over ? (
        <p className="type-helper flex items-center gap-1.5 text-fg">
          <CircleAlert
            className="size-4 shrink-0 text-err"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Acima do limite: a API recusa o envio.
        </p>
      ) : null}
    </div>
  )
}

export function BatchPreview({ draft, origin }: BatchPreviewProps) {
  if (!draft) return null
  const preview = buildBatchPreview(draft, origin)

  return (
    <section
      data-slot="batch-preview"
      aria-label="Prévia do lote"
      className="rounded-lg border border-border bg-surface p-4"
    >
      <h2 className="type-card-title mb-3 text-fg">Prévia do lote</h2>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Item label="Origem">{originLabel(origin)}</Item>
        <Item label="Eventos">{formatCount(preview.totalEvents)}</Item>
        <Item label="Falhas">{preview.failedEvents}</Item>
        <Item label="Sucessos">{preview.successfulEvents}</Item>
        <Item label="IPs distintos">{preview.distinctIps}</Item>
        <Item label="Contas distintas">{preview.distinctAccounts}</Item>
        <Item label="Primeiro horário">
          {preview.firstTimestamp ? (
            <TechValue
              value={preview.firstTimestamp}
              kind="timestamp"
              context="detail"
              copyable={false}
            />
          ) : (
            'Sem horário legível'
          )}
        </Item>
        <Item label="Último horário">
          {preview.lastTimestamp ? (
            <TechValue
              value={preview.lastTimestamp}
              kind="timestamp"
              context="detail"
              copyable={false}
            />
          ) : (
            'Sem horário legível'
          )}
        </Item>
      </dl>
      <div className="mt-4 border-t border-border pt-4">
        <h3 className="type-label mb-2 text-fg">Limites do envio</h3>
        <dl className="grid gap-4 sm:grid-cols-2">
          <LimitMeter
            label="Eventos"
            used={preview.totalEvents}
            max={MAX_EVENTS}
            usedText={formatCount(preview.totalEvents)}
            maxText={MAX_EVENTS_LABEL}
          />
          <LimitMeter
            label="Tamanho do corpo"
            used={preview.bodyBytes}
            max={MAX_REQUEST_BODY_BYTES}
            usedText={formatBytes(preview.bodyBytes)}
            maxText={MAX_REQUEST_BODY_LABEL}
          />
        </dl>
      </div>
      {preview.unrecognizedEvents > 0 ? (
        <p className="type-body-secondary mt-3 text-fg">
          {preview.unrecognizedEvents === 1
            ? '1 evento não reconhecido'
            : `${preview.unrecognizedEvents} eventos não reconhecidos`}{' '}
          (fora da forma esperada). Eles não entram nas contagens acima, e a API
          informa o problema no envio.
        </p>
      ) : null}
      {preview.totalEvents === 0 ? (
        <p className="type-body-secondary mt-3 text-fg-2">
          O lote não tem eventos.
        </p>
      ) : null}
    </section>
  )
}
