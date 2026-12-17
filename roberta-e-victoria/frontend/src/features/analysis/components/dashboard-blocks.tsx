import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  CircleX,
  Info,
  Rows3,
  Telescope,
  type LucideIcon,
} from 'lucide-react'
import orbitsUrl from '@/assets/illustrations/orbitas-operacional-escuro.svg'
import { MetricTile } from '@/components/shared/metric-tile'
import { StarMarker } from '@/components/shared/star-marker'
import { Button } from '@/components/ui/button'
import { TechValue } from '@/components/ui/tech-value'
import type { AnalysisResult } from '@/features/analysis/state'
import { cn } from '@/lib/utils'
import type { Alert } from '@/types/analysis'
import { formatCount, formatPercent } from '../format'
import {
  buildMetricCards,
  previewAlerts,
  type MetricCardData,
  type MetricCardId,
  type ResultMetrics,
} from '../metrics'
import { RULE_BAR_CLASS } from '../rule-display'
import { RuleLabel } from './rule-label'

/* Blocos do Painel: um único layout (a alternativa "equilibrada" consolidada). */

const CARD_ICONS: Record<MetricCardId, LucideIcon> = {
  total: Rows3,
  failures: CircleX,
  successes: CircleCheck,
  alerts: Telescope,
}

export function MetricsRow({ result }: { result: AnalysisResult }) {
  const cards: MetricCardData[] = buildMetricCards(result)
  return (
    <section aria-labelledby="results-metrics">
      <h2 id="results-metrics" className="sr-only">
        Indicadores da análise
      </h2>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = CARD_ICONS[card.id]
          return (
            <MetricTile
              key={card.id}
              label={card.label}
              value={card.value}
              {...(card.hint ? { hint: card.hint } : {})}
              size="roomy"
              emphasis={card.id === 'alerts'}
              icon={<Icon strokeWidth={1.75} />}
              {...(card.id === 'alerts' && card.value > 0
                ? { adornment: <StarMarker className="size-3.5 text-warm" /> }
                : {})}
            />
          )
        })}
      </dl>
    </section>
  )
}

