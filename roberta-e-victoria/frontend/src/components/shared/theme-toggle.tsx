import { Check, Moon, Sun } from 'lucide-react'
import { useRef, type KeyboardEvent } from 'react'
import type { Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'

export interface ThemeToggleProps {
  /** Tema efetivo. O estado vive em useTheme(), acima, para não divergir entre instâncias. */
  theme: Theme
  onThemeChange: (theme: Theme) => void
  /** Cabeçalho estreito: botão de ícone único que alterna o tema. */
  compact?: boolean
  /** `nav`: sobre o cabeçalho orbital, sempre escuro (tokens --nav-*). */
  tone?: 'default' | 'nav'
  className?: string
}

const OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

export function ThemeToggle({
  theme,
  onThemeChange,
  compact = false,
  tone = 'default',
  className,
}: ThemeToggleProps) {
  const refs = useRef<Record<Theme, HTMLButtonElement | null>>({
    light: null,
    dark: null,
  })
  const nav = tone === 'nav'

  if (compact) {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    const label = next === 'dark' ? 'Usar tema escuro' : 'Usar tema claro'
    const Icon = next === 'dark' ? Moon : Sun
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        data-slot="theme-toggle"
        onClick={() => onThemeChange(next)}
        className={cn(
          'grid size-8 place-items-center rounded-md transition-colors duration-(--dur-fast) ease-out',
          nav
            ? 'text-nav-icon hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus'
            : 'text-fg-2 hover:bg-raised hover:text-fg',
          className,
        )}
      >
        <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </button>
    )
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    // Com duas opções, qualquer seta alterna para a outra.
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    onThemeChange(next)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label="Tema"
      data-slot="theme-toggle"
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex rounded-md border p-0.5',
        nav ? 'border-nav-edge bg-nav-bg' : 'border-border-strong bg-surface',
        className,
      )}
    >
      {OPTIONS.map(({ value, label }) => {
        const checked = theme === value
        const Icon = value === 'dark' ? Moon : Sun
        return (
          <button
            key={value}
            ref={(element) => {
              refs.current[value] = element
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onThemeChange(value)}
            className={cn(
              'type-label inline-flex h-7 min-w-14 flex-1 items-center justify-center gap-1.5 rounded-sm px-2 transition-colors duration-(--dur-fast) ease-out',
              nav
                ? 'focus-visible:outline-nav-focus ' +
                    (checked
                      ? 'bg-nav-active-bg font-semibold text-nav-active-text'
                      : 'text-nav-text hover:bg-nav-hover-bg hover:text-nav-hover-text')
                : checked
                  ? 'bg-accent text-fg'
                  : 'text-fg-2 hover:bg-raised hover:text-fg',
            )}
          >
            <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {label}
            {nav && checked ? (
              <Check
                data-slot="theme-check"
                className="size-3.5 text-nav-marker"
                strokeWidth={2.25}
                aria-hidden="true"
              />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
