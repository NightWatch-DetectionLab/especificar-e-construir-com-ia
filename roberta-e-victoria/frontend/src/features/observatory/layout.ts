import type { EdgeKind, NodeKind } from './types'

/*
  Layout determinístico do Observatório ("carta celeste"). Função pura, sem DOM,
  sem Math.random e sem física: a mesma entrada produz sempre as mesmas posições,
  calculadas ANTES de pintar e entregues à biblioteca como posições fixas.

  Composição
  - Cada componente conectado do grafo é uma constelação. Constelações sem nenhum
    alerta (IPs e contas que só aparecem em eventos de contexto) viram pequenas
    estrelas independentes; nada é ligado à força nem inventado.
  - Em cada constelação o alerta fica no centro; os eventos de evidência formam um
    anel interno (com folga para o rótulo do alerta); o IP e a conta do alerta, e
    os IPs e contas dos eventos de evidência, ficam numa órbita mais externa. Os
    eventos de contexto de uma entidade formam um leque de satélites ao redor dela.
  - Entidades (e eventos) ligadas diretamente a mais de um alerta são UM único nó,
    posicionado entre os alertas que o referenciam (nunca duplicado).
  - Cada subárvore ocupa um círculo envolvente; círculos irmãos são dispostos em
    anéis sem se tocar. As constelações são empacotadas por tamanho numa espiral
    áurea (phyllotaxis, ângulo de ouro), com folga entre os grupos; os grupos de
    alertas de uma mesma constelação usam a busca em anéis, mais compacta, para
    manter próximos os alertas que compartilham entidades.
  - Distribuição orgânica, sempre determinística (nada de `Math.random`): cada
    anel gira por um ângulo derivado do hash do id do pai; cada membro ganha uma
    pequena variação angular (só até onde a folga do anel permite) e radial
    (só para fora, o que nunca aproxima dois vizinhos). A separação mínima entre
    pegadas e os nós compartilhados (um nó único entre os alertas) não mudam.

  Custo: O(n log n) (ordenações) mais a busca de espaço livre do empacotamento,
  acelerada por uma grade espacial e por atalhos que só pulam o que já se sabe
  cheio (ver `placeCircles`); lotes de 10 mil eventos (~11 mil nós) levam cerca de 0,6 s.
*/

export interface LayoutNodeInput {
  readonly id: string
  readonly kind: NodeKind
  readonly label: string
  readonly isEvidence: boolean
  readonly events: number
}

export interface LayoutLinkInput {
  readonly kind: EdgeKind
  readonly source: string
  readonly target: string
}

export interface LayoutInput {
  readonly nodes: readonly LayoutNodeInput[]
  readonly links: readonly LayoutLinkInput[]
}

export interface LayoutPoint {
  readonly x: number
  readonly y: number
}

