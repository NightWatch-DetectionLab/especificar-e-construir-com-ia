import { useSyncExternalStore } from 'react'

export type Viewport = 'mobile' | 'tablet' | 'desktop'

const TABLET_QUERY = '(min-width: 768px)'
const DESKTOP_QUERY = '(min-width: 1280px)'

function canMatch(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  )
}

function read(): Viewport {
  // Sem matchMedia (ex.: jsdom) assume a largura de desktop.
  if (!canMatch()) return 'desktop'
  if (window.matchMedia(DESKTOP_QUERY).matches) return 'desktop'
  return window.matchMedia(TABLET_QUERY).matches ? 'tablet' : 'mobile'
}

function subscribe(onChange: () => void): () => void {
  if (!canMatch()) return () => undefined
  const lists = [TABLET_QUERY, DESKTOP_QUERY].map((query) =>
    window.matchMedia(query),
  )
  lists.forEach((list) => list.addEventListener('change', onChange))
  return () =>
    lists.forEach((list) => list.removeEventListener('change', onChange))
}

/** Faixa de largura do shell: < 768, 768–1279 e >= 1280 px. */
export function useViewport(): Viewport {
  return useSyncExternalStore(subscribe, read, () => 'desktop')
}
