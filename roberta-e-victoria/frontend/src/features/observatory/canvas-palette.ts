import type { NodeKind } from './types'

/*
  O canvas não lê classes do Tailwind: as cores vêm das variáveis CSS dos tokens
  (baseline v0.1) lidas em tempo de execução, e são relidas quando o tema muda.
  Tokens `--obs-*` e `--ocat-*` são dormentes no Tailwind; aqui só o canvas e
  estilos locais (`var(--obs-bg)`) os usam.
*/

export interface CanvasPalette {
  /** Superfície de investigação (--obs-bg). */
  readonly bg: string
  /** Grade e anéis (--obs-grid). */
  readonly grid: string
  /** Texto e entidades neutras (--obs-text). */
  readonly text: string
  /** Relações (--obs-edge). */
  readonly edge: string
  /** Destaque de evidência e seleção, pêssego (--nav-marker). */
  readonly marker: string
  /** Categoria IP (--ocat-ip). */
  readonly ip: string
  /** Categoria conta (--ocat-user). */
  readonly account: string
  /** Órbitas e anéis de seleção, lavanda (--nav-focus, a cor das órbitas da marca). */
  readonly orbit: string
  /** Profundidade azul dos fundos atmosféricos (--nav-active-bg). */
  readonly depth: string
}

export const PALETTE_TOKENS: Readonly<Record<keyof CanvasPalette, string>> = {
  bg: '--obs-bg',
  grid: '--obs-grid',
  text: '--obs-text',
  edge: '--obs-edge',
  marker: '--nav-marker',
  ip: '--ocat-ip',
  account: '--ocat-user',
  orbit: '--nav-focus',
  depth: '--nav-active-bg',
}

/*
  Fonte única da cor de cada tipo de nó: o canvas lê `kindColor` (valor
  resolvido da paleta) e o DOM (`ShapeIcon`) lê `KIND_COLOR_VAR` (variável CSS);
  ambos derivam da mesma tabela e dos mesmos tokens.
*/
const KIND_PALETTE_KEY: Readonly<Record<NodeKind, keyof CanvasPalette>> = {
  alert: 'text',
  ip: 'ip',
  account: 'account',
  event: 'text',
}

/** Variável CSS da cor de cada tipo de nó, para a legenda no DOM. */
export const KIND_COLOR_VAR: Readonly<Record<NodeKind, string>> =
  Object.fromEntries(
    (Object.keys(KIND_PALETTE_KEY) as NodeKind[]).map((kind) => [
      kind,
      `var(${PALETTE_TOKENS[KIND_PALETTE_KEY[kind]]})`,
    ]),
  ) as Record<NodeKind, string>

/*
  Fallback documentado e único HEX do módulo: valores da baseline v0.1 (tema
  escuro) usados só quando a variável não resolve (jsdom, sem folha de estilo).
  Em produção os tokens sempre resolvem e vencem este valor.
*/
export const FALLBACK_PALETTE: CanvasPalette = {
  bg: '#080E2C',
  grid: '#1C2346',
  text: '#C3C6DB',
  edge: '#56588A',
  marker: '#EDBBA9',
  ip: '#4FD1C5',
  account: '#8DB1F7',
  orbit: '#B8ACE8',
  depth: '#2D377B',
}

export function readCanvasPalette(
  root: HTMLElement = document.documentElement,
): CanvasPalette {
  const style = getComputedStyle(root)
  const read = (key: keyof CanvasPalette) =>
    style.getPropertyValue(PALETTE_TOKENS[key]).trim() || FALLBACK_PALETTE[key]
  return {
    bg: read('bg'),
    grid: read('grid'),
    text: read('text'),
    edge: read('edge'),
    marker: read('marker'),
    ip: read('ip'),
    account: read('account'),
    orbit: read('orbit'),
    depth: read('depth'),
  }
}

export function samePalette(a: CanvasPalette, b: CanvasPalette): boolean {
  return (Object.keys(PALETTE_TOKENS) as (keyof CanvasPalette)[]).every(
    (key) => a[key] === b[key],
  )
}

export function kindColor(palette: CanvasPalette, kind: NodeKind): string {
  return palette[KIND_PALETTE_KEY[kind]]
}
