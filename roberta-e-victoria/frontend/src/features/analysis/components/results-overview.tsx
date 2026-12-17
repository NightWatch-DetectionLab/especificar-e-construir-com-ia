import { RotateCcw } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { StatePanel } from '@/components/ui/state-panel'
import { AlertDisclaimer } from '@/components/shared/alert-disclaimer'
import {
  summarizeResult,
  type AnalysisResult,
  type AnalysisState,
} from '@/features/analysis/state'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'
import { collectEvidenceMarks } from '../evidence-timeline'
import { buildResultMetrics } from '../metrics'
import type { TimelineGeometry } from '../timeline'
import { AuthTimeline } from './auth-timeline'
import {
  AlertsPanel,
  BatchInfo,
  MetricsRow,
  RuleDistribution,
} from './dashboard-blocks'
import { FailurePanel } from './failure-panel'

export interface ResultsOverviewProps {
  state: AnalysisState
  /** Ação opcional após rejeição ou falha. O componente não chama a API. */
  onRetry?: () => void
  /** Ação do estado "sem lote" (ex.: ir para Amostras e importação). */
  idleAction?: ReactNode
  /** Ação do estado "lote pronto, sem execução". */
  readyAction?: ReactNode
  /** Origem do lote (ex.: nome da amostra ou do arquivo importado). */
  batchLabel?: string
  /** Se informado, exibe o botão "Ver todos os alertas" no painel de alertas. */
  onOpenAlerts?: () => void
  /**
   * Abre o módulo Alertas com o alerta indicado selecionado. O argumento é o
   * `localId` de `identifyAlerts` (`<execução>:<posição>`). Sem esta prop, as
   * linhas usam `onOpenAlerts`; sem nenhuma das duas, não são acionáveis.
   */
  onOpenAlert?: (alertLocalId: string) => void
  /**
   * Geometria da linha de Evolução no gráfico temporal: `linear` (padrão) ou
   * `step` (degraus). Pensada para comparação e revisão; não há controle na UI.
   */
  geometry?: TimelineGeometry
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

function CompletedResult({
  result,
  batchLabel,
  onOpenAlert,
  onOpenAlerts,
  geometry,
}: {
  result: AnalysisResult
  batchLabel?: string | undefined
  onOpenAlert?: ((alertLocalId: string) => void) | undefined
  onOpenAlerts?: (() => void) | undefined
  geometry?: TimelineGeometry | undefined
}) {
  const metrics = buildResultMetrics(result)
  const { alerts } = summarizeResult(result.response)
  // Evidências já declaradas pelos alertas da API, localizadas no snapshot
  // (com as regras que as citam). Uma vez por resultado: o gráfico só as usa
  // para marcar intervalos e compor o tooltip.
  const evidenceEvents = useMemo(() => collectEvidenceMarks(result), [result])

  const alertsSlot =
    alerts === 'empty-batch' ? (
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
      <AlertsPanel
        result={result}
        onOpenAlert={onOpenAlert}
        onOpenAlerts={onOpenAlerts}
      />
    )

  return (
    <div
      className="flex flex-col gap-5"
      data-execution-id={metrics.executionId}
    >
      <MetricsRow result={result} />

      {alerts === 'with-alerts' ? <AlertDisclaimer /> : null}

      {alerts === 'empty-batch' ? null : (
        <div className="grid items-stretch gap-5 lg:grid-cols-3">
          <AuthTimeline
            payload={result.snapshot.payload}
            evidenceEvents={evidenceEvents}
            executionId={metrics.executionId}
            geometry={geometry}
            className="lg:col-span-2"
          />
          <RuleDistribution metrics={metrics} />
        </div>
      )}

      <div className="grid items-stretch gap-5 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">{alertsSlot}</div>
        <BatchInfo
          result={result}
          executionId={metrics.executionId}
          batchLabel={batchLabel}
          className="h-full"
        />
      </div>
    </div>
  )
}

function RunningResult({ executionId }: { executionId: number }) {
  return (
    <section
      aria-busy="true"
      aria-labelledby="results-running"
      data-execution-id={executionId}
      className="flex flex-col gap-5"
    >
      <p id="results-running" role="status" className="type-body text-fg-2">
        Analisando…
      </p>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-56 lg:col-span-2" />
        <Skeleton className="h-56" />
      </div>
    </section>
  )
}

export function ResultsOverview({
  state,
  onRetry,
  idleAction,
  readyAction,
  batchLabel,
  onOpenAlerts,
  onOpenAlert,
  geometry,
}: ResultsOverviewProps) {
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
            description="Carregue uma amostra ou importe um arquivo e execute a análise para ver métricas e alertas."
            actions={idleAction}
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
            actions={readyAction}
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
          <CompletedResult
            result={state.result}
            batchLabel={batchLabel}
            onOpenAlert={onOpenAlert}
            onOpenAlerts={onOpenAlerts}
            geometry={geometry}
          />
        </Fade>
      )
    case 'rejected':
    case 'failed':
      return (
        <Fade key={state.status}>
          <div
            className="max-w-3xl"
            data-status={state.status}
            {...(state.snapshot
              ? { 'data-execution-id': state.snapshot.executionId }
              : {})}
          >
            <FailurePanel error={state.error} actions={retry} />
          </div>
        </Fade>
      )
  }
}
