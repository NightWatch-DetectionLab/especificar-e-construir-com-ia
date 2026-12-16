import type { ReactNode } from 'react'
import { StatePanel, type StatePanelVariant } from '@/components/ui/state-panel'
import type { AnalysisFailure } from '@/features/analysis/state'
import type { ErrorDetail } from '@/types/api'

interface FailureCopy {
  variant: StatePanelVariant
  title: string
  description: string
  details?: ErrorDetail[]
  requestId?: string
}

function describeFailure(error: AnalysisFailure): FailureCopy {
  switch (error.kind) {
    case 'api': {
      const base: FailureCopy = {
        variant:
          error.status === 400 || error.status === 413 || error.status === 422
            ? 'validation-error'
            : 'unexpected-error',
        title:
          error.status === 413
            ? 'Lote grande demais para a API'
            : error.status >= 500
              ? 'A API não conseguiu concluir a análise'
              : 'A API rejeitou o lote',
        description: `${error.message} (código ${error.code}, HTTP ${error.status})`,
        details: error.details,
      }
      return error.requestId ? { ...base, requestId: error.requestId } : base
    }
    case 'http':
    case 'invalid-response': {
      const base: FailureCopy = {
        variant: 'unexpected-error',
        title:
          error.kind === 'http'
            ? 'A API respondeu com erro inesperado'
            : 'Resposta incompatível da API',
        description: error.message,
      }
      return error.requestId ? { ...base, requestId: error.requestId } : base
    }
    case 'network':
      return {
        variant: 'communication-error',
        title: 'Falha de comunicação com a API',
        description: `${error.message} Nenhum resultado foi produzido; tente novamente.`,
      }
    case 'configuration':
      return {
        variant: 'communication-error',
        title: 'API não configurada',
        description: error.message,
      }
    case 'cancelled':
      return {
        variant: 'cancelled',
        title: 'Análise cancelada',
        description: 'Nenhum resultado foi produzido por esta execução.',
      }
    case 'event-limit':
    case 'body-limit':
      return {
        variant: 'validation-error',
        title:
          error.kind === 'event-limit'
            ? 'Lote acima do limite de eventos'
            : 'Lote acima do limite de tamanho',
        description: `${error.message} A requisição não foi enviada à API.`,
      }
    case 'invalid-request':
      return {
        variant: 'validation-error',
        title: 'Requisição inválida',
        description: `${error.message} A requisição não foi enviada à API.`,
      }
    case 'unexpected':
      return {
        variant: 'unexpected-error',
        title: 'Erro inesperado',
        description: error.message,
      }
  }
}

export interface FailurePanelProps {
  error: AnalysisFailure
  actions?: ReactNode
  headingLevel?: 2 | 3
}

/** Rejeição (400/413/422, limites de envio) ou falha (transporte, 5xx, inesperado). */
export function FailurePanel({
  error,
  actions,
  headingLevel,
}: FailurePanelProps) {
  const copy = describeFailure(error)
  return (
    <StatePanel
      variant={copy.variant}
      title={copy.title}
      description={copy.description}
      {...(copy.details ? { details: copy.details } : {})}
      {...(copy.requestId ? { requestId: copy.requestId } : {})}
      {...(actions ? { actions } : {})}
      {...(headingLevel ? { headingLevel } : {})}
    />
  )
}
