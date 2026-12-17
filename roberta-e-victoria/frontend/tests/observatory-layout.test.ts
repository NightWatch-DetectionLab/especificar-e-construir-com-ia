import { describe, expect, it } from 'vitest'
import {
  CLUSTER_GAP,
  computeLayout,
  extendLayout,
  footprintRadius,
  hash01,
  type Layout,
  type LayoutInput,
  type LayoutNodeInput,
} from '@/features/observatory/layout'
import { buildGraph } from '@/features/observatory'
import { applyFilters } from '@/features/observatory/selection'
import { resultFromSample } from './alerts-helpers'
import { manyIps } from './observatory-helpers'
import { dist, inputOf, synthetic } from './observatory-layout-helpers'

/* Camadas: layout puro e determinístico, sem física nem DOM. */

function minimumClearance(input: LayoutInput, layout: Layout): number {
  const nodes = input.nodes
  let worst = Infinity
  for (let a = 0; a < nodes.length; a += 1)
    for (let b = a + 1; b < nodes.length; b += 1) {
      const gap =
        dist(layout.positions, nodes[a]!.id, nodes[b]!.id) -
        footprintRadius(nodes[a]!) -
        footprintRadius(nodes[b]!)
      worst = Math.min(worst, gap)
    }
  return worst
}

function allFinite(layout: Layout): boolean {
  return [...layout.positions.values()].every(
    ({ x, y }) => Number.isFinite(x) && Number.isFinite(y),
  )
}

const node = (
  id: string,
  kind: LayoutNodeInput['kind'],
  extra: Partial<LayoutNodeInput> = {},
): LayoutNodeInput => ({
  id,
  kind,
  label: id.split(':')[1] ?? id,
  isEvidence: false,
  events: 1,
  ...extra,
})

describe('computeLayout · casos pequenos', () => {
  it('sem nós devolve um layout vazio', () => {
    const layout = computeLayout({ nodes: [], links: [] })
    expect(layout.positions.size).toBe(0)
    expect(layout.bounds).toBeNull()
    expect(layout.constellations).toBe(0)
  })

  it('um alerta sozinho fica na origem', () => {
    const layout = computeLayout({
      nodes: [node('alert:1', 'alert', { label: 'AUTH-001 · 10.0.0.1' })],
      links: [],
    })
    expect(layout.positions.get('alert:1')).toEqual({ x: 0, y: 0 })
    expect(layout.constellations).toBe(1)
  })

  it('alerta ao centro, evidências em anel interno e IP e conta na órbita externa', () => {
    const input: LayoutInput = {
      nodes: [
        node('alert:1', 'alert', { label: 'AUTH-001 · 10.0.0.1' }),
        node('ip:10.0.0.1', 'ip'),
        node('account:ana', 'account'),
        ...[1, 2, 3, 4].map((k) =>
          node(`event:E${k}`, 'event', { isEvidence: true }),
        ),
      ],
      links: [
        { kind: 'alert-ip', source: 'alert:1', target: 'ip:10.0.0.1' },
        { kind: 'alert-account', source: 'alert:1', target: 'account:ana' },
        ...[1, 2, 3, 4].flatMap((k) => [
          {
            kind: 'alert-event' as const,
            source: 'alert:1',
            target: `event:E${k}`,
          },
          {
            kind: 'event-ip' as const,
            source: `event:E${k}`,
            target: 'ip:10.0.0.1',
          },
          {
            kind: 'event-account' as const,
            source: `event:E${k}`,
            target: 'account:ana',
          },
        ]),
      ],
    }
    const layout = computeLayout(input)
    const from = (id: string) => dist(layout.positions, 'alert:1', id)
    const innermostEntity = Math.min(from('ip:10.0.0.1'), from('account:ana'))
    for (const k of [1, 2, 3, 4])
      expect(from(`event:E${k}`)).toBeLessThan(innermostEntity)
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
  })

  it('ignora ids repetidos e ligações para nós inexistentes ou em laço', () => {
    const layout = computeLayout({
      nodes: [
        node('ip:a', 'ip'),
        node('ip:a', 'ip'),
        node('account:b', 'account'),
      ],
      links: [
        { kind: 'event-ip', source: 'event:x', target: 'ip:a' },
        { kind: 'event-ip', source: 'ip:a', target: 'ip:a' },
      ],
    })
    expect(layout.positions.size).toBe(2)
    expect(allFinite(layout)).toBe(true)
    expect(layout.constellations).toBe(2)
  })
})