export interface LayoutBounds {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

export interface Layout {
  /** Posição final de cada nó (coordenadas do mundo, centradas na origem). */
  readonly positions: ReadonlyMap<string, LayoutPoint>
  /** Caixa que envolve os nós e suas pegadas; `null` sem nós. */
  readonly bounds: LayoutBounds | null
  /** Índice da constelação (componente conectado) de cada nó. */
  readonly constellationOf: ReadonlyMap<string, number>
  readonly constellations: number
  /**
   * Agrupamento de cada nó dentro da carta: o alerta (ou entidade compartilhada,
   * ou estrela de contexto) que o abriga e o que está na sua órbita. Uma relação
   * entre agrupamentos diferentes é uma "linha longa" entre constelações visuais.
   * O valor é só um identificador (compare por igualdade).
   */
  readonly clusterOf: ReadonlyMap<string, number>
}

/** Folga mínima entre as pegadas de dois nós vizinhos. */
export const NODE_GAP = 8
/** Folga entre constelações e entre grupos de alertas de uma constelação. */
export const CLUSTER_GAP = 28

const TAU = Math.PI * 2
const GOLDEN_ANGLE = 2.399963229728653

/** Hash FNV-1a de 32 bits do texto, em [0, 1): variação estável por id. */
export function hash01(text: string, salt = 0): number {
  let h = (0x811c9dc5 ^ Math.imul(salt, 0x9e3779b1)) >>> 0
  for (let k = 0; k < text.length; k += 1) {
    h ^= text.charCodeAt(k)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  // Mistura final para espalhar os bits baixos.
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d) >>> 0
  h ^= h >>> 12
  return (h >>> 0) / 2 ** 32
}

/** Variação radial máxima de um membro de anel, em fração do maior raio do anel. */
const RING_RADIAL_JITTER = 0.18
/** Fração da folga angular do anel usada na variação angular dos membros. */
const RING_ANGULAR_JITTER = 0.7
/** Profundidade máxima de um agrupamento: o resto vira outra estrela. */
const MAX_DEPTH = 3
/** Quanto os agrupamentos podem se afastar para abrigar nós compartilhados. */
const BRIDGE_SCALE_MAX = 1.8
const BRIDGE_SEARCH_RINGS = 24
const LABEL_CHAR_PX = 6.6
const LABEL_MAX_CHARS = 26
/** Zoom típico do enquadramento, para estimar o tamanho do rótulo do alerta. */
const REFERENCE_ZOOM = 0.9
/** Zoom a partir do qual todos os nós ganham rótulo (ver canvas-draw). */
const LABEL_ZOOM = 2.4
const LABEL_DROP_PX = 17

function labelWidthPx(label: string): number {
  return Math.min(label.length, LABEL_MAX_CHARS) * LABEL_CHAR_PX
}

/**
 * Raio ocupado por um nó (corpo, contorno e anel de seleção), em unidades do
 * mundo. Estimativa estável e independente do desenho; dois nós nunca ficam
 * mais próximos do que a soma das pegadas.
 */
export function footprintRadius(
  node: Pick<LayoutNodeInput, 'kind' | 'events' | 'isEvidence'>,
): number {
  switch (node.kind) {
    case 'alert':
      return 14
    case 'ip':
    case 'account':
      return (
        (node.kind === 'ip' ? 7 : 6.5) +
        Math.min(4, Math.log2(node.events + 1) * 0.6) +
        4
      )
    case 'event':
      // A estrela de evidência avança além do corpo do nó.
      return node.isEvidence ? 13 : 8
  }
}

/** Pegada de enquadramento: a pegada de colisão com uma margem para rótulos. */
export const FIT_MARGIN = 6

export function fitRadius(
  node: Pick<LayoutNodeInput, 'kind' | 'events' | 'isEvidence'>,
): number {
  return footprintRadius(node) + FIT_MARGIN
}

/** Raio reservado no empacotamento: pegada ou meio rótulo no zoom dos rótulos. */
function slotRadius(node: LayoutNodeInput): number {
  const footprint = footprintRadius(node)
  if (node.kind === 'alert') return footprint
  return Math.max(footprint, labelWidthPx(node.label) / 2 / LABEL_ZOOM)
}

/** Distância livre ao redor do alerta para o rótulo, que fica abaixo do nó. */
function alertClearance(node: LayoutNodeInput): number {
  const half = labelWidthPx(node.label) / 2 / REFERENCE_ZOOM
  const drop = footprintRadius(node) + LABEL_DROP_PX / REFERENCE_ZOOM
  return Math.hypot(half, drop) + NODE_GAP
}

/* ---------------------------------------------------------------- anéis */

function ringRadius(count: number, slot: number, base: number): number {
  return count <= 1
    ? base
    : Math.max(base, slot / (2 * Math.sin(Math.PI / count)))
}

interface RingPack {
  readonly x: number[]
  readonly y: number[]
  /** Distância do centro à borda externa do último anel. */
  readonly outer: number
}

/**
 * Dispõe discos de raios `radii` em anéis ao redor da origem, a partir da
 * distância livre `inner`. Os maiores vêm primeiro (empate: ordem de entrada).
 * Cada anel trata todos os seus membros como discos do maior raio do anel, o que
 * garante, por corda, que nenhum par se toque.
 *
 * Variação orgânica determinística: `spin` (em [0, 1)) gira os anéis e `seeds`
 * (um valor em [0, 1) por disco, vindo do hash do id) desloca cada membro:
 * - angularmente, só até a folga do anel (a corda entre vizinhos nunca cai abaixo
 *   do necessário);
 * - radialmente, só para fora do raio do anel. Como `dist(a, b) >= 2·√(ρa·ρb)·
 *   sin(Δ/2)` com `ρ >= ρ_anel`, afastar para fora nunca aproxima dois vizinhos
 *   do mesmo anel; o anel seguinte começa depois da maior variação aplicada.
 */
function packRings(
  radii: readonly number[],
  inner: number,
  seeds: readonly number[],
  spin: number,
): RingPack {
  const count = radii.length
  const x = new Array<number>(count).fill(0)
  const y = new Array<number>(count).fill(0)
  const order = radii
    .map((_, position) => position)
    .sort((a, b) => radii[b]! - radii[a]! || a - b)
  let cursor = 0
  let ring = 0
  let clearance = inner
  let outer = 0
  while (cursor < count) {
    const largest = radii[order[cursor]!]!
    const slot = 2 * largest + NODE_GAP
    const base = clearance + largest
    const limit = base + slot
    let members = 1
    while (
      cursor + members < count &&
      ringRadius(members + 1, slot, base) <= limit
    )
      members += 1
    const rho = ringRadius(members, slot, base)
    const phase =
      -Math.PI / 2 +
      (ring % 2 === 1 && members > 1 ? Math.PI / members : 0) +
      (spin + ring * 0.37) * TAU
    // Folga angular de cada vizinho: quanto a corda excede a necessária.
    const halfStep = Math.PI / members
    const slack =
      members > 1
        ? Math.max(0, halfStep - Math.asin(Math.min(1, slot / (2 * rho))))
        : 0
    const swing = slack * RING_ANGULAR_JITTER
    let reach = 0
    for (let k = 0; k < members; k += 1) {
      const position = order[cursor + k]!
      const seed = seeds[position] ?? 0
      const turn = hash01('t', Math.floor(seed * 4294967296))
      const bump = hash01('r', Math.floor(seed * 4294967296))
      const out = bump * RING_RADIAL_JITTER * largest
      const angle = phase + (TAU * k) / members + swing * (2 * turn - 1)
      x[position] = (rho + out) * Math.cos(angle)
      y[position] = (rho + out) * Math.sin(angle)
      reach = Math.max(reach, out)
    }
    clearance = rho + reach + largest + NODE_GAP
    outer = rho + reach + largest
    cursor += members
    ring += 1
  }
  return { x, y, outer }
}

/* ---------------------------------------------------------- empacotamento */

const GRID_CELL = 128
/** Espaçamento do reticulado de candidatos (unidades do mundo): `ρ = passo·√t`. */
const SPIRAL_STEP = 5
/** Quantos candidatos antes do último achado a próxima peça da mesma faixa revê. */
const SPIRAL_LOOKBACK = 32
/** Candidatos por bloco no cache de "bloco sem espaço" da espiral. */
const SPIRAL_BLOCK = 32
/** Recusas numa faixa antes de calcular os arcos que a descrevem. */
const SPIRAL_ARCS_AFTER = 16
/** Largura radial das faixas da espiral cuja cobertura total é provada de uma vez. */
const SPIRAL_SWEEP = 12
/** Distância entre anéis da busca `rings` e largura das casas do índice de distâncias. */
const RING_STEP = 12
/** Margens de segurança: os atalhos só descartam o que a verificação exata também recusaria. */
const SKIP_SLACK = 1e-6
const ARC_MARGIN = 1e-6
const ARC_MIN = 1e-4

/**
 * Posiciona discos sem sobreposição, do primeiro (na origem) para fora.
 * - `spiral`: os candidatos seguem uma espiral áurea (phyllotaxis: `ρ = passo·√t`,
 *   `θ = t·137,5°`), do centro para fora, e cada disco ocupa o primeiro candidato
 *   livre. Sem anéis concêntricos visíveis, e ainda compacto.
 * - `rings`: busca em anéis crescentes (mais compacta; vizinhos próximos).
 * Cada faixa de tamanho (ou anel) guarda onde a última peça entrou, para que as
 * próximas não revisitem posições ocupadas. Grade espacial para consultas.
 *
 * Desempenho (o resultado é idêntico ao da busca linear, só sem revisitar o que
 * já se sabe cheio). Um espaço ocupado nunca volta a ficar livre, então:
 * - `spiral`: cada bloco de candidatos guarda um limite superior do raio que ainda
 *   cabe em algum deles (a folga máxima, calculada na última varredura completa);
 *   um disco maior que o limite pula o bloco inteiro.
 * - `rings`: um anel cujo arco inteiro já está coberto pelos discos colocados, para
 *   um raio `r`, está cheio para todo raio maior ou igual a `r` (a cobertura só
 *   cresce com o raio e com os discos colocados); a busca o pula sem testar os
 *   seus pontos. A cobertura é provada por arcos angulares encolhidos por uma
 *   margem, então um anel só é descartado se a verificação exata o recusaria.
 */
/** Arcos (em radianos, em [0, 2π]) disjuntos e ordenados. */
interface BlockedArcs {
  readonly starts: number[]
  readonly ends: number[]
}

function placeCircles(
  radii: readonly number[],
  gap: number,
  strategy: 'spiral' | 'rings' = 'spiral',
): LayoutPoint[] {
  const count = radii.length
  const centers: { x: number; y: number }[] = []
  if (count === 0) return centers
  centers.push({ x: 0, y: 0 })

  /* Menor raio entre os discos que ainda faltam colocar. */
  const laterMin = new Float64Array(count + 1)
  laterMin[count] = Infinity
  for (let at = count - 1; at >= 0; at -= 1)
    laterMin[at] = Math.min(laterMin[at + 1]!, radii[at]!)

  const grid = new Map<number, number[]>()
  const stamp = new Int32Array(count)
  let query = 0
  const cellKey = (cx: number, cy: number) => cx * 100003 + cy

  /* Índice por distância à origem, só para a cobertura dos anéis. */
  const shells: (number[] | undefined)[] = []
  const centerDistance: number[] = []
  const centerAngle: number[] = []
  let reachMax = 0

  const insert = (index: number) => {
    const { x, y } = centers[index]!
    const reach = radii[index]! + gap
    for (
      let cx = Math.floor((x - reach) / GRID_CELL);
      cx <= Math.floor((x + reach) / GRID_CELL);
      cx += 1
    )
      for (
        let cy = Math.floor((y - reach) / GRID_CELL);
        cy <= Math.floor((y + reach) / GRID_CELL);
        cy += 1
      ) {
        const key = cellKey(cx, cy)
        const bucket = grid.get(key)
        if (bucket) bucket.push(index)
        else grid.set(key, [index])
      }
    {
      const distance = Math.hypot(x, y)
      centerDistance[index] = distance
      centerAngle[index] = Math.atan2(y, x)
      reachMax = Math.max(reachMax, reach)
      const shell = Math.floor(distance / RING_STEP)
      const members = shells[shell]
      if (members) members.push(index)
      else shells[shell] = [index]
    }
  }

  /**
   * `fits` que, ao recusar, guarda em `room` a folga do primeiro disco que
   * bloqueou: um limite superior do raio que ainda caberia naquele ponto.
   */
  let room = 0
  const fits = (x: number, y: number, radius: number, placed: number) => {
    query += 1
    for (
      let cx = Math.floor((x - radius) / GRID_CELL);
      cx <= Math.floor((x + radius) / GRID_CELL);
      cx += 1
    )
      for (
        let cy = Math.floor((y - radius) / GRID_CELL);
        cy <= Math.floor((y + radius) / GRID_CELL);
        cy += 1
      ) {
        const bucket = grid.get(cellKey(cx, cy))
        if (!bucket) continue
        for (const other of bucket) {
          if (other >= placed || stamp[other] === query) continue
          stamp[other] = query
          const c = centers[other]!
          const dx = c.x - x
          const dy = c.y - y
          const limit = radius + radii[other]! + gap - 1e-9
          // Quadrados primeiro; só o que fica a ~1e-9 do limite usa `hypot`.
          const squared = dx * dx + dy * dy
          const edge = limit * limit
          if (squared > edge * (1 + 1e-9)) continue
          const distance = Math.hypot(dx, dy)
          if (distance < limit) {
            room = distance - radii[other]! - gap + 1e-9
            return false
          }
        }
      }
    return true
  }

  /**
   * Arcos do anel de raio `rho` onde um disco de raio `test` certamente não cabe
   * (dentro do alcance de algum disco colocado), unidos e em ordem; `null` se
   * eles cobrem o anel inteiro. Só afirma o que prova: os arcos são encolhidos por
   * `ARC_MARGIN`, então um ponto dentro deles também falha na verificação exata.
   */
  const ringArcs = (rho: number, test: number): BlockedArcs | null => {
    const spread = test + reachMax
    const from = Math.max(0, Math.floor((rho - spread) / RING_STEP))
    const to = Math.floor((rho + spread) / RING_STEP)
    const starts: number[] = []
    const ends: number[] = []
    for (let shell = from; shell <= to; shell += 1) {
      const members = shells[shell]
      if (!members) continue
      for (const other of members) {
        const reach = test + radii[other]! + gap - 1e-9
        if (reach <= 0) continue
        const distance = centerDistance[other]!
        if (Math.abs(distance - rho) >= reach) continue
        if (distance < 1e-9) {
          if (rho < reach) return null
          continue
        }
        const cosine =
          (rho * rho + distance * distance - reach * reach) /
          (2 * rho * distance)
        if (cosine < -1 - 1e-9) return null
        const half = Math.acos(Math.max(-1, cosine)) - ARC_MARGIN
        if (half <= ARC_MIN) continue
        let start = centerAngle[other]! - half
        if (start < 0) start += TAU
        const end = start + 2 * half
        starts.push(start)
        ends.push(Math.min(end, TAU))
        if (end > TAU) {
          starts.push(0)
          ends.push(end - TAU)
        }
      }
    }
    const byStart = starts
      .map((_, at) => at)
      .sort((a, b) => starts[a]! - starts[b]!)
    const merged: BlockedArcs = { starts: [], ends: [] }
    for (const at of byStart) {
      const last = merged.ends.length - 1
      if (last >= 0 && starts[at]! <= merged.ends[last]!)
        merged.ends[last] = Math.max(merged.ends[last]!, ends[at]!)
      else {
        merged.starts.push(starts[at]!)
        merged.ends.push(ends[at]!)
      }
    }
    if (
      merged.starts.length === 1 &&
      merged.starts[0]! <= 0 &&
      merged.ends[0]! >= TAU
    )
      return null
    return merged
  }
  const ringCovered = (rho: number, test: number) =>
    ringArcs(rho, test) === null
  /** `true` se o ângulo está dentro de um dos arcos (ponto sem vaga garantida). */
  const insideArcs = (arcs: BlockedArcs, angle: number) => {
    const turn = angle - Math.floor(angle / TAU) * TAU
    let low = 0
    let high = arcs.starts.length - 1
    while (low <= high) {
      const mid = (low + high) >> 1
      if (arcs.starts[mid]! <= turn) low = mid + 1
      else high = mid - 1
    }
    return high >= 0 && turn < arcs.ends[high]!
  }
  /** Primeiro candidato da faixa radial `sweep` da espiral. */
  const sweepStart = (sweep: number) => {
    const sweepOf = (at: number) =>
      Math.floor((SPIRAL_STEP * Math.sqrt(at)) / SPIRAL_SWEEP)
    let at = Math.ceil(((sweep * SPIRAL_SWEEP) / SPIRAL_STEP) ** 2)
    while (at > 1 && sweepOf(at - 1) >= sweep) at -= 1
    while (sweepOf(at) < sweep) at += 1
    return at
  }
  insert(0)

  const cursors = new Map<number, number>()
  /* Anel -> menor raio para o qual o anel inteiro está provadamente cheio. */
  const fullFrom = new Map<number, number>()
  /* Bloco da espiral -> limite superior da folga que ainda existe nele. */
  const blockRoom = new Map<number, number>()
  /* Faixa radial da espiral -> menor raio para o qual ela inteira está cheia. */
  const sweepFull = new Map<number, number>()
  /* Bloco -> limite superior da folga de cada candidato (o que já se sabe dele). */
  const candidateRoom = new Map<number, Float64Array>()
  for (let index = 1; index < count; index += 1) {
    const radius = radii[index]!
    // Distância mínima ao disco central: nenhum candidato mais perto serve.
    const nearest = (radii[0]! + radius + gap) / SPIRAL_STEP
    const first = Math.max(1, Math.floor(nearest * nearest))
    const band = Math.floor(radius / 4)
    let t = Math.max(first, (cursors.get(band) ?? 0) - SPIRAL_LOOKBACK)
    let found: { x: number; y: number } | null = null
    if (strategy === 'rings') {
      const arc = Math.max(6, radius * 0.8)
      const firstRing = Math.ceil(radius / RING_STEP)
      const base = radii[0]! + gap
      for (let ring = firstRing; found === null; ring += 1) {
        if (radius >= (fullFrom.get(ring) ?? Infinity)) continue
        const rho = base + ring * RING_STEP
        const arcs = ringArcs(rho, radius)
        if (arcs === null) {
          // O anel inteiro já não serve a este disco (nem a nenhum maior).
          const sure = Math.min(radius, laterMin[index + 1]!)
          fullFrom.set(ring, ringCovered(rho, sure) ? sure : radius)
          continue
        }
        const slots = Math.max(8, Math.ceil((TAU * rho) / arc))
        const start = cursors.get(ring) ?? ring * 0.61803398875 * TAU
        for (let k = 0; k < slots; k += 1) {
          const angle = start + (TAU * k) / slots
          if (insideArcs(arcs, angle)) continue
          const x = rho * Math.cos(angle)
          const y = rho * Math.sin(angle)
          if (fits(x, y, radius, index)) {
            found = { x, y }
            cursors.set(ring, angle)
            break
          }
        }
      }
    } else {
      let hit = -1
      while (hit < 0) {
        const sweep = Math.floor((SPIRAL_STEP * Math.sqrt(t)) / SPIRAL_SWEEP)
        const sweepEnd = sweepStart(sweep + 1)
        if (radius >= (sweepFull.get(sweep) ?? Infinity)) {
          t = sweepEnd
          continue
        }
        // Depois de algumas recusas seguidas, calcula os arcos onde nenhum candidato
        // da faixa serve: no meio da faixa e com a folga da meia largura, valem para
        // todos os candidatos dela. Se cobrem o anel inteiro, a faixa toda está cheia.
        const sweepTest = radius - SPIRAL_SWEEP / 2 - SKIP_SLACK
        let arcs: BlockedArcs | null | undefined
        let misses = 0
        let full = false
        while (t < sweepEnd && hit < 0 && !full) {
          const block = Math.floor(t / SPIRAL_BLOCK)
          const end = Math.min((block + 1) * SPIRAL_BLOCK, sweepEnd)
          const whole =
            t === block * SPIRAL_BLOCK && end === (block + 1) * SPIRAL_BLOCK
          if (
            whole &&
            (blockRoom.get(block) ?? Infinity) + SKIP_SLACK < radius
          ) {
            t = end
            continue
          }
          let memo = candidateRoom.get(block)
          if (!memo) {
            memo = new Float64Array(SPIRAL_BLOCK).fill(Infinity)
            candidateRoom.set(block, memo)
          }
          let widest = -Infinity
          for (; t < end; t += 1) {
            const known = memo[t - block * SPIRAL_BLOCK]!
            if (known + SKIP_SLACK < radius) {
              widest = Math.max(widest, known)
              continue
            }
            const angle = t * GOLDEN_ANGLE
            if (arcs && insideArcs(arcs, angle)) {
              // Bloqueado a menos da meia largura da faixa: a folga ali é menor que `radius`.
              widest = Math.max(widest, radius - SKIP_SLACK)
              continue
            }
            const rho = SPIRAL_STEP * Math.sqrt(t)
            const x = rho * Math.cos(angle)
            const y = rho * Math.sin(angle)
            if (fits(x, y, radius, index)) {
              hit = t
              break
            }
            memo[t - block * SPIRAL_BLOCK] = room
            widest = Math.max(widest, room)
            misses += 1
            if (arcs === undefined && misses >= SPIRAL_ARCS_AFTER) {
              arcs = ringArcs((sweep + 0.5) * SPIRAL_SWEEP, sweepTest)
              if (arcs === null) {
                sweepFull.set(sweep, radius)
                full = true
                break
              }
            }
          }
          if (hit < 0 && whole && !full) blockRoom.set(block, widest)
        }
        if (full) t = sweepEnd
      }
      const rho = SPIRAL_STEP * Math.sqrt(hit)
      const angle = hit * GOLDEN_ANGLE
      found = { x: rho * Math.cos(angle), y: rho * Math.sin(angle) }
      t = hit + 1
      cursors.set(band, t)
    }
    centers.push(found)
    insert(index)
  }
  return centers
}

/* ----------------------------------------------------------------- layout */

function round(value: number): number {
  const rounded = Math.round(value * 100) / 100
  return rounded === 0 ? 0 : rounded
}

interface Component {
  readonly members: number[]
  radius: number
  /** Nós em ordem de descoberta (pais antes dos filhos). */
  order: number[]
  roots: number[]
}

/**
 * Posições dos nós de `input`. Nós com `id` repetido contam uma vez (vale o
 * primeiro); ligações para nós inexistentes ou de um nó para ele mesmo são
 * ignoradas.
 */
export function computeLayout(input: LayoutInput): Layout {
  const index = new Map<string, number>()
  const list: LayoutNodeInput[] = []
  for (const node of input.nodes) {
    if (index.has(node.id)) continue
    index.set(node.id, list.length)
    list.push(node)
  }
  const total = list.length
  if (total === 0)
    return {
      positions: new Map(),
      bounds: null,
      constellationOf: new Map(),
      constellations: 0,
      clusterOf: new Map(),
    }

  const neighbors: number[][] = list.map(() => [])
  const edgeKinds: EdgeKind[][] = list.map(() => [])
  const unionParent = Int32Array.from({ length: total }, (_, i) => i)
  const find = (start: number): number => {
    let root = start
    while (unionParent[root] !== root) root = unionParent[root]!
    let walker = start
    while (unionParent[walker] !== root) {
      const next = unionParent[walker]!
      unionParent[walker] = root
      walker = next
    }
    return root
  }
  for (const link of input.links) {
    const source = index.get(link.source)
    const target = index.get(link.target)
    if (source === undefined || target === undefined || source === target)
      continue
    neighbors[source]!.push(target)
    edgeKinds[source]!.push(link.kind)
    neighbors[target]!.push(source)
    edgeKinds[target]!.push(link.kind)
    const a = find(source)
    const b = find(target)
    if (a !== b) unionParent[Math.max(a, b)] = Math.min(a, b)
  }

  const kindOf = (node: number) => list[node]!.kind
  const slot = list.map(slotRadius)
  /** Variação estável por nó: hash do id, em [0, 1). */
  const salt = list.map((node) => hash01(node.id))

  /* Componentes na ordem do primeiro nó de cada um. */
  const componentIndex = new Int32Array(total).fill(-1)
  const components: Component[] = []
  const byRoot = new Map<number, number>()
  for (let node = 0; node < total; node += 1) {
    const root = find(node)
    let at = byRoot.get(root)
    if (at === undefined) {
      at = components.length
      byRoot.set(root, at)
      components.push({ members: [], radius: 0, order: [], roots: [] })
    }
    components[at]!.members.push(node)
    componentIndex[node] = at
  }

  /* Estado por nó, reaproveitado entre componentes (disjuntos). */
  const depth = new Int32Array(total).fill(-1)
  const owner = new Int32Array(total).fill(-1)
  const bfsParent = new Int32Array(total).fill(-1)
  const layoutParent = new Int32Array(total).fill(-1)
  const radius = new Float64Array(total)
  const offsetX = new Float64Array(total)
  const offsetY = new Float64Array(total)
  const localX = new Float64Array(total)
  const localY = new Float64Array(total)
  const children: number[][] = list.map(() => [])

  const isAlertEdge = (kind: EdgeKind) =>
    kind === 'alert-event' || kind === 'alert-ip' || kind === 'alert-account'

  for (const component of components) {
    const { members, order, roots } = component
    const bridgeAlerts = new Map<number, number[]>()

    /**
     * Cresce agrupamentos a partir de `seeds`, só por nós ainda livres e até
     * `MAX_DEPTH`. Evento -> IP/conta e IP/conta -> evento custam 1; alerta -> IP
     * ou conta custa 2 (assim eventos ficam no anel interno e entidades na órbita).
     */
    const grow = (seeds: number[]) => {
      const levels: number[][] = [[]]
      for (const seed of seeds) {
        depth[seed] = 0
        owner[seed] = seed
        levels[0]!.push(seed)
        order.push(seed)
      }
      for (let level = 0; level < levels.length; level += 1) {
        for (const node of levels[level] ?? []) {
          neighbors[node]!.forEach((other, k) => {
            if (depth[other] !== -1) return
            const edge = edgeKinds[node]![k]!
            const cost =
              kindOf(node) === 'alert' &&
              (edge === 'alert-ip' || edge === 'alert-account')
                ? 2
                : 1
            if (level + cost > MAX_DEPTH) return
            depth[other] = level + cost
            owner[other] = owner[node]!
            bfsParent[other] = node
            while (levels.length <= level + cost) levels.push([])
            levels[level + cost]!.push(other)
            order.push(other)
          })
        }
      }
    }

    const alerts = members.filter((node) => kindOf(node) === 'alert')
    if (alerts.length > 0) {
      const bridges: number[] = []
      for (const node of members) {
        if (kindOf(node) === 'alert') continue
        const linkedSet = new Set<number>()
        neighbors[node]!.forEach((other, k) => {
          if (kindOf(other) === 'alert' && isAlertEdge(edgeKinds[node]![k]!))
            linkedSet.add(other)
        })
        const linked = [...linkedSet]
        if (linked.length >= 2) {
          bridges.push(node)
          bridgeAlerts.set(
            node,
            linked.sort((a, b) => a - b),
          )
        }
      }
      roots.push(...alerts, ...bridges)
      grow(roots)
    }

    /* O que sobrou (contexto sem alerta próximo) vira estrelas: o IP ou a conta
       de maior grau no centro, seus eventos ao redor. */
    const entities = members
      .filter((node) => depth[node] === -1 && kindOf(node) !== 'event')
      .sort((a, b) => neighbors[b]!.length - neighbors[a]!.length || a - b)
    const remaining = [
      ...entities,
      ...members.filter((node) => kindOf(node) === 'event'),
    ]
    for (const candidate of remaining) {
      if (depth[candidate] !== -1) continue
      roots.push(candidate)
      grow([candidate])
    }

    /* Pai no layout: evento e entidade da órbita saem direto do centro. */
    for (const node of order) {
      if (depth[node] === 0) continue
      const kind = kindOf(node)
      const orbit =
        depth[node] === 1 ||
        (depth[node] === 2 && (kind === 'ip' || kind === 'account'))
      const parent = orbit ? owner[node]! : bfsParent[node]!
      layoutParent[node] = parent
      children[parent]!.push(node)
    }

    /* Raios dos círculos envolventes, dos filhos para os pais. */
    for (let at = order.length - 1; at >= 0; at -= 1) {
      const node = order[at]!
      let extent = slot[node]!
      let inner = slot[node]! + NODE_GAP
      if (kindOf(node) === 'alert') {
        const clearance = alertClearance(list[node]!)
        extent = Math.max(extent, clearance)
        inner = Math.max(inner, clearance)
      }
      const kids = children[node]!
      if (kids.length > 0) {
        const groups =
          depth[node] === 0
            ? [
                kids.filter((kid) => kindOf(kid) === 'event'),
                kids.filter((kid) => kindOf(kid) !== 'event'),
              ]
            : [kids]
        groups.forEach((group, groupAt) => {
          if (group.length === 0) return
          const pack = packRings(
            group.map((kid) => radius[kid]!),
            inner,
            group.map((kid) => salt[kid]!),
            (salt[node]! + groupAt * 0.5) % 1,
          )
          group.forEach((kid, k) => {
            offsetX[kid] = pack.x[k]!
            offsetY[kid] = pack.y[k]!
          })
          inner = pack.outer + NODE_GAP
          extent = Math.max(extent, pack.outer)
        })
      }
      radius[node] = extent
    }

    /* Montagem da constelação, relativa ao seu círculo envolvente. */
    const rootPositions = new Map<number, LayoutPoint>()
    if (roots.length === 1) {
      rootPositions.set(roots[0]!, { x: 0, y: 0 })
      component.radius = radius[roots[0]!]!
    } else {
      component.radius = assemble(
        roots.filter((root) => !bridgeAlerts.has(root)),
        roots.filter((root) => bridgeAlerts.has(root)),
        bridgeAlerts,
        members,
        rootPositions,
      )
    }
    for (const [root, point] of rootPositions) {
      localX[root] = point.x
      localY[root] = point.y
    }
    for (const node of order) {
      if (depth[node] === 0) continue
      const parent = layoutParent[node]!
      localX[node] = localX[parent]! + offsetX[node]!
      localY[node] = localY[parent]! + offsetY[node]!
    }
  }

  /**
   * Vários agrupamentos na mesma constelação: são empacotados (vizinhos
   * próximos); nós ligados a mais de um alerta ficam no baricentro dos seus
   * alertas, e uma escala única afasta os agrupamentos até caberem, desde que
   * isso não os separe demais. O que ainda não coube vai ao ponto livre mais
   * próximo do baricentro.
   */
  function assemble(
    clusterRoots: number[],
    bridgeRoots: number[],
    bridgeAlerts: ReadonlyMap<number, number[]>,
    members: number[],
    out: Map<number, LayoutPoint>,
  ): number {
    const touching = new Map<number, Set<number>>()
    const touch = (a: number, b: number) => {
      if (a === b) return
      if (!touching.has(a)) touching.set(a, new Set())
      if (!touching.has(b)) touching.set(b, new Set())
      touching.get(a)!.add(b)
      touching.get(b)!.add(a)
    }
    for (const alerts of bridgeAlerts.values())
      for (let k = 1; k < alerts.length; k += 1)
        touch(alerts[k - 1]!, alerts[k]!)
    const isCluster = new Set(clusterRoots)
    for (const node of members)
      neighbors[node]!.forEach((other) => {
        if (
          node < other &&
          isCluster.has(owner[node]!) &&
          isCluster.has(owner[other]!)
        )
          touch(owner[node]!, owner[other]!)
      })
    const bySize = [...clusterRoots].sort(
      (a, b) => radius[b]! - radius[a]! || a - b,
    )
    const ordered: number[] = []
    const seen = new Set<number>()
    for (const start of bySize) {
      if (seen.has(start)) continue
      seen.add(start)
      const queue = [start]
      for (let head = 0; head < queue.length; head += 1) {
        const current = queue[head]!
        ordered.push(current)
        const next = [...(touching.get(current) ?? [])]
          .filter((other) => !seen.has(other))
          .sort((a, b) => radius[b]! - radius[a]! || a - b)
        for (const other of next) {
          seen.add(other)
          queue.push(other)
        }
      }
    }
    const spots = placeCircles(
      ordered.map((root) => radius[root]!),
      CLUSTER_GAP,
      'rings',
    )
    const clusterAt = new Map<number, LayoutPoint>()
    ordered.forEach((root, k) => clusterAt.set(root, spots[k]!))

    /* Nós compartilhados: baricentro; mesmo ponto vira um grupo só. */
    interface Group {
      roots: number[]
      cx: number
      cy: number
      radius: number
      offsets: LayoutPoint[]
    }
    const groupsByPoint = new Map<string, Group>()
    const groups: Group[] = []
    for (const bridge of bridgeRoots) {
      const alerts = bridgeAlerts.get(bridge) ?? []
      let sx = 0
      let sy = 0
      for (const alert of alerts) {
        sx += clusterAt.get(alert)!.x
        sy += clusterAt.get(alert)!.y
      }
      const cx = sx / alerts.length
      const cy = sy / alerts.length
      const key = `${Math.round(cx * 100)},${Math.round(cy * 100)}`
      let group = groupsByPoint.get(key)
      if (!group) {
        group = { roots: [], cx, cy, radius: 0, offsets: [] }
        groupsByPoint.set(key, group)
        groups.push(group)
      }
      group.roots.push(bridge)
    }
    for (const group of groups) {
      if (group.roots.length === 1) {
        group.radius = radius[group.roots[0]!]!
        group.offsets = [{ x: 0, y: 0 }]
      } else {
        const pack = packRings(
          group.roots.map((root) => radius[root]!),
          0,
          group.roots.map((root) => salt[root]!),
          salt[group.roots[0]!]!,
        )
        group.radius = pack.outer
        group.offsets = group.roots.map((_, k) => ({
          x: pack.x[k]!,
          y: pack.y[k]!,
        }))
      }
    }

    /* Escala única (limitada) que abre espaço para cada grupo entre os alertas
       que o referenciam; o que exceder o limite é resolvido adiante. */
    let scale = 1
    for (const group of groups)
      for (const bridge of group.roots)
        for (const alert of bridgeAlerts.get(bridge) ?? []) {
          const point = clusterAt.get(alert)!
          const need = group.radius + radius[alert]! + CLUSTER_GAP
          const distance = Math.hypot(group.cx - point.x, group.cy - point.y)
          const ratio = distance > 0 ? need / distance : Infinity
          if (ratio <= BRIDGE_SCALE_MAX) scale = Math.max(scale, ratio)
        }
    const circles: { x: number; y: number; radius: number }[] = ordered.map(
      (root) => ({
        x: clusterAt.get(root)!.x * scale,
        y: clusterAt.get(root)!.y * scale,
        radius: radius[root]!,
      }),
    )
    const clusterCount = circles.length
    let shell = 0
    for (const circle of circles)
      shell = Math.max(shell, Math.hypot(circle.x, circle.y) + circle.radius)
    /* Grade espacial dos círculos: a consulta só olha os vizinhos. */
    const freeGrid = new Map<number, number[]>()
    const visited: number[] = []
    let freeQuery = 0
    const addCircle = (at: number) => {
      const { x, y, radius: size } = circles[at]!
      const reach = size + CLUSTER_GAP
      for (
        let cx = Math.floor((x - reach) / GRID_CELL);
        cx <= Math.floor((x + reach) / GRID_CELL);
        cx += 1
      )
        for (
          let cy = Math.floor((y - reach) / GRID_CELL);
          cy <= Math.floor((y + reach) / GRID_CELL);
          cy += 1
        ) {
          const key = cx * 100003 + cy
          const bucket = freeGrid.get(key)
          if (bucket) bucket.push(at)
          else freeGrid.set(key, [at])
        }
    }
    circles.forEach((_, at) => addCircle(at))
    const isFree = (x: number, y: number, size: number) => {
      freeQuery += 1
      const pad = size + 1e-6
      for (
        let cx = Math.floor((x - pad) / GRID_CELL);
        cx <= Math.floor((x + pad) / GRID_CELL);
        cx += 1
      )
        for (
          let cy = Math.floor((y - pad) / GRID_CELL);
          cy <= Math.floor((y + pad) / GRID_CELL);
          cy += 1
        ) {
          const bucket = freeGrid.get(cx * 100003 + cy)
          if (!bucket) continue
          for (const at of bucket) {
            if (visited[at] === freeQuery) continue
            visited[at] = freeQuery
            const other = circles[at]!
            if (
              Math.hypot(other.x - x, other.y - y) <
              size + other.radius + CLUSTER_GAP - 1e-9
            )
              return false
          }
        }
      return true
    }
    groups.forEach((group, k) => {
      let x = group.cx * scale
      let y = group.cy * scale
      if (!isFree(x, y, group.radius)) {
        const step = Math.max(12, group.radius)
        let found = false
        for (let ring = 1; ring <= BRIDGE_SEARCH_RINGS && !found; ring += 1) {
          const rho = ring * step
          const slots = Math.max(6, Math.ceil((TAU * rho) / step))
          for (let at = 0; at < slots; at += 1) {
            const angle = (k + 1) * 2.399963 + (TAU * at) / slots
            const px = group.cx * scale + rho * Math.cos(angle)
            const py = group.cy * scale + rho * Math.sin(angle)
            if (isFree(px, py, group.radius)) {
              x = px
              y = py
              found = true
              break
            }
          }
        }
        if (!found) {
          // Fora de tudo: cada grupo ocupa uma casca nova além da anterior.
          const angle = (k + 1) * 2.399963
          const distance = shell + group.radius + CLUSTER_GAP
          x = distance * Math.cos(angle)
          y = distance * Math.sin(angle)
          shell += 2 * group.radius + CLUSTER_GAP
        }
      }
      circles.push({ x, y, radius: group.radius })
      addCircle(circles.length - 1)
    })

    /* Centro da caixa que envolve os círculos, para a constelação ficar na origem. */
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const circle of circles) {
      minX = Math.min(minX, circle.x - circle.radius)
      maxX = Math.max(maxX, circle.x + circle.radius)
      minY = Math.min(minY, circle.y - circle.radius)
      maxY = Math.max(maxY, circle.y + circle.radius)
    }
    const midX = (minX + maxX) / 2
    const midY = (minY + maxY) / 2
    let enclosing = 0
    for (const circle of circles)
      enclosing = Math.max(
        enclosing,
        Math.hypot(circle.x - midX, circle.y - midY) + circle.radius,
      )
    ordered.forEach((root, k) =>
      out.set(root, { x: circles[k]!.x - midX, y: circles[k]!.y - midY }),
    )
    groups.forEach((group, k) => {
      const center = circles[clusterCount + k]!
      group.roots.forEach((root, at) =>
        out.set(root, {
          x: center.x - midX + group.offsets[at]!.x,
          y: center.y - midY + group.offsets[at]!.y,
        }),
      )
    })
    return enclosing
  }

