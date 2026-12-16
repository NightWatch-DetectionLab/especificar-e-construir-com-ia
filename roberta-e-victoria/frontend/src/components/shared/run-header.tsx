import {
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDot,
  LoaderCircle,
  Menu,
  Play,
  Square,
  type LucideIcon,
} from 'lucide-react'
import { createElement, useId, type Ref } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type RunState =
  'idle' | 'ready' | 'running' | 'done' | 'error' | 'cancelled'

export interface RunSummary {
  number: number
  sourceLabel: string
  eventCount: number
  /** Texto pronto; a formatação de horário é da camada funcional. */
  finishedAtLabel?: string
}

export interface RunHeaderProps {
  viewTitle: string
  runState: RunState
  run?: RunSummary
  draftChanged: boolean
  canRun: boolean
  onRun: () => void
  onCancel: () => void
  /** Presente só quando a sidebar vira drawer (< 768 px). */
  onOpenNav?: () => void
  navButtonRef?: Ref<HTMLButtonElement>
  /** Alvo do foco ao trocar de visão. */
  titleRef?: Ref<HTMLHeadingElement>
  /** Use 2 quando o header estiver aninhado em uma página que já tem <h1>. */
  headingLevel?: 1 | 2
  className?: string
}

const STATE_META: Record<RunState, { label: string; icon: LucideIcon }> = {
  idle: { label: 'Sem lote', icon: Circle },
  ready: { label: 'Pronto para análise', icon: CircleDot },
  running: { label: 'Analisando…', icon: LoaderCircle },
  done: { label: 'Concluída', icon: CircleCheck },
  error: { label: 'Erro', icon: CircleAlert },
  cancelled: { label: 'Cancelada', icon: Square },
}

const CHIP_TONE: Record<RunState, string> = {
  idle: 'bg-inset text-fg',
  ready: 'bg-inset text-fg',
  running: 'bg-inset text-fg',
  done: 'bg-ok-bg text-ok',
  error: 'bg-err-bg text-err',
  cancelled: 'bg-inset text-fg',
}

export function RunHeader({
  viewTitle,
  runState,
  run,
  draftChanged,
  canRun,
  onRun,
  onCancel,
  onOpenNav,
  navButtonRef,
  titleRef,
  headingLevel = 1,
  className,
}: RunHeaderProps) {
  const chipId = useId()
  const { label, icon: ChipIcon } = STATE_META[runState]
  const running = runState === 'running'
  const eventLabel = run
    ? `${run.eventCount} ${run.eventCount === 1 ? 'evento' : 'eventos'}`
    : ''

  return (
    <header
      data-slot="run-header"
      data-run-state={runState}
      style={{ backgroundImage: 'var(--band)', backgroundColor: 'var(--bg)' }}
      className={cn(
        'sticky top-0 z-20 flex min-h-(--header-h) flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-2 md:px-6',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {onOpenNav ? (
          <Button
            ref={navButtonRef}
            variant="ghost"
            size="md"
            aria-label="Abrir navegação"
            className="size-10 px-0 [&_svg]:size-5"
            onClick={onOpenNav}
          >
            <Menu aria-hidden="true" strokeWidth={1.75} />
          </Button>
        ) : null}
        {createElement(
          `h${headingLevel}`,
          {
            ref: titleRef,
            tabIndex: -1,
            className: 'type-page-title min-w-0 text-fg',
          },
          viewTitle,
        )}
      </div>

      <div className="type-body-secondary order-3 flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-fg-2 lg:order-none lg:w-auto lg:flex-1">
        {run ? (
          <span>
            Execução <span className="type-code">#{run.number}</span> ·{' '}
            {run.sourceLabel} · {eventLabel}
            {run.finishedAtLabel ? ` · ${run.finishedAtLabel}` : ''}
          </span>
        ) : null}
        <span
          id={chipId}
          data-slot="run-state-chip"
          className={cn(
            'type-badge inline-flex h-[22px] items-center gap-1.5 rounded-sm px-2',
            CHIP_TONE[runState],
          )}
        >
          <ChipIcon
            className={cn(
              'size-3.5 shrink-0',
              running && 'animate-spin motion-reduce:animate-none',
            )}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {label}
        </span>
        {draftChanged && run ? (
          <span className="type-body-secondary inline-flex items-center gap-1.5 text-warn">
            <CircleAlert
              className="size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            O lote ou os parâmetros mudaram desde a execução #{run.number}
          </span>
        ) : null}
      </div>

      <div className="ml-auto">
        {running ? (
          <Button
            variant="danger-outline"
            size="lg"
            icon={<Square />}
            className="w-44"
            onClick={onCancel}
          >
            Cancelar
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            icon={<Play />}
            className="w-44"
            disabled={!canRun}
            aria-describedby={canRun ? undefined : chipId}
            onClick={onRun}
          >
            Executar análise
          </Button>
        )}
      </div>

      {running ? (
        <span
          aria-hidden="true"
          data-slot="run-progress"
          className="run-indeterminate absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-transparent motion-reduce:hidden"
        />
      ) : null}

      <div role="status" aria-live="polite" className="sr-only">
        {label}
      </div>
    </header>
  )
}
