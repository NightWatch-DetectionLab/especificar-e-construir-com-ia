import type { AnalysisResult } from '@/features/analysis/state'
import type { Alert } from '@/types/analysis'
import { resultFromSample, withAlerts } from './alerts-helpers'

/** `ips` IPs distintos (um por evento) e 20 contas; evidências E0.. por índice. */
export function manyIps(
  ips: number,
  evidence: string[],
  alertIp = '10.9.9.9',
): AnalysisResult {
  const events = Array.from({ length: ips }, (_, i) => ({
    id: `E${i}`,
    timestamp: '2026-12-09T12:00:00Z',
    source_ip: `10.1.${Math.floor(i / 250)}.${i % 250}`,
    username: `user${i % 20}`,
    status: i % 3 === 0 ? 'success' : 'failure',
  }))
  const alert: Alert = {
    rule_id: 'AUTH-002',
    rule_name: 'Success After Failures',
    message: 'm',
    source_ip: alertIp,
    username: 'user0',
    start_time: '2026-12-09T12:00:00Z',
    end_time: '2026-12-09T12:01:00Z',
    failure_count: 1,
    evidence_ids: evidence,
  }
  return withAlerts(resultFromSample('05'), [alert], { events })
}
