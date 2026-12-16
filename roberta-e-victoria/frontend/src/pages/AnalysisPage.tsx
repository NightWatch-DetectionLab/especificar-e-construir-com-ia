import { useState } from 'react'
import type { RunState } from '@/components/shared/run-header'
import { useApiHealth } from '@/features/health/useApiHealth'
import { summarizeResult } from '@/features/analysis/state'
import { useAnalysis } from '@/features/analysis/useAnalysis'
import { AppShell, type AppShellProps } from '@/layouts/app-shell'
import type { ViewId } from '@/layouts/views'
import { ViewPlaceholder } from './view-placeholders'

const RUN_STATE: Record<
  ReturnType<typeof useAnalysis>['state']['status'],
  RunState
> = {
  idle: 'idle',
  ready: 'ready',
  running: 'running',
  completed: 'done',
  rejected: 'error',
  failed: 'error',
}

/*
  Página única do fluxo principal (sem router). `activeView` fica aqui, acima
  do shell, e o estado da análise também: trocar de visão não desmonta nem
  reexecuta nada. O shell só lê o estado; ações e conteúdo real são do Codex.
*/
export function AnalysisPage() {
  const [activeView, setActiveView] = useState<ViewId>('batch')
  const { state, run, cancel } = useAnalysis()
  const { health, retry } = useApiHealth()

  const completed = state.status === 'completed' ? state.result : null
  const summary = completed ? summarizeResult(completed.response) : null

  const runHeader: AppShellProps['runHeader'] = {
    runState: RUN_STATE[state.status],
    run: completed
      ? {
          number: completed.snapshot.executionId,
          // TODO(Codex): a origem do lote ainda não existe no estado.
          sourceLabel: 'Lote enviado',
          eventCount: completed.response.summary.total_events,
        }
      : undefined,
    // TODO(Codex): comparar rascunho e snapshot; sem comparador, não se afirma mudança.
    draftChanged: false,
    canRun: state.status !== 'idle' && state.status !== 'running',
    onRun: () => void run(),
    onCancel: cancel,
  }

  return (
    <AppShell
      activeView={activeView}
      onViewChange={setActiveView}
      runHeader={runHeader}
      apiStatus={{
        status: health.status,
        version: health.status === 'online' ? health.version : undefined,
        onRetry: retry,
      }}
      alertCount={completed?.response.summary.total_alerts}
      validationStatus={
        summary && summary.validation !== 'absent'
          ? summary.validation
          : undefined
      }
    >
      <ViewPlaceholder
        view={activeView}
        hasAnalysisState={state.status !== 'idle'}
      />
    </AppShell>
  )
}
