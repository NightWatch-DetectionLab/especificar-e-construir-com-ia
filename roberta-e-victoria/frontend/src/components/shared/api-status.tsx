import { LoaderCircle, Wifi, WifiOff, type LucideIcon } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/utils'

export interface ApiStatusProps {
  status: 'checking' | 'online' | 'offline'
  version?: string
  onRetry: () => void
  /** Botão de ícone que abre um painel com o texto do estado (cabeçalho estreito). */
  compact?: boolean
  /** `nav`: sobre o cabeçalho orbital (sempre escuro); o estado é dado por ícone e texto, não por cor. */
  tone?: 'default' | 'nav'
  className?: string
}

const ICONS: Record<ApiStatusProps['status'], LucideIcon> = {
  checking: LoaderCircle,
  online: Wifi,
  offline: WifiOff,
}

function statusText(status: ApiStatusProps['status'], version?: string) {
  return status === 'checking'
    ? 'Verificando API…'
    : status === 'online'
      ? version
        ? `API conectada · v${version}`
        : 'API conectada'
      : 'API indisponível'
}

const RETRY_LABEL = 'Tentar novamente'

/*
  Disponibilidade da API (apresentação). Cor nunca é o único sinal: cada
  estado tem ícone (forma) e texto próprios. Sobre o cabeçalho (sempre escuro)
  usa os tokens --nav-*, já medidos para esse fundo. Em modo compacto o texto
  fica num painel aberto por toque/Enter, sem depender de tooltip.
*/
export function ApiStatus({
  status,
  version,
  onRetry,
  compact = false,
  tone = 'default',
  className,
}: ApiStatusProps) {
  const nav = tone === 'nav'
  const text = statusText(status, version)
  const Icon = ICONS[status]
  const iconColor = nav
    ? 'text-nav-icon'
    : status === 'online'
      ? 'text-ok'
      : status === 'offline'
        ? 'text-err'
        : 'text-fg-2'

  const icon = (size: string) => (
    <Icon
      className={cn(
        size,
        'shrink-0',
        iconColor,
        status === 'checking' && 'animate-spin motion-reduce:animate-none',
      )}
      strokeWidth={1.75}
      aria-hidden="true"
    />
  )

  if (compact) {
    return (
      <CompactApiStatus
        status={status}
        text={text}
        icon={icon('size-5')}
        onRetry={onRetry}
        nav={nav}
        className={className}
      />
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
        className={cn(
          'type-body-secondary flex items-center gap-2',
          nav ? 'text-nav-text' : 'text-fg',
        )}
      >
        {icon('size-4')}
        <span>{text}</span>
      </span>
      {status === 'offline' ? (
        <RetryButton onRetry={onRetry} nav={nav} />
      ) : null}
    </div>
  )
}

function RetryButton({ onRetry, nav }: { onRetry: () => void; nav: boolean }) {
  return (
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
      {RETRY_LABEL}
    </button>
  )
}

interface CompactApiStatusProps {
  status: ApiStatusProps['status']
  text: string
  icon: ReactNode
  onRetry: () => void
  nav: boolean
  className?: string
}

function CompactApiStatus({
  status,
  text,
  icon,
  onRetry,
  nav,
  className,
}: CompactApiStatusProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Clique ou toque fora do painel fecha, sem mexer no foco.
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || !open) return
    // Fecha só o painel: o Esc não chega ao drawer de navegação.
    event.stopPropagation()
    setOpen(false)
    buttonRef.current?.focus()
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget
    // Foco indo para outro controle (Tab) fecha; sem destino (clique) não.
    if (next instanceof Node && !rootRef.current?.contains(next)) {
      setOpen(false)
    }
  }

  return (
    <div
      ref={rootRef}
      data-slot="api-status"
      data-status={status}
      data-compact
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      className={cn('relative', className)}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Status da API: ${text}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className={cn(
          'grid size-8 place-items-center rounded-md transition-colors duration-(--dur-fast) ease-out',
          nav
            ? 'hover:bg-nav-hover-bg focus-visible:outline-nav-focus'
            : 'hover:bg-raised',
        )}
      >
        {icon}
      </button>
      {/* Mudanças de estado continuam anunciadas com o painel fechado. */}
      <span role="status" className="sr-only">
        {text}
      </span>
      <div
        id={panelId}
        hidden={!open}
        data-slot="api-status-panel"
        className={cn(
          'absolute top-full right-0 z-10 mt-2 flex w-max max-w-[min(18rem,calc(100vw-1.5rem))] flex-col items-start gap-1 rounded-md border p-3 shadow-(--shadow-overlay)',
          nav
            ? 'border-nav-edge bg-nav-raised text-nav-text'
            : 'border-border bg-popover text-fg',
        )}
      >
        <p className="type-body-secondary">{text}</p>
        {status === 'offline' ? (
          <RetryButton onRetry={onRetry} nav={nav} />
        ) : null}
      </div>
    </div>
  )
}
