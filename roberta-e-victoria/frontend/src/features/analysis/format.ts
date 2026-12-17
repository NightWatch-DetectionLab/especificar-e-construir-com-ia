/** Formatação textual pura (pt-BR) usada pelo painel de resumo. */

/** "1 alerta" / "3 alertas". */
export function formatCount(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/**
 * Percentual de `part` sobre `total`, com uma casa decimal só quando necessária
 * ("83,3%", "50%"). Devolve `null` quando a conta não é confiável: total zero
 * ou negativo, valores não finitos ou parte maior que o total.
 */
export function formatPercent(part: number, total: number): string | null {
  if (!Number.isFinite(part) || !Number.isFinite(total)) return null
  if (total <= 0 || part < 0 || part > total) return null
  const tenths = Math.round((part / total) * 1000) / 10
  const text = Number.isInteger(tenths) ? String(tenths) : tenths.toFixed(1)
  return `${text.replace('.', ',')}%`
}
