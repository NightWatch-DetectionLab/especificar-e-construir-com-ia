import { ArrowDown, ArrowUp, ArrowUpDown, TriangleAlert } from 'lucide-react'
import type { KeyboardEvent, Ref } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import { EventStatusBadge } from '@/components/ui/event-status-badge'
import { TechValue } from '@/components/ui/tech-value'
import { cn } from '@/lib/utils'
import type { EventRow, SortDirection, SortKey } from '../events-model'

interface ColumnDefinition {
  key: SortKey | 'evidence'
  label: string
  sticky?: boolean
}

const EVENT_COLUMNS: readonly ColumnDefinition[] = [
  { key: 'position', label: 'Posição' },
  { key: 'id', label: 'ID', sticky: true },
  { key: 'timestamp', label: 'Horário' },
  { key: 'sourceIp', label: 'IP de origem' },
  { key: 'username', label: 'Conta' },
  { key: 'status', label: 'Status' },
  { key: 'evidence', label: 'Evidência' },
]

const STICKY_CELL = 'sticky left-0 z-10 shadow-[1px_0_0_var(--color-border)]'

/*
  Copiar em 4 colunas geraria 4 paradas de tabulação por linha. Solução: o
  botão só aparece no hover ou com o foco dentro da linha (sempre visível em
  ponteiro grosso, sem hover), só o ID é parada de tabulação e as setas
  esquerda/direita percorrem os botões de copiar da mesma linha.
*/
const COPY_REVEAL =
  'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100'

function moveAmongCopyButtons(event: KeyboardEvent<HTMLTableRowElement>) {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  if (target.dataset.slot !== 'copy-button') return
  const buttons = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      '[data-slot="copy-button"]',
    ),
  )
  const next = buttons.indexOf(target) + (event.key === 'ArrowRight' ? 1 : -1)
  const destination = buttons[next]
  if (!destination) return
  event.preventDefault()
  destination.focus()
}

function ariaSort(
  active: boolean,
  direction: SortDirection,
): 'ascending' | 'descending' | 'none' {
  if (!active) return 'none'
  return direction === 'asc' ? 'ascending' : 'descending'
}

function Missing() {
  return (
    <span className="type-td text-fg-2">
      <span aria-hidden="true">—</span>
      <span className="sr-only">ausente</span>
    </span>
  )
}

function SortHeader({
  column,
  sortKey,
  sortDirection,
  onSort,
}: {
  column: ColumnDefinition
  sortKey: SortKey
  sortDirection: SortDirection
  onSort: (key: SortKey) => void
}) {
  const key = column.key
  const sticky = column.sticky ? `${STICKY_CELL} bg-inset` : ''

  if (key === 'evidence') {
    return (
      <th
        scope="col"
        className="type-th px-3 py-1.5 text-left whitespace-nowrap text-fg"
      >
        {column.label}
      </th>
    )
  }

  const active = sortKey === key
  const Icon = !active
    ? ArrowUpDown
    : sortDirection === 'asc'
      ? ArrowUp
      : ArrowDown
  return (
    <th
      scope="col"
      aria-sort={ariaSort(active, sortDirection)}
      className={cn(
        'type-th px-3 py-1.5 text-left whitespace-nowrap text-fg',
        sticky,
      )}
    >
      <button
        type="button"
        onClick={() => onSort(key)}
        className="type-th -mx-1 inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-fg transition-colors duration-(--dur-fast) ease-out hover:bg-raised"
      >
        {column.label}
        <Icon
          className={cn('size-3.5 shrink-0', !active && 'text-fg-2')}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>
    </th>
  )
}

