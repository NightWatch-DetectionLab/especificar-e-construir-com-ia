// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiClient } from '@/services/api/client'
import { readExample } from './fixtures/api-examples'

const origin = 'http://127.0.0.1:8000'
const bruteForce = '01_forca_bruta.json'
const invalidLot = '06_lote_invalido.json'
const tooLarge = '10_corpo_acima_de_2_mb.json'
const fetchMock = vi.fn<typeof fetch>()

function json(payload: unknown, status = 200, requestId = 'req-7'): Response {
  return Response.json(payload, {
    status,
    headers: { 'X-Request-ID': requestId },
  })
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Cliente HTTP', () => {
  it('usa VITE_API_BASE_URL, preserva o prefixo e lê saúde com metadados', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${origin}/lab///`)
    fetchMock.mockResolvedValueOnce(json({ status: 'ok', version: '0.1.0' }))

    await expect(createApiClient().health()).resolves.toEqual({
      ok: true,
      status: 200,
      requestId: 'req-7',
      data: { status: 'ok', version: '0.1.0' },
    })
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${origin}/lab/api/health`,
      expect.objectContaining({
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
      }),
    )
  })

  it.each([
    '',
    'localhost:8000',
    'ftp://localhost',
    'http://localhost?a=1',
    'http://a:b@localhost',
    'http://',
  ])('trata a configuração ausente ou inválida %s', async (baseUrl) => {
    vi.stubEnv('VITE_API_BASE_URL', baseUrl)
    await expect(createApiClient().health()).resolves.toMatchObject({
      ok: false,
      error: { kind: 'configuration' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envia o JSON oficial sem reserializar e preserva acentos da resposta', async () => {
    const expectedResponse = readExample('responses', bruteForce)
    const body = JSON.stringify(readExample('requests', bruteForce))
    const signal = new AbortController().signal
    fetchMock.mockResolvedValueOnce(json(expectedResponse))

    const result = await createApiClient(origin).analyze({ json: body }, signal)

    expect(result).toEqual({
      ok: true,
      data: expectedResponse,
      status: 200,
      requestId: 'req-7',
    })
    expect(JSON.stringify(result)).toContain('Possível força bruta')
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${origin}/api/analyze`,
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json; charset=utf-8',
        },
        body,
        signal,
      }),
    )
  })

  it('serializa uma requisição tipada e aceita a ausência de Request ID', async () => {
    const request = { events: [], expected_targets: { auth_001: [] } }
    const response = readExample('responses', '05_sem_alertas.json')
    fetchMock.mockResolvedValueOnce(Response.json(response))

    await expect(
      createApiClient(origin).analyze(request),
    ).resolves.toMatchObject({ ok: true, requestId: null })
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      '{"events":[],"expected_targets":{"auth_001":[]}}',
    )
  })

  it.each([
    {
      status: 400,
      error: {
        code: 'INVALID_JSON',
        message: 'JSON malformado.',
        details: [
          {
            index: null,
            event_id: null,
            field: null,
            message: 'Sintaxe inválida.',
          },
        ],
      },
    },
    {
      status: 404,
      error: {
        code: 'NOT_FOUND',
        message: 'Recurso não encontrado.',
        details: [],
      },
    },
    {
      status: 405,
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Método não permitido.',
        details: [],
      },
    },
    {
      status: 500,
      error: {
        code: 'PROCESSING_ERROR',
        message: 'Erro interno durante a análise.',
        details: [],
      },
    },
    {
      status: 500,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Erro interno inesperado.',
        details: [],
      },
    },
  ])('preserva $error.code e HTTP $status', async ({ status, error }) => {
    fetchMock.mockResolvedValueOnce(json({ error }, status))
    await expect(
      createApiClient(origin).analyze({ events: [] }),
    ).resolves.toEqual({
      ok: false,
      error: { kind: 'api', ...error, status, requestId: 'req-7' },
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    [413, tooLarge],
    [422, invalidLot],
  ] as const)(
    'preserva HTTP %s e os detalhes da fixture',
    async (status, filename) => {
      const fixture = readExample('responses', filename)
      fetchMock.mockResolvedValueOnce(json(fixture, status))

      const result = await createApiClient(origin).analyze({ events: [] })
      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'api', status, requestId: 'req-7' },
      })
      expect({
        error:
          result.ok || result.error.kind !== 'api'
            ? null
            : {
                code: result.error.code,
                message: result.error.message,
                details: result.error.details,
              },
      }).toEqual(fixture)
    },
  )

  it('distingue um erro HTTP sem envelope válido e preserva os cabeçalhos', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Erro</html>', {
        status: 502,
        headers: { 'X-Request-ID': 'proxy-1' },
      }),
    )
    await expect(createApiClient(origin).health()).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 502, requestId: 'proxy-1' },
    })
  })

  it.each([
    ['JSON quebrado', () => new Response('{')],
    ['UTF-8 inválido em JSON', () => new Response(Uint8Array.of(34, 255, 34))],
    [
      'formato de saúde incompatível',
      () => Response.json({ status: 'ok', version: 1 }),
    ],
  ] as const)('rejeita %s em resposta de sucesso', async (_label, response) => {
    fetchMock.mockResolvedValueOnce(response())
    await expect(createApiClient(origin).health()).resolves.toMatchObject({
      ok: false,
      error: { kind: 'invalid-response', status: 200 },
    })
  })

  it('rejeita campos internos incompatíveis no resultado e no envelope de erro', async () => {
    const valid = readExample('responses', bruteForce)
    if (typeof valid !== 'object' || valid === null)
      throw new Error('Invalid test fixture')

    fetchMock.mockResolvedValueOnce(
      json({ ...valid, summary: { total_events: 7 } }),
    )
    await expect(
      createApiClient(origin).analyze({ events: [] }),
    ).resolves.toMatchObject({
      ok: false,
      error: { kind: 'invalid-response', requestId: 'req-7', status: 200 },
    })

    fetchMock.mockResolvedValueOnce(
      json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Erro.',
            details: [{ index: '1' }],
          },
        },
        422,
      ),
    )
    await expect(
      createApiClient(origin).analyze({ events: [] }),
    ).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 422 },
    })
  })

  it('trata falha de rede sem repetir a requisição', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(createApiClient(origin).health()).resolves.toMatchObject({
      ok: false,
      error: { kind: 'network' },
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('distingue cancelamento antes do envio e durante a leitura da resposta', async () => {
    const cancelled = new AbortController()
    cancelled.abort()
    await expect(
      createApiClient(origin).health(cancelled.signal),
    ).resolves.toMatchObject({ ok: false, error: { kind: 'cancelled' } })
    expect(fetchMock).not.toHaveBeenCalled()

    const controller = new AbortController()
    const response = json({ status: 'ok', version: '0.1.0' })
    vi.spyOn(response, 'arrayBuffer').mockImplementationOnce(async () => {
      controller.abort()
      throw new DOMException('Aborted', 'AbortError')
    })
    fetchMock.mockResolvedValueOnce(response)
    await expect(
      createApiClient(origin).health(controller.signal),
    ).resolves.toMatchObject({
      ok: false,
      error: { kind: 'cancelled', status: 200, requestId: 'req-7' },
    })
  })
})
