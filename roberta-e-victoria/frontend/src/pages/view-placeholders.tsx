import { StatePanel } from '@/components/ui/state-panel'
import { VIEWS, type ViewId } from '@/layouts/views'

/*
  Conteúdo inicial das visões (ds-essencial v0.2, seção 7 do handoff). São
  placeholders honestos: explicam o que falta e não mostram dados. O conteúdo
  real entra nas fatias funcionais.
*/
const EMPTY_CONTENT: Record<ViewId, { title: string; description: string }> = {
  batch: {
    title: 'Nenhum lote carregado',
    description: 'Escolha uma amostra oficial para começar a análise.',
  },
  result: {
    title: 'Nenhuma análise executada',
    description:
      'Carregue um lote e execute a análise para ver métricas e alertas.',
  },
  alerts: {
    title: 'Nenhuma análise executada',
    description: 'Os alertas e as evidências aparecem após a execução.',
  },
  events: {
    title: 'Nenhuma análise executada',
    description: 'A tabela mostra o lote enviado na última análise.',
  },
  validation: {
    title: 'Sem validação de cenário',
    description:
      'Esta execução não informou alvos esperados para nenhuma regra.',
  },
}

export interface ViewPlaceholderProps {
  view: ViewId
  /** Há lote ou execução no estado da análise: o vazio deixaria de ser verdadeiro. */
  hasAnalysisState: boolean
}

export function ViewPlaceholder({
  view,
  hasAnalysisState,
}: ViewPlaceholderProps) {
  const icon = VIEWS[view].icon
  const content = hasAnalysisState
    ? {
        title: 'Conteúdo em construção',
        description: 'Esta visão será conectada ao estado da análise.',
      }
    : EMPTY_CONTENT[view]

  return (
    <StatePanel
      variant="empty"
      icon={icon}
      title={content.title}
      description={content.description}
      className="max-w-2xl"
    />
  )
}
