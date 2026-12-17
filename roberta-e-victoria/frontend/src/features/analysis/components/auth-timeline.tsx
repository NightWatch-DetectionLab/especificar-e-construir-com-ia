import { ChartColumn, ChartLine } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { formatCount } from '../format'
import {
  buildTimeline,
  summarizeEvidence,
  sumTimeline,
  type EvidenceMark,
  type Timeline,
  type TimelineGeometry,
} from '../timeline'
import { TimelineChart } from './timeline-chart'
import { ChartLegend, type ChartMode } from './timeline-legend'

export interface AuthTimelineProps {
  payload: unknown
  /**
   * Eventos de evidência declarados pelos alertas da API, já resolvidos no
   * snapshot (ver `collectEvidenceMarks`, que traz também as regras). Os
   * intervalos que os contêm recebem um marcador na faixa de evidências. Sem a
   * prop, ou vazia, não há faixa.
   */
  evidenceEvents?: readonly EvidenceMark[] | undefined
  /** Execução que produziu o gráfico (só um atributo de dados; não é exibida). */
  executionId?: number
  /**
   * Geometria da linha de Evolução: `linear` (padrão, segmentos entre os pontos
   * observados) ou `step` (degraus). Alternativa de revisão; ver `TimelineChart`.
   */
  geometry?: TimelineGeometry | undefined
  className?: string
}

function describe(timeline: Timeline, evidenceBuckets: number): string {
  const { buckets, stepLabel } = timeline
  const totals = sumTimeline(buckets)
  const base = `Autenticações por intervalo de ${stepLabel} (UTC): ${formatCount(
    totals.success,
    'sucesso',
    'sucessos',
  )} e ${formatCount(totals.failure, 'falha', 'falhas')} em ${formatCount(
    buckets.length,
    'intervalo',
    'intervalos',
  )}.`
  return evidenceBuckets > 0
    ? `${base} ${formatCount(
        evidenceBuckets,
        'intervalo contém',
        'intervalos contêm',
      )} eventos de evidência de alertas.`
    : base
}

/** Evolução é o padrão; Volume (barras agrupadas), a alternativa. */
const MODES: { value: ChartMode; label: string; icon: typeof ChartColumn }[] = [
  { value: 'evolution', label: 'Evolução', icon: ChartLine },
  { value: 'volume', label: 'Volume', icon: ChartColumn },
]

