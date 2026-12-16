import type { AnalysisResult } from '@/features/analysis/state'
import type { AnalyzeResponse } from '@/types/analysis'
import type { RuleId } from '@/types/rules'

/** Ordem fixa de apresentação das regras. */
export const RULE_ORDER: readonly RuleId[] = [
  'AUTH-001',
  'AUTH-002',
  'AUTH-003',
]

export interface RuleDistributionItem {
  ruleId: RuleId
  /** Valor informado pela API em `summary.alerts_by_rule` (zero explícito). */
  count: number
  /** Fração (0 a 1) do total de alertas, só para dimensionar a barra. */
  share: number
}

export interface ResultMetrics {
  /** Execução do snapshot que produziu o resultado. */
  executionId: number
  totalEvents: number
  failedEvents: number
  successfulEvents: number
  totalAlerts: number
  distribution: RuleDistributionItem[]
}

export type AlertsOutcome = 'empty-batch' | 'no-alerts' | 'with-alerts'

/** Distribuição por regra a partir do resumo da API, sem recalcular totais. */
export function buildRuleDistribution(
  response: AnalyzeResponse,
): RuleDistributionItem[] {
  const { alerts_by_rule: byRule, total_alerts: total } = response.summary
  return RULE_ORDER.map((ruleId) => {
    const count = byRule[ruleId] ?? 0
    return { ruleId, count, share: total > 0 ? Math.min(count / total, 1) : 0 }
  })
}

export function buildResultMetrics(result: AnalysisResult): ResultMetrics {
  const { summary } = result.response
  return {
    executionId: result.snapshot.executionId,
    totalEvents: summary.total_events,
    failedEvents: summary.failed_events,
    successfulEvents: summary.successful_events,
    totalAlerts: summary.total_alerts,
    distribution: buildRuleDistribution(result.response),
  }
}
