import {
  createElement,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from 'react'
import { Button } from '@/components/ui/button'
import { StatePanel } from '@/components/ui/state-panel'
import { cn } from '@/lib/utils'
import { AtmosphereLayer } from '../atmosphere-layer'
import { createCameraChannel } from '../atmosphere-model'
import type { CanvasController, CanvasStatus } from '../canvas-types'
import type { CanvasPalette } from '../canvas-palette'
import type { ForceData, Highlight } from '../graph-data'
import { CanvasErrorBoundary } from './canvas-error-boundary'
import type { GraphCanvasInnerProps } from './graph-canvas-inner'

type CanvasComponent = LazyExoticComponent<ComponentType<GraphCanvasInnerProps>>

/*
  Uma instância de `lazy` por tentativa: `lazy` guarda a promessa rejeitada, e
  "Tentar novamente" precisa de um novo import. O módulo (e a biblioteca de
  grafos) só é buscado quando o grafo aparece pela primeira vez.
*/
const canvasByAttempt = new Map<number, CanvasComponent>()

function canvasFor(attempt: number): CanvasComponent {
  let canvas = canvasByAttempt.get(attempt)
  if (!canvas) {
    canvas = lazy(() => import('./graph-canvas-inner'))
    canvasByAttempt.set(attempt, canvas)
  }
  return canvas
}

/* Só desenho até a primeira medição real; o enquadramento espera a medição. */
const FALLBACK_WIDTH = 640
const FALLBACK_HEIGHT = 448

/** Altura padrão do quadro: confortável em notebooks, sem estourar a janela. */
export const DEFAULT_FRAME_CLASS = 'h-[min(70vh,44rem)] min-h-[22rem]'

export interface GraphCanvasProps {
  data: ForceData
  palette: CanvasPalette
  highlight: Highlight | null
  selectedId: string | null
  reducedMotion: boolean
  onPickNode: (nodeId: string) => void
  controllerRef: { current: CanvasController | null }
  onStatusChange: (status: CanvasStatus) => void
  /** Clique ou toque no fundo (fora de qualquer nó): limpa a seleção. */
  onClearSelection?: () => void
  /**
   * Conteúdo desenhado DENTRO do quadro, acima do canvas e fora do `aria-hidden`.
   * O contêiner é `pointer-events-none`; os filhos reativam `pointer-events-auto`.
   */
  overlay?: ReactNode
  /** Classes do quadro; substituem a altura padrão (`DEFAULT_FRAME_CLASS`). */
  frameClassName?: string
  /**
   * Movimento ambiente do fundo (deriva das estrelas e parallax da câmera).
   * Desligado, ou com movimento reduzido do sistema, o fundo fica estático.
   */
  ambientMotion?: boolean
  /** Permite transições de câmera e animações decorativas (e movimento reduzido). */
  animate?: boolean
  /** Identifica o conjunto de dados (ex.: execução); mudar refaz o enquadramento. */
  datasetKey?: string | number | null
}

export function GraphCanvas({
  data,
  palette,
  highlight,
  selectedId,
  reducedMotion,
  onPickNode,
  controllerRef,
  onStatusChange,
  onClearSelection,
  overlay,
  frameClassName,
  ambientMotion = true,
  animate = true,
  datasetKey = null,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  // Medida real do quadro; 0 até o ResizeObserver (ou a primeira leitura) responder.
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [attempt, setAttempt] = useState(0)
  // Canal da câmera entre o canvas de dados e a atmosfera: criado uma vez, nunca estado.
  const [cameraChannel] = useState(createCameraChannel)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const measure = () => {
      const width = Math.round(element.clientWidth)
      const height = Math.round(element.clientHeight)
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const handleReady = useCallback(
    () => onStatusChange('ready'),
    [onStatusChange],
  )

  const measured = size.width > 0 && size.height > 0

  return (
    <div
      ref={containerRef}
      data-slot="observatory-canvas"
      data-ambient-motion={ambientMotion && !reducedMotion ? 'on' : 'off'}
      className={cn(
        'relative w-full overflow-hidden rounded-lg border border-border-strong bg-(--obs-bg) text-(--obs-text)',
        frameClassName ?? DEFAULT_FRAME_CLASS,
      )}
    >
      {/* Atmosfera: canvas próprio, atrás do canvas de dados, fora do React por quadro. */}
      <AtmosphereLayer
        palette={palette}
        camera={cameraChannel}
        motion={ambientMotion && !reducedMotion}
      />
      <CanvasErrorBoundary
        key={attempt}
        onError={() => onStatusChange('error')}
        fallback={(retry) => (
          <div className="relative p-4">
            <StatePanel
              variant="unexpected-error"
              title="Não foi possível exibir o grafo visual"
              description="Ocorreu um erro ao carregar ou desenhar o canvas. A leitura alternativa, com as entidades, as relações e a seleção por teclado, continua disponível."
              headingLevel={3}
              actions={
                <Button
                  variant="secondary"
                  onClick={() => {
                    onStatusChange('loading')
                    setAttempt((current) => current + 1)
                    retry()
                  }}
                >
                  Tentar novamente
                </Button>
              }
            />
          </div>
        )}
      >
        <Suspense
          fallback={
            <p
              role="status"
              className="type-body relative p-4 text-(--obs-text)"
            >
              Carregando o grafo visual…
            </p>
          }
        >
          {/* O canvas é decorativo para leitores de tela: a leitura alternativa o substitui. */}
          <div aria-hidden="true" className="absolute inset-0">
            {createElement(canvasFor(attempt), {
              data,
              width: measured ? size.width : FALLBACK_WIDTH,
              height: measured ? size.height : FALLBACK_HEIGHT,
              measured,
              palette,
              highlight,
              selectedId,
              reducedMotion,
              animate: animate && !reducedMotion,
              ambientMotion,
              cameraChannel,
              datasetKey,
              onPickNode,
              onClearSelection,
              controllerRef,
              onReady: handleReady,
            })}
          </div>
        </Suspense>
      </CanvasErrorBoundary>
      {overlay ? (
        <div
          data-slot="observatory-canvas-overlay"
          className="pointer-events-none absolute inset-0"
        >
          {overlay}
        </div>
      ) : null}
    </div>
  )
}
