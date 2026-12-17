/**
 * Série temporal de autenticações, derivada dos eventos do snapshot enviado.
 * Módulo puro: só agrupa e conta; não aplica regras de detecção.
 * Os timestamps da API são UTC; todos os rótulos usam UTC.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Intervalos candidatos, do menor ao maior. */
export const TIMELINE_STEPS: readonly { ms: number; label: string }[] = [
  { ms: MINUTE, label: '1 minuto' },
  { ms: 5 * MINUTE, label: '5 minutos' },
  { ms: 15 * MINUTE, label: '15 minutos' },
  { ms: HOUR, label: '1 hora' },
  { ms: 6 * HOUR, label: '6 horas' },
  { ms: DAY, label: '1 dia' },
  { ms: 7 * DAY, label: '7 dias' },
  { ms: 30 * DAY, label: '30 dias' },
  { ms: 365 * DAY, label: '365 dias' },
]

/** Teto duro de barras desenhadas: acima disso o gráfico não é legível nem leve. */
export const MAX_RENDERED_BUCKETS = 400

/** Alvo máximo de barras ao escolher o intervalo. */
export const MAX_BUCKETS = 24

export interface TimelineBucket {
  /** Início do intervalo (ms desde a época, UTC). */
  start: number
  /** Fim exclusivo do intervalo. */
  end: number
  /** Rótulo curto do início, em UTC. */
  label: string
  /** Rótulo completo "início a fim", em UTC. */
  range: string
  success: number
  failure: number
}

export interface Timeline {
  buckets: TimelineBucket[]
  /** Rótulo do intervalo escolhido (ex.: "5 minutos"). */
  stepLabel: string
  stepMs: number
  /** Eventos contados em algum intervalo. */
  counted: number
  /** Eventos ignorados por timestamp ou status inválido, ou item malformado. */
  ignored: number
  /** Maior valor (sucesso + falha) entre intervalos; 0 sem dados. */
  maxTotal: number
  /** Datas espalhadas demais para um gráfico legível (acima do teto de barras). */
  tooSpread?: boolean
}

const TZ_PATTERN = /(?:Z|[+-]\d{2}:?\d{2})$/i