  /* Empacotamento global das constelações, das maiores para as menores. */
  const sizeOrder = components
    .map((_, position) => position)
    .sort((a, b) => components[b]!.radius - components[a]!.radius || a - b)
  const centers = placeCircles(
    sizeOrder.map((position) => components[position]!.radius),
    CLUSTER_GAP,
  )
  const placed = new Array<LayoutPoint>(components.length)
  sizeOrder.forEach((position, k) => {
    placed[position] = centers[k]!
  })

  const raw: LayoutPoint[] = new Array<LayoutPoint>(total)
  for (let node = 0; node < total; node += 1) {
    const center = placed[componentIndex[node]!]!
    raw[node] = { x: center.x + localX[node]!, y: center.y + localY[node]! }
  }

  /* Centraliza a carta na origem (o fundo do canvas é desenhado ali). */
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let node = 0; node < total; node += 1) {
    const reach = footprintRadius(list[node]!)
    minX = Math.min(minX, raw[node]!.x - reach)
    maxX = Math.max(maxX, raw[node]!.x + reach)
    minY = Math.min(minY, raw[node]!.y - reach)
    maxY = Math.max(maxY, raw[node]!.y + reach)
  }
  const shiftX = (minX + maxX) / 2
  const shiftY = (minY + maxY) / 2

  const positions = new Map<string, LayoutPoint>()
  const constellationOf = new Map<string, number>()
  const clusterOf = new Map<string, number>()
  list.forEach((node, at) => {
    positions.set(node.id, {
      x: round(raw[at]!.x - shiftX),
      y: round(raw[at]!.y - shiftY),
    })
    constellationOf.set(node.id, componentIndex[at]!)
    clusterOf.set(node.id, owner[at]!)
  })
  return {
    positions,
    bounds: boundsOf(positions, list, footprintRadius),
    constellationOf,
    constellations: components.length,
    clusterOf,
  }
}

