import { Check, Copy } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export type TechValueKind =
  'ip' | 'username' | 'event-id' | 'timestamp' | 'param'

export type TechValueContext = 'table' | 'detail'

const KIND_LABELS: Record<TechValueKind, string> = {
  ip: 'IP',
  username: 'conta',
  'event-id': 'ID do evento',
  timestamp: 'horário',
  param: 'parâmetro',
}

/** Acima deste tamanho, na tabela, o valor é truncado no meio. */
const TABLE_MAX_LENGTH = 32
const HEAD_LENGTH = 16
const TAIL_LENGTH = 12
const FEEDBACK_MS = 2500

type CopyStatus = 'idle' | 'copied' | 'failed'

export interface TechValueProps {
  value: string
  kind: TechValueKind
  context: TechValueContext
  /** Botão "Copiar". Padrão: true no detalhe; na tabela só aparece se truncado ou se pedido. */
  copyable?: boolean
  /**
   * Quando false, o botão de copiar sai da ordem de tabulação (continua
   * clicável e focável por script). Para tabelas densas, com navegação própria.
   */
  copyTabStop?: boolean
  /** Classes extras do botão de copiar (ex.: revelar só no hover/foco). */
  copyButtonClassName?: string
  /**
   * Rótulo contextual opcional que substitui o tipo genérico nos nomes
   * acessíveis e no tooltip (ex.: "ID da requisição" em vez de "parâmetro").
   */
  accessibleLabel?: string
  /** Complemento em texto secundário (ex.: "UTC"). */
  suffix?: string
  className?: string
}

function truncateMiddle(value: string): string {
  return `${value.slice(0, HEAD_LENGTH)}…${value.slice(-TAIL_LENGTH)}`
}

/**
 * Identificador técnico (IP, conta, ID, horário, parâmetro) sempre em mono.
 * No detalhe o valor é inteiro; na tabela só trunca acima de 32 caracteres, e
 * o valor completo fica no nome acessível, no tooltip e no botão de copiar.
 */
export function TechValue({
  value,
  kind,
  context,
  copyable,
  copyTabStop = true,
  copyButtonClassName,
  accessibleLabel,
  suffix,
  className,
}: TechValueProps) {
  const tooltipId = useId()
  const [status, setStatus] = useState<CopyStatus>('idle')
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const truncated = context === 'table' && value.length > TABLE_MAX_LENGTH
  const showButton = truncated || (copyable ?? context === 'detail')
  const label = accessibleLabel?.trim() || KIND_LABELS[kind]
  // Falha: o tooltip permanece aberto para o valor poder ser selecionado à mão.
  const tooltipVisible =
    (hovered || focused || status === 'failed') && !dismissed

  async function copy() {
    clearTimeout(timer.current)
    // Reinicia o estado para que copiar de novo seja anunciado outra vez.
    setStatus('idle')
    try {
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('failed')
      setDismissed(false)
    }
    timer.current = setTimeout(() => setStatus('idle'), FEEDBACK_MS)
  }

  const announcement =
    status === 'copied'
      ? `Valor copiado: ${label}`
      : status === 'failed'
        ? `Não foi possível copiar ${label}`
        : ''

  return (
    <span
      data-slot="tech-value"
      className={cn(
        'inline-flex max-w-full items-center gap-1 align-middle',
        className,
      )}
    >
      <span
        className={cn(
          'type-code text-fg',
          context === 'detail'
            ? '[overflow-wrap:anywhere]'
            : 'whitespace-nowrap',
        )}
      >
        {truncated ? (
          <>
            <span aria-hidden="true">{truncateMiddle(value)}</span>
            <span className="sr-only">{value}</span>
          </>
        ) : (
          value
        )}
      </span>
      {suffix ? <span className="type-helper text-fg-2">{suffix}</span> : null}
      {showButton ? (
        <span
          className="relative inline-flex"
          onMouseEnter={() => {
            setHovered(true)
            setDismissed(false)
          }}
          onMouseLeave={() => setHovered(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && tooltipVisible) setDismissed(true)
          }}
        >
          <button
            type="button"
            data-slot="copy-button"
            tabIndex={copyTabStop ? undefined : -1}
            aria-label={`Copiar ${label} ${value}`}
            className={cn(
              'inline-grid size-7 shrink-0 place-items-center rounded-sm text-fg-2 transition-colors duration-(--dur-fast) ease-out hover:bg-raised hover:text-fg active:bg-raised',
              copyButtonClassName,
            )}
            onClick={copy}
            onFocus={() => {
              setFocused(true)
              setDismissed(false)
            }}
            onBlur={() => setFocused(false)}
          >
            {status === 'copied' ? (
              <Check className="size-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          {tooltipVisible ? (
            <span
              id={tooltipId}
              role="tooltip"
              className="absolute top-full left-0 z-10 mt-1 w-max max-w-[min(32rem,80vw)] rounded-md border border-border bg-popover px-2 py-1.5 text-popover-foreground shadow-(--shadow-overlay) select-text"
            >
              {truncated || status === 'failed' ? (
                <span className="type-code [overflow-wrap:anywhere]">
                  {value}
                </span>
              ) : (
                <span className="type-tooltip">Copiar {label}</span>
              )}
            </span>
          ) : null}
        </span>
      ) : null}
      {showButton ? (
        <span className="sr-only" aria-live="polite" role="status">
          {announcement}
        </span>
      ) : null}
    </span>
  )
}
