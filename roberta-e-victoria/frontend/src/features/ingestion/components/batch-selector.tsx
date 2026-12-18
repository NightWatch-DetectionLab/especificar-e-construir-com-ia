import {
  CircleCheck,
  FileUp,
  LoaderCircle,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { RuleBadge } from '@/components/ui/rule-badge'
import { StatePanel } from '@/components/ui/state-panel'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { cn } from '@/lib/utils'
import { importJsonFile } from '../import-json'
import {
  MAX_EVENTS_LABEL,
  MAX_REQUEST_BODY_LABEL,
  formatCount,
} from '../limits'
import { buildBatchPreview } from '../preview'
import { OFFICIAL_SAMPLES, loadSampleDraft } from '../samples'
import type {
  BatchOrigin,
  ImportFailure,
  ImportFailureCause,
  OfficialSampleId,
} from '../types'

export interface BatchSelectorProps {
  draft: AnalysisDraft | null
  origin: BatchOrigin | null
  onDraftReplaced: (draft: AnalysisDraft, origin: BatchOrigin) => void
  /** Bloqueia a troca de lote, por exemplo durante o envio. */
  disabled?: boolean
}

const FAILURE_TITLES: Record<ImportFailureCause, string> = {
  empty: 'Arquivo vazio',
  'malformed-json': 'JSON inválido',
  'unsupported-shape': 'Formato não reconhecido',
  'event-limit': 'Lote grande demais',
  'body-limit': 'Lote grande demais',
  'read-failed': 'Não foi possível ler o arquivo',
}

function failureDescription(failure: ImportFailure): string {
  const parts = [failure.message]
  if (failure.location) {
    parts.push(
      `Posição do erro: linha ${failure.location.line}, coluna ${failure.location.column}.`,
    )
  }
  if (failure.cause === 'event-limit' || failure.cause === 'body-limit') {
    parts.push(
      `Reduza o arquivo para no máximo ${MAX_EVENTS_LABEL} eventos e ${MAX_REQUEST_BODY_LABEL}.`,
    )
  }
  return parts.join(' ')
}

/** Indicador do radio: círculo com ponto; o estado também é dito em texto ("Selecionada"). */
function RadioMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border bg-surface transition-colors duration-(--dur-fast) ease-out',
        checked ? 'border-primary' : 'border-border-strong',
        'group-has-[:disabled]/card:border-border group-has-[:disabled]/card:bg-inset',
      )}
    >
      <span
        className={cn(
          'size-2 rounded-full bg-primary',
          checked ? 'block' : 'hidden',
          'group-has-[:disabled]/card:bg-fg-3',
        )}
      />
    </span>
  )
}

interface DropZoneState {
  Icon: LucideIcon
  title: string
  hint: string
}