describe('computeLayout · entidades compartilhadas', () => {
  const shared: LayoutInput = {
    nodes: [
      node('alert:1', 'alert', { label: 'AUTH-001 · 10.0.0.1' }),
      node('alert:2', 'alert', { label: 'AUTH-002 · 10.0.0.1' }),
      node('ip:10.0.0.1', 'ip', { events: 8 }),
      node('account:ana', 'account'),
      node('account:bia', 'account'),
      node('event:E1', 'event', { isEvidence: true }),
      node('event:E2', 'event', { isEvidence: true }),
    ],
    links: [
      { kind: 'alert-ip', source: 'alert:1', target: 'ip:10.0.0.1' },
      { kind: 'alert-ip', source: 'alert:2', target: 'ip:10.0.0.1' },
      { kind: 'alert-account', source: 'alert:1', target: 'account:ana' },
      { kind: 'alert-account', source: 'alert:2', target: 'account:bia' },
      { kind: 'alert-event', source: 'alert:1', target: 'event:E1' },
      { kind: 'alert-event', source: 'alert:2', target: 'event:E2' },
    ],
  }

  it('o IP compartilhado é um único nó, posicionado entre os dois alertas', () => {
    const layout = computeLayout(shared)
    expect(layout.positions.size).toBe(shared.nodes.length)
    const ip = 'ip:10.0.0.1'
    const toFirst = dist(layout.positions, ip, 'alert:1')
    const toSecond = dist(layout.positions, ip, 'alert:2')
    const between = dist(layout.positions, 'alert:1', 'alert:2')
    expect(toFirst + toSecond).toBeLessThan(between * 1.02)
    expect(layout.constellations).toBe(1)
    expect(minimumClearance(shared, layout)).toBeGreaterThanOrEqual(0)
  })

  it('um evento citado por dois alertas também é um nó só', () => {
    const input: LayoutInput = {
      nodes: [
        node('alert:1', 'alert'),
        node('alert:2', 'alert'),
        node('event:E1', 'event', { isEvidence: true }),
      ],
      links: [
        { kind: 'alert-event', source: 'alert:1', target: 'event:E1' },
        { kind: 'alert-event', source: 'alert:2', target: 'event:E1' },
      ],
    }
    const layout = computeLayout(input)
    expect(layout.positions.size).toBe(3)
    const total =
      dist(layout.positions, 'event:E1', 'alert:1') +
      dist(layout.positions, 'event:E1', 'alert:2')
    expect(total).toBeLessThan(
      dist(layout.positions, 'alert:1', 'alert:2') * 1.02,
    )
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
  })

  it('o baricentro de quatro alertas que compartilham uma conta não sobrepõe nada', () => {
    const input = synthetic({
      alerts: 6,
      evidencePerAlert: 3,
      contextEvents: 30,
      ips: 12,
      accounts: 2,
      shared: 1,
    })
    const layout = computeLayout(input)
    expect(layout.positions.size).toBe(input.nodes.length)
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
    expect(allFinite(layout)).toBe(true)
  })
})

describe('computeLayout · constelações', () => {
  it('componentes desconectados formam constelações separadas, sem ligá-las', () => {
    const input: LayoutInput = {
      nodes: [
        node('alert:1', 'alert', { label: 'AUTH-001 · 10.0.0.1' }),
        node('ip:10.0.0.1', 'ip'),
        node('alert:2', 'alert', { label: 'AUTH-003 · 10.0.0.9' }),
        node('ip:10.0.0.9', 'ip'),
        node('account:solta', 'account'),
      ],
      links: [
        { kind: 'alert-ip', source: 'alert:1', target: 'ip:10.0.0.1' },
        { kind: 'alert-ip', source: 'alert:2', target: 'ip:10.0.0.9' },
      ],
    }
    const layout = computeLayout(input)
    expect(layout.constellations).toBe(3)
    expect(layout.constellationOf.get('alert:1')).toBe(
      layout.constellationOf.get('ip:10.0.0.1'),
    )
    expect(layout.constellationOf.get('alert:1')).not.toBe(
      layout.constellationOf.get('alert:2'),
    )
    for (const a of ['alert:1', 'ip:10.0.0.1'])
      for (const b of ['alert:2', 'ip:10.0.0.9', 'account:solta']) {
        const nodeA = input.nodes.find((n) => n.id === a)!
        const nodeB = input.nodes.find((n) => n.id === b)!
        expect(dist(layout.positions, a, b)).toBeGreaterThanOrEqual(
          footprintRadius(nodeA) + footprintRadius(nodeB) + CLUSTER_GAP - 0.5,
        )
      }
  })

  it('entidades de contexto sem alerta viram constelações próprias', () => {
    const input = synthetic({
      alerts: 1,
      evidencePerAlert: 2,
      contextEvents: 40,
      ips: 30,
      accounts: 6,
    })
    const layout = computeLayout(input)
    expect(layout.constellations).toBeGreaterThanOrEqual(1)
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
  })

  it('o grafo real de um alerta é compacto e fica centrado na origem', () => {
    const graph = buildGraph(resultFromSample('01'))
    const input = inputOf(graph)
    const layout = computeLayout(input)
    expect(layout.positions.size).toBe(graph.nodes.length)
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
    const { bounds } = layout
    expect(bounds).not.toBeNull()
    expect((bounds!.minX + bounds!.maxX) / 2).toBeCloseTo(0, 0)
    expect((bounds!.minY + bounds!.maxY) / 2).toBeCloseTo(0, 0)
  })
})

