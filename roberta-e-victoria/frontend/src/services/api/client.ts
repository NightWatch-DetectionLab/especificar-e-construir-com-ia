import type { AnalyzeRequest, AnalyzeResponse } from '@/types/analysis'
import type { HealthResponse } from '@/types/api'
import { createHttpClient, type HttpResult } from './http'
import { isAnalyzeResponse, isHealthResponse } from './response-guards'

export interface SerializedAnalysisRequest {
  readonly json: string
}

export interface ApiClient {
  health(signal?: AbortSignal): Promise<HttpResult<HealthResponse>>
  analyze(
    request: AnalyzeRequest | SerializedAnalysisRequest,
    signal?: AbortSignal,
  ): Promise<HttpResult<AnalyzeResponse>>
}

export function createApiClient(
  baseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL,
): ApiClient {
  const requestJson = createHttpClient(baseUrl)

  return {
    health(signal) {
      return requestJson(
        '/api/health',
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal,
        },
        isHealthResponse,
      )
    },
    async analyze(request, signal) {
      let body: string
      try {
        body = 'json' in request ? request.json : JSON.stringify(request)
      } catch {
        return {
          ok: false,
          error: {
            kind: 'invalid-request',
            message: 'Os dados da análise não puderam ser convertidos em JSON.',
          },
        }
      }

      return requestJson(
        '/api/analyze',
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json; charset=utf-8',
          },
          body,
          signal,
        },
        isAnalyzeResponse,
      )
    },
  }
}
