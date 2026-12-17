import { RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { RuleBadge } from '@/components/ui/rule-badge'
import { StatePanel } from '@/components/ui/state-panel'
import {
  identifyAlerts,
  indexSnapshotEvents,
} from '@/features/analysis/evidence'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import type { AnalysisResult, AnalysisState } from '@/features/analysis/state'
import { buildGraph, emptyGraph, emptyReasonFromState } from '../build-graph'
import { useCanvasPalette, useReducedMotion } from '../hooks'
import type { CanvasController, CanvasStatus } from '../canvas-types'
import {
  computeHighlight,
  toForceData,
  type HighlightMode,
} from '../graph-data'
import { DISCLAIMER, describeGraph } from '../legend'
import {
  DEFAULT_ENTITY_LIMITS,
  ENTITY_LIMIT_STEP,
  eventCoverage,
  limitEntities,
} from '../limit-entities'
import { applyFilters } from '../selection'
import type { ObservatoryGraph } from '../types'
import {
  DEFAULT_VIEW_FILTERS,
  KIND_PLURAL,
  announceNode,
  countByKind,
  describeFilters,
  hasActiveViewFilters,
  toGraphFilter,
} from '../view-model'
import { CanvasOverlay } from './canvas-overlay'
import { DisclaimerNote } from './disclaimer-note'
import { GraphCanvas } from './graph-canvas'
import { NodeDetail } from './node-detail'
import { ObservatoryEmpty } from './observatory-empty'
import { ObservatoryFilters } from './observatory-filters'
import { ReadingPanel } from './reading-panel'

export interface ObservatoryViewProps {
  state: AnalysisState
  /** `localId` do alerta em investigação (contexto vindo da visão Alertas). */
  selectedAlertId?: string | null
  onSelectAlert?: (localId: string | null) => void
  /** "Ver eventos relacionados": emite só IDs; a página liga ao explorador. */
  onShowEvents?: (selection: EvidenceSelection) => void
  /** "Abrir em Alertas": a página troca de visão e seleciona o alerta. */
  onOpenAlert?: (localId: string) => void
}

const ALERT_PREFIX = 'alert:'

/*
  Altura do quadro do canvas: ocupa o que sobra da janela abaixo do cabeçalho
  da página e da faixa de filtros (sem rolar para ver o grafo em notebooks),
  com piso para telas baixas e teto para telas altas. A coluna de detalhes usa
  a mesma altura em telas largas e rola por conta própria.
*/
const FRAME_HEIGHT = 'h-[clamp(22rem,calc(100dvh-18.5rem),52rem)]'
const ASIDE_HEIGHT =
  'lg:h-[clamp(22rem,calc(100dvh-18.5rem),52rem)] lg:overflow-y-auto'

interface WorkspaceProps extends Omit<ObservatoryViewProps, 'state'> {
  result: AnalysisResult
  graph: ObservatoryGraph
}

function Workspace({
  result,
  graph,
  selectedAlertId,
  onSelectAlert,
  onShowEvents,
  onOpenAlert,
}: WorkspaceProps) {
  const executionId = result.snapshot.executionId
  const reducedMotion = useReducedMotion()
  const palette = useCanvasPalette()
  const controllerRef = useRef<CanvasController | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const focusDetailRef = useRef(false)

  const [filters, setFilters] = useState(DEFAULT_VIEW_FILTERS)
  const [limits, setLimits] = useState(DEFAULT_ENTITY_LIMITS)
  const [mode, setMode] = useState<HighlightMode>('evidence')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [localAlertId, setLocalAlertId] = useState<string | null>(null)
  const [previousAlertId, setPreviousAlertId] = useState(selectedAlertId)
  const [canvasStatus, setCanvasStatus] = useState<CanvasStatus>('loading')
  // Movimento ambiente do fundo: só em memória (não persiste); com movimento
  // reduzido do sistema o fundo fica estático e o botão, desligado.
  const [ambientMotion, setAmbientMotion] = useState(true)
  // Leitura alternativa: recolhida por padrão, aberta enquanto o canvas falha
  // (é então a única forma de explorar o grafo). `null` = ninguém escolheu.
  const [readingChoice, setReadingChoice] = useState<boolean | null>(null)

  // Mudança do alerta vindo da página (ex.: outra visão): a escolha local sai.
  if (selectedAlertId !== previousAlertId) {
    setPreviousAlertId(selectedAlertId)
    setPickedId(null)
  }
  const investigated =
    selectedAlertId !== undefined ? selectedAlertId : localAlertId

  const alerts = useMemo(
    () =>
      new Map(
        identifyAlerts(result).map(({ localId, alert }) => [localId, alert]),
      ),
    [result],
  )
  const events = useMemo(
    () => indexSnapshotEvents(result.snapshot),
    [result.snapshot],
  )

  const limited = useMemo(() => limitEntities(graph, limits), [graph, limits])
  const displayed = useMemo(
    () => applyFilters(limited.graph, toGraphFilter(filters)),
    [limited, filters],
  )
  const forceData = useMemo(() => toForceData(displayed), [displayed])
  const kindCounts = useMemo(() => countByKind(limited.graph), [limited])

  const alertNodeId =
    investigated !== null ? `${ALERT_PREFIX}${investigated}` : null
  const selectedId = pickedId ?? alertNodeId
  const selectedNode =
    selectedId === null
      ? null
      : (displayed.nodes.find((node) => node.id === selectedId) ?? null)
  const investigatedNode =
    alertNodeId === null
      ? null
      : (displayed.nodes.find((node) => node.id === alertNodeId) ?? null)
  const highlight = useMemo(
    () => computeHighlight(displayed, selectedNode?.id ?? null, mode),
    [displayed, selectedNode, mode],
  )

  const notice =
    selectedId !== null && selectedNode === null
      ? graph.nodes.some((node) => node.id === selectedId)
        ? 'O item selecionado está oculto pelos filtros ou pelo limite de entidades. Limpe os filtros ou use "Mostrar mais" para exibi-lo.'
        : 'O alerta informado não pertence a esta execução e não está no grafo.'
      : null

  useEffect(() => {
    if (!focusDetailRef.current) return
    focusDetailRef.current = false
    headingRef.current?.focus()
  }, [selectedId])

  function pick(nodeId: string) {
    setPickedId(nodeId)
    if (nodeId.startsWith(ALERT_PREFIX)) {
      const localId = nodeId.slice(ALERT_PREFIX.length)
      if (localId !== investigated) {
        setLocalAlertId(localId)
        onSelectAlert?.(localId)
      }
    }
  }

  function pickRelated(nodeId: string) {
    // O botão clicado some com a troca de conteúdo; o foco vai ao título.
    focusDetailRef.current = true
    pick(nodeId)
  }

  function clear() {
    setPickedId(null)
    setLocalAlertId(null)
    if (investigated !== null) onSelectAlert?.(null)
  }

  const coverage = eventCoverage(graph, limited.graph)
  const entityNotices = (['ip', 'account'] as const).flatMap((kind) => {
    const { shown, total } = limited[kind]
    return shown < total ? [{ kind, shown, total }] : []
  })
  const showCuts = coverage.shown < coverage.total || entityNotices.length > 0

  const description = useMemo(() => {
    const base = describeGraph(limited.graph)
    const text = base.endsWith(DISCLAIMER)
      ? base.slice(0, -DISCLAIMER.length).trim()
      : base
    const active = describeFilters(filters)
    return active.length > 0
      ? `${text} Filtros ativos: ${active.join('; ')}. Exibindo ${displayed.nodes.length} nós e ${displayed.edges.length} relações.`
      : text
  }, [limited, filters, displayed])

  const canvasReady = canvasStatus === 'ready' && displayed.nodes.length > 0
  const readingOpen = readingChoice ?? canvasStatus === 'error'

  return (
    <div
      data-slot="observatory-workspace"
      data-execution-id={executionId}
      data-reduced-motion={reducedMotion || undefined}
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="observatory-graph" className="type-card-title text-fg">
          Grafo de relações
        </h2>
        {/* A execução já está no cabeçalho da página: aqui só para leitores de tela. */}
        <p className="sr-only">Execução #{executionId}</p>
        {investigatedNode ? (
          <p
            data-slot="observatory-investigating"
            className="type-body flex min-w-0 flex-wrap items-center gap-2 text-fg"
          >
            <span>Alerta em investigação:</span>
            {investigatedNode.ruleId ? (
              <RuleBadge ruleId={investigatedNode.ruleId} />
            ) : null}
            <span className="type-code [overflow-wrap:anywhere]">
              {investigatedNode.label}
            </span>
          </p>
        ) : null}
        <DisclaimerNote compact className="min-w-64 flex-1 basis-80" />
      </div>

      <ObservatoryFilters
        filters={filters}
        onChange={setFilters}
        counts={kindCounts}
        mode={mode}
        onModeChange={setMode}
      />

      {showCuts ? (
        <div
          role="status"
          data-slot="observatory-cuts"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-border bg-inset px-3 py-1.5"
        >
          {coverage.shown < coverage.total ? (
            <p className="type-helper text-fg" data-cut="events">
              Exibindo {coverage.shown} de {coverage.total} eventos; evidências
              sempre incluídas. Os demais continuam nas contagens de IPs e
              contas.
            </p>
          ) : null}
          {entityNotices.map(({ kind, shown, total }) => (
            <div
              key={kind}
              data-cut={kind}
              className="flex flex-wrap items-center gap-x-3 gap-y-1"
            >
              <p className="type-helper text-fg">
                Exibindo {shown} de {total} {KIND_PLURAL[kind]}; os ligados a
                alertas ou evidências estão sempre incluídos, os demais entram
                por número de eventos.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setLimits({
                    ...limits,
                    [kind]: limits[kind] + ENTITY_LIMIT_STEP,
                  })
                }
              >
                Mostrar mais {KIND_PLURAL[kind]} (+
                {Math.min(ENTITY_LIMIT_STEP, total - shown)})
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-labelledby="observatory-graph"
          className="min-w-0"
          data-slot="observatory-graph"
        >
          {displayed.nodes.length === 0 ? (
            <StatePanel
              variant="empty"
              title="Nenhum nó corresponde aos filtros"
              description="Ajuste os tipos de entidade, a regra ou o resultado do evento para ver o grafo."
              headingLevel={3}
              actions={
                hasActiveViewFilters(filters) ? (
                  <Button
                    variant="secondary"
                    icon={<RotateCcw />}
                    onClick={() => setFilters(DEFAULT_VIEW_FILTERS)}
                  >
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <GraphCanvas
              data={forceData}
              palette={palette}
              highlight={highlight}
              selectedId={selectedNode?.id ?? null}
              reducedMotion={reducedMotion}
              onPickNode={pick}
              controllerRef={controllerRef}
              onStatusChange={setCanvasStatus}
              onClearSelection={clear}
              ambientMotion={ambientMotion}
              frameClassName={FRAME_HEIGHT}
              overlay={
                // Em erro o quadro mostra o painel de erro: sem legenda nem
                // barra por cima (a leitura alternativa abre sozinha).
                canvasStatus === 'error' ? undefined : (
                  <CanvasOverlay
                    controllerRef={controllerRef}
                    ready={canvasReady}
                    selectedId={selectedNode?.id ?? null}
                    reducedMotion={reducedMotion}
                    nodeCount={displayed.nodes.length}
                    edgeCount={displayed.edges.length}
                    ambientMotion={ambientMotion}
                    onAmbientMotionToggle={() =>
                      setAmbientMotion((current) => !current)
                    }
                  />
                )
              }
            />
          )}
        </section>

        <NodeDetail
          className={ASIDE_HEIGHT}
          executionId={executionId}
          graph={displayed}
          node={selectedNode}
          alerts={alerts}
          events={events}
          headingRef={headingRef}
          notice={notice}
          onPickRelated={pickRelated}
          onClear={clear}
          onShowEvents={onShowEvents}
          onOpenAlert={onOpenAlert}
        />
      </div>

      <ReadingPanel
        graph={displayed}
        built={graph}
        description={description}
        selectedId={selectedNode?.id ?? null}
        onPick={pick}
        open={readingOpen}
        onOpenChange={setReadingChoice}
      />

      <p role="status" className="sr-only" data-slot="observatory-announcer">
        {selectedNode ? announceNode(selectedNode) : ''}
      </p>
    </div>
  )
}

export function ObservatoryView({
  state,
  selectedAlertId,
  onSelectAlert,
  onShowEvents,
  onOpenAlert,
}: ObservatoryViewProps) {
  const result = state.status === 'completed' ? state.result : null
  const built = useMemo(() => buildGraph(result), [result])
  const graph =
    result !== null
      ? built
      : emptyGraph(emptyReasonFromState(state) ?? 'no-result')

  return (
    <div data-slot="observatory" className="space-y-3">
      {graph.empty !== null ? (
        <>
          <DisclaimerNote />
          <ObservatoryEmpty
            reason={graph.empty}
            running={state.status === 'running'}
          />
        </>
      ) : result !== null ? (
        <Workspace
          key={result.snapshot.executionId}
          result={result}
          graph={graph}
          selectedAlertId={selectedAlertId}
          onSelectAlert={onSelectAlert}
          onShowEvents={onShowEvents}
          onOpenAlert={onOpenAlert}
        />
      ) : null}
    </div>
  )
}
