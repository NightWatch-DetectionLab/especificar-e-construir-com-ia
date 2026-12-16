import { FileUp, LoaderCircle } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { RuleBadge } from '@/components/ui/rule-badge'
import { StatePanel } from '@/components/ui/state-panel'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { cn } from '@/lib/utils'
import { importJsonFile } from '../import-json'
import { OFFICIAL_SAMPLES, loadSampleDraft } from '../samples'
import type { BatchOrigin, ImportFailure, OfficialSampleId } from '../types'

export interface BatchSelectorProps {
  draft: AnalysisDraft | null
  origin: BatchOrigin | null
  onDraftReplaced: (draft: AnalysisDraft, origin: BatchOrigin) => void
  /** Bloqueia a troca de lote, por exemplo durante o envio. */
  disabled?: boolean
}

export function BatchSelector({
  draft,
  origin,
  onDraftReplaced,
  disabled = false,
}: BatchSelectorProps) {
  const groupName = useId()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const latestRead = useRef(0)
  const [reading, setReading] = useState<string | null>(null)
  const [failure, setFailure] = useState<ImportFailure | null>(null)
  const [dragging, setDragging] = useState(false)

  const selectedSample = origin?.kind === 'sample' ? origin.sampleId : null

  function chooseSample(id: OfficialSampleId) {
    const sample = OFFICIAL_SAMPLES.find((candidate) => candidate.id === id)
    if (!sample) return
    latestRead.current += 1
    setReading(null)
    setFailure(null)
    onDraftReplaced(loadSampleDraft(id), {
      kind: 'sample',
      sampleId: id,
      title: sample.title,
    })
  }

  async function importFile(file: File) {
    const read = ++latestRead.current
    setFailure(null)
    setReading(file.name)
    const result = await importJsonFile(file)
    if (read !== latestRead.current) return
    setReading(null)
    if (result.ok) {
      onDraftReplaced(result.draft, { kind: 'file', fileName: file.name })
    } else {
      setFailure(result.error)
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const file = event.dataTransfer.files[0]
    if (file) void importFile(file)
  }

  return (
    <div data-slot="batch-selector" className="flex flex-col gap-5">
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="type-card-title mb-2 text-fg">
          Amostras oficiais
        </legend>
        <div className="grid gap-2 md:grid-cols-2">
          {OFFICIAL_SAMPLES.map((sample) => {
            const checked = selectedSample === sample.id
            return (
              <label
                key={sample.id}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-lg border bg-surface p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:disabled]:cursor-not-allowed has-[:disabled]:text-fg-3',
                  checked ? 'border-primary bg-raised' : 'border-border',
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={sample.id}
                  checked={checked}
                  onChange={() => chooseSample(sample.id)}
                  className="mt-1 size-4 shrink-0 accent-primary"
                />
                <span className="flex min-w-0 flex-col gap-1.5">
                  <span className="type-label text-fg">{sample.title}</span>
                  <span className="type-helper text-fg-2">
                    {sample.description}
                  </span>
                  <span className="flex flex-wrap gap-1.5">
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

      <div
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col gap-2 rounded-lg border border-dashed p-4 transition-colors duration-(--dur-fast) ease-out',
          dragging ? 'border-primary bg-raised' : 'border-border-strong',
        )}
      >
        <label
          htmlFor={inputId}
          className="type-card-title flex items-center gap-2 text-fg"
        >
          <FileUp className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Importar arquivo JSON
        </label>
        <p id={`${inputId}-help`} className="type-helper text-fg-2">
          Escolha um arquivo ou solte-o aqui. Aceita uma lista de eventos ou um
          objeto com o campo events, de até 10.000 eventos e 2 MiB. O arquivo é
          lido no navegador e nada é salvo.
        </p>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept=".json,application/json"
          disabled={disabled}
          aria-describedby={`${inputId}-help`}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void importFile(file)
            // Permite escolher o mesmo arquivo de novo.
            event.target.value = ''
          }}
          className="type-body-secondary text-fg file:mr-3 file:min-h-8 file:cursor-pointer file:rounded-md file:border file:border-border-strong file:bg-surface file:px-3 file:py-1 file:text-fg hover:file:bg-raised disabled:cursor-not-allowed disabled:text-fg-3"
        />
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

      {failure ? (
        <StatePanel
          variant="import-error"
          headingLevel={2}
          title="Não foi possível importar o arquivo"
          description={failure.message}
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
