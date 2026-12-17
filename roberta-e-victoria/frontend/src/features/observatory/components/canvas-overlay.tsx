import type { CanvasController } from '../canvas-types'
import { plural } from '../view-model'
import { CanvasLegend } from './canvas-legend'
import { CanvasToolbar } from './canvas-toolbar'

export interface CanvasOverlayProps {
  controllerRef: { current: CanvasController | null }
  /** O canvas terminou de carregar e há nós. */
  ready: boolean
  selectedId: string | null
  reducedMotion: boolean
  nodeCount: number
  edgeCount: number
  /** Movimento ambiente do fundo ligado; sem `onAmbientMotionToggle` o botão não aparece. */
  ambientMotion?: boolean
  onAmbientMotionToggle?: () => void
}

/*
  Interface sobre o quadro do canvas, passada em `GraphCanvas overlay`: legenda
  compacta (alto, à esquerda), barra de ferramentas (alto, à direita) e a
  contagem do que está exibido (rodapé). O contêiner do canvas é
  `pointer-events-none`; cada bloco reativa o ponteiro para si. A raiz é a
  referência de container query da legenda e o ancestral posicionado do
  painel "Como ler o grafo".
*/
export function CanvasOverlay({
  controllerRef,
  ready,
  selectedId,
  reducedMotion,
  nodeCount,
  edgeCount,
  ambientMotion = true,
  onAmbientMotionToggle,
}: CanvasOverlayProps) {
  return (
    <div data-slot="canvas-overlay" className="@container absolute inset-0 p-2">
      <div className="flex items-start justify-between gap-2">
        <CanvasLegend reducedMotion={reducedMotion} />
        <CanvasToolbar
          controllerRef={controllerRef}
          ready={ready}
          selectedId={selectedId}
          ambientMotion={
            onAmbientMotionToggle
              ? {
                  enabled: ambientMotion && !reducedMotion,
                  reducedBySystem: reducedMotion,
                  onToggle: onAmbientMotionToggle,
                }
              : undefined
          }
          className="shrink-0"
        />
      </div>
      <p
        data-slot="canvas-counts"
        className="type-helper pointer-events-auto absolute bottom-2 left-2 rounded-md border border-nav-edge bg-nav-bg/80 px-2 py-1 text-nav-text"
      >
        <span aria-live="polite">
          Exibindo {plural(nodeCount, 'nó', 'nós')} e{' '}
          {plural(edgeCount, 'relação', 'relações')}.
        </span>
      </p>
    </div>
  )
}
