import type { AnalysisResult, AnalysisState } from '@/features/analysis/state'
import {
  identifyAlerts,
  indexSnapshotEvents,
} from '@/features/analysis/evidence'
import { summarizeResult } from '@/features/analysis/state'
import { canonicalIp } from '@/lib/ip'
import type { AuthStatus, EventId } from '@/types/events'
import type {
  BuildOptions,
  EdgeKind,
  EmptyReason,
  GraphEdge,
  GraphNode,
  ObservatoryGraph,
} from './types'

/*
  Modelo de grafo derivado somente do snapshot enviado e da resposta da API.
  Nada aqui detecta nada: só organiza relações presentes nos dados. Custo
  linear no número de eventos e evidências.
*/

export const DEFAULT_MAX_EVENT_NODES = 500

export function nodeId(
  kind: 'ip' | 'account' | 'alert' | 'event',
  key: string,
): string {
  return `${kind}:${key}`
}

export function emptyGraph(
  reason: EmptyReason,
  executionId: number | null = null,
): ObservatoryGraph {
  return {
    executionId,
    nodes: [],
    edges: [],
    empty: reason,
    truncated: null,
    missingEvidence: [],
  }
}

interface Counts {
  events: number
  failures: number
  successes: number
}

function count(map: Map<string, Counts>, key: string, status: AuthStatus) {
  const entry = map.get(key) ?? { events: 0, failures: 0, successes: 0 }
  entry.events += 1
  if (status === 'failure') entry.failures += 1
  else entry.successes += 1
  map.set(key, entry)
}

const ZERO: Counts = { events: 0, failures: 0, successes: 0 }

export function buildGraph(
  result: AnalysisResult | null,
  options: BuildOptions = {},
): ObservatoryGraph {
  if (result === null) return emptyGraph('no-result')
  const executionId = result.snapshot.executionId
  const alerts = identifyAlerts(result)
  if (alerts.length === 0) {
    const reason = summarizeResult(result.response).alerts
    return emptyGraph(
      reason === 'empty-batch' ? 'empty-batch' : 'no-alerts',
      executionId,
    )
  }

  const maxEventNodes = Math.max(
    0,
    options.maxEventNodes ?? DEFAULT_MAX_EVENT_NODES,
  )
  const index = indexSnapshotEvents(result.snapshot)

  const evidenceIds = new Set<EventId>()
  for (const { alert } of alerts) {
    for (const id of alert.evidence_ids) if (index.has(id)) evidenceIds.add(id)
  }

  const showAll = index.size <= maxEventNodes
  const ipCounts = new Map<string, Counts>()
  const accountCounts = new Map<string, Counts>()
  for (const event of index.values()) {
    count(ipCounts, canonicalIp(event.source_ip), event.status)
    count(accountCounts, event.username, event.status)
  }
  const linkedIps = new Set<string>()
  const linkedAccounts = new Set<string>()
  for (const id of evidenceIds) {
    const event = index.get(id)
    if (!event) continue
    linkedIps.add(canonicalIp(event.source_ip))
    linkedAccounts.add(event.username)
  }
  for (const { alert } of alerts) {
    linkedIps.add(canonicalIp(alert.source_ip))
    if (alert.username !== null) linkedAccounts.add(alert.username)
  }
  // Alertas citam IP/conta que podem não ter evento no lote: ainda são dados.
  for (const { alert } of alerts) {
    const ipKey = canonicalIp(alert.source_ip)
    if (!ipCounts.has(ipKey)) ipCounts.set(ipKey, ZERO)
    if (alert.username !== null && !accountCounts.has(alert.username))
      accountCounts.set(alert.username, ZERO)
  }

  const alertNodes: GraphNode[] = []
  const edges = new Map<string, GraphEdge>()
  const missingEvidence: { alertId: string; eventId: EventId }[] = []
  const addEdge = (
    kind: EdgeKind,
    source: string,
    target: string,
    weight: number,
  ) => {
    const id = `${kind}:${source}>${target}`
    if (!edges.has(id)) edges.set(id, { id, kind, source, target, weight })
  }

  for (const { localId, alert } of alerts) {
    const id = nodeId('alert', localId)
    const unique = [...new Set(alert.evidence_ids)]
    const missing = unique.filter((eventId) => !index.has(eventId))
    let failures = 0
    let successes = 0
    for (const eventId of unique) {
      const event = index.get(eventId)
      if (!event) continue
      if (event.status === 'failure') failures += 1
      else successes += 1
    }
    for (const eventId of missing)
      missingEvidence.push({ alertId: id, eventId })
    alertNodes.push({
      id,
      kind: 'alert',
      label: `${alert.rule_id} · ${alert.source_ip}`,
      events: unique.length - missing.length,
      failures,
      successes,
      isEvidence: false,
      ruleId: alert.rule_id,
      status: null,
      evidenceCount: unique.length,
      missingEvidenceIds: missing,
    })
    for (const eventId of unique) {
      if (index.has(eventId))
        addEdge('alert-event', id, nodeId('event', eventId), 1)
    }
    addEdge(
      'alert-ip',
      id,
      nodeId('ip', canonicalIp(alert.source_ip)),
      unique.length,
    )
    if (alert.username !== null)
      addEdge(
        'alert-account',
        id,
        nodeId('account', alert.username),
        unique.length,
      )
  }

  const entityNode = (
    kind: 'ip' | 'account',
    key: string,
    counts: Counts,
    linked: ReadonlySet<string>,
  ): GraphNode => ({
    id: nodeId(kind, key),
    kind,
    label: key,
    ...counts,
    isEvidence: linked.has(key),
    ruleId: null,
    status: null,
    evidenceCount: 0,
    missingEvidenceIds: [],
  })

  const eventNodes: GraphNode[] = []
  for (const event of index.values()) {
    const isEvidence = evidenceIds.has(event.id)
    if (!showAll && !isEvidence) continue
    const id = nodeId('event', event.id)
    eventNodes.push({
      id,
      kind: 'event',
      label: event.id,
      events: 1,
      failures: event.status === 'failure' ? 1 : 0,
      successes: event.status === 'success' ? 1 : 0,
      isEvidence,
      ruleId: null,
      status: event.status,
      evidenceCount: 0,
      missingEvidenceIds: [],
    })
    addEdge('event-ip', id, nodeId('ip', canonicalIp(event.source_ip)), 1)
    addEdge('event-account', id, nodeId('account', event.username), 1)
  }

  return {
    executionId,
    nodes: [
      ...alertNodes,
      ...[...ipCounts].map(([key, c]) => entityNode('ip', key, c, linkedIps)),
      ...[...accountCounts].map(([key, c]) =>
        entityNode('account', key, c, linkedAccounts),
      ),
      ...eventNodes,
    ],
    edges: [...edges.values()],
    empty: null,
    truncated: showAll
      ? null
      : { shownEventNodes: eventNodes.length, totalEvents: index.size },
    missingEvidence,
  }
}

export function emptyReasonFromState(state: AnalysisState): EmptyReason | null {
  switch (state.status) {
    case 'completed':
      return null
    case 'rejected':
    case 'failed':
      return 'execution-failed'
    default:
      return 'no-result'
  }
}

export function buildGraphFromState(
  state: AnalysisState,
  options: BuildOptions = {},
): ObservatoryGraph {
  if (state.status === 'completed') return buildGraph(state.result, options)
  return emptyGraph(emptyReasonFromState(state) ?? 'no-result')
}
