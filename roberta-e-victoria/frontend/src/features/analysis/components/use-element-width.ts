import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Largura do conteúdo de um elemento, atualizada por ResizeObserver.
 * Ambientes sem ResizeObserver (jsdom) ficam com `fallback`; larguras zero
 * (elemento oculto) são ignoradas para não colapsar o desenho.
 */
export function useElementWidth<T extends HTMLElement>(
  fallback: number,
): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [width, setWidth] = useState(fallback)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0
      if (next > 0) setWidth(Math.round(next))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width]
}
