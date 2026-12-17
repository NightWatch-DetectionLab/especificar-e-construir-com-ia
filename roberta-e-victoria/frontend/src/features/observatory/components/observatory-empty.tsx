import ornament from '@/assets/illustrations/orbitas-operacional-escuro.svg'
import { StatePanel } from '@/components/ui/state-panel'
import type { EmptyReason } from '../types'

const COPY: Readonly<
  Record<
    EmptyReason | 'running',
    {
      title: string
      description: string
      variant: 'empty' | 'no-alerts'
    }
  >
> = {
  'no-result': {
    title: 'Nenhuma análise concluída',
    description:
      'Execute uma análise para explorar as relações entre alertas, eventos, IPs e contas.',
    variant: 'empty',
  },
  running: {
    title: 'Análise em andamento',
    description:
      'O grafo aparece quando a análise terminar. Ele só usa os dados desta execução.',
    variant: 'empty',
  },
  'execution-failed': {
    title: 'Sem resultado para exibir',
    description:
      'A última execução falhou ou foi rejeitada: não há relações para exibir. Corrija o problema indicado e execute a análise de novo.',
    variant: 'empty',
  },
  'empty-batch': {
    title: 'Lote vazio',
    description:
      'O lote enviado não tem eventos: não há relações para exibir. Isso é diferente de uma análise sem alertas.',
    variant: 'empty',
  },
  'no-alerts': {
    title: 'Nenhum alerta gerado',
    description:
      'A análise foi concluída sem alertas. É um resultado válido: não há relações a investigar nesta execução.',
    variant: 'no-alerts',
  },
}

export interface ObservatoryEmptyProps {
  reason: EmptyReason
  /** Distingue "ainda analisando" de "nenhuma análise". */
  running?: boolean
}

/**
 * Estado vazio sobre a superfície orbital, com o grafismo oficial de
 * órbitas como ornamento decorativo (sem texto próprio e fora da leitura).
 */
export function ObservatoryEmpty({
  reason,
  running = false,
}: ObservatoryEmptyProps) {
  const copy = COPY[running ? 'running' : reason]
  return (
    <div
      data-slot="observatory-empty"
      data-empty={running ? 'running' : reason}
      className="relative overflow-hidden rounded-lg border border-border-strong bg-(--obs-bg) p-4 sm:p-8"
    >
      <img
        src={ornament}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 size-full object-cover opacity-35 select-none"
      />
      <StatePanel
        variant={copy.variant}
        title={copy.title}
        description={copy.description}
        headingLevel={2}
        className="relative max-w-2xl"
      />
    </div>
  )
}
