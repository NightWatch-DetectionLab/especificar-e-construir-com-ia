// Mirrors the limits in backend/config.py.
export const MAX_EVENTS = 10_000
export const MAX_REQUEST_BODY_BYTES = 2 * 1024 * 1024

/** Inteiro com separador de milhar em português: 10000 vira "10.000". */
export function formatCount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Rótulos prontos para a interface, sempre derivados das constantes. */
export const MAX_EVENTS_LABEL = formatCount(MAX_EVENTS)
export const MAX_REQUEST_BODY_LABEL = `${MAX_REQUEST_BODY_BYTES / (1024 * 1024)} MiB`
