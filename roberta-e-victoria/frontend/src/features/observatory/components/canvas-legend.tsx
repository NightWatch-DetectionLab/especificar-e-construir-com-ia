import { CircleHelp } from 'lucide-react'
import { StarMarker } from '@/components/shared/star-marker'
import { cn } from '@/lib/utils'
import { DASH_ARRAY, DASH_NAME, EDGE_DASH_SUMMARY, LEGEND } from '../legend'
import { LegendPanel } from './legend-panel'
import { PopoverDisclosure } from './popover-disclosure'
import { ShapeIcon } from './shape-icon'

export interface CanvasLegendProps {
  reducedMotion: boolean
  className?: string
}

/*
  Legenda compacta sobre o canto superior esquerdo do canvas (azul-noite nos
  dois temas, por isso usa os tokens --nav-*, sempre escuros), numa linha só:
  forma e cor de cada tipo de nó (as mesmas do canvas, dos filtros e da lista,
  via `ShapeIcon`) com o nome curto, a estrela "Evidência" e um item "Relações"
  com os três traços miniaturizados. O nome completo do tipo e o significado de
  cada traço continuam em texto para leitores de tela (`sr-only`) e na
  explicação completa, sob demanda, em "Como ler o grafo". Se faltar largura, a
  linha quebra; os traços só aparecem a partir de uma largura média.
*/
export function CanvasLegend({ reducedMotion, className }: CanvasLegendProps) {
  return (
    <div
      data-slot="canvas-legend"
      className={cn(
        'pointer-events-auto flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-nav-edge bg-nav-bg/80 px-2.5 py-1 text-nav-text [--shape-hole:var(--obs-bg)]',
        className,
      )}
    >
      <ul
        aria-label="Legenda: tipos de entidade"
        className="flex flex-wrap items-center gap-x-3 gap-y-1"
      >
        {LEGEND.map((entry) => (
          <li
            key={entry.kind}
            data-kind={entry.kind}
            className="type-helper inline-flex items-center gap-1.5"
          >
            <ShapeIcon kind={entry.kind} colored className="size-3.5" />
            {entry.shortLabel === entry.label ? (
              entry.label
            ) : (
              <>
                <span aria-hidden="true">{entry.shortLabel}</span>
                <span className="sr-only">{entry.label}</span>
              </>
            )}
          </li>
        ))}
        <li className="type-helper inline-flex items-center gap-1.5">
          <StarMarker className="size-3.5 text-nav-marker" />
          Evidência
        </li>
      </ul>
      <div
        data-slot="canvas-legend-relations"
        className="sr-only @lg:not-sr-only @lg:inline-flex @lg:items-center @lg:gap-1.5"
      >
        <span aria-hidden="true" className="type-helper">
          Relações
        </span>
        <ul
          aria-label="Legenda: tipos de traço"
          data-slot="canvas-legend-edges"
          className="inline-flex items-center gap-1.5"
        >
          {EDGE_DASH_SUMMARY.map(({ dash, label }) => (
            <li
              key={dash}
              data-dash={dash}
              title={label}
              className="inline-flex items-center"
            >
              <svg
                viewBox="0 0 24 6"
                aria-hidden="true"
                focusable="false"
                className="h-1.5 w-5 shrink-0 text-nav-icon"
              >
                <line
                  x1="1"
                  y1="3"
                  x2="23"
                  y2="3"
                  stroke="currentColor"
                  strokeWidth={dash === 'solid' ? 2.5 : 1.5}
                  strokeDasharray={DASH_ARRAY[dash]}
                />
              </svg>
              <span className="sr-only">
                {label} ({DASH_NAME[dash]})
              </span>
            </li>
          ))}
        </ul>
      </div>
      <PopoverDisclosure
        label="Como ler o grafo"
        icon={<CircleHelp className="size-3.5" strokeWidth={1.75} />}
        panelLabel="Como ler o grafo"
        panelSlot="observatory-legend-popover"
        triggerClassName="h-8 border-nav-edge bg-nav-raised px-2 text-nav-text hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus pointer-coarse:h-11"
        panelClassName="absolute top-[3.5rem] left-2 max-h-[calc(100%-4rem)] w-[min(36rem,calc(100%-1rem))] overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-(--shadow-overlay) pointer-coarse:top-[4.5rem] pointer-coarse:max-h-[calc(100%-5rem)]"
      >
        <LegendPanel reducedMotion={reducedMotion} />
      </PopoverDisclosure>
    </div>
  )
}
