import { Eye, ExternalLink, X } from 'lucide-react'
import { useMemo, useState, type ReactNode, type Ref } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import { Button } from '@/components/ui/button'
import { EventStatusBadge } from '@/components/ui/event-status-badge'
import { RuleBadge } from '@/components/ui/rule-badge'
import { TechValue } from '@/components/ui/tech-value'
import { cn } from '@/lib/utils'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import type { indexSnapshotEvents } from '@/features/analysis/evidence'
import { EDGE_LEGEND } from '../legend'
import type { Alert } from '@/types/analysis'
import type { GraphNode, ObservatoryGraph } from '../types'
import {
  KIND_TITLE,
  describeCounts,
  evidenceNote,
  plural,
  relationsOf,
} from '../view-model'
import { ShapeIcon } from './shape-icon'

const NOT_APPLICABLE = 'Não se aplica a esta regra'
const RELATIONS_PAGE = 25

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="type-label text-fg-2">{label}</dt>
      <dd className="type-body text-fg">{children}</dd>
    </div>
  )
}

export interface NodeDetailProps {
  executionId: number
  graph: ObservatoryGraph
  node: GraphNode | null
  alerts: ReadonlyMap<string, Alert>
  events: ReturnType<typeof indexSnapshotEvents>
  headingRef: Ref<HTMLHeadingElement>
  /** Avisa que a seleção pedida não está no grafo exibido. */
  notice: string | null
  onPickRelated: (nodeId: string) => void
  onClear: () => void
  onShowEvents?: (selection: EvidenceSelection) => void
  onOpenAlert?: (localId: string) => void
  /** Layout do contêiner (altura e rolagem próprias na coluna lateral). */
  className?: string
}

function AlertFacts({ node, alert }: { node: GraphNode; alert: Alert }) {
  return (
    <>
      <RuleBadge ruleId={alert.rule_id} showName />
      <p className="type-body text-fg [overflow-wrap:anywhere]">
        {alert.message}
      </p>
      <dl className="grid gap-3 @md:grid-cols-2">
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
            copyable={false}
          />
        </Row>
        <Row label="Fim (UTC)">
          <TechValue
            value={alert.end_time}
            kind="timestamp"
            context="detail"
            copyable={false}
          />
        </Row>
        <Row label="Evidências declaradas">
          <span className="tabular-nums">{node.evidenceCount}</span>
        </Row>
        <Row label="Evidências ausentes do lote">
          <span className="tabular-nums">{node.missingEvidenceIds.length}</span>
        </Row>
        <Row label="Contagem de falhas">
          {alert.failure_count === null ? (
            <span className="text-fg-2">{NOT_APPLICABLE}</span>
          ) : (
            <span className="tabular-nums">{alert.failure_count}</span>
          )}
        </Row>
      </dl>
    </>
  )
}

function EventFacts({
  node,
  events,
}: {
  node: GraphNode
  events: NodeDetailProps['events']
}) {
  const event = events.get(node.label)
  return (
    <dl className="grid gap-3 @md:grid-cols-2">
      <Row label="ID do evento">
        <TechValue value={node.label} kind="event-id" context="detail" />
      </Row>
      {event ? (
        <>
          <Row label="Horário (UTC)">
            <TechValue
              value={event.timestamp}
              kind="timestamp"
              context="detail"
              copyable={false}
            />
          </Row>
          <Row label="IP de origem">
            <TechValue value={event.source_ip} kind="ip" context="detail" />
          </Row>
          <Row label="Conta">
            <TechValue
              value={event.username}
              kind="username"
              context="detail"
            />
          </Row>
          <Row label="Resultado">
            <EventStatusBadge status={event.status} />
          </Row>
        </>
      ) : null}
    </dl>
  )
}

function EntityFacts({ node }: { node: GraphNode }) {
  return (
    <dl className="grid grid-cols-3 gap-3">
      <Row label="Eventos no lote">
        <span className="tabular-nums">{node.events}</span>
      </Row>
      <Row label="Falhas">
        <span className="tabular-nums">{node.failures}</span>
      </Row>
      <Row label="Sucessos">
        <span className="tabular-nums">{node.successes}</span>
      </Row>
    </dl>
  )
}

