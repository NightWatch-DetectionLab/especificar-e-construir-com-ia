import { cn } from '@/lib/utils'
import { KIND_COLOR_VAR } from '../canvas-palette'
import type { LegendEntry } from '../legend'
import {
  GLYPH_CENTER,
  SHAPE_GEOMETRY,
  TEXTURE_GEOMETRY,
  polygonPoints,
} from '../node-glyph'
import { legendFor } from '../view-model'
import type { NodeKind } from '../types'

/*
  Forma e textura da LEGEND no DOM, as mesmas do canvas (forma e textura, nunca
  só cor): a geometria vem de `node-glyph.ts`, fonte única com o canvas.
  Decorativo: o nome do tipo sempre vem em texto ao lado. A cor do furo da
  textura vem de --shape-hole (padrão: superfície do cartão).

  Cor do tipo: `colored` pinta com `KIND_COLOR_VAR`, a mesma tabela de tokens do
  canvas. Essas cores (--obs-text, --ocat-ip, --ocat-user) foram feitas para o
  campo azul-noite e NÃO têm contraste sobre as superfícies claras da interface
  (1,4 a 2,1 para 1 no tema claro). Por isso, fora do canvas e da legenda
  orbital, use `tile`: o glifo, com a cor exata do canvas, vai sobre um ladrilho
  --obs-bg (o mesmo campo do canvas, azul-noite nos dois temas), com contraste
  de 7,8 a 11,2 para 1 em cor cheia e no mínimo 3,6 para 1 em `muted`.
*/

/** Opacidade do glifo "apagado" (chip inativo); contraste mínimo 3,6:1 no ladrilho. */
export const SHAPE_MUTED_OPACITY = 0.6

function Texture({ texture }: { texture: LegendEntry['texture'] }) {
  const hole = 'var(--shape-hole, var(--card))'
  const geometry = TEXTURE_GEOMETRY[texture]
  switch (geometry.type) {
    case 'ring':
      return (
        <circle
          cx={GLYPH_CENTER}
          cy={GLYPH_CENTER}
          r={geometry.r}
          fill="none"
          stroke={hole}
          strokeWidth={geometry.strokeWidth}
        />
      )
    case 'dots':
      return (
        <g fill={hole}>
          {geometry.points.map(([cx, cy]) => (
            <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={geometry.r} />
          ))}
        </g>
      )
    case 'stripes':
      return (
        <g
          stroke={hole}
          strokeWidth={geometry.strokeWidth}
          strokeLinecap="round"
        >
          {geometry.lines.map(([x1, y1, x2, y2]) => (
            <line key={`${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </g>
      )
    default:
      return null
  }
}

function Shape({ shape }: { shape: LegendEntry['shape'] }) {
  const geometry = SHAPE_GEOMETRY[shape]
  switch (geometry.type) {
    case 'circle':
      return <circle cx={GLYPH_CENTER} cy={GLYPH_CENTER} r={geometry.r} />
    case 'rect':
      return (
        <rect
          x={geometry.x}
          y={geometry.y}
          width={geometry.width}
          height={geometry.height}
          rx={geometry.rx}
        />
      )
    case 'polygon':
      return <polygon points={polygonPoints(geometry.points)} />
  }
}

export interface ShapeIconProps {
  kind: NodeKind
  className?: string
  /** Pinta com a cor da categoria (para superfícies orbitais). */
  colored?: boolean
  /**
   * Glifo na cor do tipo sobre um ladrilho do campo (--obs-bg), legível em
   * qualquer tema da interface. Implica `colored`.
   */
  tile?: boolean
  /** Glifo apagado (opacidade reduzida), sem trocar de cor: chip inativo. */
  muted?: boolean
}

export function ShapeIcon({
  kind,
  className,
  colored = false,
  tile = false,
  muted = false,
}: ShapeIconProps) {
  const { shape, texture } = legendFor(kind)
  const tinted = colored || tile
  const svg = (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-shape={shape}
      data-texture={texture}
      data-color={tinted ? KIND_COLOR_VAR[kind] : undefined}
      className={cn(
        'shrink-0 fill-current',
        tile ? 'size-3.5' : 'size-4',
        className,
      )}
      style={
        tinted
          ? {
              color: KIND_COLOR_VAR[kind],
              opacity: muted ? SHAPE_MUTED_OPACITY : undefined,
            }
          : undefined
      }
    >
      <Shape shape={shape} />
      <Texture texture={texture} />
    </svg>
  )
  if (!tile) return svg
  return (
    <span
      data-slot="shape-tile"
      className="inline-grid size-5 shrink-0 place-items-center rounded-sm bg-(--obs-bg) ring-1 ring-nav-edge [--shape-hole:var(--obs-bg)]"
    >
      {svg}
    </span>
  )
}
