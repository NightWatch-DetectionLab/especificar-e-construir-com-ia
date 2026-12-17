import type { AnalysisResult, AnalysisState } from '@/features/analysis/state'
import { isAnalyzeResponse } from '@/services/api/response-guards'
import type { Alert, AnalyzeResponse } from '@/types/analysis'
import { readExample } from './fixtures/api-examples'
import { draft } from './results-helpers'

export const SAMPLES = {
  '01': '01_forca_bruta.json',
  '02': '02_sucesso_apos_falhas.json',
  '03': '03_login_fora_do_horario.json',
  '04': '04_cenario_completo_com_validacao.json',
  '05': '05_sem_alertas.json',
} as const

export function resultFromSample(
  sample: keyof typeof SAMPLES,
  executionId = 1,
): AnalysisResult {
  const filename = SAMPLES[sample]
  const response = readExample('responses', filename)
  if (!isAnalyzeResponse(response)) throw new Error(`Invalid ${filename}`)
  return {
    snapshot: { executionId, payload: readExample('requests', filename) },
    response,
    status: 200,
    requestId: 'req-alerts',
  }
}

export function withAlerts(
  result: AnalysisResult,
  alerts: Alert[],
  payload: unknown = result.snapshot.payload,
): AnalysisResult {
  const response: AnalyzeResponse = { ...result.response, alerts }
  return { ...result, snapshot: { ...result.snapshot, payload }, response }
}

export function completedState(result: AnalysisResult): AnalysisState {
  return { status: 'completed', draft, result }
}
