import type {
  GraphEdge,
  GraphFilter,
  GraphNode,
  ObservatoryGraph,
  Subgraph,
} from './types'

/* Seleção e filtros puros; entradas nunca são mutadas. */

function pick(
  graph: ObservatoryGraph,
  nodeIds: ReadonlySet<string>,
  edgeFilter: (edge: GraphEdge) => boolean = () => true,
): Subgraph {
  return {
    nodes: graph.nodes.filter((n) => nodeIds.has(n.id)),
    edges: graph.edges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target) && edgeFilter(e),
    ),
  }
}

/** Nó e vizinhos a 1 salto, com as arestas incidentes. */
export function neighborhood(
  graph: ObservatoryGraph,
  id: string,
): Subgraph | null {
  if (!graph.nodes.some((n) => n.id === id)) return null
  const ids = new Set<string>([id])
  const incident = graph.edges.filter((e) => e.source === id || e.target === id)
  for (const e of incident) {
    ids.add(e.source)
    ids.add(e.target)
  }
  return { nodes: graph.nodes.filter((n) => ids.has(n.id)), edges: incident }
}

/**
 * Caminho de evidências do nó: alerta -> eventos -> IP/conta dos eventos;
 * evento -> alertas que o citam + seu IP/conta; IP/conta -> alertas e eventos
 * de evidência ligados a ele.
 */
export function evidencePath(
  graph: ObservatoryGraph,
  id: string,
): Subgraph | null {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const start = byId.get(id)
  if (!start) return null
  const ids = new Set<string>([id])
  const adjacent = (nodeId: string) =>
    graph.edges.filter((e) => e.source === nodeId || e.target === nodeId)
  const other = (e: GraphEdge, nodeId: string) =>
    e.source === nodeId ? e.target : e.source

  if (start.kind === 'alert') {
    for (const e of adjacent(id)) {
      ids.add(other(e, id))
      if (e.kind === 'alert-event') {
        for (const f of adjacent(e.target)) ids.add(other(f, e.target))
      }
    }
  } else if (start.kind === 'event') {
    for (const e of adjacent(id)) ids.add(other(e, id))
  } else {
    for (const e of adjacent(id)) {
      const peer = byId.get(other(e, id))
      if (!peer) continue
      if (peer.kind === 'alert' || (peer.kind === 'event' && peer.isEvidence))
        ids.add(peer.id)
    }
  }
  return pick(graph, ids)
}

export function applyFilters(
  graph: ObservatoryGraph,
  filter: GraphFilter,
): ObservatoryGraph {
  let nodes: readonly GraphNode[] = graph.nodes
  const ruleIds = filter.ruleIds
  if (ruleIds && ruleIds.length > 0) {
    const keptAlerts = new Set(
      nodes
        .filter(
          (n) => n.kind === 'alert' && n.ruleId && ruleIds.includes(n.ruleId),
        )
        .map((n) => n.id),
    )
    const cited = new Set<string>()
    for (const e of graph.edges)
      if (e.kind === 'alert-event' && keptAlerts.has(e.source))
        cited.add(e.target)
    nodes = nodes.filter((n) =>
      n.kind === 'alert'
        ? keptAlerts.has(n.id)
        : n.kind === 'event'
          ? !n.isEvidence || cited.has(n.id)
          : true,
    )
    const kept = new Set(nodes.map((n) => n.id))
    const linked = new Set<string>()
    for (const e of graph.edges) {
      if (!kept.has(e.source) || !kept.has(e.target)) continue
      linked.add(e.source)
      linked.add(e.target)
    }
    nodes = nodes.filter(
      (n) =>
        (n.kind !== 'ip' && n.kind !== 'account') ||
        !n.isEvidence ||
        linked.has(n.id),
    )
  }
  const status = filter.eventStatus ?? 'all'
  if (status !== 'all')
    nodes = nodes.filter((n) => n.kind !== 'event' || n.status === status)
  if (filter.evidenceOnly)
    nodes = nodes.filter((n) => n.kind !== 'event' || n.isEvidence)
  const kinds = filter.kinds
  if (kinds) nodes = nodes.filter((n) => kinds.includes(n.kind))

  const kept = new Set(nodes.map((n) => n.id))
  return {
    ...graph,
    nodes,
    edges: graph.edges.filter((e) => kept.has(e.source) && kept.has(e.target)),
  }
}
