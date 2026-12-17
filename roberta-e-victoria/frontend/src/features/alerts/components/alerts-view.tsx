import { RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { AlertDisclaimer } from '@/components/shared/alert-disclaimer'
import { Field } from '@/components/ui/field'
import { RuleBadge } from '@/components/ui/rule-badge'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { StatePanel } from '@/components/ui/state-panel'
import { TextInput } from '@/components/ui/text-input'
import { FailurePanel } from '@/features/analysis/components/failure-panel'
import type { EvidenceSelection } from '@/features/analysis/evidence-selection'
import {
  summarizeResult,
  type AnalysisResult,
  type AnalysisState,
} from '@/features/analysis/state'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { RULE_IDS_BY_KEY, type RuleId } from '@/types/rules'
import {
  DEFAULT_SORT,
  EMPTY_FILTERS,
  hasActiveFilters,
  listAlerts,
  visibleAlerts,
  type AlertFilters,
  type AlertSort,
  type AlertSortKey,
} from '../alerts-model'
import { AlertDetail } from './alert-detail'

export interface AlertsViewProps {
  state: AnalysisState
  /** `localId` do alerta selecionado (controlado pela página). */
  selectedAlertId: string | null
  onSelectAlert: (localId: string | null) => void
  /** Emite só IDs de eventos; a página liga ao explorador de eventos. */
  onShowEvents: (selection: EvidenceSelection) => void
  /**
   * Preparação para o Observatório (ainda não operacional): o botão
   * "Investigar no Observatório" só aparece quando esta prop é informada.
   */
  onOpenInObservatory?: (alertLocalId: string) => void
}

const WIDE_QUERY = '(min-width: 1024px)'

function isWideLayout(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia(WIDE_QUERY).matches
  )
}

const RULE_IDS: readonly RuleId[] = Object.values(RULE_IDS_BY_KEY)

const SORT_OPTIONS: { value: AlertSortKey; label: string }[] = [
  { value: 'original', label: 'Ordem da API' },
  { value: 'start', label: 'Início' },
  { value: 'end', label: 'Fim' },
  { value: 'failures', label: 'Contagem de falhas' },
]

/** Só opacidade: seguro com prefers-reduced-motion. */
function Fade({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DURATION.view, ease: EASE_OUT_STD }}
    >
      {children}
    </motion.div>
  )
}

function isRuleId(value: string): value is RuleId {
  return RULE_IDS.some((id) => id === value)
}

