import { CircleCheck, Pencil, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { NumberInput } from '@/components/ui/number-input'
import { RuleBadge } from '@/components/ui/rule-badge'
import { StatePanel } from '@/components/ui/state-panel'
import { TextInput } from '@/components/ui/text-input'
import type { AnalysisDraft } from '@/features/analysis/submission'
import type { BatchOrigin } from '@/features/ingestion/types'
import {
  RULE_PURPOSES,
  defaultDisplay,
  isRuleAtDefault,
  MIN_FAILURES_RANGE,
  WINDOW_SECONDS_RANGE,
  readRules,
  restoreAllRules,
  restoreRule,
  setRuleParam,
  type RuleParamName,
} from '../rules-model'
import { AnalysisConfigSummary } from './analysis-config-summary'

interface FieldCopy {
  label: string
  help: string
  numeric: boolean
}

const FIELD_COPY: Record<RuleParamName, FieldCopy> = {
  min_failures: {
    label: 'Mínimo de falhas',
    help: `Inteiro de ${MIN_FAILURES_RANGE.min} a ${MIN_FAILURES_RANGE.max}.`,
    numeric: true,
  },
  window_seconds: {
    label: 'Janela em segundos',
    help: `Inteiro de ${WINDOW_SECONDS_RANGE.min} a ${WINDOW_SECONDS_RANGE.max}.`,
    numeric: true,
  },
  start_time: {
    label: 'Início do horário permitido',
    help: 'Formato HH:MM, inclusivo.',
    numeric: false,
  },
  end_time: {
    label: 'Fim do horário permitido',
    help: 'Formato HH:MM, exclusivo. Precisa ser maior que o início.',
    numeric: false,
  },
  timezone: {
    label: 'Fuso horário',
    help: 'Nome IANA exato, como America/Sao_Paulo.',
    numeric: false,
  },
}

export interface RulesFormProps {
  draft: AnalysisDraft | null
  onDraftUpdated: (draft: AnalysisDraft) => void
  disabled?: boolean
  /** Origem do lote, usada só no resumo da próxima execução. */
  origin?: BatchOrigin | null
}

export function RulesForm({
  draft,
  onDraftUpdated,
  disabled = false,
  origin = null,
}: RulesFormProps) {
  const [notice, setNotice] = useState('')

  if (!draft) {
    return (
      <StatePanel
        variant="empty"
        headingLevel={2}
        title="Escolha um lote para configurar as regras"
        description="Selecione uma amostra ou importe um arquivo JSON."
      />
    )
  }

  const current = draft
  const models = readRules(current)

  function update(next: AnalysisDraft, message: string) {
    setNotice(message)
    onDraftUpdated(next)
  }

  return (
    <div data-slot="rules-form" className="flex flex-col gap-4">
      <AnalysisConfigSummary draft={current} origin={origin} />
      <div>
        <h2 className="type-section-title text-fg">Parâmetros das regras</h2>
        <p className="type-body-secondary mt-1 text-fg-2">
          As três regras sempre são aplicadas ao lote; não há como desativar uma
          delas. Ajuste os parâmetros de cada uma; a API valida os valores no
          envio.
        </p>
      </div>
      {models.map((model) => {
        const legendId = `rule-legend-${model.ruleId}`
        const atDefault = isRuleAtDefault(model)
        return (
          <fieldset
            key={model.ruleKey}
            disabled={disabled}
            aria-labelledby={legendId}
            className="min-w-0 rounded-lg border border-border bg-surface p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <legend id={legendId} className="contents">
                  <RuleBadge ruleId={model.ruleId} showName />
                </legend>
                <span
                  data-slot="rule-state"
                  className="type-badge inline-flex items-center gap-1 text-fg-2"
                >
                  {atDefault ? (
                    <CircleCheck
                      className="size-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <Pencil
                      className="size-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  {atDefault ? 'Valores padrão' : 'Valores alterados'}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon={<RotateCcw />}
                aria-label={`Restaurar padrões da regra ${model.ruleId}`}
                onClick={() =>
                  update(
                    restoreRule(current, model.ruleKey),
                    `Padrões da regra ${model.ruleId} restaurados.`,
                  )
                }
              >
                Restaurar padrões
              </Button>
            </div>
            <p className="type-body-secondary mb-3 text-fg-2">
              {RULE_PURPOSES[model.ruleKey]}
            </p>
            {model.sectionWarning ? (
              <p className="type-helper mb-3 text-fg">{model.sectionWarning}</p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              {model.fields.map((field) => {
                const copy = FIELD_COPY[field.name]
                const Input = copy.numeric ? NumberInput : TextInput
                return (
                  <Field
                    key={field.name}
                    label={copy.label}
                    help={`${copy.help} Padrão: ${defaultDisplay(model.ruleKey, field.name)}.${
                      field.present ? '' : ' Omitido no lote: vale o padrão.'
                    }`}
                    warning={field.warning ?? undefined}
                  >
                    {(control) => (
                      <Input
                        id={control.id}
                        aria-describedby={control['aria-describedby']}
                        invalid={control.invalid}
                        value={field.display}
                        spellCheck={false}
                        autoComplete="off"
                        onChange={(event) =>
                          update(
                            setRuleParam(
                              current,
                              model.ruleKey,
                              field.name,
                              event.target.value,
                            ),
                            '',
                          )
                        }
                      />
                    )}
                  </Field>
                )
              })}
            </div>
          </fieldset>
        )
      })}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          icon={<RotateCcw />}
          disabled={disabled}
          onClick={() =>
            update(
              restoreAllRules(current),
              'Padrões de todas as regras restaurados.',
            )
          }
        >
          Restaurar todos os padrões
        </Button>
        <p role="status" className="type-helper text-fg-2">
          {notice}
        </p>
      </div>
    </div>
  )
}