/** Instante em ms a partir de um timestamp com fuso explícito; `null` se inválido. */
export function parseTimestamp(value: unknown): number | null {
  if (typeof value !== 'string' || !TZ_PATTERN.test(value.trim())) return null
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? null : ms
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** "2026-03-01 08:05 UTC" a partir de ms. */
export function formatUtc(ms: number, withDate = true): string {
  const d = new Date(ms)
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  if (!withDate) return time
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  return `${date} ${time}`
}

/** Extrai os itens de `payload.events` sem confiar na forma. */
export function extractRawEvents(payload: unknown): unknown[] {
  if (typeof payload !== 'object' || payload === null) return []
  const events: unknown = (payload as Record<string, unknown>)['events']
  return Array.isArray(events) ? (events as unknown[]) : []
}

export function chooseStep(spanMs: number): { ms: number; label: string } {
  const fallback = TIMELINE_STEPS[TIMELINE_STEPS.length - 1]!
  for (const step of TIMELINE_STEPS) {
    if (spanMs / step.ms + 1 <= MAX_BUCKETS) return step
  }
  return fallback
}

export function buildTimeline(payload: unknown): Timeline {
  const points: { at: number; success: boolean }[] = []
  let ignored = 0

  for (const item of extractRawEvents(payload)) {
    const record =
      typeof item === 'object' && item !== null
        ? (item as Record<string, unknown>)
        : null
    const at = record ? parseTimestamp(record['timestamp']) : null
    const status = record?.['status']
    if (at === null || (status !== 'success' && status !== 'failure')) {
      ignored += 1
      continue
    }
    points.push({ at, success: status === 'success' })
  }

  if (points.length === 0) {
    return {
      buckets: [],
      stepLabel: TIMELINE_STEPS[0]!.label,
      stepMs: TIMELINE_STEPS[0]!.ms,
      counted: 0,
      ignored,
      maxTotal: 0,
    }
  }

  let min = points[0]!.at
  let max = points[0]!.at
  for (const p of points) {
    if (p.at < min) min = p.at
    if (p.at > max) max = p.at
  }

  const step = chooseStep(max - min)
  const first = Math.floor(min / step.ms) * step.ms
  const count = Math.floor((max - first) / step.ms) + 1
  if (count > MAX_RENDERED_BUCKETS) {
    return {
      buckets: [],
      stepLabel: step.label,
      stepMs: step.ms,
      counted: 0,
      ignored,
      maxTotal: 0,
      tooSpread: true,
    }
  }
  const multiDay =
    step.ms < DAY && Math.floor(min / DAY) !== Math.floor(max / DAY)
  const dayStep = step.ms >= DAY

  const buckets: TimelineBucket[] = Array.from({ length: count }, (_, i) => {
    const start = first + i * step.ms
    const end = start + step.ms
    const label = dayStep
      ? formatUtc(start).slice(0, 10)
      : formatUtc(start, multiDay)
    return {
      start,
      end,
      label,
      range: `${formatUtc(start)} a ${formatUtc(end)} UTC`,
      success: 0,
      failure: 0,
    }
  })

  for (const p of points) {
    const bucket = buckets[Math.floor((p.at - first) / step.ms)]
    if (!bucket) continue
    if (p.success) bucket.success += 1
    else bucket.failure += 1
  }

  return {
    buckets,
    stepLabel: step.label,
    stepMs: step.ms,
    counted: points.length,
    ignored,
    maxTotal: buckets.reduce((m, b) => Math.max(m, b.success + b.failure), 0),
  }
}

/* ---------------------------------------------------------------------------
  Geometria e rótulos do gráfico. Funções puras, sem DOM: o componente mede a
  largura disponível e delega aqui as contas que precisam de teste.
--------------------------------------------------------------------------- */

export interface TimelineTotals {
  success: number
  failure: number
}

export function sumTimeline(
  buckets: readonly TimelineBucket[],
): TimelineTotals {
  return buckets.reduce<TimelineTotals>(
    (acc, b) => ({
      success: acc.success + b.success,
      failure: acc.failure + b.failure,
    }),
    { success: 0, failure: 0 },
  )
}

function countText(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** "N evento(s) de evidência", ou `null` quando o intervalo não tem nenhum. */
export function describeEvidence(count: number): string | null {
  return count > 0
    ? countText(count, 'evento de evidência', 'eventos de evidência')
    : null
}

/** "AUTH-001", "AUTH-001 e AUTH-002", "AUTH-001, AUTH-002 e AUTH-003". */
function joinRules(rules: readonly string[]): string {
  if (rules.length <= 1) return rules.join('')
  return `${rules.slice(0, -1).join(', ')} e ${rules[rules.length - 1]!}`
}

/**
 * "intervalo, N sucessos, N falhas[, N eventos de evidência[, regras ...]]":
 * nome acessível e leitura de cada intervalo. A evidência e as regras só
 * aparecem quando existem.
 */
export function describeBucket(
  bucket: TimelineBucket,
  evidenceCount = 0,
  rules: readonly string[] = [],
): string {
  const base = `${bucket.range}, ${countText(bucket.success, 'sucesso', 'sucessos')}, ${countText(
    bucket.failure,
    'falha',
    'falhas',
  )}`
  const evidence = describeEvidence(evidenceCount)
  if (!evidence) return base
  const withEvidence = `${base}, ${evidence}`
  return rules.length > 0
    ? `${withEvidence}, ${rules.length === 1 ? 'regra' : 'regras'} ${joinRules(rules)}`
    : withEvidence
}

/**
 * Quantos dos `timestamps` caem em cada intervalo da série (O(n)). Serve para
 * localizar, no tempo, eventos já conhecidos (p.ex. as evidências declaradas
 * pela API); não classifica nada. Timestamps inválidos ou fora da série são
 * ignorados, e a série não é alterada.
 */
export function countPerBucket(
  timeline: Pick<Timeline, 'buckets' | 'stepMs'>,
  timestamps: Iterable<string>,
): number[] {
  const { buckets, stepMs } = timeline
  const counts = new Array<number>(buckets.length).fill(0)
  const first = buckets[0]?.start
  if (first === undefined) return counts
  for (const timestamp of timestamps) {
    const at = parseTimestamp(timestamp)
    if (at === null) continue
    const index = Math.floor((at - first) / stepMs)
    if (index >= 0 && index < counts.length) counts[index]! += 1
  }
  return counts
}

/** Evidência de alertas localizada num intervalo da série. */
export interface BucketEvidence {
  /** Eventos distintos, declarados como evidência pelos alertas da API. */
  events: number
  /** IDs das regras dos alertas que apontam para esses eventos (ordenados). */
  rules: string[]
}

/** Evento de evidência já resolvido no snapshot, com as regras que o citam. */
export interface EvidenceMark {
  timestamp: string
  ruleIds?: readonly string[] | undefined
}

/**
 * Evidências por intervalo (mesmo índice de `timeline.buckets`): quantos
 * eventos distintos caem em cada um e quais regras os citam. O chamador envia
 * cada evento uma só vez (ver `collectEvidenceMarks`). Timestamps inválidos ou
 * fora da série são ignorados; nada aqui classifica ou detecta.
 */
export function summarizeEvidence(
  timeline: Pick<Timeline, 'buckets' | 'stepMs'>,
  marks: Iterable<EvidenceMark>,
): BucketEvidence[] {
  const { buckets, stepMs } = timeline
  const first = buckets[0]?.start
  const rules = buckets.map(() => new Set<string>())
  const events = new Array<number>(buckets.length).fill(0)
  if (first !== undefined) {
    for (const mark of marks) {
      const at = parseTimestamp(mark.timestamp)
      if (at === null) continue
      const index = Math.floor((at - first) / stepMs)
      if (index < 0 || index >= buckets.length) continue
      events[index]! += 1
      for (const rule of mark.ruleIds ?? []) rules[index]!.add(rule)
    }
  }
  return events.map((count, index) => ({
    events: count,
    rules: [...rules[index]!].sort(),
  }))
}

/** Maior contagem de uma só série (sucessos ou falhas) entre os intervalos. */
export function seriesMax(buckets: readonly TimelineBucket[]): number {
  let max = 0
  for (const bucket of buckets) {
    if (bucket.success > max) max = bucket.success
    if (bucket.failure > max) max = bucket.failure
  }
  return max
}

/** Intervalo sem nenhum evento (válido: o gráfico mostra o zero). */
export function isEmptyBucket(bucket: TimelineBucket): boolean {
  return bucket.success === 0 && bucket.failure === 0
}

/**
 * Marcas do eixo Y em inteiros "bonitos" (1, 2, 5 x 10^k), de 0 até um valor
 * maior ou igual a `max`. O último valor é o topo da escala.
 */
export function niceTicks(max: number, target = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1]
  const rough = max / Math.max(1, target)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const residual = rough / magnitude
  const factor = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10
  const step = Math.max(1, factor * magnitude)
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let value = 0; value <= top; value += step) ticks.push(value)
  return ticks
}