export function BatchSelector({
  draft,
  origin,
  onDraftReplaced,
  disabled = false,
}: BatchSelectorProps) {
  const groupName = useId()
  const inputId = useId()
  const latestRead = useRef(0)
  const [reading, setReading] = useState<string | null>(null)
  const [failure, setFailure] = useState<ImportFailure | null>(null)
  const [imported, setImported] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const selectedSample = origin?.kind === 'sample' ? origin.sampleId : null

  function chooseSample(id: OfficialSampleId) {
    const sample = OFFICIAL_SAMPLES.find((candidate) => candidate.id === id)
    if (!sample) return
    latestRead.current += 1
    setReading(null)
    setFailure(null)
    setImported(null)
    onDraftReplaced(loadSampleDraft(id), {
      kind: 'sample',
      sampleId: id,
      title: sample.title,
    })
  }

  async function importFile(file: File) {
    const read = ++latestRead.current
    setFailure(null)
    setImported(null)
    setReading(file.name)
    try {
      const result = await importJsonFile(file)
      if (read !== latestRead.current) return
      if (result.ok) {
        const { totalEvents } = buildBatchPreview(result.draft, null)
        setImported(
          `${file.name} importado: ${formatCount(totalEvents)} ${totalEvents === 1 ? 'evento' : 'eventos'}.`,
        )
        onDraftReplaced(result.draft, { kind: 'file', fileName: file.name })
      } else {
        setFailure(result.error)
      }
    } catch {
      // Falha inesperada: nada foi importado e o lote atual permanece.
      if (read === latestRead.current) {
        setImported(null)
        setFailure({
          cause: 'read-failed',
          message: 'Não foi possível importar o arquivo. Tente novamente.',
        })
      }
    } finally {
      // Uma leitura antiga nunca encerra a indicação da mais recente.
      if (read === latestRead.current) setReading(null)
    }
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    if (!disabled) setDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    // Ignora o "leave" causado por entrar em um filho da própria área.
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return
    }
    setDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const file = event.dataTransfer.files[0]
    if (file) void importFile(file)
  }

  const zone: DropZoneState = disabled
    ? {
        Icon: FileUp,
        title: 'Importar arquivo JSON',
        hint: 'Indisponível enquanto a análise está em andamento.',
      }
    : dragging
      ? {
          Icon: Upload,
          title: 'Importar arquivo JSON',
          hint: 'Solte o arquivo aqui para importar.',
        }
      : {
          Icon: FileUp,
          title: 'Importar arquivo JSON',
          hint: 'Arraste um arquivo para cá ou use o botão para escolher.',
        }
  const ZoneIcon = zone.Icon
  const titleId = `${inputId}-title`
  const helpId = `${inputId}-help`

  return (
    <div data-slot="batch-selector" className="flex flex-col gap-6">
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="type-section-title mb-1 text-fg">
          Amostras oficiais
        </legend>
        <p className="type-body-secondary mb-3 text-fg-2">
          Lotes sintéticos de exemplo. Escolher uma amostra substitui o lote
          atual.
        </p>
        <div className="grid gap-2.5 md:grid-cols-2">
          {OFFICIAL_SAMPLES.map((sample) => {
            const checked = selectedSample === sample.id
            const labelId = `${groupName}-${sample.id}-title`
            const descId = `${groupName}-${sample.id}-desc`
            return (
              <label
                key={sample.id}
                className={cn(
                  'group/card relative flex cursor-pointer gap-2.5 overflow-hidden rounded-lg border p-3 transition-colors duration-(--dur-fast) ease-out',
                  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                  'has-[:disabled]:cursor-not-allowed has-[:disabled]:border-border has-[:disabled]:bg-surface has-[:disabled]:text-fg-3',
                  checked
                    ? 'border-border-strong bg-accent-soft before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary'
                    : 'border-border bg-surface hover:bg-raised has-[:disabled]:hover:bg-surface',
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={sample.id}
                  checked={checked}
                  aria-labelledby={labelId}
                  aria-describedby={descId}
                  onChange={() => chooseSample(sample.id)}
                  className="sr-only"
                />
                <RadioMark checked={checked} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <span id={labelId} className="type-label text-fg">
                      {sample.title}
                    </span>
                    {checked ? (
                      <span className="type-badge inline-flex items-center gap-1 text-fg">
                        <CircleCheck
                          className="size-3.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        Selecionada
                      </span>
                    ) : null}
                  </span>
                  <span id={descId} className="type-helper text-fg-2">
                    {sample.description}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {sample.rules.length > 0 ? (
                      sample.rules.map((ruleId) => (
                        <RuleBadge key={ruleId} ruleId={ruleId} />
                      ))
                    ) : (
                      <span className="type-helper text-fg-2">
                        Nenhuma regra acionada
                      </span>
                    )}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <h2 id={titleId} className="type-section-title text-fg">
          Importar arquivo JSON
        </h2>
        <div
          data-slot="file-drop"
          data-state={disabled ? 'disabled' : dragging ? 'dragging' : 'idle'}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="relative"
        >
          {/* O seletor real fica visualmente oculto; a área abaixo é o seu rótulo e abre o diálogo por clique, Enter ou Espaço. */}
          <input
            id={inputId}
            type="file"
            accept=".json,application/json"
            disabled={disabled}
            aria-labelledby={titleId}
            aria-describedby={helpId}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importFile(file)
              // Permite escolher o mesmo arquivo de novo.
              event.target.value = ''
            }}
            className="peer sr-only"
          />
          <label
            htmlFor={inputId}
            className={cn(
              'flex min-h-28 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors duration-(--dur-fast) ease-out',
              'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
              disabled
                ? 'cursor-not-allowed border-border bg-inset text-fg-3'
                : dragging
                  ? 'cursor-copy border-primary bg-accent-soft text-fg'
                  : 'cursor-pointer border-border-strong bg-surface text-fg hover:bg-raised',
            )}
          >
            <ZoneIcon
              className="size-5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="type-label">{zone.hint}</span>
            <span
              className={cn(
                'type-button inline-flex h-8 items-center rounded-md border px-3',
                disabled
                  ? 'border-border text-fg-3'
                  : 'border-border-strong bg-surface text-fg',
              )}
            >
              Escolher arquivo
            </span>
          </label>
        </div>
        <p id={helpId} className="type-helper text-fg-2">
          Aceita uma lista de eventos ou um objeto com o campo{' '}
          <span className="type-code">events</span>, de até {MAX_EVENTS_LABEL}{' '}
          eventos e {MAX_REQUEST_BODY_LABEL}. O arquivo é lido no navegador e
          nada é salvo.
        </p>
      </div>

      {reading !== null ? (
        <p
          role="status"
          className="type-body-secondary flex items-center gap-2 text-fg-2"
        >
          <LoaderCircle
            className="size-4 motion-safe:animate-spin"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Lendo {reading}…
        </p>
      ) : null}

      {imported !== null && failure === null ? (
        <p
          role="status"
          className="type-body-secondary flex items-center gap-2 text-fg"
        >
          <CircleCheck
            className="size-4 shrink-0 text-ok"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {imported}
        </p>
      ) : null}

      {failure ? (
        <StatePanel
          variant="import-error"
          headingLevel={2}
          title={FAILURE_TITLES[failure.cause]}
          description={failureDescription(failure)}
        />
      ) : null}

      {draft === null && reading === null && failure === null ? (
        <p className="type-body-secondary text-fg-2">
          Nenhum lote selecionado. Escolha uma amostra ou importe um arquivo
          para começar.
        </p>
      ) : null}
    </div>
  )
}
