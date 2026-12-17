import { ListFilter, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { StatePanel } from '@/components/ui/state-panel'
import type { AnalysisState } from '@/features/analysis/state'
import type { SubmittedSnapshot } from '@/features/analysis/submission'
import type { EventId } from '@/types/events'
import {
  DEFAULT_PAGE_SIZE,
  analyzeHighlight,
  filterRows,
  findFirstHighlightedPage,
  indexEventRows,
  paginate,
  sortRows,
  type HighlightAnalysis,
  type SortDirection,
  type SortKey,
  type StatusFilter,
} from '../events-model'
import { EventsTable } from './events-table'
import { EventsPagination, EventsToolbar } from './events-toolbar'

export interface EventsExplorerProps {
  state: AnalysisState
  /** IDs a destacar (de `EvidenceSelection.eventIds`), na ordem da API. */
  highlightedIds?: readonly EventId[]
  /** Rótulo do alerta de origem, ex.: "Alerta AUTH-001 · evidências". */
  highlightLabel?: string
  onClearHighlight?: () => void
}

const NO_IDS: readonly EventId[] = []

/** Espera após a última mudança do resultado antes de anunciar. */
const ANNOUNCE_DELAY_MS = 600

/**
 * Região viva discreta: anuncia só quando o total filtrado muda (após uma
 * pausa na digitação), nunca na troca de página, ordenação ou rolagem.
 */
function ResultAnnouncer({
  total,
  filtersActive,
}: {
  total: number
  filtersActive: boolean
}) {
  const [message, setMessage] = useState('')
  const previous = useRef({ total, filtersActive })

  useEffect(() => {
    if (
      previous.current.total === total &&
      previous.current.filtersActive === filtersActive
    )
      return
    const timer = setTimeout(() => {
      previous.current = { total, filtersActive }
      setMessage(
        total === 0
          ? 'Nenhum evento corresponde aos filtros'
          : `${total} ${plural(total, 'evento encontrado', 'eventos encontrados')}`,
      )
    }, ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [total, filtersActive])

  return (
    <p
      data-slot="events-result-announcer"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </p>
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

function Heading({ executionId }: { executionId?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="type-section-title text-fg">Eventos do lote enviado</h2>
      {executionId === undefined ? null : (
        <ExecutionTag executionId={executionId} />
      )}
    </div>
  )
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many
}

function HighlightBanner({
  analysis,
  label,
  onGoToFirst,
  onClear,
}: {
  analysis: HighlightAnalysis
  label: string | undefined
  onGoToFirst: () => void
  onClear: (() => void) | undefined
}) {
  const found = analysis.rowIndexes.size
  return (
    <section
      data-slot="highlight-banner"
      aria-label="Eventos destacados"
      className="flex flex-col gap-2 rounded-lg border border-border bg-warm-soft p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-label flex flex-wrap items-center gap-2 text-fg">
          <StarMarker className="size-3.5 text-warm" />
          <span>
            {found} {plural(found, 'evento destacado', 'eventos destacados')}
          </span>
          {label ? <span className="text-fg-2">({label})</span> : null}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={found === 0}
            onClick={onGoToFirst}
          >
            Ir para o primeiro
          </Button>
          {onClear ? (
            <Button variant="secondary" size="sm" onClick={onClear}>
              Limpar destaque
            </Button>
          ) : null}
        </div>
      </div>
      {analysis.missingIds.length > 0 || analysis.duplicateIds.length > 0 ? (
        <ul className="type-body-secondary space-y-1 text-fg">
          {analysis.missingIds.map((id) => (
            <li key={`missing-${id}`} className="flex items-start gap-1.5">
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-warn"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                <span className="type-code">{id}</span>: ID não encontrado no
                lote enviado
              </span>
            </li>
          ))}
          {analysis.duplicateIds.map((id) => (
            <li key={`duplicate-${id}`} className="flex items-start gap-1.5">
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-warn"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                <span className="type-code">{id}</span>: ID repetido no lote;
                todas as linhas com esse ID foram destacadas
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

interface LoadedProps {
  snapshot: SubmittedSnapshot
  highlightedIds: readonly EventId[]
  highlightLabel: string | undefined
  onClearHighlight: (() => void) | undefined
}

function LoadedExplorer({
  snapshot,
  highlightedIds,
  highlightLabel,
  onClearHighlight,
}: LoadedProps) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('position')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [requestedPage, setRequestedPage] = useState(1)
  const [seenHighlight, setSeenHighlight] = useState<string | null>(null)
  const scrollPending = useRef(false)

  const index = useMemo(
    () => indexEventRows(snapshot.payload),
    [snapshot.payload],
  )
  const highlightKey = highlightedIds.join('\u0000')
  const highlight = useMemo(
    () => analyzeHighlight(index, highlightedIds),
    // highlightKey representa o conteúdo; a identidade do array pode mudar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, highlightKey],
  )

  // Ao receber um novo destaque, mostra todos os eventos e abre a página do primeiro.
  if (seenHighlight !== highlightKey) {
    setSeenHighlight(highlightKey)
    if (highlightKey !== '') {
      setSearch('')
      setStatus('all')
      const page = findFirstHighlightedPage(
        sortRows(index.rows, sortKey, sortDirection),
        highlight.rowIndexes,
        pageSize,
      )
      setRequestedPage(page ?? 1)
    }
  }

  const visible = useMemo(
    () =>
      sortRows(filterRows(index.rows, search, status), sortKey, sortDirection),
    [index, search, status, sortKey, sortDirection],
  )
  const pagination = paginate(visible.length, requestedPage, pageSize)
  const pageRows = useMemo(
    () => visible.slice(pagination.start, pagination.end),
    [visible, pagination.start, pagination.end],
  )
  const filtersActive = search.trim() !== '' || status !== 'all'

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection('asc')
    }
    setRequestedPage(1)
  }

  function clearFilters() {
    setSearch('')
    setStatus('all')
    setRequestedPage(1)
  }

  function goToFirstHighlighted() {
    const filtered = sortRows(index.rows, sortKey, sortDirection)
    const page = findFirstHighlightedPage(
      filtered,
      highlight.rowIndexes,
      pageSize,
    )
    if (page === null) return
    setSearch('')
    setStatus('all')
    setRequestedPage(page)
    scrollPending.current = true
  }

  function attachFirstHighlight(element: HTMLTableRowElement | null) {
    if (element && scrollPending.current) {
      scrollPending.current = false
      if (typeof element.scrollIntoView === 'function')
        element.scrollIntoView({ block: 'nearest' })
    }
  }

  const total = index.rows.length

  return (
    <section
      data-slot="events-explorer"
      aria-labelledby="events-explorer-heading"
      className="flex flex-col gap-3"
    >
      <div id="events-explorer-heading">
        <Heading executionId={snapshot.executionId} />
      </div>
      {highlightedIds.length > 0 ? (
        <HighlightBanner
          analysis={highlight}
          label={highlightLabel}
          onGoToFirst={goToFirstHighlighted}
          onClear={onClearHighlight}
        />
      ) : null}
      {total === 0 ? (
        <StatePanel
          variant="empty"
          icon={ListFilter}
          title="Lote vazio"
          description={`O lote enviado na execução #${snapshot.executionId} não contém eventos.`}
        />
      ) : (
        <>
          <p className="type-helper -mt-1 text-fg-2">
            {total} {plural(total, 'evento', 'eventos')} no lote enviado
            {index.malformedCount > 0
              ? ` · ${index.malformedCount} ${plural(
                  index.malformedCount,
                  'linha não reconhecida',
                  'linhas não reconhecidas',
                )}, exibidas como recebidas`
              : ''}
          </p>
          <EventsToolbar
            search={search}
            status={status}
            filtersActive={filtersActive}
            onClearFilters={visible.length > 0 ? clearFilters : undefined}
            onSearchChange={(value) => {
              setSearch(value)
              setRequestedPage(1)
            }}
            onStatusChange={(value) => {
              setStatus(value)
              setRequestedPage(1)
            }}
          />
          <ResultAnnouncer
            total={visible.length}
            filtersActive={filtersActive}
          />
          {visible.length === 0 ? (
            <StatePanel
              variant="empty"
              icon={ListFilter}
              title="Nenhum evento encontrado"
              description="Nenhum evento do lote corresponde à busca e ao filtro atuais."
              actions={
                filtersActive ? (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <EventsTable
              caption={`Eventos do lote enviado na execução #${snapshot.executionId}`}
              regionLabel={`Tabela de eventos da execução #${snapshot.executionId}`}
              rows={pageRows}
              highlightedIndexes={highlight.rowIndexes}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSort={handleSort}
              firstHighlightRef={attachFirstHighlight}
            />
          )}
          <EventsPagination
            pagination={pagination}
            batchTotal={total}
            onPageChange={setRequestedPage}
            pageSize={pageSize}
            onPageSizeChange={(value) => {
              setPageSize(value)
              setRequestedPage(1)
            }}
          />
        </>
      )}
    </section>
  )
}

export function EventsExplorer({
  state,
  highlightedIds = NO_IDS,
  highlightLabel,
  onClearHighlight,
}: EventsExplorerProps) {
  switch (state.status) {
    case 'idle':
    case 'ready':
      return (
        <section className="flex flex-col gap-4">
          <Heading />
          <StatePanel
            variant="empty"
            icon={ListFilter}
            title="Nenhum lote analisado"
            description="A tabela mostra o lote enviado na última análise. Execute uma análise para listar os eventos."
          />
        </section>
      )
    case 'running':
      return (
        <section aria-busy="true" className="flex flex-col gap-4">
          <Heading executionId={state.snapshot.executionId} />
          <p role="status" className="type-body text-fg-2">
            Carregando o lote da execução #{state.snapshot.executionId}…
          </p>
          <div aria-hidden="true" className="flex flex-col gap-2">
            <Skeleton className="h-9" />
            <Skeleton className="h-8" />
            <Skeleton className="h-8" />
            <Skeleton className="h-8" />
          </div>
        </section>
      )
    case 'rejected':
    case 'failed': {
      const rejected = state.status === 'rejected'
      const executionId = state.snapshot?.executionId
      return (
        <section className="flex flex-col gap-4">
          <Heading executionId={executionId} />
          <StatePanel
            variant={rejected ? 'validation-error' : 'communication-error'}
            title={
              rejected
                ? 'Não há lote aceito para listar'
                : 'A execução falhou antes de retornar um resultado'
            }
            description={
              executionId === undefined
                ? 'A análise não chegou a ser enviada, portanto não há lote enviado associado.'
                : rejected
                  ? `A API rejeitou o lote da execução #${executionId}; a tabela só mostra lotes de execuções concluídas.`
                  : `A execução #${executionId} falhou; a tabela só mostra lotes de execuções concluídas.`
            }
          />
        </section>
      )
    }
    case 'completed':
      return (
        <LoadedExplorer
          key={state.result.snapshot.executionId}
          snapshot={state.result.snapshot}
          highlightedIds={highlightedIds}
          highlightLabel={highlightLabel}
          onClearHighlight={onClearHighlight}
        />
      )
  }
}
