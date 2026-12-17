import type {
  LayoutInput,
  LayoutLinkInput,
  LayoutNodeInput,
} from '@/features/observatory/layout'
import type { ObservatoryGraph } from '@/features/observatory'

/* Dados SINTÉTICOS gerados em teste (nenhum arquivo externo é incorporado). */

export function inputOf(graph: ObservatoryGraph): LayoutInput {
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      kind: node.kind,
      label: node.label,
      isEvidence: node.isEvidence,
      events: node.events,
    })),
    links: graph.edges.map((edge) => ({
      kind: edge.kind,
      source: edge.source,
      target: edge.target,
    })),
  }
}

/** Gerador pseudoaleatório determinístico (LCG), só para montar os conjuntos. */
function lcg(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

export interface SyntheticOptions {
  alerts: number
  /** Eventos de evidência por alerta. */
  evidencePerAlert: number
  /** Eventos de contexto (sem alerta). */
  contextEvents: number
  ips: number
  accounts: number
  /** IPs/contas dos alertas são sorteados dentre os `shared` primeiros. */
  shared?: number
  seed?: number
}

/**
 * Grafo sintético no formato do Observatório: alertas com evidências, eventos de
 * contexto, e cada evento ligado a um IP e a uma conta (relações do modelo).
 */
export function synthetic(options: SyntheticOptions): LayoutInput {
  const random = lcg(options.seed ?? 7)
  const nodes: LayoutNodeInput[] = []
  const links: LayoutLinkInput[] = []
  const counts = new Map<string, number>()
  const pick = (limit: number) => Math.floor(random() * limit)
  const ipId = (k: number) => `ip:10.0.${Math.floor(k / 250)}.${k % 250}`
  const accountId = (k: number) => `account:user${k}`
  const bump = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1)
  const shared = options.shared ?? 0

  const events: {
    id: string
    ip: number
    account: number
    evidence: boolean
  }[] = []
  for (let a = 0; a < options.alerts; a += 1)
    for (let e = 0; e < options.evidencePerAlert; e += 1)
      events.push({
        id: `event:A${a}E${e}`,
        ip: shared > 0 ? a % shared : pick(options.ips),
        account: shared > 0 ? a % shared : pick(options.accounts),
        evidence: true,
      })
  for (let e = 0; e < options.contextEvents; e += 1)
    events.push({
      id: `event:C${e}`,
      ip: pick(options.ips),
      account: pick(options.accounts),
      evidence: false,
    })
  for (const event of events) {
    bump(ipId(event.ip))
    bump(accountId(event.account))
  }

  for (let a = 0; a < options.alerts; a += 1) {
    const ip = ipId(shared > 0 ? a % shared : pick(options.ips))
    const account = accountId(shared > 0 ? a % shared : pick(options.accounts))
    const id = `alert:${a}`
    nodes.push({
      id,
      kind: 'alert',
      label: `AUTH-00${(a % 3) + 1} · ${ip.slice(3)}`,
      isEvidence: false,
      events: options.evidencePerAlert,
    })
    links.push({ kind: 'alert-ip', source: id, target: ip })
    links.push({ kind: 'alert-account', source: id, target: account })
    for (let e = 0; e < options.evidencePerAlert; e += 1)
      links.push({
        kind: 'alert-event',
        source: id,
        target: `event:A${a}E${e}`,
      })
  }
  for (let k = 0; k < options.ips; k += 1)
    nodes.push({
      id: ipId(k),
      kind: 'ip',
      label: ipId(k).slice(3),
      isEvidence: false,
      events: counts.get(ipId(k)) ?? 0,
    })
  for (let k = 0; k < options.accounts; k += 1)
    nodes.push({
      id: accountId(k),
      kind: 'account',
      label: `user${k}`,
      isEvidence: false,
      events: counts.get(accountId(k)) ?? 0,
    })
  for (const event of events) {
    nodes.push({
      id: event.id,
      kind: 'event',
      label: event.id.slice(6),
      isEvidence: event.evidence,
      events: 1,
    })
    links.push({ kind: 'event-ip', source: event.id, target: ipId(event.ip) })
    links.push({
      kind: 'event-account',
      source: event.id,
      target: accountId(event.account),
    })
  }
  return { nodes, links }
}

export function dist(
  positions: ReadonlyMap<string, { x: number; y: number }>,
  a: string,
  b: string,
): number {
  const p = positions.get(a)!
  const q = positions.get(b)!
  return Math.hypot(p.x - q.x, p.y - q.y)
}
