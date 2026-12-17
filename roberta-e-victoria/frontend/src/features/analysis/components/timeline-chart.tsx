import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type UIEvent,
} from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import {
  MIN_BAR_SLOT,
  barHeight,
  barLayout,
  compactAxisLabels,
  describeBucket,
  effectiveGeometry,
  estimateLabelWidth,
  lineAreaPath,
  linePath,
  niceTicks,
  selectAxisLabels,
  seriesMax,
  stepAreaPath,
  stepPath,
  type BucketEvidence,
  type Timeline,
  type TimelineGeometry,
} from '../timeline'
import type { ChartMode } from './timeline-legend'
import { BucketTooltip, TOOLTIP_WIDTH } from './timeline-tooltip'
import { useElementWidth } from './use-element-width'

/*
  Evolução x Volume. Os dois modos usam a mesma escala (a maior contagem de
  UMA série, não a soma), a mesma área de desenho e a mesma posição do centro
  de cada intervalo: o marcador de evidência, a retícula, o rótulo do eixo X e o
  par de barras (ou o vértice da linha) caem todos no mesmo x.

  Evolução (padrão). Uma linha por série: Sucessos contínua azul (--d1, 2 px)
  com preenchimento translúcido, Falhas tracejada lavanda (--d2, 1,75 px).
  Nenhum círculo ou quadrado permanente: o marcador (círculo nos sucessos,
  losango nas falhas, para não depender da cor) só aparece no intervalo ativo
  (ponteiro, foco ou seleção). Geometria, escolhida pela prop `geometry`:
    - `linear` (padrão): um vértice por intervalo, no centro dele, e segmentos
      retos entre vizinhos. Só existem os pontos observados, o zero é explícito
      nos intervalos vazios e não há spline, curva monotônica nem suavização
      (um teste confere que o caminho só tem M e L e que os vértices são o
      número de intervalos).
    - `step`: degraus; cada intervalo é um trecho horizontal na sua contagem.
  Por que `linear` é o padrão. Critérios: (1) fidelidade: ambas só mostram
  valores existentes, mas o degrau é a única que não induz leitura de valor
  entre dois intervalos; (2) legibilidade: com as duas séries no mesmo gráfico,
  degraus se sobrepõem em trechos longos e escondem o tracejado, enquanto os
  segmentos separam cruzamentos e tendência; (3) delicadeza: a curva de
  trânsito de referência é uma linha fina sobre grade, sem o aspecto de
  histograma. Como a leitura "entre pontos" é o risco do linear, ele é
  contido: vértices só nos centros reais, subtítulo "Eventos por intervalo",
  tooltip com a contagem exata e faixa do intervalo ativo. Com um só intervalo
  a linear não forma segmento e cai nos degraus (`effectiveGeometry`).
  Os degraus ficam como alternativa interna para comparação e revisão.

  Volume. Barras agrupadas: Sucessos e Falhas lado a lado em cada intervalo,
  com a base comum no zero. Sucessos sólido --d1; Falhas com preenchimento
  translúcido (14%) e contorno --d2 de 1,5 px (tracejado quando a barra tem 8 px
  ou mais). Sólido x vazado e a ordem (sucesso à esquerda) distinguem as séries
  sem cor. Valor zero não desenha barra; contagem positiva tem pelo menos 1 px.
  Em densidade alta o espaço entre pares e a largura encolhem (`barLayout`);
  abaixo de MIN_BAR_SLOT por intervalo o gráfico rola dentro do próprio cartão.

  Cores: --d1, --d2 e --d4 são tokens dormentes (entram por `(--d*)`, sem
  @theme). Contraste sobre o cartão (>= 3:1, WCAG 1.4.11): --d1 10,72:1 no claro
  e 4,58:1 no escuro; --d2 4,17:1 e 3,78:1; --d4 (estrela) 3,60:1 e 7,83:1. O
  contorno --d2 sobre o preenchimento de 14% da própria barra fica em 3,53:1 e
  3,17:1. No escuro --d1 e --d2 se parecem (1,2:1), então nenhuma série depende
  só da cor.

  Evidências. Uma faixa fina acima da área de desenho, alinhada ao eixo X, com
  um único marcador (estrela oficial, --d4) por intervalo que contém eventos de
  evidência dos alertas da API, no centro do intervalo. Vários eventos no mesmo
  intervalo dão um só marcador (a contagem e as regras vão para o tooltip e a
  tabela). Não é detecção, severidade nem anomalia.
*/