function Row({
  row,
  highlighted,
  firstHighlightRef,
}: {
  row: EventRow
  highlighted: boolean
  firstHighlightRef: Ref<HTMLTableRowElement> | undefined
}) {
  const stickyBg = highlighted ? 'bg-warm-soft' : 'bg-surface'
  return (
    <tr
      ref={firstHighlightRef}
      data-highlighted={highlighted ? 'true' : undefined}
      data-malformed={row.malformed ? 'true' : undefined}
      onKeyDown={moveAmongCopyButtons}
      className={cn(
        'group border-t border-border transition-colors duration-(--dur-fast) ease-out',
        highlighted ? 'bg-warm-soft' : 'bg-surface hover:bg-raised',
      )}
    >
      <td
        className="type-td px-3 py-1 text-fg-2"
        title={`Posição ${row.position} · índice original ${row.originalIndex}`}
      >
        {row.position}
      </td>
      <td
        className={cn(
          STICKY_CELL,
          'px-3 py-1 hover:z-20 focus-within:z-20',
          stickyBg,
          !highlighted && 'group-hover:bg-raised',
        )}
      >
        <span className="inline-flex flex-wrap items-center gap-x-2">
          {row.id === null ? (
            <Missing />
          ) : (
            <TechValue
              value={row.id}
              kind="event-id"
              context="table"
              copyable
              copyButtonClassName={COPY_REVEAL}
            />
          )}
          {row.duplicateId ? (
            <span className="type-helper inline-flex items-center gap-1 text-fg">
              <TriangleAlert
                className="size-3.5 text-warn"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              ID repetido
            </span>
          ) : null}
        </span>
      </td>
      <td className="px-3 py-1">
        {row.timestamp === null ? (
          <Missing />
        ) : (
          <TechValue
            value={row.timestamp}
            kind="timestamp"
            context="table"
            copyable
            copyTabStop={row.id === null}
            copyButtonClassName={COPY_REVEAL}
          />
        )}
      </td>
      <td className="px-3 py-1">
        {row.sourceIp === null ? (
          <Missing />
        ) : (
          <TechValue
            value={row.sourceIp}
            kind="ip"
            context="table"
            copyable
            copyTabStop={row.id === null}
            copyButtonClassName={COPY_REVEAL}
          />
        )}
      </td>
      <td className="px-3 py-1">
        {row.username === null ? (
          <Missing />
        ) : (
          <TechValue
            value={row.username}
            kind="username"
            context="table"
            copyable
            copyTabStop={row.id === null}
            copyButtonClassName={COPY_REVEAL}
          />
        )}
      </td>
      <td className="px-3 py-1">
        {row.status === null ? (
          <span className="type-badge inline-flex h-[22px] items-center gap-1.5 rounded-sm bg-warn-bg px-2 whitespace-nowrap text-fg">
            <TriangleAlert
              className="size-3.5 shrink-0 text-warn"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Linha não reconhecida
          </span>
        ) : (
          <EventStatusBadge status={row.status} />
        )}
      </td>
      <td className="px-3 py-1">
        {highlighted ? (
          <span className="type-label inline-flex items-center gap-1.5 whitespace-nowrap text-warm-text">
            <StarMarker className="size-3.5 text-warm" />
            <span>
              Evidência
              <span className="sr-only"> do alerta selecionado</span>
            </span>
          </span>
        ) : null}
      </td>
    </tr>
  )
}

export interface EventsTableProps {
  caption: string
  regionLabel: string
  rows: readonly EventRow[]
  highlightedIndexes: ReadonlySet<number>
  sortKey: SortKey
  sortDirection: SortDirection
  onSort: (key: SortKey) => void
  /** Ref da primeira linha destacada da página, para rolar até ela. */
  firstHighlightRef?: Ref<HTMLTableRowElement>
}

export function EventsTable({
  caption,
  regionLabel,
  rows,
  highlightedIndexes,
  sortKey,
  sortDirection,
  onSort,
  firstHighlightRef,
}: EventsTableProps) {
  const firstHighlighted = rows.find((row) =>
    highlightedIndexes.has(row.originalIndex),
  )?.originalIndex

  return (
    <div
      role="region"
      aria-label={regionLabel}
      tabIndex={0}
      className="relative max-w-full overflow-x-auto overscroll-x-contain rounded-lg border border-border bg-surface"
    >
      <table className="w-full min-w-[60rem] border-collapse">
        <caption className="sr-only">
          {caption}. Em cada linha, Tab chega ao botão de copiar o ID; use as
          setas para a esquerda e para a direita para alternar entre os botões
          de copiar da linha.
        </caption>
        <thead className="border-b border-border-strong bg-inset">
          <tr>
            {EVENT_COLUMNS.map((column) => (
              <SortHeader
                key={column.key}
                column={column}
                sortKey={sortKey}
                sortDirection={sortDirection}
                onSort={onSort}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row
              key={row.originalIndex}
              row={row}
              highlighted={highlightedIndexes.has(row.originalIndex)}
              firstHighlightRef={
                row.originalIndex === firstHighlighted
                  ? firstHighlightRef
                  : undefined
              }
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
