import { useEffect, useRef } from 'react'
import { AtmosphereController } from './atmosphere'
import type { CanvasPalette } from './canvas-palette'
import type { CameraChannel } from './canvas-types'

export interface AtmosphereLayerProps {
  palette: CanvasPalette
  /** Transformação da câmera, publicada pelo canvas de dados (sem renderizar o React). */
  camera: CameraChannel
  /** Deriva e parallax ligados; desligado, o fundo fica estático. */
  motion: boolean
}

/*
  Camada atmosférica: um <canvas> irmão e atrás do canvas de dados, decorativo
  (`aria-hidden`), sem interação (`pointer-events-none`). O React só monta o
  elemento e repassa a paleta e a chave de movimento (mudam raramente); o laço
  de quadros, a câmera e o redimensionamento vivem no `AtmosphereController`,
  fora do React: nenhum estado muda por quadro.
*/
export function AtmosphereLayer({
  palette,
  camera,
  motion,
}: AtmosphereLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<AtmosphereController | null>(null)
  const latest = useRef({ palette, motion })

  useEffect(() => {
    latest.current = { palette, motion }
    controllerRef.current?.setPalette(palette)
    controllerRef.current?.setMotion(motion)
  }, [palette, motion])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = new AtmosphereController({
      canvas,
      camera,
      palette: latest.current.palette,
      motion: latest.current.motion,
    })
    controllerRef.current = controller
    const measure = () =>
      controller.resize(canvas.clientWidth, canvas.clientHeight)
    measure()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(canvas)
    return () => {
      observer?.disconnect()
      controller.dispose()
      controllerRef.current = null
    }
  }, [camera])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-slot="observatory-atmosphere"
      className="pointer-events-none absolute inset-0 size-full"
    />
  )
}
