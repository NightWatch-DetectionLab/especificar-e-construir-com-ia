import { RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { MetricTile } from '@/components/shared/metric-tile'
import { Button } from '@/components/ui/button'
import { RuleBadge } from '@/components/ui/rule-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { StatePanel } from '@/components/ui/state-panel'
import { TechValue } from '@/components/ui/tech-value'
import {
  summarizeResult,
  type AnalysisResult,
  type AnalysisState,
} from '@/features/analysis/state'
import { buildResultMetrics, type ResultMetrics } from '../metrics'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'
import { FailurePanel } from './failure-panel'

export interface ResultsOverviewProps {
  state: AnalysisState
  /** Ação opcional após rejeição ou falha. O componente não chama a API. */
  onRetry?: () => void
}

/** Só opacidade: sem deslocamento, portanto seguro com prefers-reduced-motion. */
function Fade({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DURATION.view, ease: EASE_OUT_STD }}
    >
      {children}
    </motion.div>
  )
}

function ExecutionTag({ executionId }: { executionId: number }) {
  return (
    <p
      data-slot="execution-tag"
      className="type-label inline-flex items-center rounded-sm border border-border bg-inset px-2 py-0.5 text-fg"
    >
      Execução #{executionId}
    </p>
  )
}

function RuleDistribution({ metrics }: { metrics: ResultMetrics }) {
  return (
    <section aria-labelledby="results-distribution" className="space-y-3">
      <h2 id="results-distribution" className="type-card-title text-fg">
        Alertas por regra
      </h2>
      <ul className="space-y-3">
        {metrics.distribution.map(({ ruleId, count, share }) => (
          <li
            key={ruleId}
            data-rule={ruleId}
            className="grid gap-1.5 sm:grid-cols-[minmax(0,16rem)_1fr_auto] sm:items-center sm:gap-4"
          >
            <RuleBadge ruleId={ruleId} showName />
            <div
              aria-hidden="true"
              className="h-2 overflow-hidden rounded-full bg-inset"
            >
              <div
                data-slot="distribution-bar"
                className="h-full rounded-full bg-fg-2"
                style={{ width: `${Math.round(share * 100)}%` }}
              />
            </div>
            <p className="type-body text-fg tabular-nums">
              {count} {count === 1 ? 'alerta' : 'alertas'}
              {count === 0 ? ' (nenhum)' : ''}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CompletedResult({ result }: { result: AnalysisResult }) {
  const metrics = buildResultMetrics(result)
  const { alerts } = summarizeResult(result.response)

  return (
    <div className="space-y-6" data-execution-id={metrics.executionId}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ExecutionTag executionId={metrics.executionId} />
        {result.requestId ? (
          <p className="type-helper flex items-center gap-2 text-fg-2">
            <span>ID da requisição</span>
            <TechValue value={result.requestId} kind="param" context="detail" />
          </p>
        ) : null}
      </header>

      {alerts === 'empty-batch' ? (
        <StatePanel
          variant="empty"
          title="Lote vazio"
          description="O lote enviado não tem eventos, então nenhuma regra teve o que avaliar. Isso é diferente de uma análise sem alertas."
          headingLevel={2}
        />
      ) : alerts === 'no-alerts' ? (
        <StatePanel
          variant="no-alerts"
          title="Nenhum alerta gerado"
          description="A análise foi concluída e nenhuma regra foi acionada para este lote. É um resultado válido."
          headingLevel={2}
        />
      ) : (
        <p className="type-body text-fg" data-slot="result-message">
          {result.response.message}
        </p>
      )}

      <section aria-labelledby="results-metrics" className="space-y-3">
        <h2 id="results-metrics" className="type-card-title text-fg">
          Métricas da execução #{metrics.executionId}
        </h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricTile label="Eventos" value={metrics.totalEvents} />
          <MetricTile label="Falhas" value={metrics.failedEvents} />
          <MetricTile label="Sucessos" value={metrics.successfulEvents} />
          <MetricTile label="Alertas" value={metrics.totalAlerts} />
        </dl>
      </section>

      {alerts === 'empty-batch' ? null : <RuleDistribution metrics={metrics} />}
    </div>
  )
}

function RunningResult({ executionId }: { executionId: number }) {
  return (
    <section
      aria-busy="true"
      aria-labelledby="results-running"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <ExecutionTag executionId={executionId} />
        <p id="results-running" role="status" className="type-body text-fg-2">
          Analisando…
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-24" />
        ))}
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-6" />
        ))}
      </div>
    </section>
  )
}

export function ResultsOverview({ state, onRetry }: ResultsOverviewProps) {
  const retry = onRetry ? (
    <Button variant="secondary" icon={<RotateCcw />} onClick={onRetry}>
      Tentar novamente
    </Button>
  ) : undefined

  switch (state.status) {
    case 'idle':
      return (
        <Fade key="idle">
          <StatePanel
            variant="empty"
            title="Nenhuma análise executada"
            description="Carregue um lote e execute a análise para ver métricas e alertas."
            className="max-w-2xl"
          />
        </Fade>
      )
    case 'ready':
      return (
        <Fade key="ready">
          <StatePanel
            variant="empty"
            title="Lote pronto, sem execução"
            description="O lote está carregado, mas a análise ainda não foi executada."
            className="max-w-2xl"
          />
        </Fade>
      )
    case 'running':
      return (
        <Fade key="running">
          <RunningResult executionId={state.snapshot.executionId} />
        </Fade>
      )
    case 'completed':
      return (
        <Fade key={`completed-${state.result.snapshot.executionId}`}>
          <CompletedResult result={state.result} />
        </Fade>
      )
    case 'rejected':
    case 'failed':
      return (
        <Fade key={state.status}>
          <div className="space-y-4" data-status={state.status}>
            {state.snapshot ? (
              <ExecutionTag executionId={state.snapshot.executionId} />
            ) : null}
            <FailurePanel error={state.error} actions={retry} />
          </div>
        </Fade>
      )
  }
}
