import { LoaderCircle, Wifi, WifiOff, type LucideIcon } from 'lucide-react'
import { NavTooltip } from '@/components/ui/nav-tooltip'
import { cn } from '@/lib/utils'

export interface ApiStatusProps {
  status: 'checking' | 'online' | 'offline'
  version?: string
  onRetry: () => void
  /** Sidebar recolhida: só o ícone, com tooltip. */
  collapsed?: boolean
  /** `nav`: sobre a sidebar escura; o estado é dado por ícone e texto, não por cor. */
  tone?: 'default' | 'nav'
  className?: string
}

/*
  Disponibilidade da API (apresentação). Cor nunca é o único sinal: cada
  estado tem ícone e texto próprios. Sobre a sidebar (sempre escura) usa os
  tokens --nav-*, já medidos para esse fundo; ok/err ficam para o tom padrão.
*/
export function ApiStatus({
  status,
  version,
  onRetry,
  collapsed = false,
  tone = 'default',
  className,
}: ApiStatusProps) {
  const nav = tone === 'nav'
  const text =
    status === 'checking'
      ? 'Verificando API…'
      : status === 'online'
        ? version
          ? `API conectada · v${version}`
          : 'API conectada'
        : 'API indisponível'
  const Icon: LucideIcon =
    status === 'checking' ? LoaderCircle : status === 'online' ? Wifi : WifiOff
  const iconColor = nav
    ? 'text-nav-icon'
    : status === 'online'
      ? 'text-ok'
      : status === 'offline'
        ? 'text-err'
        : 'text-fg-2'
  const textColor = nav ? 'text-nav-text' : 'text-fg'

  const icon = (
    <Icon
      className={cn(
        'size-4 shrink-0',
        iconColor,
        status === 'checking' && 'animate-spin motion-reduce:animate-none',
      )}
      strokeWidth={1.75}
      aria-hidden="true"
    />
  )

  const retryLabel = 'Tentar novamente'

  if (collapsed) {
    const tooltip = status === 'offline' ? `${text} · ${retryLabel}` : text
    const frame =
      'grid size-10 place-items-center rounded-md focus-visible:outline-nav-focus'
    return (
      <NavTooltip label={tooltip} className={className}>
        {status === 'offline' ? (
          <button
            type="button"
            aria-label={`${text}. ${retryLabel}`}
            onClick={onRetry}
            className={cn(
              frame,
              'transition-colors duration-(--dur-fast) ease-out hover:bg-nav-hover-bg',
            )}
          >
            {icon}
          </button>
        ) : (
          // Focável só para o tooltip aparecer ao foco; o texto vai por role="status".
          <span
            role="status"
            tabIndex={0}
            data-slot="api-status"
            data-status={status}
            className={frame}
          >
            {icon}
            <span className="sr-only">{text}</span>
          </span>
        )}
      </NavTooltip>
    )
  }

  return (
    <div
      data-slot="api-status"
      data-status={status}
      className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}
    >
      <span
        role="status"
        className={cn('type-body-secondary flex items-center gap-2', textColor)}
      >
        {icon}
        <span>{text}</span>
      </span>
      {status === 'offline' ? (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            'type-label inline-flex h-7 items-center rounded-sm px-2 underline underline-offset-2 transition-colors duration-(--dur-fast) ease-out',
            nav
              ? 'text-nav-text hover:bg-nav-hover-bg hover:text-nav-hover-text focus-visible:outline-nav-focus'
              : 'text-accent-text hover:bg-raised',
          )}
        >
          {retryLabel}
        </button>
      ) : null}
    </div>
  )
}
