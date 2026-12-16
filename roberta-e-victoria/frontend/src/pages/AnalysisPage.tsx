import { useMemo, useState } from 'react'
import type { RunState } from '@/components/shared/run-header'
import { AlertsView } from '@/features/alerts'
import { ResultsOverview } from '@/features/analysis/components'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import { identifyAlerts } from '@/features/analysis/evidence'
import { summarizeResult } from '@/features/analysis/state'
import { useAnalysis } from '@/features/analysis/useAnalysis'
import { RulesForm } from '@/features/detection-rules'
import { EventsExplorer } from '@/features/events'
import { useApiHealth } from '@/features/health/useApiHealth'
import {
  BatchPreview,
  BatchSelector,
  draftBody,
  type BatchOrigin,
} from '@/features/ingestion'
import { ScenarioValidationPanel } from '@/features/scenario-validation'
import { AppShell, type AppShellProps } from '@/layouts/app-shell'
import type { ViewId } from '@/layouts/views'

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

function originLabel(origin: BatchOrigin | null): string {
  if (!origin) return 'Lote enviado'
  return origin.kind === 'sample' ? origin.title : origin.fileName
}

/*
  Página única do fluxo principal (sem router). `activeView`, a origem do lote
  e a seleção de evidências ficam aqui, acima do shell; o estado da análise é
  o de `useAnalysis`. Trocar de visão não desmonta nem reexecuta nada.

  A origem do lote é metadado local (fora do payload da API). Qualquer troca de
  origem passa por `replaceDraft`, que invalida a execução e descarta o
  resultado: um resultado publicado sempre corresponde à origem atual.
*/
export function AnalysisPage() {
  const [activeView, setActiveView] = useState<ViewId>('batch')
  const [origin, setOrigin] = useState<BatchOrigin | null>(null)
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null)
  const [selection, setSelection] = useState<EvidenceSelection | null>(null)
  const { state, replaceDraft, updateDraft, run, cancel } = useAnalysis()
  const { health, retry } = useApiHealth()

  const running = state.status === 'running'
  const completed = state.status === 'completed' ? state.result : null
  const summary = completed ? summarizeResult(completed.response) : null
  const executionId = completed?.snapshot.executionId

  // Seleções de execuções anteriores deixam de valer sem efeitos colaterais.
  const prefix = executionId === undefined ? null : `${executionId}:`
  const currentAlertId =
    prefix && selectedAlertId?.startsWith(prefix) ? selectedAlertId : null
  const currentSelection =
    prefix && selection?.alertLocalId.startsWith(prefix) ? selection : null

  // Rascunho editado depois da execução: compara o corpo atual com o snapshot.
  const draftChanged = useMemo(() => {
    if (state.status !== 'completed') return false
    return (
      JSON.stringify(draftBody(state.draft)) !==
      JSON.stringify(state.result.snapshot.payload)
    )
  }, [state])

  const highlightLabel = useMemo(() => {
    if (!completed || !currentSelection) return undefined
    const item = identifyAlerts(completed).find(
      (candidate) => candidate.localId === currentSelection.alertLocalId,
    )
    return item ? `Alerta ${item.alert.rule_id}` : undefined
  }, [completed, currentSelection])

  function runAnalysis() {
    setActiveView('result')
    void run()
  }

  const runHeader: AppShellProps['runHeader'] = {
    runState: RUN_STATE[state.status],
    run: completed
      ? {
          number: completed.snapshot.executionId,
          sourceLabel: originLabel(origin),
          eventCount: completed.response.summary.total_events,
        }
      : undefined,
    draftChanged,
    canRun: state.status !== 'idle' && !running,
    onRun: runAnalysis,
    onCancel: cancel,
  }

  function renderView() {
    switch (activeView) {
      case 'batch':
        return (
          <div className="flex max-w-4xl flex-col gap-6">
            <BatchSelector
              draft={state.draft}
              origin={origin}
              disabled={running}
              onDraftReplaced={(draft, nextOrigin) => {
                replaceDraft(draft)
                setOrigin(nextOrigin)
              }}
            />
            <BatchPreview draft={state.draft} origin={origin} />
            <RulesForm
              draft={state.draft}
              disabled={running}
              onDraftUpdated={updateDraft}
            />
          </div>
        )
      case 'result':
        return <ResultsOverview state={state} onRetry={runAnalysis} />
      case 'alerts':
        return (
          <AlertsView
            state={state}
            selectedAlertId={currentAlertId}
            onSelectAlert={setSelectedAlertId}
            onShowEvents={(next) => {
              setSelectedAlertId(next.alertLocalId)
              setSelection(next)
              setActiveView('events')
            }}
          />
        )
      case 'events':
        return (
          <EventsExplorer
            state={state}
            highlightedIds={currentSelection?.eventIds}
            highlightLabel={highlightLabel}
            onClearHighlight={() => setSelection(null)}
          />
        )
      case 'validation':
        return <ScenarioValidationPanel state={state} />
    }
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
      {renderView()}
    </AppShell>
  )
}
