import type { AnalysisResult } from '@/features/analysis/state'
import type { Alert, AnalyzeResponse } from '@/types/analysis'
import type { RuleId } from '@/types/rules'
import { identifyAlerts } from './evidence'
import { formatCount, formatPercent } from './format'
import { canonicalIp } from '@/lib/ip'
import { extractRawEvents } from './timeline'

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

/* ---------------------------------------------------------------------------
  Derivações do painel (dashboard). Tudo vem dos dados reais da execução: o
  resumo da API e os eventos do snapshot enviado. Sem tendência, comparação
  histórica ou severidade, que a API não fornece.
--------------------------------------------------------------------------- */

export interface BatchProfile {
  /** Itens de `payload.events` que são objetos (os demais são ignorados). */
  readEvents: number
  /** IPs de origem distintos (`source_ip` textual e não vazio). */
  distinctIps: number
  /** Contas distintas (`username` textual e não vazio; nulos não contam). */
  distinctAccounts: number
}

/** Perfil do lote a partir do payload bruto, tolerante a formas inesperadas. */
export function profileBatch(payload: unknown): BatchProfile {
  const ips = new Set<string>()
  const accounts = new Set<string>()
  let readEvents = 0
  for (const item of extractRawEvents(payload)) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue
    }
    readEvents += 1
    const record = item as Record<string, unknown>
    const ip = record['source_ip']
    const account = record['username']
    if (typeof ip === 'string' && ip.trim() !== '') ips.add(canonicalIp(ip))
    if (typeof account === 'string' && account.trim() !== '') {
      accounts.add(account)
    }
  }
  return {
    readEvents,
    distinctIps: ips.size,
    distinctAccounts: accounts.size,
  }
}

/** Quantidade de regras com ao menos um alerta (0 a 3). */
export function countTriggeredRules(
  distribution: readonly RuleDistributionItem[],
): number {
  return distribution.filter((item) => item.count > 0).length
}

export type MetricCardId = 'total' | 'failures' | 'successes' | 'alerts'

export interface MetricCardData {
  id: MetricCardId
  label: string
  value: number
  /** Informação complementar derivada dos dados; `null` quando indisponível. */
  hint: string | null
}

function shareHint(part: number, total: number): string | null {
  const percent = formatPercent(part, total)
  return percent === null ? null : `${percent} dos eventos`
}

/** Os quatro cartões da primeira linha do painel, com complemento derivado. */
export function buildMetricCards(result: AnalysisResult): MetricCardData[] {
  const metrics = buildResultMetrics(result)
  const profile = profileBatch(result.snapshot.payload)
  const batchHint =
    profile.readEvents > 0
      ? `${formatCount(profile.distinctIps, 'IP distinto', 'IPs distintos')} · ${formatCount(
          profile.distinctAccounts,
          'conta',
          'contas',
        )}`
      : null
  return [
    {
      id: 'total',
      label: 'Total de eventos',
      value: metrics.totalEvents,
      hint: batchHint,
    },
    {
      id: 'failures',
      label: 'Falhas de autenticação',
      value: metrics.failedEvents,
      hint: shareHint(metrics.failedEvents, metrics.totalEvents),
    },
    {
      id: 'successes',
      label: 'Autenticações bem-sucedidas',
      value: metrics.successfulEvents,
      hint: shareHint(metrics.successfulEvents, metrics.totalEvents),
    },
    {
      id: 'alerts',
      label: 'Alertas gerados',
      value: metrics.totalAlerts,
      hint: `${countTriggeredRules(metrics.distribution)} de ${RULE_ORDER.length} regras acionadas`,
    },
  ]
}

export interface AlertPreview {
  /** Até `limit` alertas, na ordem da API, com o identificador local. */
  rows: { localId: string; alert: Alert }[]
  total: number
  /** Alertas que ficaram fora da prévia. */
  hidden: number
}

export const ALERT_PREVIEW_LIMIT = 5

/** Prévia dos alertas da execução (identificadores de `identifyAlerts`). */
export function previewAlerts(
  result: AnalysisResult,
  limit = ALERT_PREVIEW_LIMIT,
): AlertPreview {
  const all = identifyAlerts(result)
  const rows = all.slice(0, Math.max(0, limit))
  return { rows, total: all.length, hidden: all.length - rows.length }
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
