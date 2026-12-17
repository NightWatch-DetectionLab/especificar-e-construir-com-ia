import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FoundationPage } from '@/pages/FoundationPage'
import { THEME_STORAGE_KEY, readStoredTheme, useTheme } from '@/lib/theme'

type Listener = (event: { matches: boolean }) => void

interface MediaState {
  dark: boolean
  reduced: boolean
  listeners: Set<Listener>
}

function mockMedia(
  initial: Partial<Pick<MediaState, 'dark' | 'reduced'>> = {},
) {
  const state: MediaState = {
    dark: initial.dark ?? false,
    reduced: initial.reduced ?? false,
    listeners: new Set(),
  }
  window.matchMedia = vi.fn((query: string) => ({
    get matches() {
      return query.includes('prefers-color-scheme')
        ? state.dark
        : query.includes('prefers-reduced-motion')
          ? state.reduced
          : false
    },
    media: query,
    addEventListener: (_: string, listener: Listener) => {
      if (query.includes('prefers-color-scheme')) state.listeners.add(listener)
    },
    removeEventListener: (_: string, listener: Listener) =>
      state.listeners.delete(listener),
  })) as unknown as typeof window.matchMedia
  return {
    setSystemDark(value: boolean) {
      state.dark = value
      act(() =>
        state.listeners.forEach((listener) => listener({ matches: value })),
      )
    },
  }
}

const root = document.documentElement

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  root.className = ''
})

afterEach(() => {
  vi.useRealTimers()
  // @ts-expect-error restaura o ambiente sem matchMedia do jsdom
  delete window.matchMedia
})

describe('tema claro/escuro', () => {
  it('na primeira visita acompanha o sistema, sem gravar nada', () => {
    mockMedia({ dark: true })
    const { result } = renderHook(() => useTheme())

    expect(result.current.theme).toBe('dark')
    expect(result.current.preference).toBeNull()
    expect(root).toHaveClass('dark')
    expect(window.localStorage).toHaveLength(0)
  })

  it('sem sistema escuro aplica o tema claro', () => {
    mockMedia({ dark: false })
    root.classList.add('dark')
    const { result } = renderHook(() => useTheme())

    expect(result.current.theme).toBe('light')
    expect(root).not.toHaveClass('dark')
  })

  it('a escolha salva prevalece sobre o sistema', () => {
    mockMedia({ dark: true })
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
    const { result } = renderHook(() => useTheme())

    expect(result.current.theme).toBe('light')
    expect(root).not.toHaveClass('dark')
  })

  it('valores inválidos salvos são ignorados', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'azul')

    expect(readStoredTheme()).toBeNull()
  })

  it('acompanha mudanças do sistema só enquanto não há escolha manual', () => {
    const media = mockMedia({ dark: false })
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('light')

    media.setSystemDark(true)
    expect(result.current.theme).toBe('dark')
    expect(root).toHaveClass('dark')

    act(() => result.current.setTheme('light'))
    media.setSystemDark(false)
    media.setSystemDark(true)
    expect(result.current.theme).toBe('light')
    expect(root).not.toHaveClass('dark')
  })

  it('persiste somente a preferência visual, numa única chave', () => {
    mockMedia()
    const { result } = renderHook(() => useTheme())

    act(() => result.current.toggleTheme())

    expect(result.current.theme).toBe('dark')
    expect(root).toHaveClass('dark')
    expect(window.localStorage).toHaveLength(1)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(window.sessionStorage).toHaveLength(0)
  })

  it('segue funcionando se o armazenamento falhar', () => {
    mockMedia()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    const { result } = renderHook(() => useTheme())

    act(() => result.current.setTheme('dark'))

    expect(result.current.theme).toBe('dark')
    expect(root).toHaveClass('dark')
    vi.restoreAllMocks()
  })

  it('ativa a classe de transição por --dur-theme e a remove depois', () => {
    vi.useFakeTimers()
    mockMedia({ reduced: false })
    const { result } = renderHook(() => useTheme())

    act(() => result.current.setTheme('dark'))
    expect(root).toHaveClass('theme-transition')

    act(() => {
      vi.advanceTimersByTime(600)
    })
    expect(root).not.toHaveClass('theme-transition')
  })

  it('com prefers-reduced-motion a troca é instantânea, sem classe de transição', () => {
    mockMedia({ reduced: true })
    const { result } = renderHook(() => useTheme())

    act(() => result.current.setTheme('dark'))

    expect(root).toHaveClass('dark')
    expect(root).not.toHaveClass('theme-transition')
  })

  it('a FoundationPage alterna o tema e persiste a escolha', () => {
    mockMedia()
    render(<FoundationPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Alternar tema' }))

    expect(root).toHaveClass('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })
})
