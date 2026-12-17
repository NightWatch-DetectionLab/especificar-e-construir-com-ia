import { expect, expectTypeOf, it } from 'vitest'
import type { Alert, AnalyzeRequest, AnalyzeResponse } from '@/types/analysis'
import type { ApiError, ErrorDetail, HealthResponse } from '@/types/api'
import type { RulesConfig } from '@/types/rules'
import type {
  RuleValidation,
  ScenarioValidation,
  TargetPair,
} from '@/types/scenario'

it('distingue parâmetros parciais de entrada da configuração efetiva', () => {
  expectTypeOf<{
    events: []
    rules: { auth_002: { min_failures: 3 } }
  }>().toExtend<AnalyzeRequest>()
  expectTypeOf<AnalyzeResponse['rules']>().toEqualTypeOf<RulesConfig>()
  expectTypeOf<{ auth_002: { min_failures: 3 } }>().not.toExtend<
    AnalyzeResponse['rules']
  >()
  expectTypeOf<{ events: []; rules: null }>().not.toExtend<AnalyzeRequest>()
})

it('preserva expectativas omitidas, nulas e vazias no JSON', () => {
  const requests = [
    { events: [] },
    { events: [], expected_targets: null },
    { events: [], expected_targets: { auth_002: null, auth_003: [] } },
  ] satisfies AnalyzeRequest[]

  expect(requests.map((request) => JSON.stringify(request))).toEqual([
    '{"events":[]}',
    '{"events":[],"expected_targets":null}',
    '{"events":[],"expected_targets":{"auth_002":null,"auth_003":[]}}',
  ])
  expectTypeOf<
    AnalyzeResponse['validation']
  >().toEqualTypeOf<ScenarioValidation | null>()
})

it('discrimina a forma dos alvos e a nulabilidade dos alertas pela regra', () => {
  expectTypeOf<
    Extract<RuleValidation, { rule_id: 'AUTH-001' }>['expected']
  >().toEqualTypeOf<string[]>()
  expectTypeOf<
    Extract<RuleValidation, { rule_id: 'AUTH-002' }>['detected']
  >().toEqualTypeOf<TargetPair[]>()
  expectTypeOf<
    Extract<RuleValidation, { rule_id: 'AUTH-003' }>['unexpected']
  >().toEqualTypeOf<string[]>()
  expectTypeOf<
    Extract<Alert, { rule_id: 'AUTH-001' }>['username']
  >().toEqualTypeOf<null>()
  expectTypeOf<
    Extract<Alert, { rule_id: 'AUTH-003' }>['failure_count']
  >().toEqualTypeOf<null>()
})

it('representa a resposta de saúde e os detalhes nullable de erro', () => {
  expectTypeOf<HealthResponse>().toEqualTypeOf<{
    status: 'ok'
    version: string
  }>()
  expectTypeOf<ApiError['error']['details']>().toEqualTypeOf<ErrorDetail[]>()
  expectTypeOf<ErrorDetail>().toEqualTypeOf<{
    index: number | null
    event_id: string | null
    field: string | null
    message: string
  }>()
})
