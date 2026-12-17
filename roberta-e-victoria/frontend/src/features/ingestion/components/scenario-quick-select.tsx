import { Database } from 'lucide-react'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/select'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { OFFICIAL_SAMPLES, loadSampleDraft } from '../samples'
import type { BatchOrigin, OfficialSampleId } from '../types'

export interface ScenarioQuickSelectProps {
  origin: BatchOrigin | null
  /** Troca o lote (e invalida a execução atual, como em Amostras e importação). */
  onSelect: (draft: AnalysisDraft, origin: BatchOrigin) => void
  disabled?: boolean
  className?: string
}

const FILE_VALUE = '__file__'

/**
 * Seletor rápido de cenários oficiais, para uso fora de "Amostras e
 * importação" (que segue como catálogo detalhado). Controlado por props: não
 * guarda estado próprio, só reflete a origem do lote do rascunho atual.
 * Escolher um cenário carrega o lote; a análise só roda por ação explícita.
 */
export function ScenarioQuickSelect({
  origin,
  onSelect,
  disabled,
  className,
}: ScenarioQuickSelectProps) {
  const value =
    origin?.kind === 'sample'
      ? origin.sampleId
      : origin?.kind === 'file'
        ? FILE_VALUE
        : ''

  return (
    <Field label="Cenário de demonstração" className={className}>
      {(control) => (
        <Select
          id={control.id}
          aria-describedby={control['aria-describedby']}
          value={value}
          title="Lotes sintéticos oficiais. Trocar de cenário substitui o lote atual."
          disabled={disabled}
          onChange={(event) => {
            const id = event.target.value as OfficialSampleId
            const sample = OFFICIAL_SAMPLES.find((s) => s.id === id)
            if (!sample) return
            onSelect(loadSampleDraft(id), {
              kind: 'sample',
              sampleId: id,
              title: sample.title,
            })
          }}
        >
          {value === '' ? (
            <option value="" disabled>
              Escolha um cenário
            </option>
          ) : null}
          {origin?.kind === 'file' ? (
            <option value={FILE_VALUE} disabled>
              Arquivo importado: {origin.fileName}
            </option>
          ) : null}
          {OFFICIAL_SAMPLES.map((sample) => (
            <option key={sample.id} value={sample.id}>
              {sample.title}
            </option>
          ))}
        </Select>
      )}
    </Field>
  )
}

/** Selo de procedência: só para lotes oficiais (sintéticos por construção). */
export function SyntheticDataBadge({ origin }: { origin: BatchOrigin | null }) {
  if (origin?.kind !== 'sample') return null
  return (
    <p
      data-slot="synthetic-badge"
      className="type-label inline-flex items-center gap-1.5 rounded-sm border border-border bg-inset px-2 py-1 text-fg"
    >
      <Database
        className="size-3.5 text-fg-2"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      Dados sintéticos de demonstração
    </p>
  )
}
