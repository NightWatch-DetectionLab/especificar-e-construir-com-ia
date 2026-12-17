import { Check, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { RULE_IDS_BY_KEY, type RuleId } from '@/types/rules'
import type { AuthStatus } from '@/types/events'
import type { HighlightMode } from '../graph-data'
import type { NodeKind } from '../types'
import {
  DEFAULT_VIEW_FILTERS,
  KIND_PLURAL,
  NODE_KINDS,
  hasActiveViewFilters,
  type ViewFilters,
} from '../view-model'
import { PopoverDisclosure } from './popover-disclosure'
import { ShapeIcon } from './shape-icon'

const RULE_IDS: readonly RuleId[] = Object.values(RULE_IDS_BY_KEY)

function isRuleId(value: string): value is RuleId {
  return RULE_IDS.some((id) => id === value)
}

function toStatus(value: string): 'all' | AuthStatus {
  return value === 'success' || value === 'failure' ? value : 'all'
}

/** Filtros secundários ativos (os que ficam no painel "Filtros"). */
function secondaryCount(filters: ViewFilters): number {
  return (
    (filters.ruleId !== '' ? 1 : 0) +
    (filters.eventStatus !== 'all' ? 1 : 0) +
    (filters.evidenceOnly ? 1 : 0)
  )
}

const MODES: readonly {
  value: HighlightMode
  label: string
  hint: string
}[] = [
  {
    value: 'evidence',
    label: 'Evidência',
    hint: 'Destaca o caminho de evidências da seleção',
  },
  {
    value: 'neighborhood',
    label: 'Vizinhança',
    hint: 'Destaca os vizinhos diretos da seleção (1 salto)',
  },
]

const CHECKBOX =
  'size-4 shrink-0 rounded-sm border-border-strong accent-primary'

export interface ObservatoryFiltersProps {
  filters: ViewFilters
  onChange: (filters: ViewFilters) => void
  /** Nós por tipo no grafo antes dos filtros (contagem dos chips). */
  counts: Readonly<Record<NodeKind, number>>
  mode: HighlightMode
  onModeChange: (mode: HighlightMode) => void
}

/*
  Faixa única de filtros: chips de tipo (forma e cor de `LEGEND`/canvas + contagem), modo de
  destaque, painel "Filtros" para os secundários (regra, resultado do evento,
  somente evidências) e "Limpar". Quebra em linhas só quando falta largura.
*/
export function ObservatoryFilters({
  filters,
  onChange,
  counts,
  mode,
  onModeChange,
}: ObservatoryFiltersProps) {
  const toggleKind = (kind: NodeKind) => {
    const kinds = filters.kinds.includes(kind)
      ? filters.kinds.filter((item) => item !== kind)
      : NODE_KINDS.filter(
          (item) => item === kind || filters.kinds.includes(item),
        )
    onChange({ ...filters, kinds })
  }
  const secondary = secondaryCount(filters)

  return (
    <form
      aria-label="Filtros do grafo"
      data-slot="observatory-filters"
      className="flex flex-wrap items-center gap-x-4 gap-y-2"
      onSubmit={(event) => event.preventDefault()}
    >
      <div
        role="group"
        aria-label="Tipos de entidade"
        className="flex flex-wrap items-center gap-1.5"
      >
        {NODE_KINDS.map((kind) => {
          const pressed = filters.kinds.includes(kind)
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={pressed}
              data-kind={kind}
              onClick={() => toggleKind(kind)}
              className={cn(
                'type-button inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 whitespace-nowrap text-fg transition-colors duration-(--dur-fast) ease-out pointer-coarse:h-11',
                pressed
                  ? 'border-primary bg-accent-soft'
                  : 'border-border-strong bg-surface hover:bg-raised',
              )}
            >
              {/* Cor do tipo = a do canvas e da legenda (KIND_COLOR_VAR) em todos
                  os estados: inativo só reduz a opacidade; foco e hover não a
                  alteram. Sobre o ladrilho do campo, contraste ≥ 3,6:1 nos dois
                  temas (ver shape-icon.tsx). */}
              <ShapeIcon kind={kind} tile muted={!pressed} />
              <span>{KIND_PLURAL[kind]}</span>
              <span className="type-helper text-fg-2 tabular-nums">
                {counts[kind]}
              </span>
              {pressed ? (
                <Check
                  className="size-3.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="inline-flex items-center gap-2">
        <span className="type-label text-fg-2" aria-hidden="true">
          Destaque
        </span>
        <div
          role="group"
          aria-label="Destaque da seleção"
          className="inline-flex overflow-hidden rounded-md border border-border-strong"
        >
          {MODES.map(({ value, label, hint }) => {
            const pressed = mode === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={pressed}
                title={hint}
                onClick={() => onModeChange(value)}
                className={cn(
                  'type-button inline-flex h-[1.875rem] items-center gap-1.5 px-2.5 text-fg transition-colors duration-(--dur-fast) ease-out first:border-r first:border-border-strong pointer-coarse:h-[2.625rem]',
                  pressed ? 'bg-accent-soft' : 'bg-surface hover:bg-raised',
                )}
              >
                {pressed ? (
                  <Check
                    className="size-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                ) : null}
                {label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <PopoverDisclosure
          label="Filtros"
          icon={<SlidersHorizontal className="size-4" strokeWidth={1.75} />}
          badge={
            secondary > 0 ? (
              <span className="type-label rounded-sm bg-primary px-1.5 text-primary-foreground tabular-nums">
                {secondary}
                <span className="sr-only"> ativos</span>
              </span>
            ) : null
          }
          panelLabel="Filtros secundários do grafo"
          panelSlot="observatory-filters-popover"
          className="relative"
          triggerClassName="h-8 border-border-strong bg-surface px-3 text-fg hover:bg-raised pointer-coarse:h-11"
          panelClassName="absolute top-full left-0 mt-2 w-[min(20rem,calc(100vw-2rem))] space-y-3 rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-(--shadow-overlay)"
        >
          <Field label="Regra">
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control['aria-describedby']}
                value={filters.ruleId}
                onChange={(event) =>
                  onChange({
                    ...filters,
                    ruleId: isRuleId(event.target.value)
                      ? event.target.value
                      : '',
                  })
                }
              >
                <option value="">Todas as regras</option>
                {RULE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Resultado do evento">
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control['aria-describedby']}
                value={filters.eventStatus}
                onChange={(event) =>
                  onChange({
                    ...filters,
                    eventStatus: toStatus(event.target.value),
                  })
                }
              >
                <option value="all">Todos</option>
                <option value="failure">Falha</option>
                <option value="success">Sucesso</option>
              </Select>
            )}
          </Field>
          <label className="type-body inline-flex min-h-6 items-center gap-2 text-fg">
            <input
              type="checkbox"
              className={CHECKBOX}
              checked={filters.evidenceOnly}
              onChange={(event) =>
                onChange({ ...filters, evidenceOnly: event.target.checked })
              }
            />
            Somente evidências
          </label>
        </PopoverDisclosure>

        {hasActiveViewFilters(filters) ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<RotateCcw />}
            aria-label="Limpar filtros"
            className="pointer-coarse:h-11"
            onClick={() => onChange(DEFAULT_VIEW_FILTERS)}
          >
            Limpar
          </Button>
        ) : null}
      </div>
    </form>
  )
}
