import { ArrowLeft, Crosshair, Eye } from 'lucide-react'
import type { ReactNode } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import { Button } from '@/components/ui/button'
import { EventStatusBadge } from '@/components/ui/event-status-badge'
import { RuleBadge } from '@/components/ui/rule-badge'
import { TechValue } from '@/components/ui/tech-value'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import type { AnalysisResult } from '@/features/analysis/state'
import {
  buildEvidenceTimeline,
  collectEntities,
  resolveAlertEvidence,
  type AlertItem,
} from '../alerts-model'

const ABSENT = 'Não informado'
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
  /** Voltar à lista (telas estreitas). Sem a prop, o botão não aparece. */
  onBack?: () => void
  /**
   * Ponto de extensão para o Observatório, ainda não operacional: o botão
   * "Investigar no Observatório" só é renderizado quando a prop é passada.
   */
  onOpenInObservatory?: (alertLocalId: string) => void
}

function EntityList({
  label,
  values,
  kind,
}: {
  label: string
  values: readonly string[]
  kind: 'ip' | 'username'
}) {
  return (
    <div className="space-y-1">
      <h4 className="type-label text-fg-2">{label}</h4>
      {values.length === 0 ? (
        <p className="type-body text-fg-2">{ABSENT}</p>
      ) : (
        <ul aria-label={label} className="space-y-1">
          {values.map((value) => (
            <li key={value}>
              <TechValue value={value} kind={kind} context="detail" />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AlertDetail({
  result,
  item,
  onShowEvents,
  onBack,
  onOpenInObservatory,
}: AlertDetailProps) {
  const { alert, localId, position } = item
  const evidence = resolveAlertEvidence(result, localId)
  const timeline = buildEvidenceTimeline(evidence)
  const entities = collectEntities(alert, evidence)
  const headingId = `alert-detail-${localId}`

  return (
    <article
      aria-labelledby={headingId}
      data-slot="alert-detail"
      data-alert-id={localId}
      className="space-y-5 rounded-lg border border-border bg-card p-4 text-card-foreground"
    >
      <header className="space-y-2">
        {onBack ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft />}
            className="lg:hidden"
            onClick={onBack}
          >
            Voltar à lista
          </Button>
        ) : null}
        <RuleBadge ruleId={alert.rule_id} showName />
        <h2
          id={headingId}
          tabIndex={-1}
          data-detail-heading
          className="type-section-title text-fg focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {alert.rule_name}
        </h2>
        <p className="type-label text-fg-2">Comportamento detectado</p>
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

      <section aria-labelledby={`${headingId}-entities`} className="space-y-3">
        <h3 id={`${headingId}-entities`} className="type-card-title text-fg">
          Entidades envolvidas
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <EntityList label="IPs" values={entities.ips} kind="ip" />
          <EntityList
            label="Contas"
            values={entities.accounts}
            kind="username"
          />
        </div>
      </section>

      <section aria-labelledby={`${headingId}-evidence`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={`${headingId}-evidence`} className="type-card-title text-fg">
            Trajetória das evidências ({evidence.length})
          </h3>
          <div className="flex flex-wrap gap-2">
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
            {onOpenInObservatory ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<Crosshair />}
                onClick={() => onOpenInObservatory(localId)}
              >
                Investigar no Observatório
              </Button>
            ) : null}
          </div>
        </div>
        <p className="type-helper text-fg-2">
          Ordenadas por horário (UTC), a partir dos eventos do lote enviado.
        </p>
        <ol className="space-y-2">
          {timeline.map(({ position: step, evidence: entry }) => {
            const { id, event, sharedWith } = entry
            return (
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
                  <p className="type-helper text-fg-2">
                    {step === null ? 'Sem posição' : `Posição ${step}`}
                  </p>
                  <TechValue value={id} kind="event-id" context="detail" />
                  {event === null ? (
                    <p className="type-helper text-fg">
                      Não encontrado no lote enviado
                    </p>
                  ) : (
                    <div className="type-body flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <TechValue
                          value={event.timestamp}
                          kind="timestamp"
                          context="detail"
                          copyable={false}
                        />
                        <span className="type-helper text-fg-2">UTC</span>
                      </span>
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
            )
          })}
        </ol>
      </section>

      <details className="type-helper text-fg-2">
        <summary className="cursor-pointer rounded-sm text-fg focus-visible:outline-2 focus-visible:outline-offset-2">
          Detalhes técnicos
        </summary>
        <dl className="mt-2 space-y-1">
          <div className="flex flex-wrap gap-x-2">
            <dt>Índice na resposta (base 0)</dt>
            <dd className="type-code text-fg">{position}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt>ID local</dt>
            <dd className="type-code text-fg">{localId}</dd>
          </div>
        </dl>
      </details>
    </article>
  )
}
