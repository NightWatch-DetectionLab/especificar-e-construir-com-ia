import { sameIp } from '@/lib/ip'
import { AUTH_STATUSES, type AuthStatus, type EventId } from '@/types/events'

/*
  Lógica pura do explorador de eventos. O payload do snapshot é tratado como
  `unknown`; nada aqui reimplementa regras de detecção, só organiza a exibição
  do lote enviado.
*/

export const PAGE_SIZE_OPTIONS = [25, 50, 100, 250] as const
export const DEFAULT_PAGE_SIZE = 50

export type SortKey =
  'position' | 'id' | 'timestamp' | 'sourceIp' | 'username' | 'status'
export type SortDirection = 'asc' | 'desc'
export type StatusFilter = 'all' | AuthStatus

export interface EventRow {
  /** Posição humana no lote (1-based). */
  readonly position: number
  /** Índice base zero em `events` do snapshot. */
  readonly originalIndex: number
  /** Linha que não segue o formato AuthEvent; os campos válidos são mantidos. */
  readonly malformed: boolean
  readonly id: EventId | null
  readonly timestamp: string | null
  readonly sourceIp: string | null
  readonly username: string | null
  readonly status: AuthStatus | null
  /** Instante em ms quando o timestamp é interpretável; senão null. */
  readonly instant: number | null
  /** O ID aparece mais de uma vez no lote. */
  readonly duplicateId: boolean
}

export interface EventsIndex {
  readonly rows: readonly EventRow[]
  readonly malformedCount: number
  readonly duplicateIds: ReadonlySet<EventId>
  /** ID para os índices originais das linhas que o carregam. */
  readonly byId: ReadonlyMap<EventId, readonly number[]>
}

const EMPTY_INDEX: EventsIndex = {
  rows: [],
  malformedCount: 0,
  duplicateIds: new Set(),
  byId: new Map(),
}

function stringField(value: unknown, key: string): string | null {
  if (typeof value !== 'object' || value === null) return null
  const field: unknown = (value as Record<string, unknown>)[key]
  return typeof field === 'string' ? field : null
}

function parseStatus(value: string | null): AuthStatus | null {
  return AUTH_STATUSES.find((status) => status === value) ?? null
}

function parseInstant(timestamp: string | null): number | null {
  if (timestamp === null) return null
  const instant = Date.parse(timestamp)
  return Number.isNaN(instant) ? null : instant
}

function extractEvents(payload: unknown): readonly unknown[] {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'events' in payload &&
    Array.isArray(payload.events)
  ) {
    const events: unknown[] = payload.events
    return events
  }
  return []
}

function buildIndex(payload: unknown): EventsIndex {
  const events = extractEvents(payload)
  if (events.length === 0) return EMPTY_INDEX

  const counts = new Map<EventId, number[]>()
  const drafts = events.map((event, originalIndex) => {
    const id = stringField(event, 'id')
    const timestamp = stringField(event, 'timestamp')
    const sourceIp = stringField(event, 'source_ip')
    const username = stringField(event, 'username')
    const status = parseStatus(stringField(event, 'status'))
    if (id !== null) {
      const list = counts.get(id)
      if (list) list.push(originalIndex)
      else counts.set(id, [originalIndex])
    }
    return {
      originalIndex,
      id,
      timestamp,
      sourceIp,
      username,
      status,
      malformed:
        id === null ||
        timestamp === null ||
        sourceIp === null ||
        username === null ||
        status === null,
    }
  })

  const duplicateIds = new Set<EventId>()
  for (const [id, indexes] of counts) {
    if (indexes.length > 1) duplicateIds.add(id)
  }

  const rows = drafts.map((draft): EventRow => ({
    ...draft,
    position: draft.originalIndex + 1,
    instant: parseInstant(draft.timestamp),
    duplicateId: draft.id !== null && duplicateIds.has(draft.id),
  }))

  return {
    rows,
    malformedCount: rows.reduce((sum, row) => sum + (row.malformed ? 1 : 0), 0),
    duplicateIds,
    byId: counts,
  }
}

const indexCache = new WeakMap<object, EventsIndex>()

/** Indexa o payload do snapshot; o resultado é memoizado por payload. */
export function indexEventRows(payload: unknown): EventsIndex {
  if (typeof payload !== 'object' || payload === null) return EMPTY_INDEX
  const cached = indexCache.get(payload)
  if (cached) return cached
  const index = buildIndex(payload)
  indexCache.set(payload, index)
  return index
}

export function filterRows(
  rows: readonly EventRow[],
  search: string,
  status: StatusFilter,
): readonly EventRow[] {
  const term = search.trim().toLowerCase()
  if (term === '' && status === 'all') return rows

  return rows.filter((row) => {
    if (status !== 'all' && row.status !== status) return false
    if (term === '') return true
    return (
      (row.id?.toLowerCase().includes(term) ?? false) ||
      (row.sourceIp?.toLowerCase().includes(term) ?? false) ||
      (row.sourceIp !== null && sameIp(row.sourceIp, search.trim())) ||
      (row.username?.toLowerCase().includes(term) ?? false)
    )
  })
}

const collator = new Intl.Collator('pt-BR', {
  numeric: true,
  sensitivity: 'base',
})

