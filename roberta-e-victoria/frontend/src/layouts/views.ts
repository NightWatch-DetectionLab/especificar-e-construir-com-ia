import {
  ClipboardCheck,
  FileJson,
  Gauge,
  Rows3,
  Telescope,
  type LucideIcon,
} from 'lucide-react'

export type ViewId = 'batch' | 'result' | 'alerts' | 'events' | 'validation'

export interface ViewDefinition {
  id: ViewId
  title: string
  icon: LucideIcon
}

export interface NavGroupDefinition {
  id: string
  label: string
  views: readonly ViewId[]
}

export const VIEWS: Record<ViewId, ViewDefinition> = {
  batch: { id: 'batch', title: 'Lote', icon: FileJson },
  result: { id: 'result', title: 'Resultado', icon: Gauge },
  alerts: { id: 'alerts', title: 'Alertas e evidências', icon: Telescope },
  events: { id: 'events', title: 'Eventos', icon: Rows3 },
  validation: {
    id: 'validation',
    title: 'Validação de cenário',
    icon: ClipboardCheck,
  },
}

export const NAV_GROUPS: readonly NavGroupDefinition[] = [
  { id: 'analysis', label: 'Análise', views: ['batch', 'result'] },
  { id: 'investigation', label: 'Investigação', views: ['alerts', 'events'] },
  { id: 'verification', label: 'Verificação', views: ['validation'] },
]
