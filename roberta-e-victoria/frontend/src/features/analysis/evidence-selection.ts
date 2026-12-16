import type { EventId } from '@/types/events'

/*
  Contrato entre as funcionalidades `alerts` e `events` (mantido pelo líder).
  Só trafegam IDs de eventos e a identificação local do alerta
  (`identifyAlerts`: "<executionId>:<posição original>"). Nenhuma das duas
  features importa a outra: a página as conecta por este tipo.
*/
export interface EvidenceSelection {
  /** `localId` do alerta de origem, de `identifyAlerts`. */
  readonly alertLocalId: string
  /** IDs em `evidence_ids`, na ordem da API; podem não existir no snapshot. */
  readonly eventIds: readonly EventId[]
}
