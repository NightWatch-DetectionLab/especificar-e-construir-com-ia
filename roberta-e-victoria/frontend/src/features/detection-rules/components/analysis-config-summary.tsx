import { Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AnalysisDraft } from '@/features/analysis/submission'
import type { BatchOrigin } from '@/features/ingestion/types'
import { formatCount } from '@/features/ingestion/limits'
import {
  eventCountOf,
  isRuleAtDefault,
  readRules,
  summarizeRule,
} from '../rules-model'

export interface AnalysisConfigSummaryProps {
  draft: AnalysisDraft | null
  origin?: BatchOrigin | null
  className?: string
}

function originText(origin: BatchOrigin | null | undefined): string {
  if (!origin) return 'Não informada'
  return origin.kind === 'sample'
    ? `Amostra: ${origin.title}`
    : `Arquivo: ${origin.fileName}`
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="type-helper text-fg-2 sm:w-32 sm:shrink-0 sm:pt-0.5">
        {label}
      </dt>
      <dd className="type-body min-w-0 text-fg [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  )
}

/**
 * Resumo do que será enviado na próxima execução: origem do lote, número de
 * eventos e os valores atuais das três regras. Só lê o rascunho recebido.
 */
export function AnalysisConfigSummary({
  draft,
  origin = null,
  className,
}: AnalysisConfigSummaryProps) {
  if (!draft) return null
  const models = readRules(draft)
  const events = eventCountOf(draft)

  return (
    <section
      data-slot="analysis-config-summary"
      aria-label="Configuração da próxima execução"
      className={className}
    >
      <div className="rounded-lg border border-border bg-surface p-4">
        <h2 className="type-card-title text-fg">
          Configuração da próxima execução
        </h2>
        <p className="type-body-secondary mt-1 flex items-start gap-2 text-fg-2">
          <Info
            className="mt-0.5 size-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Estes valores serão usados quando você executar a análise. Nada é
          enviado antes disso.
        </p>
        <dl className="mt-3 flex flex-col gap-2.5">
          <Row label="Origem do lote">{originText(origin)}</Row>
          <Row label="Eventos">
            {formatCount(events)} {events === 1 ? 'evento' : 'eventos'}
          </Row>
          {models.map((model) => {
            const invalid = model.fields.some((field) => field.warning)
            return (
              <Row key={model.ruleKey} label={model.ruleId}>
                <span className="type-code">{summarizeRule(model)}</span>{' '}
                <span className="type-helper text-fg-2">
                  {isRuleAtDefault(model) ? '· padrão' : '· alterada'}
                </span>
                {invalid ? (
                  <span className="type-helper mt-0.5 flex items-center gap-1.5 text-fg">
                    <TriangleAlert
                      className="size-4 shrink-0 text-warn"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Há valor fora do esperado; a API valida no envio.
                  </span>
                ) : null}
              </Row>
            )
          })}
        </dl>
      </div>
    </section>
  )
}
