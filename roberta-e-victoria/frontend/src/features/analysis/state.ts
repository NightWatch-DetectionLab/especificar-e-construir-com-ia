import type { HttpFailure, ResponseMetadata } from '@/services/api/http'
import type { AnalyzeResponse } from '@/types/analysis'
import type {
  AnalysisDraft,
  SubmittedSnapshot,
  SubmissionFailure,
} from './submission'

export interface AnalysisResult extends ResponseMetadata {
  readonly snapshot: SubmittedSnapshot
  readonly response: AnalyzeResponse
}

export type AnalysisFailure =
  HttpFailure | SubmissionFailure | { kind: 'unexpected'; message: string }

export type AnalysisState =
  | { status: 'idle'; draft: null }
  | ({ draft: AnalysisDraft } & (
      | { status: 'ready' }
      | { status: 'running'; snapshot: SubmittedSnapshot }
      | { status: 'completed'; result: AnalysisResult }
      | {
          status: 'rejected' | 'failed'
          error: AnalysisFailure
          snapshot: SubmittedSnapshot | null
        }
    ))

export type AnalysisAction =
  | { type: 'draft/replaced' | 'draft/updated'; draft: AnalysisDraft }
  | { type: 'analysis/started'; snapshot: SubmittedSnapshot }
  | ({
      type: 'analysis/completed'
      executionId: number
      response: AnalyzeResponse
    } & ResponseMetadata)
  | { type: 'analysis/failed'; executionId: number; error: AnalysisFailure }
  | { type: 'analysis/cancelled'; executionId: number }
  | { type: 'submission/rejected'; error: SubmissionFailure }
  | { type: 'reset' }

export const initialAnalysisState: AnalysisState = {
  status: 'idle',
  draft: null,
}

export function analysisReducer(
  state: AnalysisState,
  action: AnalysisAction,
): AnalysisState {
  switch (action.type) {
    case 'draft/replaced':
      return { status: 'ready', draft: action.draft }
    case 'draft/updated':
      return state.status === 'idle' ? state : { ...state, draft: action.draft }
    case 'reset':
      return initialAnalysisState
  }

  if (state.status === 'idle') return state
  const { draft } = state

  switch (action.type) {
    case 'analysis/started':
      return { status: 'running', draft, snapshot: action.snapshot }
    case 'submission/rejected':
      return { status: 'rejected', draft, error: action.error, snapshot: null }
  }

  if (
    state.status !== 'running' ||
    state.snapshot.executionId !== action.executionId
  )
    return state
  const { snapshot } = state

  switch (action.type) {
    case 'analysis/cancelled':
      return { status: 'ready', draft }
    case 'analysis/completed':
      return {
        status: 'completed',
        draft,
        result: {
          snapshot,
          response: action.response,
          status: action.status,
          requestId: action.requestId,
        },
      }
    case 'analysis/failed': {
      const { error } = action
      const rejected =
        'status' in error &&
        (error.kind === 'api' || error.kind === 'http') &&
        (error.status === 400 || error.status === 413 || error.status === 422)
      return {
        status: rejected ? 'rejected' : 'failed',
        draft,
        error,
        snapshot,
      }
    }
  }
}

export function summarizeResult(response: AnalyzeResponse): {
  alerts: 'empty-batch' | 'no-alerts' | 'with-alerts'
  validation: 'absent' | 'passed' | 'diverged'
} {
  const alerts =
    response.summary.total_events === 0
      ? 'empty-batch'
      : response.alerts.length === 0
        ? 'no-alerts'
        : 'with-alerts'
  const validation =
    response.validation === null
      ? 'absent'
      : response.validation.passed
        ? 'passed'
        : 'diverged'

  return { alerts, validation }
}
