import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

/** Única chave de armazenamento do navegador usada pela interface. */
export const THEME_STORAGE_KEY = 'nightwatch-theme'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const THEME_TRANSITION_CLASS = 'theme-transition'
/** Mantém em sincronia com --dur-theme (550 ms) em tokens.css. */
const THEME_TRANSITION_MS = 550

let transitionTimer: ReturnType<typeof setTimeout> | undefined

function matches(query: string): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(query).matches
  )
}

/** Lê só a preferência visual salva; qualquer falha de acesso vira "sem escolha". */
export function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

/** Grava somente "light" ou "dark". Falhas de armazenamento não quebram a interface. */
export function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Armazenamento indisponível: a escolha vale só para a sessão.
  }
}

export function getSystemTheme(): Theme {
  return matches(DARK_QUERY) ? 'dark' : 'light'
}

export function prefersReducedMotion(): boolean {
  return matches(REDUCED_MOTION_QUERY)
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

/**
 * Ativa a transição de cor do tema por --dur-theme. Não faz nada com
 * movimento reduzido, então a troca é instantânea.
 */
export function startThemeTransition(): void {
  if (prefersReducedMotion()) return
  const root = document.documentElement
  root.classList.add(THEME_TRANSITION_CLASS)
  clearTimeout(transitionTimer)
  transitionTimer = setTimeout(() => {
    root.classList.remove(THEME_TRANSITION_CLASS)
  }, THEME_TRANSITION_MS)
}

export interface UseTheme {
  /** Tema efetivo (escolha manual, ou sistema quando não houver escolha). */
  theme: Theme
  /** Escolha manual salva, ou null quando o tema acompanha o sistema. */
  preference: Theme | null
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

export function useTheme(): UseTheme {
  const [preference, setPreference] = useState<Theme | null>(readStoredTheme)
  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme)
  const theme = preference ?? systemTheme

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(DARK_QUERY)
    const onChange = (event: MediaQueryListEvent) =>
      setSystemTheme(event.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    startThemeTransition()
    storeTheme(next)
    setPreference(next)
  }, [])

  const toggleTheme = useCallback(
    () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    [setTheme, theme],
  )

  return { theme, preference, setTheme, toggleTheme }
}