describe('computeLayout · determinismo e validade', () => {
  const input = synthetic({
    alerts: 12,
    evidencePerAlert: 6,
    contextEvents: 120,
    ips: 40,
    accounts: 25,
    seed: 11,
  })

  it('a mesma entrada produz exatamente as mesmas posições', () => {
    const first = computeLayout(input)
    const second = computeLayout(structuredClone(input))
    expect([...second.positions]).toEqual([...first.positions])
    expect(second.bounds).toEqual(first.bounds)
  })

  it('não gera NaN nem infinito e não sobrepõe nós', () => {
    const layout = computeLayout(input)
    expect(allFinite(layout)).toBe(true)
    expect(layout.positions.size).toBe(input.nodes.length)
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
  })

  it('o grafo real com muitas contas e IPs mantém a separação mínima', () => {
    const graph = buildGraph(manyIps(400, ['E0', 'E399', 'E200']))
    const graphInput = inputOf(graph)
    const layout = computeLayout(graphInput)
    expect(minimumClearance(graphInput, layout)).toBeGreaterThanOrEqual(0)
    expect(allFinite(layout)).toBe(true)
  })
})

describe('computeLayout · teto de entidades', () => {
  const ceiling = synthetic({
    alerts: 40,
    evidencePerAlert: 3,
    contextEvents: 380,
    ips: 150,
    accounts: 150,
    seed: 3,
  })

  it('500 eventos, 150 IPs, 150 contas e muitos alertas em tempo limitado', () => {
    const events = ceiling.nodes.filter((n) => n.kind === 'event').length
    expect(events).toBe(500)
    computeLayout(ceiling) // aquece o JIT
    const started = performance.now()
    const layout = computeLayout(ceiling)
    const elapsed = performance.now() - started
    expect(layout.positions.size).toBe(ceiling.nodes.length)
    expect(elapsed).toBeLessThan(200)
    expect(allFinite(layout)).toBe(true)
  })

  it('no teto, nenhum par de nós fica mais próximo que a soma das pegadas', () => {
    const layout = computeLayout(ceiling)
    expect(minimumClearance(ceiling, layout)).toBeGreaterThanOrEqual(0)
  })

  it('no teto, nenhum nó é duplicado e o mundo continua enquadrável', () => {
    const layout = computeLayout(ceiling)
    const ids = new Set(ceiling.nodes.map((n) => n.id))
    expect(layout.positions.size).toBe(ids.size)
    const { bounds } = layout
    expect(bounds!.maxX - bounds!.minX).toBeLessThan(6000)
    expect(bounds!.maxY - bounds!.minY).toBeLessThan(6000)
  })

  it('muitos alertas isolados e muitos componentes pequenos também cabem', () => {
    const many = synthetic({
      alerts: 150,
      evidencePerAlert: 1,
      contextEvents: 300,
      ips: 150,
      accounts: 150,
      seed: 5,
    })
    const started = performance.now()
    const layout = computeLayout(many)
    expect(performance.now() - started).toBeLessThan(600)
    expect(minimumClearance(many, layout)).toBeGreaterThanOrEqual(0)
  })
})

function farthest(layout: Layout): number {
  let worst = 0
  for (const { x, y } of layout.positions.values())
    worst = Math.max(worst, Math.hypot(x, y))
  return worst
}

