import {
  FileJson,
  LayoutDashboard,
  Orbit,
  Rows3,
  SlidersHorizontal,
  Telescope,
  type LucideIcon,
} from 'lucide-react'

export type ViewId =
  'panel' | 'events' | 'alerts' | 'observatory' | 'rules' | 'samples'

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
  panel: { id: 'panel', title: 'Painel', icon: LayoutDashboard },
  events: { id: 'events', title: 'Eventos', icon: Rows3 },
  alerts: { id: 'alerts', title: 'Alertas', icon: Telescope },
  observatory: { id: 'observatory', title: 'Observatório', icon: Orbit },
  rules: {
    id: 'rules',
    title: 'Regras de detecção',
    icon: SlidersHorizontal,
  },
  samples: { id: 'samples', title: 'Amostras e importação', icon: FileJson },
}

/**
 * O Observatório só entra na navegação de produção quando estiver operacional
 * (grafo interativo integrado e verificado). Enquanto for `false`, a visão
 * existe no tipo, mas não aparece no menu nem pode ser ativada.
 */
export const OBSERVATORY_OPERATIONAL = true

export function buildNavGroups(
  observatoryOperational: boolean,
): readonly NavGroupDefinition[] {
  return [
    { id: 'analysis', label: 'Análise', views: ['panel', 'events'] },
    {
      id: 'investigation',
      label: 'Investigação',
      views: observatoryOperational ? ['alerts', 'observatory'] : ['alerts'],
    },
    { id: 'lab', label: 'Laboratório', views: ['rules', 'samples'] },
  ]
}

export const NAV_GROUPS: readonly NavGroupDefinition[] = buildNavGroups(
  OBSERVATORY_OPERATIONAL,
)
