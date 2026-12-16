import { describe, expect, it } from 'vitest'
import { buildResultMetrics, RULE_ORDER } from '@/features/analysis/metrics'
import { completed, loadResponse } from './results-helpers'

function metricsFor(filename: string, executionId = 9) {
  const state = completed(loadResponse(filename), executionId)
  if (state.status !== 'completed') throw new Error('unreachable')
  return buildResultMetrics(state.result)
}

describe('Métricas do resultado', () => {
  it('lê os totais do resumo da API e a execução do snapshot (caso 04)', () => {
    const metrics = metricsFor('04_cenario_completo_com_validacao.json', 9)

    expect(metrics).toMatchObject({
      executionId: 9,
      totalEvents: 12,
      failedEvents: 10,
      successfulEvents: 2,
      totalAlerts: 3,
    })
    expect(metrics.distribution.map((item) => item.ruleId)).toEqual([
      ...RULE_ORDER,
    ])
    expect(metrics.distribution.map((item) => item.count)).toEqual([1, 1, 1])
    expect(metrics.distribution[0]?.share).toBeCloseTo(1 / 3)
  })

  it.each([
    ['01_forca_bruta.json'],
    ['02_sucesso_apos_falhas.json'],
    ['03_login_fora_do_horario.json'],
    ['05_sem_alertas.json'],
    ['07_lote_com_1_evento.json'],
  ])('espelha summary de %s, com zero explícito por regra', (filename) => {
    const response = loadResponse(filename)
    const metrics = metricsFor(filename)

    expect(metrics.totalEvents).toBe(response.summary.total_events)
    expect(metrics.failedEvents).toBe(response.summary.failed_events)
    expect(metrics.successfulEvents).toBe(response.summary.successful_events)
    expect(metrics.totalAlerts).toBe(response.summary.total_alerts)
    expect(metrics.distribution).toHaveLength(3)
    for (const { ruleId, count } of metrics.distribution) {
      expect(count).toBe(response.summary.alerts_by_rule[ruleId])
    }
  })

  it('sem alertas: três regras com zero e participação zero', () => {
    const metrics = metricsFor('05_sem_alertas.json')

    expect(metrics.totalEvents).toBe(4)
    expect(metrics.totalAlerts).toBe(0)
    expect(metrics.distribution).toEqual(
      RULE_ORDER.map((ruleId) => ({ ruleId, count: 0, share: 0 })),
    )
  })
})