/**
 * Rótulos do eixo X sem o ano quando todos os intervalos caem no mesmo ano
 * ("12-09 14:00" em vez de "2026-12-09 14:00"): mais curtos, logo mais rótulos
 * cabem. O intervalo completo continua no detalhe e na tabela.
 */
export function compactAxisLabels(
  buckets: readonly Pick<TimelineBucket, 'start' | 'label'>[],
): string[] {
  const years = new Set(buckets.map((b) => new Date(b.start).getUTCFullYear()))
  return buckets.map((b) =>
    years.size === 1 && /^\d{4}-/.test(b.label) ? b.label.slice(5) : b.label,
  )
}

/** Largura estimada de um texto de 12 px em IBM Plex Sans (dígitos ~ 7,2 px). */
export function estimateLabelWidth(text: string, charWidth = 7.2): number {
  return Math.ceil(text.length * charWidth)
}

export interface AxisLabelBox {
  /** Centro do rótulo (centro do intervalo), em unidades do viewBox. */
  center: number
  width: number
}

export interface AxisLabelPlacement {
  index: number
  x: number
  anchor: 'start' | 'middle' | 'end'
  left: number
  right: number
}

function placeLabel(
  box: AxisLabelBox,
  bounds: { min: number; max: number },
): { x: number; anchor: AxisLabelPlacement['anchor']; left: number } {
  const left = box.center - box.width / 2
  const right = box.center + box.width / 2
  if (left < bounds.min)
    return { x: bounds.min, anchor: 'start', left: bounds.min }
  if (right > bounds.max) {
    return { x: bounds.max, anchor: 'end', left: bounds.max - box.width }
  }
  return { x: box.center, anchor: 'middle', left }
}

