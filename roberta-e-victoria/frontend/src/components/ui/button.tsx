import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps, MouseEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/*
  Button do design system essencial v0.2.
  Cores: primary usa --primary (nunca o --accent da baseline). O foco vem do
  :focus-visible global (outline 2 px, offset 2 px). Estados: hover e pressed
  compartilham o mesmo fundo; desabilitado e carregando bloqueiam a ação.
*/
const buttonVariants = cva(
  'type-button inline-flex shrink-0 items-center justify-center gap-2 rounded-md border whitespace-nowrap transition-colors duration-(--dur-fast) ease-out disabled:cursor-not-allowed disabled:border-border disabled:text-fg-3 aria-disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'border-transparent bg-primary text-primary-foreground hover:bg-accent-hover active:bg-accent-hover disabled:bg-inset disabled:hover:bg-inset',
        secondary:
          'border-border-strong bg-surface text-fg hover:bg-raised active:bg-raised disabled:bg-surface disabled:hover:bg-surface',
        ghost:
          'border-transparent bg-transparent text-fg hover:bg-raised active:bg-raised disabled:bg-transparent disabled:hover:bg-transparent',
        'danger-outline':
          'border-err bg-transparent text-err hover:bg-err-bg active:bg-err-bg disabled:bg-transparent disabled:hover:bg-transparent',
      },
      size: {
        sm: 'h-8 px-3',
        md: 'h-9 px-3.5',
        lg: 'h-10 px-4',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

export interface ButtonProps
  extends
    Omit<ComponentProps<'button'>, 'children'>,
    VariantProps<typeof buttonVariants> {
  children: ReactNode
  /** Ícone opcional à esquerda (16 px, decorativo). */
  icon?: ReactNode
  /** Bloqueia a ação, marca aria-busy e troca o rótulo por loadingLabel. */
  loading?: boolean
  /** Rótulo exibido durante o carregamento (ex.: "Analisando…"). */
  loadingLabel?: string
}

export function Button({
  variant,
  size,
  icon,
  loading = false,
  loadingLabel,
  className,
  type = 'button',
  onClick,
  children,
  ...props
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  return (
    <button
      data-slot="button"
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      onClick={handleClick}
      {...props}
    >
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      {/* Os dois rótulos ocupam a mesma célula: a largura é a do maior e não muda no loading. */}
      <span className="inline-grid">
        <span
          className={cn(
            'col-start-1 row-start-1',
            loading && loadingLabel !== undefined && 'invisible',
          )}
          aria-hidden={(loading && loadingLabel !== undefined) || undefined}
        >
          {children}
        </span>
        {loadingLabel !== undefined ? (
          <span
            className={cn('col-start-1 row-start-1', !loading && 'invisible')}
            aria-hidden={!loading || undefined}
          >
            {loadingLabel}
          </span>
        ) : null}
      </span>
    </button>
  )
}
