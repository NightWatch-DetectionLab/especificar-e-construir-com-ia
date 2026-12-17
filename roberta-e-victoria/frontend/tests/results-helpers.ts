import type {
  AnalysisFailure,
  AnalysisResult,
  AnalysisState,
} from '@/features/analysis/state'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { isAnalyzeResponse } from '@/services/api/response-guards'
import type { AnalyzeResponse } from '@/types/analysis'
import { readExample } from './fixtures/api-examples'

export const draft: AnalysisDraft = {
  kind: 'compatible',
  request: { events: [] },
}

export function loadResponse(filename: string): AnalyzeResponse {
  const data = readExample('responses', filename)
  if (!isAnalyzeResponse(data)) throw new Error(`Invalid fixture ${filename}`)
  return data
}

export function snapshot(executionId: number) {
  return { executionId, payload: {} }
}

export function completed(
  response: AnalyzeResponse,
  executionId = 3,
): AnalysisState {
  const result: AnalysisResult = {
    snapshot: snapshot(executionId),
    response,
    status: 200,
    requestId: 'req-ok-1',
  }
  return { status: 'completed', draft, result }
}

export function failed(
  error: AnalysisFailure,
  status: 'rejected' | 'failed',
  executionId: number | null = 4,
): AnalysisState {
  return {
    status,
    draft,
    error,
    snapshot: executionId === null ? null : snapshot(executionId),
  }
}

export const idle: AnalysisState = { status: 'idle', draft: null }
export const ready: AnalysisState = { status: 'ready', draft }
export const running: AnalysisState = {
  status: 'running',
  draft,
  snapshot: snapshot(5),
}