describe('computeLayout · distribuição orgânica', () => {
  const lone = (id: string): LayoutInput => ({
    nodes: [
      node(`alert:${id}`, 'alert', { label: `AUTH-001 · 10.0.0.${id}` }),
      ...[1, 2, 3, 4].map((k) =>
        node(`event:${id}-${k}`, 'event', { isEvidence: true }),
      ),
    ],
    links: [1, 2, 3, 4].map((k) => ({
      kind: 'alert-event' as const,
      source: `alert:${id}`,
      target: `event:${id}-${k}`,
    })),
  })
  const angleOf = (layout: Layout, id: string, k: number) => {
    const center = layout.positions.get(`alert:${id}`)!
    const at = layout.positions.get(`event:${id}-${k}`)!
    return Math.atan2(at.y - center.y, at.x - center.x)
  }

  it('o anel de evidências gira por constelação (não nasce sempre no mesmo ângulo)', () => {
    const starts = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) =>
      angleOf(computeLayout(lone(id)), id, 1),
    )
    const distinct = new Set(starts.map((angle) => angle.toFixed(2)))
    expect(distinct.size).toBeGreaterThanOrEqual(4)
  })

  it('a variação vem do hash do id: estável entre execuções e independente da ordem de entrada', () => {
    const input = synthetic({
      alerts: 5,
      evidencePerAlert: 4,
      contextEvents: 30,
      ips: 8,
      accounts: 6,
      seed: 21,
    })
    const first = computeLayout(input)
    const again = computeLayout(structuredClone(input))
    expect([...again.positions]).toEqual([...first.positions])
    expect(hash01('alert:1')).toBe(hash01('alert:1'))
    expect(hash01('alert:1')).not.toBe(hash01('alert:2'))
    for (const id of ['alert:1', 'ip:10.0.0.1', 'event:x']) {
      expect(hash01(id)).toBeGreaterThanOrEqual(0)
      expect(hash01(id)).toBeLessThan(1)
    }
  })

  it('as constelações não formam anéis concêntricos regulares', () => {
    const crowd: LayoutInput = {
      nodes: Array.from({ length: 36 }, (_, k) =>
        node(`alert:${k}`, 'alert', { label: `AUTH-001 · 10.0.0.${k}` }),
      ),
      links: [],
    }
    const layout = computeLayout(crowd)
    // Em anéis, as distâncias à origem se agrupariam em poucos valores discretos;
    // na espiral áurea elas crescem de forma contínua e os ângulos se espalham.
    const radii = [...layout.positions.values()]
      .map(({ x, y }) => Math.hypot(x, y))
      .sort((a, b) => a - b)
    const distinct = new Set(radii.map((r) => Math.round(r / 4)))
    expect(distinct.size).toBeGreaterThanOrEqual(20)
    const octants = new Set(
      [...layout.positions.values()].map(({ x, y }) =>
        Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 8),
      ),
    )
    expect(octants.size).toBe(8)
    expect(minimumClearance(crowd, layout)).toBeGreaterThanOrEqual(0)
  })

  it('o mundo não cresce além de ~15% das medições da versão anterior', () => {
    // Raio máximo (maior distância à origem) medido antes da distribuição orgânica.
    const cases: [string, LayoutInput, number][] = [
      [
        'teto',
        synthetic({
          alerts: 40,
          evidencePerAlert: 3,
          contextEvents: 380,
          ips: 150,
          accounts: 150,
          seed: 3,
        }),
        1863.7,
      ],
      [
        'médio',
        synthetic({
          alerts: 12,
          evidencePerAlert: 6,
          contextEvents: 120,
          ips: 40,
          accounts: 25,
          seed: 11,
        }),
        1013.6,
      ],
      [
        'compartilhado',
        synthetic({
          alerts: 6,
          evidencePerAlert: 3,
          contextEvents: 30,
          ips: 12,
          accounts: 2,
          shared: 1,
        }),
        838.5,
      ],
      ['amostra 04', inputOf(buildGraph(resultFromSample('04'))), 448],
    ]
    for (const [name, input, before] of cases)
      expect(farthest(computeLayout(input)), name).toBeLessThanOrEqual(
        before * 1.15,
      )
  })

  it('clusterOf agrupa cada alerta com o que está na sua órbita; compartilhados são grupos próprios', () => {
    const input: LayoutInput = {
      nodes: [
        node('alert:1', 'alert', { label: 'AUTH-001 · 10.0.0.1' }),
        node('alert:2', 'alert', { label: 'AUTH-002 · 10.0.0.1' }),
        node('ip:10.0.0.1', 'ip', { events: 8 }),
        node('account:ana', 'account'),
        node('account:bia', 'account'),
        node('event:E1', 'event', { isEvidence: true }),
        node('event:E2', 'event', { isEvidence: true }),
      ],
      links: [
        { kind: 'alert-ip', source: 'alert:1', target: 'ip:10.0.0.1' },
        { kind: 'alert-ip', source: 'alert:2', target: 'ip:10.0.0.1' },
        { kind: 'alert-account', source: 'alert:1', target: 'account:ana' },
        { kind: 'alert-account', source: 'alert:2', target: 'account:bia' },
        { kind: 'alert-event', source: 'alert:1', target: 'event:E1' },
        { kind: 'alert-event', source: 'alert:2', target: 'event:E2' },
      ],
    }
    const { clusterOf, constellationOf } = computeLayout(input)
    expect(clusterOf.size).toBe(input.nodes.length)
    // Mesma constelação (componente), agrupamentos diferentes.
    expect(new Set(constellationOf.values()).size).toBe(1)
    expect(clusterOf.get('alert:1')).toBe(clusterOf.get('event:E1'))
    expect(clusterOf.get('alert:1')).toBe(clusterOf.get('account:ana'))
    expect(clusterOf.get('alert:2')).toBe(clusterOf.get('event:E2'))
    expect(clusterOf.get('alert:1')).not.toBe(clusterOf.get('alert:2'))
    // O IP compartilhado é um nó único e abre o seu próprio agrupamento:
    // as relações dos alertas com ele são as "linhas longas".
    expect(clusterOf.get('ip:10.0.0.1')).not.toBe(clusterOf.get('alert:1'))
    expect(clusterOf.get('ip:10.0.0.1')).not.toBe(clusterOf.get('alert:2'))
  })
})