function ModeToggle({
  mode,
  onChange,
}: {
  mode: ChartMode
  onChange: (mode: ChartMode) => void
}) {
  return (
    <div
      role="group"
      aria-label="Tipo de gráfico"
      data-slot="timeline-mode"
      className="inline-flex rounded-md border border-border-strong bg-inset p-0.5"
    >
      {MODES.map(({ value, label, icon: Icon }) => {
        const pressed = mode === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(value)}
            className={cn(
              // Mesmo peso nos dois estados: trocar de modo não muda a largura.
              'type-label inline-flex h-7 items-center gap-1.5 rounded-sm border-b-2 px-2.5 transition-colors duration-(--dur-fast) ease-out',
              pressed
                ? 'border-primary bg-card text-fg'
                : 'border-transparent text-fg-2 hover:bg-raised hover:text-fg',
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function AuthTimeline({
  payload,
  evidenceEvents,
  executionId,
  geometry,
  className,
}: AuthTimelineProps) {
  const headingId = useId()
  const [mode, setMode] = useState<ChartMode>('evolution')

  // Agregação O(n) feita uma vez por payload; trocar de modo ou passar o
  // ponteiro sobre os intervalos não recalcula nada.
  const timeline = useMemo(() => buildTimeline(payload), [payload])
  const evidence = useMemo(
    () => summarizeEvidence(timeline, evidenceEvents ?? []),
    [timeline, evidenceEvents],
  )
  const evidenceBuckets = evidence.filter((item) => item.events > 0).length

  const { buckets, ignored, counted, stepLabel } = timeline

  return (
    <section
      aria-labelledby={headingId}
      data-slot="auth-timeline"
      {...(executionId !== undefined
        ? { 'data-execution-id': executionId }
        : {})}
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-card p-5',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-0.5">
          <h2 id={headingId} className="type-card-title text-fg">
            Autenticações ao longo do tempo
          </h2>
          <p data-slot="timeline-subtitle" className="type-helper text-fg-2">
            {executionId !== undefined ? (
              // Vínculo com a execução só para leitores de tela; o texto
              // visível não repete o que o RunHeader já mostra.
              <span data-slot="timeline-execution" className="sr-only">
                Execução #{executionId}.{' '}
              </span>
            ) : null}
            {counted > 0
              ? `Eventos por intervalo de ${stepLabel} · horário UTC`
              : 'Horário UTC, como enviado à API.'}
          </p>
        </div>
        {counted > 0 ? (
          // Bloco fixo: legenda e seletor, nessa ordem e com os mesmos itens
          // nos dois modos, então nada se desloca ao alternar.
          <div
            data-slot="timeline-controls"
            className="flex min-w-0 max-w-full flex-wrap items-center justify-start gap-x-4 gap-y-2 sm:justify-end"
          >
            <ChartLegend mode={mode} showEvidence={evidenceBuckets > 0} />
            <ModeToggle mode={mode} onChange={setMode} />
          </div>
        ) : null}
      </div>

      {counted === 0 ? (
        <p className="type-body text-fg-2" data-slot="timeline-empty">
          {timeline.tooSpread
            ? 'Os horários do lote estão espalhados por um intervalo largo demais para um gráfico legível. Use a tabela de eventos para inspecioná-los.'
            : 'Nenhum evento com horário válido neste lote, então não há série temporal para exibir.'}
        </p>
      ) : (
        <TimelineChart
          timeline={timeline}
          mode={mode}
          plotHeight={176}
          description={describe(timeline, evidenceBuckets)}
          evidence={evidence}
          geometry={geometry}
        />
      )}

      {ignored > 0 ? (
        <p className="type-helper text-fg-2" data-slot="timeline-ignored">
          {formatCount(ignored, 'evento ignorado', 'eventos ignorados')} no
          gráfico por não ter horário ou status válido.
        </p>
      ) : null}

      {counted > 0 ? (
        <details className="rounded-md border border-border bg-inset px-3 py-2">
          <summary className="type-label cursor-pointer text-fg">
            Ver dados do gráfico em tabela
          </summary>
          <div
            role="region"
            aria-label="Dados do gráfico por intervalo"
            tabIndex={0}
            className="mt-3 max-h-80 overflow-auto"
          >
            <table className="type-body w-full text-left tabular-nums">
              <caption className="sr-only">
                Autenticações por intervalo de {stepLabel} (UTC)
              </caption>
              <thead className="type-label text-fg-2">
                <tr>
                  <th scope="col" className="py-1 pr-4">
                    Intervalo (UTC)
                  </th>
                  <th scope="col" className="py-1 pr-4">
                    Sucessos
                  </th>
                  <th scope="col" className="py-1 pr-4">
                    Falhas
                  </th>
                  <th scope="col" className="py-1 pr-4">
                    Total
                  </th>
                  <th scope="col" className="py-1 pr-4">
                    Evidências de alertas
                  </th>
                  <th scope="col" className="py-1">
                    Regras
                  </th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((bucket, index) => (
                  <tr key={bucket.start} className="border-t border-border">
                    <th
                      scope="row"
                      className="py-1 pr-4 font-mono text-[0.8125rem] font-normal [font-variant-ligatures:none]"
                    >
                      {bucket.range}
                    </th>
                    <td className="py-1 pr-4">{bucket.success}</td>
                    <td className="py-1 pr-4">{bucket.failure}</td>
                    <td className="py-1 pr-4">
                      {bucket.success + bucket.failure}
                    </td>
                    <td className="py-1 pr-4">
                      {evidence[index]?.events ?? 0}
                    </td>
                    <td className="py-1 font-mono text-[0.8125rem] [font-variant-ligatures:none]">
                      {evidence[index]?.rules.join(', ') || '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  )
}