function AlertsWorkspace({
  result,
  selectedAlertId,
  onSelectAlert,
  onShowEvents,
  onOpenInObservatory,
}: Omit<AlertsViewProps, 'state'> & { result: AnalysisResult }) {
  const [filters, setFilters] = useState<AlertFilters>(EMPTY_FILTERS)
  const [sort, setSort] = useState<AlertSort>(DEFAULT_SORT)

  const all = useMemo(() => listAlerts(result), [result])
  const visible = useMemo(
    () => visibleAlerts(all, filters, sort),
    [all, filters, sort],
  )
  const selected = all.find((item) => item.localId === selectedAlertId) ?? null
  const filtered = hasActiveFilters(filters)
  const clear = () => setFilters(EMPTY_FILTERS)
  const rootRef = useRef<HTMLDivElement>(null)
  const returnFocusTo = useRef<string | null>(null)

  // Em telas estreitas a lista cede lugar ao detalhe: move o foco para o
  // título do detalhe ao abrir e devolve ao item da lista ao voltar.
  const selectedId = selected?.localId ?? null
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    if (selectedId !== null) {
      if (!isWideLayout()) {
        root.querySelector<HTMLElement>('[data-detail-heading]')?.focus()
      }
    } else if (returnFocusTo.current !== null) {
      const id = returnFocusTo.current
      returnFocusTo.current = null
      const buttons = root.querySelectorAll<HTMLElement>('[data-alert-id]')
      for (const button of buttons) {
        if (button.getAttribute('data-alert-id') === id) button.focus()
      }
    }
  }, [selectedId])

  const goBack = () => {
    returnFocusTo.current = selectedId
    onSelectAlert(null)
  }

  return (
    <div
      ref={rootRef}
      className="space-y-4"
      data-execution-id={result.snapshot.executionId}
    >
      <p className="type-label inline-flex items-center rounded-sm border border-border bg-inset px-2 py-0.5 text-fg">
        Execução #{result.snapshot.executionId}
      </p>

      <AlertDisclaimer />

      <div className={cn('space-y-4', selected && 'max-lg:hidden')}>
        <form
          role="search"
          aria-label="Filtrar alertas"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(event) => event.preventDefault()}
        >
          <Field
            label="Buscar"
            help="IP, conta, regra, mensagem ou ID de evento"
          >
            {(control) => (
              <TextInput
                {...control}
                type="search"
                value={filters.query}
                onChange={(event) =>
                  setFilters({ ...filters, query: event.target.value })
                }
              />
            )}
          </Field>
          <Field label="Regra">
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control['aria-describedby']}
                value={filters.ruleId ?? ''}
                onChange={(event) =>
                  setFilters({
                    ...filters,
                    ruleId: isRuleId(event.target.value)
                      ? event.target.value
                      : null,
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
          <Field label="Ordenar por">
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control['aria-describedby']}
                value={sort.key}
                onChange={(event) => {
                  const option = SORT_OPTIONS.find(
                    ({ value }) => value === event.target.value,
                  )
                  if (option) setSort({ ...sort, key: option.value })
                }}
              >
                {SORT_OPTIONS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Direção">
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control['aria-describedby']}
                value={sort.direction}
                onChange={(event) =>
                  setSort({
                    ...sort,
                    direction: event.target.value === 'desc' ? 'desc' : 'asc',
                  })
                }
              >
                <option value="asc">Crescente</option>
                <option value="desc">Decrescente</option>
              </Select>
            )}
          </Field>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <p role="status" aria-live="polite" className="type-helper text-fg-2">
            {visible.length} de {all.length}{' '}
            {all.length === 1 ? 'alerta' : 'alertas'}
          </p>
          {filtered && visible.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw />}
              onClick={clear}
            >
              Limpar filtros
            </Button>
          ) : null}
        </div>
      </div>

      {visible.length === 0 ? (
        <StatePanel
          variant="empty"
          title="Nenhum alerta corresponde aos filtros"
          description="Ajuste a busca ou a regra para ver os alertas desta execução."
          headingLevel={2}
          actions={
            <Button variant="secondary" icon={<RotateCcw />} onClick={clear}>
              Limpar filtros
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        {visible.length > 0 ? (
          <ul
            aria-label="Alertas"
            className={cn('space-y-2', selected && 'max-lg:hidden')}
          >
            {visible.map(({ localId, position, alert }) => {
              const current = localId === selectedAlertId
              return (
                <li key={localId}>
                  <button
                    type="button"
                    data-alert-id={localId}
                    aria-current={current ? 'true' : undefined}
                    onClick={() => onSelectAlert(current ? null : localId)}
                    className={cn(
                      'block w-full space-y-1.5 rounded-lg border p-3 text-left transition-colors duration-(--dur-fast) ease-out hover:bg-raised',
                      current
                        ? 'border-border-strong bg-raised'
                        : 'border-border bg-card',
                    )}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <RuleBadge ruleId={alert.rule_id} />
                      <span className="type-helper text-fg-2">
                        Alerta {position + 1}
                        {current ? ' · selecionado' : ''}
                      </span>
                    </span>
                    <span className="type-body block text-fg [overflow-wrap:anywhere]">
                      {alert.message}
                    </span>
                    <span className="type-code block text-fg-2 [overflow-wrap:anywhere]">
                      {alert.source_ip}
                      {alert.username !== null ? ` · ${alert.username}` : ''}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}

        {selected ? (
          <AlertDetail
            key={selected.localId}
            result={result}
            item={selected}
            onShowEvents={onShowEvents}
            onBack={goBack}
            onOpenInObservatory={onOpenInObservatory}
          />
        ) : visible.length > 0 ? (
          <StatePanel
            variant="empty"
            title="Nenhum alerta selecionado"
            description="Selecione um alerta da lista para ver o detalhe e as evidências."
            headingLevel={2}
          />
        ) : null}
      </div>
    </div>
  )
}

function CompletedAlerts(
  props: Omit<AlertsViewProps, 'state'> & {
    result: AnalysisResult
  },
) {
  const { alerts } = summarizeResult(props.result.response)
  if (alerts === 'empty-batch') {
    return (
      <StatePanel
        variant="empty"
        title="Lote vazio"
        description="O lote enviado não tem eventos, então nenhuma regra teve o que avaliar. Isso é diferente de uma análise sem alertas."
        headingLevel={2}
      />
    )
  }
  if (alerts === 'no-alerts') {
    return (
      <StatePanel
        variant="no-alerts"
        title="Nenhum alerta gerado"
        description="A análise foi concluída e nenhuma regra foi acionada para este lote. É um resultado válido."
        headingLevel={2}
      />
    )
  }
  // A chave reinicia filtros e ordenação ao trocar de execução.
  return <AlertsWorkspace key={props.result.snapshot.executionId} {...props} />
}

export function AlertsView({
  state,
  selectedAlertId,
  onSelectAlert,
  onShowEvents,
  onOpenInObservatory,
}: AlertsViewProps) {
  switch (state.status) {
    case 'idle':
    case 'ready':
      return (
        <Fade key={state.status}>
          <StatePanel
            variant="empty"
            title={
              state.status === 'idle'
                ? 'Nenhuma análise executada'
                : 'Lote pronto, sem execução'
            }
            description="Execute a análise para ver os alertas e suas evidências."
            headingLevel={2}
            className="max-w-2xl"
          />
        </Fade>
      )
    case 'running':
      return (
        <Fade key="running">
          <section
            aria-busy="true"
            aria-labelledby="alerts-running"
            className="space-y-4"
          >
            <p
              id="alerts-running"
              role="status"
              className="type-body text-fg-2"
            >
              Analisando…
            </p>
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-20" />
            ))}
          </section>
        </Fade>
      )
    case 'rejected':
    case 'failed':
      return (
        <Fade key={state.status}>
          <div data-status={state.status}>
            <FailurePanel error={state.error} />
          </div>
        </Fade>
      )
    case 'completed':
      return (
        <Fade key={`completed-${state.result.snapshot.executionId}`}>
          <CompletedAlerts
            result={state.result}
            selectedAlertId={selectedAlertId}
            onSelectAlert={onSelectAlert}
            onShowEvents={onShowEvents}
            onOpenInObservatory={onOpenInObservatory}
          />
        </Fade>
      )
  }
}
