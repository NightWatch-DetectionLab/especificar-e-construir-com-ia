import {
  Crosshair,
  Maximize2,
  Pause,
  Sparkles,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { CanvasController } from '../canvas-types'

/** Fator de cada passo de zoom da barra (aproximar multiplica, afastar divide). */
export const ZOOM_STEP = 1.4

interface ToolbarButtonProps {
  label: string
  icon: LucideIcon
  disabled: boolean
  onClick: () => void
  /** Botão de alternância: expõe `aria-pressed` e destaca o estado ligado. */
  pressed?: boolean
}

/*
  Botão de ícone: o nome acessível é o `aria-label`; o balão é decorativo
  (aria-hidden), aparece no hover e no foco, some com Esc e abre à esquerda
  (a barra fica no canto direito do quadro, que corta o que sai dele).
*/
function ToolbarButton({
  label,
  icon: Icon,
  disabled,
  onClick,
  pressed,
}: ToolbarButtonProps) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const visible = (hovered || focused) && !dismissed

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => {
        setHovered(true)
        setDismissed(false)
      }}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => {
        setFocused(true)
        setDismissed(false)
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && visible) {
          event.stopPropagation()
          setDismissed(true)
        }
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        className="grid size-8 place-items-center rounded-md text-nav-icon transition-colors duration-(--dur-fast) ease-out hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus disabled:cursor-not-allowed disabled:text-nav-disabled disabled:hover:bg-transparent pointer-coarse:size-11 aria-pressed:bg-nav-active-bg aria-pressed:text-nav-icon-active"
      >
        <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
      {visible ? (
        <span
          aria-hidden="true"
          data-slot="canvas-toolbar-tip"
          className="pointer-events-none absolute top-1/2 right-full z-40 mr-2 -translate-y-1/2"
        >
          <span className="type-tooltip block w-max max-w-44 rounded-md bg-nav-tooltip-bg px-2 py-1.5 text-nav-tooltip-text shadow-(--shadow-overlay)">
            {label}
          </span>
        </span>
      ) : null}
    </span>
  )
}

/** Estado do botão "Movimento do fundo" (deriva das estrelas e parallax). */
export interface AmbientMotionControl {
  /** Movimento ambiente ligado (já descontado o movimento reduzido do sistema). */
  enabled: boolean
  /** O sistema pede movimento reduzido: o botão fica desligado e indica o motivo. */
  reducedBySystem: boolean
  onToggle: () => void
}

/** Nome acessível (e texto do balão) do botão de movimento do fundo. */
function ambientMotionLabel(control: {
  enabled: boolean
  reducedBySystem: boolean
}): string {
  if (control.reducedBySystem)
    return 'Movimento do fundo: desligado (movimento reduzido pelo sistema)'
  return `Movimento do fundo: ${control.enabled ? 'ligado' : 'desligado'}`
}

export interface CanvasToolbarProps {
  controllerRef: { current: CanvasController | null }
  /** O canvas terminou de carregar e há nós. */
  ready: boolean
  /** Há um nó selecionado para centralizar. */
  selectedId: string | null
  /** Sem isto, a barra não mostra o botão de movimento do fundo. */
  ambientMotion?: AmbientMotionControl
  className?: string
}

/**
 * Barra de ferramentas do quadro do canvas: aproximar, afastar, ajustar à tela
 * e centralizar a seleção, mais a alternância do movimento do fundo (que não
 * depende do canvas e por isso não espera por ele). Os demais botões ficam
 * desabilitados até o canvas estar pronto.
 */
export function CanvasToolbar({
  controllerRef,
  ready,
  selectedId,
  ambientMotion,
  className,
}: CanvasToolbarProps) {
  return (
    <div
      role="group"
      aria-label="Controles do grafo"
      data-slot="canvas-toolbar"
      className={cn(
        'pointer-events-auto flex flex-col gap-0.5 rounded-md border border-nav-edge bg-nav-bg/80 p-0.5',
        className,
      )}
    >
      <ToolbarButton
        label="Aproximar"
        icon={ZoomIn}
        disabled={!ready}
        onClick={() => controllerRef.current?.zoomBy(ZOOM_STEP)}
      />
      <ToolbarButton
        label="Afastar"
        icon={ZoomOut}
        disabled={!ready}
        onClick={() => controllerRef.current?.zoomBy(1 / ZOOM_STEP)}
      />
      <ToolbarButton
        label="Ajustar à tela"
        icon={Maximize2}
        disabled={!ready}
        onClick={() => controllerRef.current?.zoomToFit()}
      />
      <ToolbarButton
        label="Centralizar seleção"
        icon={Crosshair}
        disabled={!ready || selectedId === null}
        onClick={() => {
          if (selectedId !== null) controllerRef.current?.centerOn(selectedId)
        }}
      />
      {ambientMotion ? (
        <ToolbarButton
          label={ambientMotionLabel(ambientMotion)}
          icon={ambientMotion.enabled ? Sparkles : Pause}
          disabled={ambientMotion.reducedBySystem}
          pressed={ambientMotion.enabled}
          onClick={ambientMotion.onToggle}
        />
      ) : null}
    </div>
  )
}
