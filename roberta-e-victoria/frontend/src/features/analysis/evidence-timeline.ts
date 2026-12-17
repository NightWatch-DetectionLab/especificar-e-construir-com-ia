import type { AuthEvent } from '@/types/events'
import type { RuleId } from '@/types/rules'
import { indexSnapshotEvents } from './evidence'
import type { AnalysisResult } from './state'

/**
 * Eventos de evidência declarados pelos alertas da resposta (`evidence_ids`),
 * resolvidos no snapshot que produziu o resultado. Sem repetição e na ordem em
 * que aparecem. IDs que não existem no snapshot são ignorados aqui (o módulo
 * Alertas é quem os exibe como "não encontrado").
 *
 * É só localização: o frontend não classifica anomalias nem decide o que é
 * evidência; usa exatamente o que a API devolveu. O custo é O(n) no lote.
 */
export function collectEvidenceEvents(
  result: AnalysisResult,
): Readonly<AuthEvent>[] {
  const ids = new Set<string>()
  for (const alert of result.response.alerts) {
    for (const id of alert.evidence_ids) ids.add(id)
  }
  if (ids.size === 0) return []

  const index = indexSnapshotEvents(result.snapshot)
  const events: Readonly<AuthEvent>[] = []
  for (const id of ids) {
    const event = index.get(id)
    if (event) events.push(event)
  }
  return events
}

export interface EvidenceMark {
  id: string
  timestamp: string
  /** Regras (ordenadas) dos alertas que citam este evento como evidência. */
  ruleIds: RuleId[]
}

/**
 * Como `collectEvidenceEvents`, mas cada evento vem com as regras dos alertas
 * que o citam (para o tooltip do gráfico). Cada evento aparece uma só vez,
 * mesmo citado por vários alertas. É só localização: nenhuma regra é aplicada.
 */
export function collectEvidenceMarks(result: AnalysisResult): EvidenceMark[] {
  const rulesById = new Map<string, Set<RuleId>>()
  for (const alert of result.response.alerts) {
    for (const id of alert.evidence_ids) {
      const rules = rulesById.get(id) ?? new Set<RuleId>()
      rules.add(alert.rule_id)
      rulesById.set(id, rules)
    }
  }
  if (rulesById.size === 0) return []

  const index = indexSnapshotEvents(result.snapshot)
  const marks: EvidenceMark[] = []
  for (const [id, rules] of rulesById) {
    const event = index.get(id)
    if (event) {
      marks.push({ id, timestamp: event.timestamp, ruleIds: [...rules].sort() })
    }
  }
  return marks
}
