import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/select'
import { TextInput } from '@/components/ui/text-input'
import {
  PAGE_SIZE_OPTIONS,
  type Pagination,
  type StatusFilter,
} from '../events-model'

export interface EventsToolbarProps {
  search: string
  status: StatusFilter
  pageSize: number
  onSearchChange: (value: string) => void
  onStatusChange: (value: StatusFilter) => void
  onPageSizeChange: (value: number) => void
}

export function EventsToolbar({
  search,
  status,
  pageSize,
  onSearchChange,
  onStatusChange,
  onPageSizeChange,
}: EventsToolbarProps) {
  return (
    <div
      data-slot="events-toolbar"
      className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
    >
      <Field label="Buscar por ID, IP ou conta">
        {({ id, 'aria-describedby': describedBy }) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            type="search"
            value={search}
            autoComplete="off"
            placeholder="Ex.: E01, 192.0.2.45, usuario1"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        )}
      </Field>
      <Field label="Status">
        {({ id }) => (
          <Select
            id={id}
            value={status}
            onChange={(event) => {
              const value = event.target.value
              if (value === 'success' || value === 'failure' || value === 'all')
                onStatusChange(value)
            }}
          >
            <option value="all">Todos</option>
            <option value="success">Sucesso</option>
            <option value="failure">Falha</option>
          </Select>
        )}
      </Field>
      <Field label="Eventos por página">
        {({ id }) => (
          <Select
            id={id}
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  )
}

export interface EventsPaginationProps {
  pagination: Pagination
  /** Total do lote antes de buscas e filtros. */
  batchTotal: number
  onPageChange: (page: number) => void
}

export function EventsPagination({
  pagination,
  batchTotal,
  onPageChange,
}: EventsPaginationProps) {
  const { page, pageCount, total, start, end } = pagination
  const first = page <= 1
  const last = page >= pageCount
  const summary =
    total === 0
      ? 'Nenhum evento para mostrar'
      : `Mostrando ${start + 1}–${end} de ${total}${
          total === batchTotal ? '' : ` (lote com ${batchTotal})`
        }`

  return (
    <nav
      aria-label="Paginação dos eventos"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p role="status" aria-live="polite" className="type-body text-fg">
        {summary}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<ChevronsLeft />}
          disabled={first}
          onClick={() => onPageChange(1)}
        >
          Primeira
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<ChevronLeft />}
          disabled={first}
          onClick={() => onPageChange(page - 1)}
        >
          Anterior
        </Button>
        <span className="type-label px-1 text-fg">
          Página {page} de {pageCount}
        </span>
        <Button
          variant="secondary"
          size="sm"
          icon={<ChevronRight />}
          disabled={last}
          onClick={() => onPageChange(page + 1)}
        >
          Próxima
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<ChevronsRight />}
          disabled={last}
          onClick={() => onPageChange(pageCount)}
        >
          Última
        </Button>
      </div>
    </nav>
  )
}