/** Ausentes (null) vão sempre para o fim, em qualquer direção. */
function compareNullable<T>(
  a: T | null,
  b: T | null,
  direction: 1 | -1,
  compare: (x: T, y: T) => number,
): number {
  if (a === null) return b === null ? 0 : 1
  if (b === null) return -1
  return compare(a, b) * direction
}

function compareText(a: string, b: string): number {
  return collator.compare(a, b)
}

function compareNumber(a: number, b: number): number {
  return a - b
}

/** Ordena uma cópia; estável (empates mantêm a ordem original). */
export function sortRows(
  rows: readonly EventRow[],
  key: SortKey,
  direction: SortDirection,
): readonly EventRow[] {
  const sign = direction === 'asc' ? 1 : -1
  const copy = [...rows]

  switch (key) {
    case 'position':
      return copy.sort((a, b) => (a.originalIndex - b.originalIndex) * sign)
    case 'id':
      return copy.sort((a, b) => compareNullable(a.id, b.id, sign, compareText))
    case 'sourceIp':
      return copy.sort((a, b) =>
        compareNullable(a.sourceIp, b.sourceIp, sign, compareText),
      )
    case 'username':
      return copy.sort((a, b) =>
        compareNullable(a.username, b.username, sign, compareText),
      )
    case 'status':
      return copy.sort((a, b) =>
        compareNullable(a.status, b.status, sign, compareText),
      )
    case 'timestamp':
      return copy.sort((a, b) => {
        const byInstant = compareNullable(
          a.instant,
          b.instant,
          sign,
          compareNumber,
        )
        if (byInstant !== 0 || a.instant !== null) return byInstant
        // Ambos sem instante: ordena o texto bruto, ainda com ausentes por último.
        return compareNullable(a.timestamp, b.timestamp, sign, compareText)
      })
  }
}

export interface Pagination {
  readonly page: number
  readonly pageCount: number
  readonly pageSize: number
  readonly total: number
  /** Índices 0-based: [start, end) no conjunto filtrado. */
  readonly start: number
  readonly end: number
}

/** Ajusta a página (1-based) ao intervalo válido para o total atual. */
export function paginate(
  total: number,
  page: number,
  pageSize: number,
): Pagination {
  const size = Math.max(1, Math.floor(pageSize))
  const pageCount = Math.max(1, Math.ceil(total / size))
  const safePage = Math.min(
    Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1),
    pageCount,
  )
  const start = Math.min((safePage - 1) * size, total)
  return {
    page: safePage,
    pageCount,
    pageSize: size,
    total,
    start,
    end: Math.min(start + size, total),
  }
}

export interface HighlightAnalysis {
  /** Índices originais das linhas destacadas (todas as linhas com o ID). */
  readonly rowIndexes: ReadonlySet<number>
  /** IDs destacados sem linha no lote ("ID não encontrado no lote enviado"). */
  readonly missingIds: readonly EventId[]
  /** IDs destacados que aparecem mais de uma vez no lote. */
  readonly duplicateIds: readonly EventId[]
  /** IDs distintos recebidos, na ordem de entrada. */
  readonly uniqueIds: readonly EventId[]
}

export const NO_HIGHLIGHT: HighlightAnalysis = {
  rowIndexes: new Set(),
  missingIds: [],
  duplicateIds: [],
  uniqueIds: [],
}

export function analyzeHighlight(
  index: EventsIndex,
  highlightedIds: readonly EventId[],
): HighlightAnalysis {
  if (highlightedIds.length === 0) return NO_HIGHLIGHT

  const uniqueIds = [...new Set(highlightedIds)]
  const rowIndexes = new Set<number>()
  const missingIds: EventId[] = []
  const duplicateIds: EventId[] = []

  for (const id of uniqueIds) {
    const indexes = index.byId.get(id)
    if (!indexes) {
      missingIds.push(id)
      continue
    }
    for (const rowIndex of indexes) rowIndexes.add(rowIndex)
    if (indexes.length > 1) duplicateIds.push(id)
  }

  return { rowIndexes, missingIds, duplicateIds, uniqueIds }
}

/** Página (1-based) que contém a primeira linha destacada da visão atual. */
export function findFirstHighlightedPage(
  visibleRows: readonly EventRow[],
  rowIndexes: ReadonlySet<number>,
  pageSize: number,
): number | null {
  if (rowIndexes.size === 0) return null
  const position = visibleRows.findIndex((row) =>
    rowIndexes.has(row.originalIndex),
  )
  if (position === -1) return null
  return Math.floor(position / Math.max(1, Math.floor(pageSize))) + 1
}

export interface EventsView {
  readonly filtered: readonly EventRow[]
  readonly pagination: Pagination
  readonly pageRows: readonly EventRow[]
}

export interface EventsQuery {
  readonly search: string
  readonly status: StatusFilter
  readonly sortKey: SortKey
  readonly sortDirection: SortDirection
  readonly page: number
  readonly pageSize: number
}

export function buildEventsView(
  index: EventsIndex,
  query: EventsQuery,
): EventsView {
  const filtered = sortRows(
    filterRows(index.rows, query.search, query.status),
    query.sortKey,
    query.sortDirection,
  )
  const pagination = paginate(filtered.length, query.page, query.pageSize)
  return {
    filtered,
    pagination,
    pageRows: filtered.slice(pagination.start, pagination.end),
  }
}
