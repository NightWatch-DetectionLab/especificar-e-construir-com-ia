import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  readCanvasPalette,
  samePalette,
  type CanvasPalette,
} from './canvas-palette'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined
  const query = window.matchMedia(REDUCED_MOTION_QUERY)
  if (typeof query.addEventListener !== 'function') return () => undefined
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

function reducedMotionSnapshot(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  )
}

/** Acompanha `prefers-reduced-motion: reduce`, inclusive mudanças em execução. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionSnapshot,
    () => false,
  )
}

/**
 * Cores do canvas a partir dos tokens. Relê quando a classe `dark` do <html>
 * muda (troca de tema), sem reiniciar o grafo.
 */
export function useCanvasPalette(): CanvasPalette {
  const [palette, setPalette] = useState<CanvasPalette>(() =>
    readCanvasPalette(),
  )
  useEffect(() => {
    const root = document.documentElement
    const refresh = () => {
      const next = readCanvasPalette(root)
      setPalette((current) => (samePalette(current, next) ? current : next))
    }
    refresh()
    if (typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(refresh)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return palette
}
