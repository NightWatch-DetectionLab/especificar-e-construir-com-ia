import type { RuleId } from '@/types/rules'
import type { AuthStatus, EventId } from '@/types/events'

export type NodeKind = 'ip' | 'account' | 'alert' | 'event'
export type EdgeKind =
  'event-ip' | 'event-account' | 'alert-event' | 'alert-ip' | 'alert-account'

/** Razão pela qual o grafo está vazio; `null` quando há alertas. */
export type EmptyReason =
  'no-result' | 'execution-failed' | 'empty-batch' | 'no-alerts'

export interface GraphNode {
  /** Estável e prefixado por tipo: `ip:`, `account:`, `alert:`, `event:`. */
  readonly id: string
  readonly kind: NodeKind
  /** Texto puro (dados do usuário nunca são HTML). */
  readonly label: string
  /** Contagens reais no lote (ip/account: todos os eventos do lote). */
  readonly events: number
  readonly failures: number
  readonly successes: number
  /** Evento citado por algum alerta; ip/conta ligados a alerta ou evidência. */
  readonly isEvidence: boolean
  readonly ruleId: RuleId | null
  readonly status: AuthStatus | null
  /** Alertas: total de IDs de evidência declarados pela API. */
  readonly evidenceCount: number
  /** Alertas: IDs de evidência ausentes do snapshot (metadado, não nó). */
  readonly missingEvidenceIds: readonly EventId[]
}

export interface GraphEdge {
  readonly id: string
  readonly kind: EdgeKind
  readonly source: string
  readonly target: string
  /** Contagem real: eventos (event-*) ou evidências do alerta (alert-*). */
  readonly weight: number
}

export interface Truncation {
  readonly shownEventNodes: number
  readonly totalEvents: number
}

export interface ObservatoryGraph {
  readonly executionId: number | null
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
  readonly empty: EmptyReason | null
  readonly truncated: Truncation | null
  readonly missingEvidence: readonly { alertId: string; eventId: EventId }[]
}

export interface BuildOptions {
  /** Teto de nós de evento; evidências nunca são descartadas. Padrão 500. */
  readonly maxEventNodes?: number
}

export interface GraphFilter {
  readonly kinds?: readonly NodeKind[]
  readonly ruleIds?: readonly RuleId[]
  readonly evidenceOnly?: boolean
  readonly eventStatus?: 'all' | AuthStatus
}

export interface Subgraph {
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
}
