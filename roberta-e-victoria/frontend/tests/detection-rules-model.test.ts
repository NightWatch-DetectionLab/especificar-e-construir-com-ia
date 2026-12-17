import { describe, expect, it } from 'vitest'
import {
  readRules,
  restoreAllRules,
  restoreRule,
  setRuleParam,
} from '@/features/detection-rules'
import type { AnalysisDraft } from '@/features/analysis/submission'
import { importJsonText, loadSampleDraft } from '@/features/ingestion'
import { DEFAULT_RULES } from '@/types/rules'

const event = {
  id: 'A',
  timestamp: '2026-12-10T05:00:00Z',
  source_ip: '203.0.113.1',
  username: 'ana',
  status: 'failure',
}

function draftOf(body: unknown): AnalysisDraft {
  const result = importJsonText(JSON.stringify(body))
  if (!result.ok) throw new Error(result.error.cause)
  return result.draft
}

const field = (draft: AnalysisDraft, rule: number, name: string) =>
  readRules(draft)[rule]?.fields.find((item) => item.name === name)

describe('Estado das regras', () => {
  it('usa os padrões quando rules é omitido', () => {
    const rules = readRules(draftOf([event]))
    expect(rules.map((rule) => rule.ruleId)).toEqual([
      'AUTH-001',
      'AUTH-002',
      'AUTH-003',
    ])
    expect(field(draftOf([event]), 0, 'min_failures')).toMatchObject({
      display: '5',
      present: false,
      warning: null,
    })
    expect(field(draftOf([event]), 2, 'timezone')?.display).toBe(
      'America/Sao_Paulo',
    )
  })

  it('preenche a partir de rules na amostra 04', () => {
    const draft = loadSampleDraft('04_cenario_completo_com_validacao')
    expect(field(draft, 2, 'start_time')).toMatchObject({
      display: '07:00',
      present: true,
    })
    expect(field(draft, 2, 'end_time')?.display).toBe('20:00')
  })

  it('omissões parciais usam padrão só no que falta', () => {
    const draft = draftOf({
      events: [event],
      rules: { auth_001: { min_failures: 3 } },
    })
    expect(field(draft, 0, 'min_failures')).toMatchObject({
      display: '3',
      present: true,
    })
    expect(field(draft, 0, 'window_seconds')).toMatchObject({
      display: '300',
      present: false,
    })
  })

  it('marca valores fora do esperado sem escondê-los', () => {
    const draft = draftOf({
      events: [event],
      rules: {
        auth_001: { min_failures: 1, window_seconds: 3601 },
        auth_002: { min_failures: null },
        auth_003: {
          start_time: '25:00',
          end_time: '07:00',
          timezone: 'Marte/Olimpo',
        },
      },
    })
    expect(field(draft, 0, 'min_failures')).toMatchObject({ display: '1' })
    expect(field(draft, 0, 'min_failures')?.warning).toMatch(/fora do esperado/)
    expect(field(draft, 0, 'window_seconds')?.warning).toMatch(/1 a 3600/)
    expect(field(draft, 1, 'min_failures')).toMatchObject({
      display: '',
      present: true,
    })
    expect(field(draft, 1, 'min_failures')?.warning).not.toBeNull()
    expect(field(draft, 2, 'start_time')?.warning).toMatch(/HH:MM/)
    expect(field(draft, 2, 'timezone')?.warning).toMatch(/IANA/)
    expect(field(draft, 2, 'timezone')?.display).toBe('Marte/Olimpo')
  })

  it('avisa quando o fim não é maior que o início', () => {
    const draft = draftOf({
      events: [event],
      rules: { auth_003: { start_time: '22:00', end_time: '06:00' } },
    })
    expect(field(draft, 2, 'end_time')?.warning).toMatch(/maior que o início/)
  })
})

describe('Edição do rascunho', () => {
  it('edita um parâmetro e mantém o restante do material', () => {
    const draft = loadSampleDraft('04_cenario_completo_com_validacao')
    const next = setRuleParam(draft, 'auth_001', 'min_failures', '7')
    expect(next.kind).toBe('compatible')
    if (draft.kind !== 'compatible' || next.kind !== 'compatible') return
    expect(next.request.rules?.auth_001).toEqual({
      min_failures: 7,
      window_seconds: 300,
    })
    expect(next.request.rules?.auth_003).toEqual(draft.request.rules?.auth_003)
    expect(next.request.expected_targets).toEqual(
      draft.request.expected_targets,
    )
    expect(next.request.events).toEqual(draft.request.events)
    // O rascunho original não é alterado.
    expect(draft.request.rules?.auth_001?.min_failures).toBe(5)
  })

  it('texto vazio vira null e texto não numérico é preservado', () => {
    const draft = loadSampleDraft('01_forca_bruta')
    const empty = setRuleParam(draft, 'auth_002', 'min_failures', '')
    expect(empty).toMatchObject({
      kind: 'imported',
      payload: { rules: { auth_002: { min_failures: null } } },
    })
    const text = setRuleParam(draft, 'auth_002', 'min_failures', 'abc')
    expect(text).toMatchObject({
      kind: 'imported',
      payload: { rules: { auth_002: { min_failures: 'abc' } } },
    })
    expect(readRules(text)[1]?.fields[0]).toMatchObject({ display: 'abc' })
  })

  it('preserva campos extras do envelope ao editar', () => {
    const draft = draftOf({
      events: [event],
      extra: { a: 1 },
      rules: { nova: 1 },
    })
    const next = setRuleParam(draft, 'auth_003', 'timezone', 'UTC')
    expect(next).toEqual({
      kind: 'imported',
      payload: {
        events: [event],
        extra: { a: 1 },
        rules: { nova: 1, auth_003: { timezone: 'UTC' } },
      },
    })
  })

  it('restaura os padrões de uma regra sem tocar nas outras', () => {
    const draft = loadSampleDraft('04_cenario_completo_com_validacao')
    const edited = setRuleParam(
      setRuleParam(draft, 'auth_001', 'min_failures', '9'),
      'auth_003',
      'start_time',
      '01:00',
    )
    const restored = restoreRule(edited, 'auth_001')
    if (restored.kind !== 'compatible') throw new Error('esperava compatible')
    expect(restored.request.rules?.auth_001).toEqual(DEFAULT_RULES.auth_001)
    expect(restored.request.rules?.auth_003?.start_time).toBe('01:00')
  })

  it('restaura todos os padrões e recupera valores inválidos', () => {
    const draft = draftOf({
      events: [event],
      rules: {
        auth_001: null,
        auth_002: { min_failures: 'x', extra: 1 },
        auth_003: { timezone: '' },
      },
    })
    const restored = restoreAllRules(draft)
    expect(restored).toMatchObject({
      payload: {
        rules: {
          auth_001: DEFAULT_RULES.auth_001,
          auth_002: { ...DEFAULT_RULES.auth_002, extra: 1 },
          auth_003: DEFAULT_RULES.auth_003,
        },
      },
    })
    expect(
      readRules(restored)
        .flatMap((rule) => rule.fields)
        .every((item) => item.warning === null),
    ).toBe(true)
  })
})
