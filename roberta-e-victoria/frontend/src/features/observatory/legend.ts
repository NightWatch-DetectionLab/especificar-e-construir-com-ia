import type { EdgeKind, NodeKind, ObservatoryGraph } from './types'

/* Legenda como dados: forma e textura distinguem tipos sem depender de cor. */

export interface LegendEntry {
  readonly kind: NodeKind
  readonly label: string
  readonly shape: 'circle' | 'square' | 'diamond' | 'triangle'
  readonly texture: 'solid' | 'dots' | 'stripes' | 'ring'
  readonly description: string
}

export const LEGEND: readonly LegendEntry[] = [
  {
    kind: 'alert',
    label: 'Alerta',
    shape: 'diamond',
    texture: 'solid',
    description: 'Alerta gerado pela API para uma regra de detecção.',
  },
  {
    kind: 'ip',
    label: 'Endereço IP',
    shape: 'circle',
    texture: 'ring',
    description: 'Origem (source_ip) presente nos eventos ou alertas.',
  },
  {
    kind: 'account',
    label: 'Conta',
    shape: 'square',
    texture: 'dots',
    description: 'Nome de usuário presente nos eventos ou alertas.',
  },
  {
    kind: 'event',
    label: 'Evento',
    shape: 'triangle',
    texture: 'stripes',
    description: 'Evento de autenticação do lote enviado.',
  },
]

export const EDGE_LEGEND: Readonly<
  Record<EdgeKind, { label: string; dash: 'solid' | 'dashed' | 'dotted' }>
> = {
  'alert-event': { label: 'Alerta cita evento como evidência', dash: 'solid' },
  'alert-ip': { label: 'Alerta aponta para o IP de origem', dash: 'dashed' },
  'alert-account': { label: 'Alerta aponta para a conta', dash: 'dashed' },
  'event-ip': { label: 'Evento originado do IP', dash: 'dotted' },
  'event-account': { label: 'Evento tentou a conta', dash: 'dotted' },
}

export const DISCLAIMER =
  'O Observatório investiga relações entre alertas, eventos, IPs e contas. Ele não confirma invasões: cada alerta indica um possível comportamento suspeito a ser investigado.'

const EMPTY_TEXT = {
  'no-result':
    'Nenhuma análise concluída: execute uma análise para explorar relações.',
  'execution-failed':
    'A última execução falhou ou foi rejeitada: não há relações para exibir.',
  'empty-batch': 'O lote enviado não tem eventos: não há relações para exibir.',
  'no-alerts':
    'A análise não gerou alertas: ausência de alertas é um resultado válido e não há relações a investigar.',
} as const

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

/** Descrição textual alternativa do grafo para leitores de tela. */
export function describeGraph(graph: ObservatoryGraph): string {
  if (graph.empty !== null) return `${EMPTY_TEXT[graph.empty]} ${DISCLAIMER}`
  const of = (k: NodeKind) => graph.nodes.filter((n) => n.kind === k)
  const alerts = of('alert')
  const parts = [
    `Grafo de relações com ${plural(alerts.length, 'alerta', 'alertas')}, ${plural(of('ip').length, 'IP', 'IPs')}, ${plural(of('account').length, 'conta', 'contas')} e ${plural(of('event').length, 'evento', 'eventos')}.`,
  ]
  for (const alert of alerts) {
    const neighbors = graph.edges.filter((e) => e.source === alert.id)
    const target = (k: EdgeKind) =>
      neighbors
        .filter((e) => e.kind === k)
        .map((e) => e.target.slice(e.target.indexOf(':') + 1))
    const ips = target('alert-ip')
    const accounts = target('alert-account')
    let text = `Alerta ${alert.ruleId ?? ''} do IP ${ips.join(', ')}`
    text +=
      accounts.length > 0
        ? ` e da conta ${accounts.join(', ')}`
        : ' sem conta associada'
    text += `, com ${plural(alert.evidenceCount, 'evidência', 'evidências')}`
    text += `: ${alert.failures} ${alert.failures === 1 ? 'falha' : 'falhas'} e ${alert.successes} ${alert.successes === 1 ? 'sucesso' : 'sucessos'}.`
    if (alert.missingEvidenceIds.length > 0)
      text += ` ${plural(alert.missingEvidenceIds.length, 'evidência ausente', 'evidências ausentes')} do lote.`
    parts.push(text)
  }
  if (graph.truncated)
    parts.push(
      `Exibindo ${graph.truncated.shownEventNodes} de ${graph.truncated.totalEvents} eventos; os demais estão agregados nas contagens de IPs e contas.`,
    )
  parts.push(DISCLAIMER)
  return parts.join(' ')
}
