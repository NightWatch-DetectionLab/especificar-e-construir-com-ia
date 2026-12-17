import { OFFICIAL_SAMPLES } from './samples'
import type { BatchOrigin, OfficialSampleId } from './types'

/** Cenário padrão da experiência inicial: o lote completo, com as três regras e validação. */
export const DEMO_SAMPLE_ID: OfficialSampleId =
  '04_cenario_completo_com_validacao'

export function demoOrigin(): BatchOrigin {
  const sample = OFFICIAL_SAMPLES.find((s) => s.id === DEMO_SAMPLE_ID)
  return {
    kind: 'sample',
    sampleId: DEMO_SAMPLE_ID,
    title: sample?.title ?? DEMO_SAMPLE_ID,
  }
}
