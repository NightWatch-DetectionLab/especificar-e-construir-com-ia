import type { GraphNode, ObservatoryGraph } from './types'

/*
  Teto de entidades (IPs e contas) do Observatório. Complementa o teto de eventos
  de `buildGraph` sem alterá-lo: funções puras sobre o grafo já construído.

  Regra:
  - IPs e contas ligados a alerta ou evidência (`isEvidence`) nunca são
    retirados, como as evidências do teto de eventos.
  - As demais entidades entram em ordem decrescente de eventos no lote (empate:
    ordem original) até completar o limite do tipo; o resto fica oculto.
  - Eventos não evidenciais que perdem IP e conta visíveis saem junto (ficariam
    soltos no grafo). Evidências permanecem sempre.
  - As contagens dos nós visíveis continuam cobrindo o lote inteiro.
*/

export const DEFAULT_ENTITY_LIMIT = 150
export const ENTITY_LIMIT_STEP = 150

export type EntityKind = 'ip' | 'account'

export interface EntityLimits {
  readonly ip: number
  readonly account: number
}

export const DEFAULT_ENTITY_LIMITS: EntityLimits = {
  ip: DEFAULT_ENTITY_LIMIT,
  account: DEFAULT_ENTITY_LIMIT,
}

export interface EntityCoverage {
  readonly shown: number
  readonly total: number
}

export interface LimitedGraph {
  readonly graph: ObservatoryGraph
  readonly ip: EntityCoverage
  readonly account: EntityCoverage
  /** Eventos não evidenciais retirados por ficarem sem IP e sem conta. */
  readonly prunedEvents: number
}

function hiddenEntityIds(
  nodes: readonly GraphNode[],
  kind: EntityKind,
  limit: number,
): ReadonlySet<string> {
  const ofKind = nodes.filter((node) => node.kind === kind)
  const rest = ofKind.filter((node) => !node.isEvidence)
  const room = Math.max(0, Math.floor(limit) - (ofKind.length - rest.length))
  if (rest.length <= room) return new Set()
  const ranked = rest
    .map((node, position) => ({ node, position }))
    .sort((a, b) => b.node.events - a.node.events || a.position - b.position)
  return new Set(ranked.slice(room).map(({ node }) => node.id))
}

export function limitEntities(
  graph: ObservatoryGraph,
  limits: EntityLimits = DEFAULT_ENTITY_LIMITS,
): LimitedGraph {
  const total = (kind: EntityKind) =>
    graph.nodes.filter((node) => node.kind === kind).length
  const totals = { ip: total('ip'), account: total('account') }
  if (graph.empty !== null) {
    return {
      graph,
      ip: { shown: 0, total: 0 },
      account: { shown: 0, total: 0 },
      prunedEvents: 0,
    }
  }

  const hidden = new Set<string>([
    ...hiddenEntityIds(graph.nodes, 'ip', limits.ip),
    ...hiddenEntityIds(graph.nodes, 'account', limits.account),
  ])
  if (hidden.size === 0) {
    return {
      graph,
      ip: { shown: totals.ip, total: totals.ip },
      account: { shown: totals.account, total: totals.account },
      prunedEvents: 0,
    }
  }

  const edges = graph.edges.filter(
    (edge) => !hidden.has(edge.source) && !hidden.has(edge.target),
  )
  const connected = new Set<string>()
  for (const edge of edges) {
    connected.add(edge.source)
    connected.add(edge.target)
  }
  let prunedEvents = 0
  const nodes = graph.nodes.filter((node) => {
    if (hidden.has(node.id)) return false
    if (node.kind === 'event' && !node.isEvidence && !connected.has(node.id)) {
      prunedEvents += 1
      return false
    }
    return true
  })
  const count = (kind: EntityKind) =>
    nodes.filter((node) => node.kind === kind).length
  return {
    graph: { ...graph, nodes, edges },
    ip: { shown: count('ip'), total: totals.ip },
    account: { shown: count('account'), total: totals.account },
    prunedEvents,
  }
}

/** Eventos exibidos x existentes no lote (o total vem do corte de `buildGraph`). */
export function eventCoverage(
  built: ObservatoryGraph,
  shown: ObservatoryGraph,
): EntityCoverage {
  const count = (graph: ObservatoryGraph) =>
    graph.nodes.filter((node) => node.kind === 'event').length
  return {
    shown: count(shown),
    total: built.truncated?.totalEvents ?? count(built),
  }
}
