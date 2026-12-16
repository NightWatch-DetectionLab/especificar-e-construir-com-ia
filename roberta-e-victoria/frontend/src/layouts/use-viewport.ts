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

/** Largura mínima (em rem) do cabeçalho para exibir API e tema por extenso. */
const HEADER_WIDE_QUERY = '(min-width: 48rem)'

function subscribeWide(onChange: () => void): () => void {
  if (!canMatch()) return () => undefined
  const list = window.matchMedia(HEADER_WIDE_QUERY)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}

function readWide(): boolean {
  // Sem matchMedia (ex.: jsdom) assume o cabeçalho largo.
  return canMatch() ? window.matchMedia(HEADER_WIDE_QUERY).matches : true
}

/**
 * `true` quando o cabeçalho global deve usar API e tema compactos (botões de
 * ícone). O limiar é 48 rem: em media query, `rem` segue o tamanho de fonte
 * padrão do navegador, então a ampliação de texto antecipa o modo compacto
 * (48 rem = 768 px com a fonte padrão de 16 px).
 */
export function useCompactHeader(): boolean {
  return !useSyncExternalStore(subscribeWide, readWide, () => true)
}
