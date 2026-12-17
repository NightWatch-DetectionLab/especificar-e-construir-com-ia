import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  X,
} from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { TextInput } from '@/components/ui/text-input'
import {
  PAGE_SIZE_OPTIONS,
  type Pagination,
  type StatusFilter,
} from '../events-model'

function BarField({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: (id: string) => ReactNode
}) {
  const id = `${useId()}-control`
  return (
    <div className={className ?? 'flex min-w-0 flex-col gap-1'}>
      <label htmlFor={id} className="type-helper text-fg-2">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

export interface EventsToolbarProps {
  search: string
  status: StatusFilter
  onSearchChange: (value: string) => void
  onStatusChange: (value: StatusFilter) => void
  /** Quando informado e há filtros ativos, mostra "Limpar filtros" na barra. */
  onClearFilters?: () => void
  filtersActive?: boolean
}

/** Barra única: busca e filtro de status, quebrando em telas estreitas. */
export function EventsToolbar({
  search,
  status,
  onSearchChange,
  onStatusChange,
  onClearFilters,
  filtersActive = false,
}: EventsToolbarProps) {
  return (
    <div
      data-slot="events-toolbar"
      role="search"
      aria-label="Buscar e filtrar eventos"
      className="flex flex-wrap items-end gap-x-3 gap-y-2 rounded-lg border border-border bg-inset p-2.5"
    >
      <BarField
        label="Buscar por ID, IP ou conta"
        className="flex min-w-[14rem] flex-[3_1_16rem] flex-col gap-1"
      >
        {(id) => (
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-2"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <TextInput
              id={id}
              type="search"
              value={search}
              autoComplete="off"
              placeholder="Ex.: E01, 192.0.2.45, usuario1"
              className="pl-9"
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </div>
        )}
      </BarField>
      <BarField
        label="Status"
        className="flex min-w-[9rem] flex-[1_1_9rem] flex-col gap-1"
      >
        {(id) => (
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
      </BarField>
      {onClearFilters && filtersActive ? (
        <Button
          variant="ghost"
          size="sm"
          icon={<X />}
          onClick={onClearFilters}
          className="mb-0.5"
        >
          Limpar filtros
        </Button>
      ) : null}
    </div>
  )
}

export interface EventsPaginationProps {
  pagination: Pagination
  /** Total do lote antes de buscas e filtros. */
  batchTotal: number
  onPageChange: (page: number) => void
  pageSize?: number
  onPageSizeChange?: (value: number) => void
}

export function EventsPagination({
  pagination,
  batchTotal,
  onPageChange,
  pageSize,
  onPageSizeChange,
}: EventsPaginationProps) {
  const { page, pageCount, total, start, end } = pagination
  const sizeId = `${useId()}-page-size`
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
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
    >
      <p className="type-body text-fg">{summary}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {pageSize !== undefined && onPageSizeChange ? (
          <div className="flex items-center gap-2">
            <label htmlFor={sizeId} className="type-helper text-fg-2">
              Eventos por página
            </label>
            <Select
              id={sizeId}
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5">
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
      </div>
    </nav>
  )
}