/** Caixa que envolve os nós dados (com a pegada escolhida); `null` se vazio. */
export function boundsOf(
  positions: ReadonlyMap<string, LayoutPoint>,
  nodes: readonly LayoutNodeInput[],
  radiusOf: (node: LayoutNodeInput) => number = footprintRadius,
): LayoutBounds | null {
  let bounds: { -readonly [K in keyof LayoutBounds]: number } | null = null
  for (const node of nodes) {
    const point = positions.get(node.id)
    if (!point) continue
    const reach = radiusOf(node)
    if (bounds === null) {
      bounds = {
        minX: point.x - reach,
        minY: point.y - reach,
        maxX: point.x + reach,
        maxY: point.y + reach,
      }
    } else {
      bounds.minX = Math.min(bounds.minX, point.x - reach)
      bounds.minY = Math.min(bounds.minY, point.y - reach)
      bounds.maxX = Math.max(bounds.maxX, point.x + reach)
      bounds.maxY = Math.max(bounds.maxY, point.y + reach)
    }
  }
  return bounds
}

/* ------------------------------------------------------------ estabilidade */

/**
 * Layout que sobrevive às mudanças de filtro. Guarda todos os nós e ligações já
 * vistos (o "universo" da execução); enquanto os dados novos forem um subconjunto
 * do universo, as posições não mudam. Só um nó inédito (por exemplo, "Mostrar mais
 * IPs") recalcula a carta, sobre o universo completo, e incrementa `generation`.
 */
