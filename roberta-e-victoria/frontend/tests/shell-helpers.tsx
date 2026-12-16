import { afterEach, vi } from 'vitest'

/** Simula matchMedia por largura de janela (min-width) e por tema do sistema. */
export function mockViewport(width: number): void {
  window.matchMedia = vi.fn((query: string) => {
    // Largura mínima em px ou rem (1 rem = 16 px, a fonte padrão do navegador).
    const min = /min-width:\s*([\d.]+)(px|rem)/.exec(query)
    const minPx = min ? Number(min[1]) * (min[2] === 'rem' ? 16 : 1) : null
    return {
      matches: minPx !== null ? width >= minPx : false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }
  }) as unknown as typeof window.matchMedia
}

export function restoreViewport(): void {
  // jsdom não define matchMedia; remover devolve o estado original.
  Reflect.deleteProperty(window, 'matchMedia')
}

export function registerShellCleanup(): void {
  afterEach(() => {
    restoreViewport()
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    vi.restoreAllMocks()
  })
}