/**
 * Escolhe quais rótulos do eixo X mostrar: sempre o primeiro e o último, e
 * entre eles os de passo regular que couberem sem sobreposição (folga `gap`).
 * Rótulos que passariam das bordas são encostados nelas.
 */
export function selectAxisLabels(
  boxes: readonly AxisLabelBox[],
  bounds: { min: number; max: number },
  gap = 12,
): AxisLabelPlacement[] {
  const count = boxes.length
  if (count === 0) return []

  const place = (index: number): AxisLabelPlacement => {
    const box = boxes[index]!
    const placed = placeLabel(box, bounds)
    return {
      index,
      x: placed.x,
      anchor: placed.anchor,
      left: placed.left,
      right: placed.left + box.width,
    }
  }
  const fits = (list: AxisLabelPlacement[]) =>
    list.every((item, k) => k === 0 || list[k - 1]!.right + gap <= item.left)

  if (count === 1) return [place(0)]

  const last = place(count - 1)
  for (let stride = 1; stride < count; stride += 1) {
    const picked: AxisLabelPlacement[] = []
    for (let i = 0; i < count - 1; i += stride) picked.push(place(i))
    // O último rótulo é obrigatório: se o de passo regular colide com ele, sai.
    while (
      picked.length > 1 &&
      picked[picked.length - 1]!.right + gap > last.left
    ) {
      picked.pop()
    }
    const candidate = [...picked, last]
    if (fits(candidate)) return candidate
  }
  return [place(0)]
}

/**
 * Caminho SVG em degraus: cada intervalo é um trecho horizontal na altura do
 * seu valor e a mudança entre intervalos é um salto vertical na fronteira.
 * Só usa M, H e V: não há interpolação entre intervalos, porque ela sugeriria
 * eventos em instantes que o agrupamento não tem.
 */
export function stepPath(
  values: readonly number[],
  originX: number,
  slotWidth: number,
  yOf: (value: number) => number,
): string {
  if (values.length === 0) return ''
  const round = (n: number) => Math.round(n * 100) / 100
  const parts = [`M${round(originX)} ${round(yOf(values[0]!))}`]
  for (let i = 0; i < values.length; i += 1) {
    if (i > 0) parts.push(`V${round(yOf(values[i]!))}`)
    parts.push(`H${round(originX + (i + 1) * slotWidth)}`)
  }
  return parts.join(' ')
}

/**
 * Área sob a série em degraus: o mesmo contorno de `stepPath`, fechado na
 * linha-base. Só M, H, V e Z: nenhuma interpolação entre intervalos, e a área
 * de cada trecho é (contagem x largura do intervalo).
 */
export function stepAreaPath(
  values: readonly number[],
  originX: number,
  slotWidth: number,
  yOf: (value: number) => number,
  baseY: number,
): string {
  if (values.length === 0) return ''
  const round = (n: number) => Math.round(n * 100) / 100
  return `${stepPath(values, originX, slotWidth, yOf)} V${round(baseY)} H${round(originX)} Z`
}

