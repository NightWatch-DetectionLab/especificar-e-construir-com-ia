import type { ReactNode } from 'react'
import { TechValue } from '@/components/ui/tech-value'
import type { AnalysisDraft } from '@/features/analysis/submission'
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
        <Item label="Eventos">{preview.totalEvents}</Item>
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
        <Item label="Tamanho do corpo">{formatBytes(preview.bodyBytes)}</Item>
      </dl>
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