export interface StableLayout extends Layout {
  readonly generation: number
  readonly datasetKey: string | number | null
  readonly universe: LayoutInput
  /** Dados absorvidos por último (atalho: a mesma referência não muda nada). */
  readonly lastSources: readonly LayoutInput[]
}

function linkKey(link: LayoutLinkInput): string {
  return `${link.kind}:${link.source}>${link.target}`
}

export function extendLayout(
  previous: StableLayout | null,
  datasetKey: string | number | null,
  ...sources: LayoutInput[]
): StableLayout {
  const base =
    previous !== null && previous.datasetKey === datasetKey ? previous : null
  if (
    base !== null &&
    base.lastSources.length === sources.length &&
    base.lastSources.every((source, at) => source === sources[at])
  )
    return base

  const nodes = new Map<string, LayoutNodeInput>()
  const links = new Map<string, LayoutLinkInput>()
  if (base !== null) {
    for (const node of base.universe.nodes) nodes.set(node.id, node)
    for (const link of base.universe.links) links.set(linkKey(link), link)
  }
  const knownNodes = nodes.size
  const knownLinks = links.size
  for (const source of sources) {
    for (const node of source.nodes)
      if (!nodes.has(node.id)) nodes.set(node.id, node)
    for (const link of source.links) {
      const key = linkKey(link)
      if (!links.has(key)) links.set(key, link)
    }
  }
  if (base !== null && nodes.size === knownNodes && links.size === knownLinks)
    return { ...base, lastSources: sources }

  const universe: LayoutInput = {
    nodes: [...nodes.values()],
    links: [...links.values()],
  }
  return {
    ...computeLayout(universe),
    generation: base === null ? 1 : base.generation + 1,
    datasetKey,
    universe,
    lastSources: sources,
  }
}