/* ---------------------------------------------------------------------------
  Geometria da evolução: segmentos lineares entre os pontos observados.
--------------------------------------------------------------------------- */

/**
 * Geometria da linha de "Evolução":
 * - `linear` (padrão): um vértice por intervalo, no centro dele, e segmentos
 *   retos entre vértices vizinhos. Só existem os pontos reais (inclusive o zero
 *   explícito dos intervalos vazios); nunca há spline, curva monotônica nem
 *   suavização.
 * - `step`: degraus; cada intervalo é um trecho horizontal na sua contagem.
 */
export type TimelineGeometry = 'linear' | 'step'

/** Um intervalo só não forma segmento: a geometria linear cai nos degraus. */
export function effectiveGeometry(
  geometry: TimelineGeometry,
  pointCount: number,
): TimelineGeometry {
  return pointCount < 2 ? 'step' : geometry
}

/**
 * Caminho SVG linear: `M` no centro do primeiro intervalo e um `L` por
 * intervalo seguinte (vértices = nº de intervalos). Só M e L: nenhum ponto
 * entre centros, nenhuma curva.
 */
export function linePath(
  values: readonly number[],
  originX: number,
  slotWidth: number,
  yOf: (value: number) => number,
): string {
  if (values.length === 0) return ''
  const round = (n: number) => Math.round(n * 100) / 100
  return values
    .map((value, i) => {
      const x = round(originX + (i + 0.5) * slotWidth)
      return `${i === 0 ? 'M' : 'L'}${x} ${round(yOf(value))}`
    })
    .join(' ')
}

/** Área sob `linePath`: fecha na linha-base, do último ao primeiro centro. */
export function lineAreaPath(
  values: readonly number[],
  originX: number,
  slotWidth: number,
  yOf: (value: number) => number,
  baseY: number,
): string {
  if (values.length === 0) return ''
  const round = (n: number) => Math.round(n * 100) / 100
  const lastX = round(originX + (values.length - 0.5) * slotWidth)
  const firstX = round(originX + 0.5 * slotWidth)
  return `${linePath(values, originX, slotWidth, yOf)} L${lastX} ${round(baseY)} L${firstX} ${round(baseY)} Z`
}

/* ---------------------------------------------------------------------------
  Geometria do volume: barras agrupadas (sucessos e falhas lado a lado).
--------------------------------------------------------------------------- */

export interface BarLayout {
  /** Largura de cada barra. */
  barWidth: number
  /** Espaço entre as duas barras do mesmo intervalo. */
  innerGap: number
  /** Largura do par (2 barras + espaço interno), centrado no intervalo. */
  groupWidth: number
  /** Espaço livre entre pares de intervalos vizinhos. */
  outerGap: number
}

/** Menor largura por intervalo (px) para o volume: abaixo disso rola. */
export const MIN_BAR_SLOT = 5

/**
 * Largura e espaços das barras agrupadas para um intervalo de `slot` px. O
 * espaço entre pares é proporcional (28%, entre 1 e 10 px) e o interno (10%,
 * entre 0,5 e 2 px) encolhe com a densidade, sem degraus; a barra nunca passa de 20 px. Com `slot >= MIN_BAR_SLOT`
 * cada barra mede pelo menos 1,5 px.
 */
export function barLayout(slot: number): BarLayout {
  const outerGap = Math.min(Math.max(slot * 0.28, 1), 10)
  const available = Math.max(slot - outerGap, 0)
  const innerGap = Math.min(Math.max(available * 0.1, 0.5), 2)
  const barWidth = Math.min(Math.max((available - innerGap) / 2, 0), 20)
  return {
    barWidth,
    innerGap,
    groupWidth: barWidth * 2 + innerGap,
    outerGap: slot - (barWidth * 2 + innerGap),
  }
}

/** Altura de uma barra: zero não desenha nada; contagem positiva tem >= 1 px. */
export function barHeight(
  value: number,
  top: number,
  plotHeight: number,
): number {
  if (value <= 0 || top <= 0) return 0
  return Math.max((value / top) * plotHeight, 1)
}
