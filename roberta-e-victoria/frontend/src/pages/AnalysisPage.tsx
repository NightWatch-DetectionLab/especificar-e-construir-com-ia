import {
  lazy,
  Suspense,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { RunState } from '@/components/shared/run-header'
import { Button } from '@/components/ui/button'
import { Tabs } from '@/components/ui/tabs'
import { AlertsView } from '@/features/alerts'
import { ResultsOverview } from '@/features/analysis/components'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import { identifyAlerts } from '@/features/analysis/evidence'
import { summarizeResult } from '@/features/analysis/state'
import { useAnalysis } from '@/features/analysis/useAnalysis'
import { AnalysisConfigSummary, RulesForm } from '@/features/detection-rules'
import { EventsExplorer } from '@/features/events'
import { useApiHealth } from '@/features/health/useApiHealth'
import {
  BatchPreview,
  BatchSelector,
  DEMO_SAMPLE_ID,
  ScenarioQuickSelect,
  SyntheticDataBadge,
  demoOrigin,
  draftBody,
  loadSampleDraft,
  type BatchOrigin,
} from '@/features/ingestion'
import { ScenarioValidationPanel } from '@/features/scenario-validation'
import { AppShell, type AppShellProps } from '@/layouts/app-shell'
import { OBSERVATORY_OPERATIONAL, type ViewId } from '@/layouts/views'

// Visão e biblioteca de grafo fora do bundle inicial.
const ObservatoryView = lazy(() =>
  import('@/features/observatory').then((m) => ({
    default: m.ObservatoryView,
  })),
)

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

type PanelTab = 'summary' | 'validation'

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
export interface AnalysisPageProps {
  /**
   * Experiência inicial: carrega o cenário demonstrativo (amostra oficial 04) e,
   * assim que a API estiver disponível, executa a análise uma única vez.
   * Desligado por padrão; `App` liga. Nunca reexecuta por troca de visão ou tema.
   */
  autoStartDemo?: boolean
}

export function AnalysisPage({
  autoStartDemo = false,
}: AnalysisPageProps = {}) {
  const [activeView, setActiveView] = useState<ViewId>('panel')
  const [panelTab, setPanelTab] = useState<PanelTab>('summary')
  const [origin, setOrigin] = useState<BatchOrigin | null>(() =>
    autoStartDemo ? demoOrigin() : null,
  )
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null)
  const [selection, setSelection] = useState<EvidenceSelection | null>(null)
  const { state, replaceDraft, updateDraft, run, cancel } = useAnalysis()
  const { health, retry, reportOffline } = useApiHealth()

  // Demonstração inicial: o rascunho entra no mesmo estado de análise (única
  // fonte de verdade); a execução automática acontece no máximo uma vez, só
  // enquanto nada foi trocado nem executado pela pessoa.
  const [demoPending, setDemoPending] = useState(autoStartDemo)
  const demoLoaded = useRef(false)
  const autoRunPending = useRef(autoStartDemo)
  const loadDemo = useEffectEvent(() =>
    replaceDraft(loadSampleDraft(DEMO_SAMPLE_ID)),
  )
  const startDemo = useEffectEvent(() => {
    autoRunPending.current = false
    void run()
  })
  useEffect(() => {
    if (autoStartDemo && !demoLoaded.current) {
      demoLoaded.current = true
      loadDemo()
    }
  }, [autoStartDemo])
  useEffect(() => {
    if (
      autoRunPending.current &&
      health.status === 'online' &&
      state.status === 'ready'
    )
      startDemo()
  }, [health.status, state.status])

  // Saúde da API coerente com a análise, sem polling: falha de transporte
  // marca offline; resposta válida de uma API tida como indisponível a
  // reconsulta. Erros HTTP/de contrato e cancelamento não alteram a saúde.
  const transportFailed =
    state.status === 'failed' && state.error.kind === 'network'
  const completedExecutionId =
    state.status === 'completed' ? state.result.snapshot.executionId : null
  const syncHealth = useEffectEvent(() => {
    if (transportFailed) reportOffline()
    else if (completedExecutionId !== null && health.status !== 'online')
      retry()
  })
  useEffect(() => {
    syncHealth()
  }, [transportFailed, completedExecutionId])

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

  function showEvents(next: EvidenceSelection) {
    setSelectedAlertId(next.alertLocalId)
    setSelection(next)
    setActiveView('events')
  }

  function runAnalysis() {
    autoRunPending.current = false
    setDemoPending(false)
    setActiveView('panel')
    setPanelTab('summary')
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
      case 'panel':
        return (
          <div className="flex flex-col gap-4">
            <div
              data-slot="panel-scenario-bar"
              className="flex flex-wrap items-end gap-x-4 gap-y-2"
            >
              <ScenarioQuickSelect
                className="w-full sm:w-72"
                origin={origin}
                disabled={running}
                onSelect={(draft, nextOrigin) => {
                  autoRunPending.current = false
                  setDemoPending(false)
                  replaceDraft(draft)
                  setOrigin(nextOrigin)
                }}
              />
              <SyntheticDataBadge origin={origin} />
              {state.status === 'ready' &&
              demoPending &&
              health.status === 'offline' ? (
                <p className="type-helper text-fg-2" role="status">
                  API indisponível: nenhuma análise foi executada e nenhum
                  resultado é exibido. A demonstração roda quando a API
                  responder, ou use "Executar análise".
                </p>
              ) : null}
            </div>
            <Tabs
              label="Seções do painel"
              tabs={[
                { id: 'summary', label: 'Visão geral' },
                {
                  id: 'validation',
                  label: 'Validação de cenário',
                  hint:
                    summary && summary.validation !== 'absent'
                      ? summary.validation === 'passed'
                        ? 'Aprovada'
                        : 'Divergente'
                      : undefined,
                },
              ]}
              value={panelTab}
              onValueChange={setPanelTab}
            >
              {panelTab === 'summary' ? (
                <ResultsOverview
                  state={state}
                  onRetry={runAnalysis}
                  batchLabel={originLabel(origin)}
                  onOpenAlerts={() => setActiveView('alerts')}
                  onOpenAlert={(localId) => {
                    setSelectedAlertId(localId)
                    setActiveView('alerts')
                  }}
                  idleAction={
                    <Button
                      variant="secondary"
                      onClick={() => setActiveView('samples')}
                    >
                      Carregar amostra ou importar arquivo
                    </Button>
                  }
                  readyAction={
                    <Button onClick={runAnalysis} disabled={running}>
                      Executar análise
                    </Button>
                  }
                />
              ) : (
                <ScenarioValidationPanel state={state} />
              )}
            </Tabs>
          </div>
        )
      case 'samples':
        return (
          <div className="flex max-w-4xl flex-col gap-6">
            <BatchSelector
              draft={state.draft}
              origin={origin}
              disabled={running}
              onDraftReplaced={(draft, nextOrigin) => {
                autoRunPending.current = false
                setDemoPending(false)
                replaceDraft(draft)
                setOrigin(nextOrigin)
              }}
            />
            <BatchPreview draft={state.draft} origin={origin} />
            <AnalysisConfigSummary draft={state.draft} origin={origin} />
          </div>
        )
      case 'rules':
        return (
          <div className="flex max-w-4xl flex-col gap-6">
            <RulesForm
              draft={state.draft}
              origin={origin}
              disabled={running}
              onDraftUpdated={updateDraft}
            />
          </div>
        )
      case 'alerts':
        return (
          <AlertsView
            state={state}
            selectedAlertId={currentAlertId}
            onSelectAlert={setSelectedAlertId}
            onShowEvents={showEvents}
            onOpenInObservatory={
              OBSERVATORY_OPERATIONAL
                ? (localId) => {
                    setSelectedAlertId(localId)
                    setActiveView('observatory')
                  }
                : undefined
            }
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
      case 'observatory':
        return (
          <Suspense
            fallback={
              <p className="type-body text-fg-2" role="status">
                Carregando o Observatório…
              </p>
            }
          >
            <ObservatoryView
              state={state}
              selectedAlertId={currentAlertId}
              onSelectAlert={setSelectedAlertId}
              onOpenAlert={(localId) => {
                setSelectedAlertId(localId)
                setActiveView('alerts')
              }}
              onShowEvents={showEvents}
            />
          </Suspense>
        )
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