export function NodeDetail({
  executionId,
  graph,
  node,
  alerts,
  events,
  headingRef,
  notice,
  onPickRelated,
  onClear,
  onShowEvents,
  onOpenAlert,
  className,
}: NodeDetailProps) {
  const [shownCount, setShownCount] = useState({
    id: '',
    count: RELATIONS_PAGE,
  })
  const relations = useMemo(
    () => (node ? relationsOf(graph, node.id) : []),
    [graph, node],
  )

  const alertLocalId =
    node?.kind === 'alert' ? node.id.slice('alert:'.length) : null
  const alert =
    alertLocalId !== null ? (alerts.get(alertLocalId) ?? null) : null
  const note = node ? evidenceNote(node) : null
  const limit =
    node && shownCount.id === node.id ? shownCount.count : RELATIONS_PAGE

  return (
    <section
      aria-labelledby="observatory-detail"
      data-slot="observatory-detail"
      data-execution-id={executionId}
      className={cn(
        '@container space-y-3 rounded-lg border border-border bg-card p-4 text-card-foreground',
        className,
      )}
    >
      <h2 id="observatory-detail" className="type-section-title text-fg">
        Detalhes da seleção
      </h2>
      {notice ? (
        <p role="note" className="type-body text-fg">
          {notice}
        </p>
      ) : null}
      {node === null ? (
        <p className="type-body text-fg-2">
          Nenhum nó selecionado. Clique em um nó do grafo ou escolha um item na
          leitura alternativa para ver o detalhe e as relações.
        </p>
      ) : (
        <div className="space-y-4" data-node-id={node.id}>
          <header className="space-y-2">
            <p className="type-label inline-flex items-center gap-1.5 text-fg-2">
              <ShapeIcon kind={node.kind} tile />
              {KIND_TITLE[node.kind]}
            </p>
            <h3
              ref={headingRef}
              tabIndex={-1}
              className="type-section-title text-fg [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span className="type-code">{node.label}</span>
            </h3>
            <p className="type-body text-fg-2">{describeCounts(node)}</p>
            {note ? (
              <p className="type-label inline-flex items-center gap-1.5 text-fg">
                <span className="inline-grid size-5 place-items-center rounded-sm bg-nav-bg text-nav-marker">
                  <StarMarker />
                </span>
                {note}
              </p>
            ) : null}
          </header>

          {node.kind === 'alert' && alert ? (
            <AlertFacts node={node} alert={alert} />
          ) : node.kind === 'event' ? (
            <EventFacts node={node} events={events} />
          ) : node.kind === 'alert' ? null : (
            <EntityFacts node={node} />
          )}

          <div className="flex flex-wrap gap-2">
            {alert && alertLocalId !== null && onShowEvents ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<Eye />}
                onClick={() =>
                  onShowEvents({
                    alertLocalId,
                    eventIds: alert.evidence_ids,
                  })
                }
              >
                Ver eventos relacionados
              </Button>
            ) : null}
            {alertLocalId !== null && onOpenAlert ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<ExternalLink />}
                onClick={() => onOpenAlert(alertLocalId)}
              >
                Abrir em Alertas
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" icon={<X />} onClick={onClear}>
              Limpar seleção
            </Button>
          </div>

          <section
            aria-labelledby="observatory-relations"
            className="space-y-2"
          >
            <h4 id="observatory-relations" className="type-card-title text-fg">
              Relações ({relations.length})
            </h4>
            {relations.length === 0 ? (
              <p className="type-helper text-fg-2">
                Nenhuma relação no grafo exibido.
              </p>
            ) : (
              <ul
                aria-label="Relações do nó selecionado"
                className="space-y-1.5"
              >
                {relations.slice(0, limit).map(({ edge, other }) => (
                  <li key={edge.id} className="space-y-0.5">
                    <span className="type-helper block text-fg-2">
                      {EDGE_LEGEND[edge.kind].label}
                      {edge.kind.startsWith('alert-') && edge.weight > 1
                        ? ` (${plural(edge.weight, 'evidência', 'evidências')})`
                        : ''}
                    </span>
                    <button
                      type="button"
                      data-related-id={other.id}
                      onClick={() => onPickRelated(other.id)}
                      className="flex w-full items-center gap-2 rounded-md border border-border bg-card p-1.5 text-left hover:bg-raised"
                    >
                      <ShapeIcon kind={other.kind} tile />
                      <span className="type-helper text-fg-2">
                        {KIND_TITLE[other.kind]}
                      </span>
                      <span className="type-code min-w-0 text-fg [overflow-wrap:anywhere]">
                        {other.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {relations.length > limit ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setShownCount({ id: node.id, count: limit + RELATIONS_PAGE })
                }
              >
                Mostrar mais relações (
                {Math.min(RELATIONS_PAGE, relations.length - limit)} de{' '}
                {relations.length - limit})
              </Button>
            ) : null}
          </section>
          <p className="type-helper text-fg-2">
            Dados da execução #{executionId}.
          </p>
        </div>
      )}
    </section>
  )
}
