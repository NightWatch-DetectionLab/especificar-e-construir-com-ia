import { CircleCheck, TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { RuleBadge } from '@/components/ui/rule-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { StatePanel } from '@/components/ui/state-panel'
import { TechValue } from '@/components/ui/tech-value'
import { RULE_ORDER } from '@/features/analysis/metrics'
import type { AnalysisState } from '@/features/analysis/state'
import { cn } from '@/lib/utils'
import { DURATION, EASE_OUT_STD } from '@/lib/motion'
import type { RuleId } from '@/types/rules'
import type { RuleValidation, ScenarioValidation } from '@/types/scenario'

export interface ScenarioValidationPanelProps {
  state: AnalysisState
}

type TargetField = 'expected' | 'detected' | 'missing' | 'unexpected'

const TARGET_KIND: Record<RuleValidation['rule_id'], string> = {
  'AUTH-001': 'IP de origem',
  'AUTH-002': 'IP de origem e conta',
  'AUTH-003': 'Conta',
}

const FIELD_LABELS: Record<TargetField, string> = {
  expected: 'Esperados',
  detected: 'Detectados',
  missing: 'Ausentes (esperados e não detectados)',
  unexpected: 'Inesperados (detectados e não esperados)',
}

const FIELDS: readonly TargetField[] = [
  'expected',
  'detected',
  'missing',
  'unexpected',
]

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

function ExecutionTag({ executionId }: { executionId: number }) {
  return (
    <p
      data-slot="execution-tag"
      className="type-label inline-flex items-center rounded-sm border border-border bg-inset px-2 py-0.5 text-fg"
    >
      Execução #{executionId}
    </p>
  )
}

function TargetValues({
  rule,
  field,
}: {
  rule: RuleValidation
  field: TargetField
}) {
  const items: ReactNode[] =
    rule.rule_id === 'AUTH-002'
      ? rule[field].map((pair) => (
          <li key={`${pair.source_ip}|${pair.username}`}>
            <TechValue
              value={pair.source_ip}
              kind="ip"
              context="detail"
              copyable={false}
            />{' '}
            <span aria-hidden="true">+</span>
            <span className="sr-only">e conta</span>{' '}
            <TechValue
              value={pair.username}
              kind="username"
              context="detail"
              copyable={false}
            />
          </li>
        ))
      : rule[field].map((target) => (
          <li key={target}>
            <TechValue
              value={target}
              kind={rule.rule_id === 'AUTH-001' ? 'ip' : 'username'}
              context="detail"
              copyable={false}
            />
          </li>
        ))

  if (items.length === 0) {
    return (
      <p className="type-body-secondary text-fg-2">
        {field === 'expected' ? 'Esperava zero alvos' : 'Nenhum'}
      </p>
    )
  }
  return <ul className="space-y-1">{items}</ul>
}

function RuleRow({ ruleId, rule }: { ruleId: RuleId; rule?: RuleValidation }) {
  if (!rule) {
    return (
      <li
        data-rule={ruleId}
        data-outcome="not-evaluated"
        className="rounded-lg border border-border bg-card p-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <RuleBadge ruleId={ruleId} showName />
          <p className="type-body text-fg-2">
            Não avaliada: nenhuma expectativa informada para esta regra.
          </p>
        </div>
      </li>
    )
  }

  const Icon = rule.passed ? CircleCheck : TriangleAlert
  return (
    <li
      data-rule={rule.rule_id}
      data-outcome={rule.passed ? 'passed' : 'diverged'}
      className="space-y-3 rounded-lg border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <RuleBadge ruleId={rule.rule_id} showName />
        <p
          className={cn(
            'type-label inline-flex items-center gap-1.5',
            rule.passed ? 'text-ok' : 'text-warn',
          )}
        >
          <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
          {rule.passed ? 'Confere' : 'Diverge'}
        </p>
        <p className="type-helper text-fg-2">
          Alvo: {TARGET_KIND[rule.rule_id]}
        </p>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <div key={field}>
            <dt className="type-label mb-1 text-fg-2">{FIELD_LABELS[field]}</dt>
            <dd>
              <TargetValues rule={rule} field={field} />
            </dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

function ValidationResult({
  validation,
  executionId,
}: {
  validation: ScenarioValidation
  executionId: number
}) {
  const { passed } = validation
  const Icon = passed ? CircleCheck : TriangleAlert
  const byRule = new Map(validation.rules.map((rule) => [rule.rule_id, rule]))
  const matching = validation.rules.filter((rule) => rule.passed).length
  const diverging = validation.rules.length - matching
  const notEvaluated = RULE_ORDER.length - byRule.size

  return (
    <div className="space-y-4" data-execution-id={executionId}>
      <ExecutionTag executionId={executionId} />
      <section
        role="status"
        aria-labelledby="scenario-validation-title"
        data-outcome={passed ? 'passed' : 'diverged'}
        className={cn(
          'flex gap-3 rounded-lg border bg-card p-4',
          passed ? 'border-ok' : 'border-warn',
        )}
      >
        <Icon
          className={cn(
            'mt-0.5 size-5 shrink-0',
            passed ? 'text-ok' : 'text-warn',
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div>
          <h2
            id="scenario-validation-title"
            className="type-section-title text-fg"
          >
            {passed ? 'Cenário confere' : 'Cenário divergente'}
          </h2>
          <p className="type-body mt-1 text-fg-2">
            {passed
              ? 'Os alvos detectados coincidem com os esperados nas regras avaliadas.'
              : 'Os alvos detectados diferem dos esperados. A divergência é um resultado válido da análise, não uma falha de execução.'}
          </p>
          <p
            data-slot="validation-counts"
            className="type-helper mt-2 text-fg-2 tabular-nums"
          >
            {matching} {matching === 1 ? 'regra confere' : 'regras conferem'} ·{' '}
            {diverging} {diverging === 1 ? 'diverge' : 'divergem'} ·{' '}
            {notEvaluated}{' '}
            {notEvaluated === 1 ? 'não avaliada' : 'não avaliadas'}
          </p>
        </div>
      </section>
      <ul className="space-y-3" aria-label="Validação por regra">
        {RULE_ORDER.map((ruleId) => {
          const rule = byRule.get(ruleId)
          return rule ? (
            <RuleRow key={ruleId} ruleId={ruleId} rule={rule} />
          ) : (
            <RuleRow key={ruleId} ruleId={ruleId} />
          )
        })}
      </ul>
    </div>
  )
}

export function ScenarioValidationPanel({
  state,
}: ScenarioValidationPanelProps) {
  switch (state.status) {
    case 'idle':
    case 'ready':
      return (
        <Fade key="empty">
          <StatePanel
            variant="empty"
            title="Nenhuma análise executada"
            description="A validação de cenário aparece após executar uma análise."
            className="max-w-2xl"
          />
        </Fade>
      )
    case 'running':
      return (
        <Fade key="running">
          <section
            aria-busy="true"
            aria-labelledby="scenario-running"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center gap-3">
              <ExecutionTag executionId={state.snapshot.executionId} />
              <p
                id="scenario-running"
                role="status"
                className="type-body text-fg-2"
              >
                Analisando…
              </p>
            </div>
            <Skeleton className="h-16" />
            <Skeleton className="h-24" />
          </section>
        </Fade>
      )
    case 'rejected':
    case 'failed': {
      const executionId = state.snapshot?.executionId
      return (
        <Fade key="failed">
          <div className="space-y-4">
            {executionId !== undefined ? (
              <ExecutionTag executionId={executionId} />
            ) : null}
            <StatePanel
              variant={
                state.status === 'rejected'
                  ? 'validation-error'
                  : 'unexpected-error'
              }
              title="Validação indisponível: a execução falhou"
              description={`Não foi possível validar o cenário porque ${
                executionId !== undefined
                  ? `a execução #${executionId}`
                  : 'a execução'
              } não produziu resultado. Isso é diferente de uma divergência de cenário.`}
              className="max-w-2xl"
            />
          </div>
        </Fade>
      )
    }
    case 'completed': {
      const { validation } = state.result.response
      const executionId = state.result.snapshot.executionId
      return (
        <Fade key={`completed-${executionId}`}>
          {validation === null ? (
            <div className="space-y-4">
              <ExecutionTag executionId={executionId} />
              <StatePanel
                variant="empty"
                title="Sem validação de cenário"
                description="Nenhuma expectativa informada para esta execução. Isso não é um erro."
                className="max-w-2xl"
              />
            </div>
          ) : (
            <ValidationResult
              validation={validation}
              executionId={executionId}
            />
          )}
        </Fade>
      )
    }
  }
}