export function RuleDistribution({
  metrics,
  className,
}: {
  metrics: ResultMetrics
  className?: string
}) {
  return (
    <section
      aria-labelledby="results-distribution"
      data-slot="rule-distribution"
      className={cn(
        'min-w-0 rounded-lg border border-border bg-card p-5',
        className,
      )}
    >
      <div className="space-y-0.5">
        <h2 id="results-distribution" className="type-card-title text-fg">
          Alertas por regra
        </h2>
        <p className="type-helper text-fg-2">
          {metrics.totalAlerts > 0
            ? `Participação sobre ${formatCount(metrics.totalAlerts, 'alerta', 'alertas')}.`
            : 'Nenhuma regra foi acionada.'}
        </p>
      </div>
      <ul className="mt-5 space-y-4">
        {metrics.distribution.map(({ ruleId, count, share }) => {
          const percent = formatPercent(count, metrics.totalAlerts)
          return (
            <li key={ruleId} data-rule={ruleId} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <RuleLabel ruleId={ruleId} />
                <p className="type-td whitespace-nowrap text-fg">
                  <span>
                    {count} {count === 1 ? 'alerta' : 'alertas'}
                    {count === 0 ? ' (nenhum)' : ''}
                  </span>
                  {count > 0 && percent ? (
                    <span className="text-fg-2"> · {percent}</span>
                  ) : null}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="h-1.5 overflow-hidden rounded-full bg-inset"
              >
                <div
                  data-slot="distribution-bar"
                  className={cn('h-full rounded-full', RULE_BAR_CLASS)}
                  style={{ width: `${Math.round(share * 100)}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function AlertRowBody({
  alert,
  interactive,
}: {
  alert: Alert
  interactive: boolean
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <RuleLabel ruleId={alert.rule_id} />
          <span
            data-slot="alert-origin"
            className="type-helper min-w-0 text-fg-2 [overflow-wrap:anywhere]"
          >
            <span className="font-mono [font-variant-ligatures:none]">
              <span className="sr-only">IP </span>
              {alert.source_ip}
              {alert.username !== null ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="sr-only"> conta </span>
                  {alert.username}
                </>
              ) : null}
            </span>
          </span>
        </span>
        <span
          data-slot="alert-message"
          title={alert.message}
          className="type-body-secondary truncate text-fg-2"
        >
          {alert.message}
        </span>
      </span>
      {interactive ? (
        <ChevronRight
          className="size-4 shrink-0 text-fg-2"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      ) : null}
    </>
  )
}

export function AlertsPanel({
  result,
  onOpenAlert,
  onOpenAlerts,
  className,
}: {
  result: AnalysisResult
  onOpenAlert?: ((alertLocalId: string) => void) | undefined
  onOpenAlerts?: (() => void) | undefined
  className?: string
}) {
  const preview = previewAlerts(result)
  const interactive = Boolean(onOpenAlert ?? onOpenAlerts)

  function open(localId: string) {
    if (onOpenAlert) onOpenAlert(localId)
    else onOpenAlerts?.()
  }

  return (
    <section
      aria-labelledby="results-alerts"
      data-slot="alerts-panel"
      className={cn(
        'min-w-0 overflow-hidden rounded-lg border border-border bg-card',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-5">
        <div className="min-w-0 space-y-0.5">
          <h2 id="results-alerts" className="type-card-title text-fg">
            Alertas da execução{' '}
            <span className="ml-1 text-fg-2 tabular-nums">
              <span aria-hidden="true">· </span>
              {formatCount(preview.total, 'alerta', 'alertas')}
            </span>
          </h2>
          <p
            data-slot="result-message"
            className="type-helper flex items-start gap-1.5 text-fg-2"
          >
            <Info
              className="mt-0.5 size-3.5 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{result.response.message}</span>
          </p>
        </div>
        {onOpenAlerts ? (
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowRight />}
            onClick={onOpenAlerts}
          >
            Ver todos os alertas
          </Button>
        ) : null}
      </div>

      <ul className="divide-y divide-border border-t border-border">
        {preview.rows.map(({ localId, alert }) => {
          const rowClass = cn(
            'flex w-full items-center gap-3 px-5 py-3 text-left',
            interactive &&
              'transition-colors duration-(--dur-fast) ease-out hover:bg-raised focus-visible:-outline-offset-2',
          )
          return (
            <li
              key={localId}
              data-slot="alert-summary-item"
              data-alert-id={localId}
            >
              {interactive ? (
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => open(localId)}
                >
                  <span className="sr-only">Abrir alerta: </span>
                  <AlertRowBody alert={alert} interactive />
                </button>
              ) : (
                <div className={rowClass}>
                  <AlertRowBody alert={alert} interactive={false} />
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {preview.hidden > 0 ? (
        <p
          data-slot="alerts-hidden"
          className="type-helper border-t border-border px-5 py-3 text-fg-2"
        >
          Mostrando {preview.rows.length} de {preview.total} alertas. Os demais
          ficam na visão Alertas.
        </p>
      ) : null}
    </section>
  )
}

/**
 * Lote e execução: execução e origem em destaque; status HTTP e X-Request-ID
 * numa linha secundária pequena, em mono (o ID com botão de copiar).
 *
 * Ilha escura: a classe `dark` reaplica os tokens do tema escuro só aqui, de
 * modo que o SVG de órbitas (variante -escuro, traços claros) fique legível
 * também no tema claro, como a sidebar. Sem cor nova: são os tokens oficiais.
 */
export function BatchInfo({
  result,
  executionId,
  batchLabel,
  className,
}: {
  result: AnalysisResult
  executionId: number
  batchLabel?: string | undefined
  className?: string
}) {
  return (
    <section
      aria-labelledby="results-batch"
      data-slot="batch-info"
      className={cn(
        'dark relative overflow-hidden rounded-lg border border-nav-edge bg-nav-bg p-5 text-fg',
        className,
      )}
    >
      <div
        aria-hidden="true"
        data-slot="batch-orbits"
        className="pointer-events-none absolute inset-0 bg-[length:150%_auto] bg-[position:right_-3rem_bottom_-1.5rem] bg-no-repeat opacity-40 select-none"
        style={{ backgroundImage: `url("${orbitsUrl}")` }}
      />
      <div className="relative flex h-full flex-col">
        <h2
          id="results-batch"
          className="type-card-title flex items-center gap-2 text-fg"
        >
          <StarMarker className="size-3 text-warm" />
          Lote e execução
        </h2>
        <dl className="mt-4 mb-5 grid gap-4">
          <div data-slot="batch-execution">
            <dt className="type-helper text-fg-2">Execução</dt>
            <dd className="type-section-title mt-0.5 text-fg tabular-nums">
              #{executionId}
            </dd>
          </div>
          {batchLabel ? (
            <div data-slot="batch-origin">
              <dt className="type-helper text-fg-2">Origem do lote</dt>
              <dd className="type-body mt-0.5 min-w-0 break-words text-fg">
                {batchLabel}
              </dd>
            </div>
          ) : null}
        </dl>
        <dl
          data-slot="batch-technical"
          className="type-helper mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-nav-divider pt-3 text-fg-2"
        >
          <div className="flex items-center gap-1.5">
            <dt>HTTP</dt>
            <dd className="font-mono text-fg [font-variant-ligatures:none]">
              {result.status}
            </dd>
          </div>
          {result.requestId ? (
            <div className="flex min-w-0 items-center gap-1.5">
              <dt>X-Request-ID</dt>
              <dd className="min-w-0">
                <TechValue
                  value={result.requestId}
                  kind="param"
                  context="detail"
                  accessibleLabel="ID da requisição"
                  className="[&_.type-code]:text-xs [&_.type-code]:text-fg"
                />
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </section>
  )
}
