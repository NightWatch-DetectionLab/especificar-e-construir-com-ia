import { Eye } from 'lucide-react'
import type { ReactNode } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import { Button } from '@/components/ui/button'
import { EventStatusBadge } from '@/components/ui/event-status-badge'
import { RuleBadge } from '@/components/ui/rule-badge'
import { TechValue } from '@/components/ui/tech-value'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import type { AnalysisResult } from '@/features/analysis/state'
import { resolveAlertEvidence, type AlertItem } from '../alerts-model'

const NOT_APPLICABLE = 'Não se aplica a esta regra'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="type-label text-fg-2">{label}</dt>
      <dd className="type-body text-fg">{children}</dd>
    </div>
  )
}

function sharedText(count: number): string {
  return count === 1
    ? 'Também usado em outro alerta'
    : `Também usado em outros ${count} alertas`
}

export interface AlertDetailProps {
  result: AnalysisResult
  item: AlertItem
  onShowEvents: (selection: EvidenceSelection) => void
}

export function AlertDetail({ result, item, onShowEvents }: AlertDetailProps) {
  const { alert, localId } = item
  const evidence = resolveAlertEvidence(result, localId)
  const headingId = `alert-detail-${localId}`

  return (
    <article
      aria-labelledby={headingId}
      data-slot="alert-detail"
      data-alert-id={localId}
      className="space-y-5 rounded-lg border border-border bg-card p-4 text-card-foreground"
    >
      <header className="space-y-2">
        <RuleBadge ruleId={alert.rule_id} />
        <h2 id={headingId} className="type-section-title text-fg">
          {alert.rule_name}
        </h2>
        <p className="type-body text-fg [overflow-wrap:anywhere]">
          {alert.message}
        </p>
      </header>

      <dl className="grid gap-4 sm:grid-cols-2">
        <Row label="IP de origem">
          <TechValue value={alert.source_ip} kind="ip" context="detail" />
        </Row>
        <Row label="Conta">
          {alert.username === null ? (
            <span className="text-fg-2">{NOT_APPLICABLE}</span>
          ) : (
            <TechValue
              value={alert.username}
              kind="username"
              context="detail"
            />
          )}
        </Row>
        <Row label="Início (UTC)">
          <TechValue
            value={alert.start_time}
            kind="timestamp"
            context="detail"
            suffix="UTC"
            copyable={false}
          />
        </Row>
        <Row label="Fim (UTC)">
          <TechValue
            value={alert.end_time}
            kind="timestamp"
            context="detail"
            suffix="UTC"
            copyable={false}
          />
        </Row>
        <Row label="Contagem de falhas">
          {alert.failure_count === null ? (
            <span className="text-fg-2">{NOT_APPLICABLE}</span>
          ) : (
            <span className="tabular-nums">{alert.failure_count}</span>
          )}
        </Row>
      </dl>

      <section aria-labelledby={`${headingId}-evidence`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={`${headingId}-evidence`} className="type-card-title text-fg">
            Evidências ({evidence.length})
          </h3>
          <Button
            variant="secondary"
            size="sm"
            icon={<Eye />}
            onClick={() =>
              onShowEvents({
                alertLocalId: localId,
                eventIds: alert.evidence_ids,
              })
            }
          >
            Ver eventos relacionados
          </Button>
        </div>
        <ul className="space-y-2">
          {evidence.map(({ id, event, sharedWith }) => (
            <li
              key={id}
              data-evidence-id={id}
              data-resolved={event !== null}
              className="flex gap-3 rounded-md border border-border bg-inset p-3"
            >
              <span className="mt-1 inline-grid size-5 shrink-0 place-items-center rounded-sm bg-nav-bg text-nav-marker">
                <StarMarker />
                <span className="sr-only">Evidência</span>
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <TechValue value={id} kind="event-id" context="detail" />
                {event === null ? (
                  <p className="type-helper text-fg">
                    Não encontrado no lote enviado
                  </p>
                ) : (
                  <div className="type-body flex flex-wrap items-center gap-x-4 gap-y-1">
                    <TechValue
                      value={event.timestamp}
                      kind="timestamp"
                      context="detail"
                      copyable={false}
                    />
                    <TechValue
                      value={event.source_ip}
                      kind="ip"
                      context="detail"
                      copyable={false}
                    />
                    <TechValue
                      value={event.username}
                      kind="username"
                      context="detail"
                      copyable={false}
                    />
                    <EventStatusBadge status={event.status} />
                  </div>
                )}
                {sharedWith > 0 ? (
                  <p className="type-helper text-fg-2">
                    {sharedText(sharedWith)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
