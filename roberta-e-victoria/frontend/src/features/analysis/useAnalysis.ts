import { useCallback, useEffect, useReducer, useRef } from 'react'
import { createApiClient, type ApiClient } from '@/services/api/client'
import { analysisReducer, initialAnalysisState } from './state'
import { prepareSubmission, type AnalysisDraft } from './submission'

const defaultClient = createApiClient()

export function useAnalysis(
  client: Pick<ApiClient, 'analyze'> = defaultClient,
) {
  const [state, dispatch] = useReducer(analysisReducer, initialAnalysisState)
  // Keep commands in the same React batch in sync with the most recent draft.
  const draftRef = useRef<AnalysisDraft | null>(null)
  const nextExecutionId = useRef(0)
  const active = useRef<{
    executionId: number
    controller: AbortController
  } | null>(null)

  const invalidate = useCallback(() => {
    const previous = active.current
    active.current = null
    previous?.controller.abort()
    return previous
  }, [])

  useEffect(() => {
    return () => {
      invalidate()
    }
  }, [invalidate])

  function replaceDraft(draft: AnalysisDraft) {
    invalidate()
    draftRef.current = draft
    dispatch({ type: 'draft/replaced', draft })
  }

  function updateDraft(draft: AnalysisDraft) {
    if (!draftRef.current) return
    draftRef.current = draft
    dispatch({ type: 'draft/updated', draft })
  }

  function cancel() {
    const previous = invalidate()
    if (previous)
      dispatch({
        type: 'analysis/cancelled',
        executionId: previous.executionId,
      })
  }

  function reset() {
    invalidate()
    draftRef.current = null
    dispatch({ type: 'reset' })
  }

  async function run() {
    const draft = draftRef.current
    if (!draft) return

    invalidate()
    const executionId = ++nextExecutionId.current
    const submission = prepareSubmission(draft, executionId)
    if (!submission.ok) {
      dispatch({ type: 'submission/rejected', error: submission.error })
      return
    }

    const execution = { executionId, controller: new AbortController() }
    active.current = execution
    dispatch({ type: 'analysis/started', snapshot: submission.snapshot })

    try {
      const result = await client.analyze(
        submission.request,
        execution.controller.signal,
      )
      if (active.current !== execution) return

      if (result.ok) {
        dispatch({
          type: 'analysis/completed',
          executionId,
          response: result.data,
          status: result.status,
          requestId: result.requestId,
        })
      } else if (result.error.kind === 'cancelled') {
        dispatch({ type: 'analysis/cancelled', executionId })
      } else {
        dispatch({ type: 'analysis/failed', executionId, error: result.error })
      }
    } catch {
      if (active.current === execution) {
        dispatch({
          type: 'analysis/failed',
          executionId,
          error: {
            kind: 'unexpected',
            message: 'Ocorreu uma falha inesperada durante a análise.',
          },
        })
      }
    } finally {
      if (active.current === execution) active.current = null
    }
  }

  return { state, replaceDraft, updateDraft, run, cancel, reset }
}