export type { ChartMode } from './timeline-legend'

const STRIP_TOP = 4
const STRIP_H = 22
const STRIP_GAP = 6
const PLOT_TOP_NO_STRIP = 8
const PAD_BOTTOM = 32
const PAD_RIGHT = 12
/** Menor largura por intervalo na Evolução; abaixo disso o gráfico rola. */
const MIN_LINE_SLOT = 1.5
const FALLBACK_WIDTH = 640
/** Abaixo desta largura por intervalo, a estrela encolhe de 12 para 10 px. */
const DENSE_SLOT = 8

export interface TimelineChartProps {
  timeline: Timeline
  mode: ChartMode
  /** Altura da área de desenho, em px. */
  plotHeight: number
  /** Descrição do gráfico inteiro (`role="img"`). */
  description: string
  /**
   * Evidências por intervalo (mesmo índice de `timeline.buckets`). Sem a prop,
   * ou com tudo zero, a faixa de evidências não aparece.
   */
  evidence?: readonly BucketEvidence[] | undefined
  /** Geometria da linha da Evolução. Padrão: `linear`. */
  geometry?: TimelineGeometry | undefined
}

const round = (n: number) => Math.round(n * 100) / 100

export function TimelineChart({
  timeline,
  mode,
  plotHeight,
  description,
  evidence,
  geometry = 'linear',
}: TimelineChartProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [containerRef, width] = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH)
  const groupRef = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [roving, setRoving] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)

  const { buckets } = timeline
  const count = buckets.length
  const evidenceAt = (index: number) => evidence?.[index]
  const hasEvidence = (evidence ?? []).some((item) => item.events > 0)

  const ticks = niceTicks(seriesMax(buckets))
  const top = ticks[ticks.length - 1]!

  const stripCenter = STRIP_TOP + STRIP_H / 2
  const plotTop = hasEvidence
    ? STRIP_TOP + STRIP_H + STRIP_GAP
    : PLOT_TOP_NO_STRIP
  const bandTop = hasEvidence ? STRIP_TOP : plotTop
  const base = plotTop + plotHeight
  const svgH = base + PAD_BOTTOM

  const padLeft = 20 + String(top).length * 7.2
  const minSlot = mode === 'volume' ? MIN_BAR_SLOT : MIN_LINE_SLOT
  const slot = Math.max((width - padLeft - PAD_RIGHT) / count, minSlot)
  const plotW = slot * count
  const svgW = Math.round(padLeft + plotW + PAD_RIGHT)
  const scrolls = svgW > width + 1
  const yOf = (value: number) => base - (value / top) * plotHeight
  const centerOf = (index: number) => padLeft + (index + 0.5) * slot
  const geo = effectiveGeometry(geometry, count)

  const axisTexts = compactAxisLabels(buckets)
  const axisLabels = selectAxisLabels(
    axisTexts.map((text, i) => ({
      center: centerOf(i),
      width: estimateLabelWidth(text),
    })),
    { min: 0, max: svgW },
  )

  const evidenceIndexes = buckets.flatMap((_, index) =>
    (evidenceAt(index)?.events ?? 0) > 0 ? [index] : [],
  )

  const active = dismissed ? null : (hovered ?? focused ?? pinned)
  const activeBucket = active === null ? null : (buckets[active] ?? null)
  const interacting = hovered !== null || focused !== null || pinned !== null

  // Esc fecha o detalhe; um toque (ou clique) fora do gráfico solta a seleção.
  useEffect(() => {
    if (!interacting) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setPinned(null)
      setDismissed(true)
    }
    const onPointerDown = (event: Event) => {
      const root = rootRef.current
      if (root && event.target instanceof Node && root.contains(event.target)) {
        return
      }
      setPinned(null)
      setHovered(null)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [interacting])

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const keys: Record<string, number> = {
      ArrowRight: roving + 1,
      ArrowLeft: roving - 1,
      Home: 0,
      End: count - 1,
    }
    const target = keys[event.key]
    if (target === undefined) return
    event.preventDefault()
    const next = Math.min(Math.max(target, 0), count - 1)
    setDismissed(false)
    setHovered(null)
    setRoving(next)
    ;(groupRef.current?.children[next] as HTMLElement | undefined)?.focus()
  }

  // Tooltip dentro da área visível do gráfico: ao lado do intervalo (à direita
  // se couber, senão à esquerda) e preso às bordas; abaixo da faixa de
  // evidências, então não cobre a legenda, que fica no cabeçalho.
  const tipWidth = Math.min(TOOLTIP_WIDTH, Math.max(width - 8, 120))
  const tipCenter = active === null ? 0 : centerOf(active) - scrollLeft
  let tipLeft = tipCenter + 14
  if (tipLeft + tipWidth > width - 4) tipLeft = tipCenter - 14 - tipWidth
  tipLeft = Math.min(Math.max(tipLeft, 4), Math.max(width - tipWidth - 4, 4))

  const successes = buckets.map((b) => b.success)
  const failures = buckets.map((b) => b.failure)
  const starClass = slot < DENSE_SLOT ? 'size-2.5' : 'size-3'

  const bars = barLayout(slot)

  return (
    <div
      ref={rootRef}
      data-slot="timeline-chart"
      data-mode={mode}
      data-geometry={mode === 'evolution' ? geo : undefined}
    >
      <div className="relative">
        <div
          ref={containerRef}
          className="overflow-x-auto"
          onScroll={
            scrolls
              ? (event: UIEvent<HTMLDivElement>) =>
                  setScrollLeft(event.currentTarget.scrollLeft)
              : undefined
          }
          {...(scrolls
            ? {
                role: 'region',
                'aria-label': 'Gráfico de autenticações (rolagem horizontal)',
                tabIndex: 0,
              }
            : {})}
        >
          <div
            className="relative"
            style={scrolls ? { width: svgW } : { width: '100%' }}
          >
            <svg
              role="img"
              aria-label={description}
              viewBox={`0 0 ${svgW} ${svgH}`}
              width={svgW}
              height={svgH}
              className="block max-w-full"
              style={scrolls ? { maxWidth: 'none' } : undefined}
            >
              {/* Faixa do intervalo ativo: liga o marcador de evidência ao intervalo. */}
              {activeBucket !== null && active !== null ? (
                <rect
                  data-slot="timeline-active"
                  x={centerOf(active) - Math.max(slot, 3) / 2}
                  y={bandTop}
                  width={Math.max(slot, 3)}
                  height={base - bandTop}
                  fillOpacity="0.6"
                  className="fill-accent"
                />
              ) : null}

              {/* Trilha das evidências, alinhada ao eixo X. */}
              {hasEvidence ? (
                <line
                  data-slot="timeline-evidence-track"
                  x1={padLeft}
                  x2={padLeft + plotW}
                  y1={stripCenter}
                  y2={stripCenter}
                  className="stroke-border"
                />
              ) : null}

              {/* Retícula: horizontais nos valores do eixo Y. */}
              {ticks.map((tick) => (
                <g key={tick} data-slot="timeline-grid">
                  <line
                    x1={padLeft}
                    x2={padLeft + plotW}
                    y1={yOf(tick)}
                    y2={yOf(tick)}
                    shapeRendering="crispEdges"
                    className={
                      tick === 0 ? 'stroke-border-strong' : 'stroke-border'
                    }
                  />
                  <text
                    x={padLeft - 8}
                    y={yOf(tick) + 4}
                    textAnchor="end"
                    fontSize="12"
                    className="fill-fg-2 font-mono tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              ))}

              {/* Retícula: verticais no centro dos intervalos que têm rótulo. */}
              {axisLabels.map((label) => (
                <line
                  key={label.index}
                  data-slot="timeline-vgrid"
                  x1={centerOf(label.index)}
                  x2={centerOf(label.index)}
                  y1={plotTop}
                  y2={base + 4}
                  strokeDasharray="2 4"
                  strokeOpacity="0.8"
                  className="stroke-border"
                />
              ))}

              {mode === 'volume' ? (
                <g data-slot="timeline-bars">
                  {buckets.map((bucket, index) => {
                    if (bucket.success === 0 && bucket.failure === 0) {
                      return null
                    }
                    const left = centerOf(index) - bars.groupWidth / 2
                    const failureX = left + bars.barWidth + bars.innerGap
                    const hs = barHeight(bucket.success, top, plotHeight)
                    const hf = barHeight(bucket.failure, top, plotHeight)
                    const outlined = bars.barWidth >= 4 && hf >= 3
                    return (
                      <g
                        key={bucket.start}
                        data-slot="timeline-bar"
                        data-index={index}
                      >
                        {hs > 0 ? (
                          <rect
                            data-slot="bar-success"
                            x={round(left)}
                            y={round(base - hs)}
                            width={round(bars.barWidth)}
                            height={round(hs)}
                            className="fill-(--d1)"
                          />
                        ) : null}
                        {hf > 0 && outlined ? (
                          <rect
                            data-slot="bar-failure"
                            x={round(failureX + 0.75)}
                            y={round(base - hf + 0.75)}
                            width={round(bars.barWidth - 1.5)}
                            height={round(hf - 1.5)}
                            fillOpacity="0.14"
                            strokeWidth="1.5"
                            {...(bars.barWidth >= 8
                              ? { strokeDasharray: '3 2' }
                              : {})}
                            className="fill-(--d2) stroke-(--d2)"
                          />
                        ) : null}
                        {hf > 0 && !outlined ? (
                          <rect
                            data-slot="bar-failure"
                            x={round(failureX)}
                            y={round(base - hf)}
                            width={round(bars.barWidth)}
                            height={round(hf)}
                            fillOpacity="0.6"
                            className="fill-(--d2)"
                          />
                        ) : null}
                      </g>
                    )
                  })}
                </g>
              ) : (
                <g data-slot="timeline-lines">
                  <path
                    data-slot="timeline-area"
                    d={
                      geo === 'linear'
                        ? lineAreaPath(successes, padLeft, slot, yOf, base)
                        : stepAreaPath(successes, padLeft, slot, yOf, base)
                    }
                    stroke="none"
                    fillOpacity="0.14"
                    className="fill-(--d1)"
                  />
                  <path
                    data-slot="timeline-line-success"
                    d={
                      geo === 'linear'
                        ? linePath(successes, padLeft, slot, yOf)
                        : stepPath(successes, padLeft, slot, yOf)
                    }
                    fill="none"
                    className="stroke-(--d1)"
                    strokeWidth="2"
                    strokeLinejoin={geo === 'linear' ? 'round' : 'miter'}
                    strokeLinecap="round"
                  />
                  <path
                    data-slot="timeline-line-failure"
                    d={
                      geo === 'linear'
                        ? linePath(failures, padLeft, slot, yOf)
                        : stepPath(failures, padLeft, slot, yOf)
                    }
                    fill="none"
                    className="stroke-(--d2)"
                    strokeWidth="1.75"
                    strokeDasharray="5 3"
                    strokeLinejoin={geo === 'linear' ? 'round' : 'miter'}
                  />
                  {/* Marcadores só no intervalo ativo (ponteiro, foco ou seleção). */}
                  {activeBucket !== null && active !== null ? (
                    <g data-slot="timeline-point">
                      <path
                        data-slot="timeline-point-failure"
                        d={`M${round(centerOf(active))} ${round(yOf(activeBucket.failure) - 5.5)} l5.5 5.5 l-5.5 5.5 l-5.5 -5.5 Z`}
                        strokeWidth="1.75"
                        className="fill-card stroke-(--d2)"
                      />
                      <circle
                        data-slot="timeline-point-success"
                        cx={round(centerOf(active))}
                        cy={round(yOf(activeBucket.success))}
                        r="3.5"
                        strokeWidth="1.25"
                        className="fill-(--d1) stroke-card"
                      />
                    </g>
                  ) : null}
                </g>
              )}

              {/* Marcas e rótulos do eixo X, alinhados aos centros dos intervalos. */}
              {axisLabels.map((label) => (
                <g key={label.index}>
                  <line
                    x1={centerOf(label.index)}
                    x2={centerOf(label.index)}
                    y1={base}
                    y2={base + 4}
                    className="stroke-border-strong"
                  />
                  <text
                    data-slot="timeline-axis-label"
                    x={label.x}
                    y={base + 20}
                    textAnchor={label.anchor}
                    fontSize="12"
                    className="fill-fg-2 font-mono tabular-nums"
                  >
                    {axisTexts[label.index]}
                  </text>
                </g>
              ))}
            </svg>

            {/* Estrelas: um marcador por intervalo com evidência, só decoração. */}
            {evidenceIndexes.length > 0 ? (
              <div
                aria-hidden="true"
                data-slot="timeline-evidence-layer"
                className="pointer-events-none absolute inset-0"
              >
                {evidenceIndexes.map((index) => (
                  <span
                    key={buckets[index]!.start}
                    data-slot="timeline-evidence"
                    data-index={index}
                    className="absolute flex -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${(centerOf(index) / svgW) * 100}%`,
                      top: stripCenter,
                    }}
                  >
                    <StarMarker className={`${starClass} text-(--d4)`} />
                  </span>
                ))}
              </div>
            ) : null}

            <div
              ref={groupRef}
              role="group"
              aria-label="Detalhe por intervalo. Use as setas para percorrer."
              data-slot="timeline-bins"
              className="absolute flex"
              style={{
                left: `${(padLeft / svgW) * 100}%`,
                width: `${(plotW / svgW) * 100}%`,
                top: bandTop,
                height: base - bandTop,
              }}
              onKeyDown={moveFocus}
            >
              {buckets.map((bucket, index) => {
                const item = evidenceAt(index)
                return (
                  <div
                    key={bucket.start}
                    role="img"
                    tabIndex={index === roving ? 0 : -1}
                    aria-label={describeBucket(
                      bucket,
                      item?.events ?? 0,
                      item?.rules ?? [],
                    )}
                    data-slot="timeline-bin"
                    className="h-full min-w-0 flex-1 focus-visible:-outline-offset-2"
                    onMouseEnter={() => {
                      setDismissed(false)
                      setHovered(index)
                    }}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => {
                      setDismissed(false)
                      setPinned(index)
                    }}
                    onFocus={() => {
                      setDismissed(false)
                      setFocused(index)
                      setRoving(index)
                    }}
                    onBlur={() => setFocused(null)}
                  />
                )
              })}
            </div>
          </div>
        </div>

        {activeBucket !== null ? (
          <BucketTooltip
            bucket={activeBucket}
            evidence={active === null ? undefined : evidenceAt(active)}
            showEvidence={hasEvidence}
            left={round(tipLeft)}
            top={plotTop + 2}
            width={tipWidth}
          />
        ) : null}
      </div>

      <p
        aria-hidden="true"
        data-slot="timeline-hint"
        className="type-helper mt-1 text-fg-2"
      >
        Passe o ponteiro, toque ou use as setas para ver os valores de cada
        intervalo.
      </p>
    </div>
  )
}