describe('extendLayout · estabilidade', () => {
  const full = synthetic({
    alerts: 4,
    evidencePerAlert: 3,
    contextEvents: 40,
    ips: 15,
    accounts: 8,
  })

  it('um subconjunto dos nós (filtro) preserva as posições e a geração', () => {
    const first = extendLayout(null, 1, full)
    const onlyAlerts: LayoutInput = {
      nodes: full.nodes.filter((n) => n.kind === 'alert'),
      links: [],
    }
    const second = extendLayout(first, 1, onlyAlerts)
    expect(second.generation).toBe(first.generation)
    for (const n of onlyAlerts.nodes)
      expect(second.positions.get(n.id)).toBe(first.positions.get(n.id))
    const third = extendLayout(second, 1, full)
    expect(third.generation).toBe(first.generation)
    expect(third.positions).toBe(first.positions)
  })

  it('filtrar a partir do grafo completo e voltar nunca move nós visíveis', () => {
    const graph = buildGraph(resultFromSample('04'))
    const input = inputOf(graph)
    const first = extendLayout(null, 1, input)
    const filtered = inputOf(
      applyFilters(graph, { kinds: ['alert', 'ip'], evidenceOnly: true }),
    )
    const second = extendLayout(first, 1, filtered)
    expect(second.generation).toBe(first.generation)
    for (const n of filtered.nodes)
      expect(second.positions.get(n.id)).toEqual(first.positions.get(n.id))
  })

  it('um nó inédito recalcula sobre o universo inteiro e sobe a geração', () => {
    const first = extendLayout(null, 1, {
      nodes: full.nodes.filter((n) => n.kind === 'alert'),
      links: [],
    })
    const second = extendLayout(first, 1, full)
    expect(second.generation).toBe(first.generation + 1)
    expect(second.positions.size).toBe(full.nodes.length)
  })

  it('outra chave de conjunto de dados recomeça do zero', () => {
    const first = extendLayout(null, 1, full)
    const other = extendLayout(first, 2, full)
    expect(other.datasetKey).toBe(2)
    expect(other.generation).toBe(1)
    expect([...other.positions]).toEqual([...first.positions])
  })
})

/* Escala: lotes de ~10 mil eventos viram milhares de nós numa única constelação.
   Os geradores abaixo são SINTÉTICOS (`synthetic`), nada vem de arquivos externos.
   Os testes comparam razões entre tamanhos e usam limites largos, nunca o tempo
   absoluto de uma máquina. */
