import { evidencePath, neighborhood } from './selection'
import type { EdgeKind, NodeKind, ObservatoryGraph } from './types'

/* Dados para o canvas e destaque de seleção. Funções puras, sem DOM. */

export interface CanvasNodeData {
  id: string
  kind: NodeKind
  /** Texto puro; o canvas só usa fillText (nunca HTML). */
  label: string
  isEvidence: boolean
  events: number
}

export interface CanvasLinkData {
  id: string
  kind: EdgeKind
  weight: number
  source: string
  target: string
}

export interface ForceData {
  nodes: CanvasNodeData[]
  links: CanvasLinkData[]
}

/**
 * Objetos novos a cada chamada: a biblioteca de forças muta os nós (posição) e
 * troca `source`/`target` por referências. O grafo de entrada não é alterado.
 */
export function toForceData(graph: ObservatoryGraph): ForceData {
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      kind: node.kind,
      label: node.label,
      isEvidence: node.isEvidence,
      events: node.events,
    })),
    links: graph.edges.map((edge) => ({
      id: edge.id,
      kind: edge.kind,
      weight: edge.weight,
      source: edge.source,
      target: edge.target,
    })),
  }
}

export type HighlightMode = 'evidence' | 'neighborhood'

export interface Highlight {
  readonly nodeIds: ReadonlySet<string>
  readonly edgeIds: ReadonlySet<string>
}

/** Nós e relações a destacar; `null` quando não há seleção (nada é esmaecido). */
export function computeHighlight(
  graph: ObservatoryGraph,
  selectedId: string | null,
  mode: HighlightMode,
): Highlight | null {
  if (selectedId === null) return null
  const subgraph =
    mode === 'evidence'
      ? evidencePath(graph, selectedId)
      : neighborhood(graph, selectedId)
  if (subgraph === null) return null
  return {
    nodeIds: new Set(subgraph.nodes.map((node) => node.id)),
    edgeIds: new Set(subgraph.edges.map((edge) => edge.id)),
  }
}
