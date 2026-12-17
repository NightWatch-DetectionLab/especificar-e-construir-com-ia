import { StarMarker } from '@/components/shared/star-marker'
import {
  DASH_ARRAY,
  DASH_NAME,
  EDGE_LEGEND,
  LEGEND,
  SHAPE_NAME,
  TEXTURE_NAME,
} from '../legend'
import { EDGE_KINDS } from '../view-model'
import { ShapeIcon } from './shape-icon'

export interface LegendPanelProps {
  reducedMotion?: boolean
}

/*
  Explicação detalhada das formas, texturas e traços do grafo, sob demanda
  ("Como ler o grafo"). A fonte é `LEGEND` e `EDGE_LEGEND`, as mesmas do canvas;
  o contêiner (popover) vem de quem a usa.
*/
export function LegendPanel({ reducedMotion = false }: LegendPanelProps) {
  return (
    <div
      data-slot="observatory-legend"
      className="@container space-y-3 p-4 text-fg"
    >
      <h3 className="type-card-title text-fg">Como ler o grafo</h3>
      <div className="grid gap-4 @md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="type-label text-fg">Entidades</h4>
          <ul aria-label="Tipos de entidade" className="space-y-2">
            {LEGEND.map((entry) => (
              <li key={entry.kind} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-sm bg-(--obs-bg) [--shape-hole:var(--obs-bg)]">
                  <ShapeIcon kind={entry.kind} colored className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="type-label block text-fg">
                    {entry.label}
                  </span>
                  <span className="type-helper block text-fg-2">
                    {SHAPE_NAME[entry.shape]}, {TEXTURE_NAME[entry.texture]}.{' '}
                    {entry.description}
                  </span>
                </span>
              </li>
            ))}
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-sm bg-(--obs-bg) text-nav-marker">
                <StarMarker className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="type-label block text-fg">Evidência</span>
                <span className="type-helper block text-fg-2">
                  Estrela e contorno pêssego: evento citado por um alerta, ou IP
                  e conta ligados a um alerta.
                </span>
              </span>
            </li>
          </ul>
        </div>
        <div className="space-y-2">
          <h4 className="type-label text-fg">Relações</h4>
          <ul aria-label="Tipos de relação" className="space-y-2">
            {EDGE_KINDS.map((kind) => {
              const { label, dash } = EDGE_LEGEND[kind]
              return (
                <li key={kind} className="flex items-start gap-2.5">
                  <svg
                    viewBox="0 0 32 8"
                    aria-hidden="true"
                    focusable="false"
                    className="mt-1 h-2 w-8 shrink-0 text-fg"
                  >
                    <line
                      x1="1"
                      y1="4"
                      x2="31"
                      y2="4"
                      stroke="currentColor"
                      strokeWidth={kind === 'alert-event' ? 2.5 : 1.5}
                      strokeDasharray={DASH_ARRAY[dash]}
                    />
                  </svg>
                  <span className="type-helper min-w-0 text-fg">
                    {label}{' '}
                    <span className="text-fg-2">({DASH_NAME[dash]})</span>
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="type-helper text-fg-2">
            Seleção: contorno tracejado pêssego. Fora da seleção: esmaecido.
            Evidências usam o traço mais grosso.
          </p>
        </div>
      </div>
      <p className="type-helper text-fg-2">
        {reducedMotion
          ? 'Movimento reduzido: sem animações; arraste o fundo para mover e use a barra de ferramentas para ampliar.'
          : 'Arraste o fundo para mover a carta (as entidades ficam fixas) e use a roda do mouse ou a barra de ferramentas para ampliar.'}{' '}
        O canvas é complementar: a leitura alternativa, abaixo do grafo, traz o
        mesmo conteúdo em texto.
      </p>
    </div>
  )
}