describe('computeLayout · escala', () => {
  /** Alertas que compartilham IPs e contas formam uma constelação gigante. */
  const giant = (factor: number) =>
    synthetic({
      alerts: 150 * factor,
      evidencePerAlert: 2,
      contextEvents: 150 * factor,
      ips: 40 * factor,
      accounts: 40 * factor,
      seed: 31,
    })

  it('3.000 nós numa constelação só terminam em tempo limitado', () => {
    const input = giant(4) // ~2.700 nós, ~600 alertas
    expect(input.nodes.length).toBeGreaterThanOrEqual(2700)
    const started = performance.now()
    const layout = computeLayout(input)
    expect(performance.now() - started).toBeLessThan(3000)
    expect(layout.positions.size).toBe(input.nodes.length)
    expect(layout.constellations).toBeLessThan(input.nodes.length / 10)
    expect(allFinite(layout)).toBe(true)
  })

  it('cerca de 11 mil nós não congelam a página (a busca linear antiga levava mais de um minuto)', () => {
    // Limite absoluto e folgado, em vez de razão entre tempos: razões de
    // relógio oscilam sob carga. A versão linear antiga passava de 60 s aqui.
    const started = performance.now()
    const layout = computeLayout(giant(16)) // ~10.900 nós
    expect(performance.now() - started).toBeLessThan(15000)
    expect(allFinite(layout)).toBe(true)
  }, 60000)

  it('com milhares de nós a separação mínima e a unicidade continuam valendo', () => {
    const input = giant(4)
    const layout = computeLayout(input)
    expect(new Set(input.nodes.map((n) => n.id)).size).toBe(
      layout.positions.size,
    )
    expect(minimumClearance(input, layout)).toBeGreaterThanOrEqual(0)
  })

  it('milhares de componentes pequenos também cabem em tempo limitado (empacotamento global)', () => {
    const many = synthetic({
      alerts: 100,
      evidencePerAlert: 6,
      contextEvents: 200,
      ips: 2000,
      accounts: 2000,
      seed: 18,
    })
    expect(many.nodes.length).toBeGreaterThanOrEqual(4900)
    const started = performance.now()
    const layout = computeLayout(many)
    expect(performance.now() - started).toBeLessThan(5000)
    expect(layout.constellations).toBeGreaterThan(2000)
    expect(allFinite(layout)).toBe(true)
  })
})

/* As posições não mudaram com a otimização da busca de espaço livre: os
   resumos abaixo foram calculados com a busca linear original (a versão de
   referência) e o layout atual precisa reproduzi-los exatamente. Mudança
   intencional no layout atualiza estes valores junto com `layout.ts`. */
describe('computeLayout · equivalência com a busca linear de referência', () => {
  function digest(layout: Layout): string {
    let hash = 0x811c9dc5
    const feed = (text: string) => {
      for (let k = 0; k < text.length; k += 1) {
        hash ^= text.charCodeAt(k)
        hash = Math.imul(hash, 0x01000193) >>> 0
      }
    }
    for (const [id, p] of layout.positions) feed(`${id}:${p.x},${p.y};`)
    for (const [id, cluster] of layout.clusterOf) feed(`${id}>${cluster};`)
    return (hash >>> 0).toString(16).padStart(8, '0')
  }

  const cases: [string, () => LayoutInput, string][] = [
    [
      'teto de entidades',
      () =>
        synthetic({
          alerts: 40,
          evidencePerAlert: 3,
          contextEvents: 380,
          ips: 150,
          accounts: 150,
          seed: 3,
        }),
      '848e25ec',
    ],
    [
      'constelação gigante',
      () =>
        synthetic({
          alerts: 300,
          evidencePerAlert: 2,
          contextEvents: 300,
          ips: 80,
          accounts: 80,
          seed: 31,
        }),
      '832bd78a',
    ],
    [
      'milhares de constelações pequenas',
      () =>
        synthetic({
          alerts: 100,
          evidencePerAlert: 6,
          contextEvents: 200,
          ips: 2000,
          accounts: 2000,
          seed: 18,
        }),
      'baad70ea',
    ],
    [
      'nós compartilhados',
      () =>
        synthetic({
          alerts: 300,
          evidencePerAlert: 4,
          contextEvents: 0,
          ips: 80,
          accounts: 80,
          shared: 25,
          seed: 14,
        }),
      '4c58a9f1',
    ],
    [
      'amostra oficial 04',
      () => inputOf(buildGraph(resultFromSample('04'))),
      'be9f3107',
    ],
  ]

  for (const [name, input, expected] of cases)
    it(`${name}: posições e agrupamentos idênticos aos da referência`, () => {
      expect(digest(computeLayout(input()))).toBe(expected)
    }, 30000)
})
