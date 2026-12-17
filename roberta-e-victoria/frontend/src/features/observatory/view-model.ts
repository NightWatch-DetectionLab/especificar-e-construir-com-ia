import type { AuthStatus } from '@/types/events'
import type { RuleId } from '@/types/rules'
import { EDGE_LEGEND, LEGEND, type LegendEntry } from './legend'
import type {
  EdgeKind,
  GraphEdge,
  GraphFilter,
  GraphNode,
  NodeKind,
  ObservatoryGraph,
} from './types'

/* Texto e organização da leitura alternativa. Funções puras, sem DOM. */

export const NODE_KINDS: readonly NodeKind[] = LEGEND.map((entry) => entry.kind)

export const EDGE_KINDS: readonly EdgeKind[] = [
  'alert-event',
  'alert-ip',
  'alert-account',
  'event-ip',
  'event-account',
]

export function legendFor(kind: NodeKind): LegendEntry {
  return LEGEND.find((entry) => entry.kind === kind) ?? LEGEND[0]!
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** "Evento" -> "evento"; usado em frases ("IP 10.0.0.1"). */
export const KIND_TITLE: Readonly<Record<NodeKind, string>> = {
  alert: 'Alerta',
  ip: 'IP',
  account: 'Conta',
  event: 'Evento',
}

export const KIND_PLURAL: Readonly<Record<NodeKind, string>> = {
  alert: 'Alertas',
  ip: 'IPs',
  account: 'Contas',
  event: 'Eventos',
}

/** Contagens reais do nó, em texto. */
export function describeCounts(node: GraphNode): string {
  const failures = plural(node.failures, 'falha', 'falhas')
  const successes = plural(node.successes, 'sucesso', 'sucessos')
  switch (node.kind) {
    case 'alert':
      return `${plural(node.evidenceCount, 'evidência', 'evidências')} · ${failures} · ${successes}`
    case 'event':
      return node.status === 'failure' ? 'Falha' : 'Sucesso'
    default:
      return `${plural(node.events, 'evento', 'eventos')} · ${failures} · ${successes}`
  }
}

/** Marcador textual de evidência: eventos citados; IP e conta ligados a alerta. */
export function evidenceNote(node: GraphNode): string | null {
  if (!node.isEvidence) return null
  return node.kind === 'event'
    ? 'Evidência de alerta'
    : 'Ligado a alerta ou evidência'
}

export function announceNode(node: GraphNode): string {
  const note = evidenceNote(node)
  return `${KIND_TITLE[node.kind]} ${node.label} selecionado. ${describeCounts(node)}.${note ? ` ${note}.` : ''}`
}

export interface Relation {
  readonly edge: GraphEdge
  readonly other: GraphNode
}

/** Relações do nó no grafo exibido, na ordem de tipo e depois do grafo. */
export function relationsOf(
  graph: ObservatoryGraph,
  nodeId: string,
): readonly Relation[] {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]))
  const relations: Relation[] = []
  for (const edge of graph.edges) {
    if (edge.source !== nodeId && edge.target !== nodeId) continue
    const other = byId.get(edge.source === nodeId ? edge.target : edge.source)
    if (other) relations.push({ edge, other })
  }
  return relations.sort(
    (a, b) => EDGE_KINDS.indexOf(a.edge.kind) - EDGE_KINDS.indexOf(b.edge.kind),
  )
}

export function edgeCounts(
  graph: ObservatoryGraph,
): readonly { kind: EdgeKind; label: string; dash: string; count: number }[] {
  const dash = { solid: 'contínuo', dashed: 'tracejado', dotted: 'pontilhado' }
  return EDGE_KINDS.map((kind) => ({
    kind,
    label: EDGE_LEGEND[kind].label,
    dash: dash[EDGE_LEGEND[kind].dash],
    count: graph.edges.filter((edge) => edge.kind === kind).length,
  })).filter((row) => row.count > 0)
}

/** Evidências primeiro (ordem do lote preservada dentro de cada grupo). */
export function evidenceFirst(nodes: readonly GraphNode[]): GraphNode[] {
  return [
    ...nodes.filter((node) => node.isEvidence),
    ...nodes.filter((node) => !node.isEvidence),
  ]
}

export function nodesOfKind(
  graph: ObservatoryGraph,
  kind: NodeKind,
): readonly GraphNode[] {
  return graph.nodes.filter((node) => node.kind === kind)
}

/** Nós por tipo (contagem dos chips de filtro). */
export function countByKind(
  graph: ObservatoryGraph,
): Readonly<Record<NodeKind, number>> {
  const counts: Record<NodeKind, number> = {
    alert: 0,
    ip: 0,
    account: 0,
    event: 0,
  }
  for (const node of graph.nodes) counts[node.kind] += 1
  return counts
}

/* Filtros da visão: estado da interface e conversão para `GraphFilter`. */

export interface ViewFilters {
  readonly kinds: readonly NodeKind[]
  readonly evidenceOnly: boolean
  readonly ruleId: RuleId | ''
  readonly eventStatus: 'all' | AuthStatus
}

export const DEFAULT_VIEW_FILTERS: ViewFilters = {
  kinds: NODE_KINDS,
  evidenceOnly: false,
  ruleId: '',
  eventStatus: 'all',
}

export function toGraphFilter(filters: ViewFilters): GraphFilter {
  return {
    kinds:
      filters.kinds.length === NODE_KINDS.length ? undefined : filters.kinds,
    evidenceOnly: filters.evidenceOnly,
    ruleIds: filters.ruleId === '' ? undefined : [filters.ruleId],
    eventStatus: filters.eventStatus,
  }
}

export function hasActiveViewFilters(filters: ViewFilters): boolean {
  return (
    filters.kinds.length !== NODE_KINDS.length ||
    filters.evidenceOnly ||
    filters.ruleId !== '' ||
    filters.eventStatus !== 'all'
  )
}

/** Frases dos filtros ativos, para a descrição textual do grafo. */
export function describeFilters(filters: ViewFilters): string[] {
  const parts: string[] = []
  if (filters.kinds.length !== NODE_KINDS.length)
    parts.push(
      `tipos exibidos: ${filters.kinds.map((kind) => KIND_PLURAL[kind].toLowerCase()).join(', ') || 'nenhum'}`,
    )
  if (filters.evidenceOnly) parts.push('somente eventos de evidência')
  if (filters.ruleId !== '') parts.push(`regra ${filters.ruleId}`)
  if (filters.eventStatus !== 'all')
    parts.push(
      `eventos com resultado ${filters.eventStatus === 'failure' ? 'falha' : 'sucesso'}`,
    )
  return parts
}
