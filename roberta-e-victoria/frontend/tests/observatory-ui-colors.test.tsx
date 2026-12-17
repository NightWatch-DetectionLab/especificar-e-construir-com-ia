import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  FALLBACK_PALETTE,
  KIND_COLOR_VAR,
  PALETTE_TOKENS,
  kindColor,
  type CanvasPalette,
} from '@/features/observatory/canvas-palette'
import { CanvasLegend } from '@/features/observatory/components/canvas-legend'
import { ObservatoryFilters } from '@/features/observatory/components/observatory-filters'
import {
  SHAPE_MUTED_OPACITY,
  ShapeIcon,
} from '@/features/observatory/components/shape-icon'
import { EDGE_DASH_SUMMARY, LEGEND } from '@/features/observatory/legend'
import {
  DEFAULT_VIEW_FILTERS,
  NODE_KINDS,
} from '@/features/observatory/view-model'
import type { NodeKind } from '@/features/observatory/types'

/*
  Filtros, legenda e canvas usam a mesma cor e a mesma forma por tipo, em todos
  os estados do chip; e a legenda do canvas cabe numa linha, sem perder texto.
*/

const COUNTS: Record<NodeKind, number> = {
  alert: 3,
  ip: 5,
  account: 4,
  event: 12,
}

function filters(kinds: readonly NodeKind[] = NODE_KINDS) {
  return render(
    <ObservatoryFilters
      filters={{ ...DEFAULT_VIEW_FILTERS, kinds: [...kinds] }}
      onChange={vi.fn()}
      counts={COUNTS}
      mode="evidence"
      onModeChange={vi.fn()}
    />,
  )
}

const chip = (kind: NodeKind) =>
  document.querySelector<HTMLElement>(
    `[data-slot="observatory-filters"] button[data-kind="${kind}"]`,
  )!
const glyph = (root: Element) =>
  root.querySelector<SVGElement>('svg[data-shape]')!

/** Chave da paleta do canvas que corresponde à variável CSS do DOM. */
function paletteKeyOf(cssVar: string): keyof CanvasPalette {
  const name = /^var\((--[\w-]+)\)$/.exec(cssVar)![1]!
  const entry = Object.entries(PALETTE_TOKENS).find(
    ([, token]) => token === name,
  )
  return entry![0] as keyof CanvasPalette
}

describe('cor do tipo · uma só fonte para canvas, legenda e filtros', () => {
  it.each(LEGEND)(
    '$kind: a variável do DOM e a cor do canvas derivam do mesmo token',
    ({ kind }) => {
      const key = paletteKeyOf(KIND_COLOR_VAR[kind])
      expect(kindColor(FALLBACK_PALETTE, kind)).toBe(FALLBACK_PALETTE[key])
      const other: CanvasPalette = { ...FALLBACK_PALETTE, [key]: 'tema-novo' }
      expect(kindColor(other, kind)).toBe('tema-novo')
    },
  )

  it.each(LEGEND)(
    '$kind: chip, legenda e ícone isolado trazem a mesma cor e a mesma forma do canvas',
    ({ kind, shape, texture }) => {
      filters()
      render(<CanvasLegend reducedMotion={false} />)
      const inChip = glyph(chip(kind))
      const inLegend = glyph(
        document.querySelector(
          `[data-slot="canvas-legend"] li[data-kind="${kind}"]`,
        )!,
      )
      const alone = render(
        <ShapeIcon kind={kind} tile />,
      ).container.querySelector('svg')!
      for (const svg of [inChip, inLegend, alone]) {
        expect(svg.getAttribute('data-color')).toBe(KIND_COLOR_VAR[kind])
        expect(svg.getAttribute('data-shape')).toBe(shape)
        expect(svg.getAttribute('data-texture')).toBe(texture)
      }
    },
  )
})

describe('cor do tipo · chips dos filtros em todos os estados', () => {
  it('ativo = cor cheia; inativo = a mesma cor com opacidade reduzida', () => {
    filters(['alert', 'ip'])
    for (const kind of NODE_KINDS) {
      const svg = glyph(chip(kind))
      const active = chip(kind).getAttribute('aria-pressed') === 'true'
      expect(svg.getAttribute('data-color')).toBe(KIND_COLOR_VAR[kind])
      expect(svg.style.opacity).toBe(active ? '' : String(SHAPE_MUTED_OPACITY))
    }
    expect(chip('alert').getAttribute('aria-pressed')).toBe('true')
    expect(chip('event').getAttribute('aria-pressed')).toBe('false')
  })

  it('o ícone não herda a cor do texto do botão (nem ativo, nem inativo)', () => {
    filters(['alert', 'ip'])
    for (const kind of NODE_KINDS) {
      const svg = glyph(chip(kind))
      expect(svg.getAttribute('style')).toContain('color')
      expect(svg.getAttribute('class')).not.toMatch(/\btext-/)
      // Sobre o ladrilho do campo, que não depende do tema da interface.
      expect(svg.closest('[data-slot="shape-tile"]')).not.toBeNull()
    }
    expect(chip('alert').className).toContain('text-fg')
  })

  it('foco e hover não alteram a cor nem a opacidade do ícone', () => {
    filters(['alert'])
    for (const kind of NODE_KINDS) {
      const button = chip(kind)
      const svg = glyph(button)
      const before = [svg.getAttribute('data-color'), svg.getAttribute('style')]
      fireEvent.mouseEnter(button)
      fireEvent.mouseOver(button)
      fireEvent.focus(button)
      expect([
        svg.getAttribute('data-color'),
        svg.getAttribute('style'),
      ]).toEqual(before)
      fireEvent.mouseLeave(button)
      fireEvent.blur(button)
    }
  })

  it('alternar o chip troca só a opacidade, não a cor', () => {
    const view = filters(['alert'])
    const before = glyph(chip('ip')).getAttribute('data-color')
    view.rerender(
      <ObservatoryFilters
        filters={{ ...DEFAULT_VIEW_FILTERS, kinds: ['alert', 'ip'] }}
        onChange={vi.fn()}
        counts={COUNTS}
        mode="evidence"
        onModeChange={vi.fn()}
      />,
    )
    expect(glyph(chip('ip')).getAttribute('data-color')).toBe(before)
    expect(glyph(chip('ip')).style.opacity).toBe('')
  })
})

/* Contraste WCAG 2.x calculado a partir dos tokens versionados. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}
function blend(fg: string, bg: string, alpha: number): string {
  const mix = [1, 3, 5].map((at) =>
    Math.round(
      parseInt(fg.slice(at, at + 2), 16) * alpha +
        parseInt(bg.slice(at, at + 2), 16) * (1 - alpha),
    )
      .toString(16)
      .padStart(2, '0'),
  )
  return `#${mix.join('')}`
}

describe('cor do tipo · contraste do ícone nos dois temas', () => {
  const css = readFileSync(
    join(process.cwd(), 'src/styles/tokens/nightwatch-colors-v0.1.css'),
    'utf8',
  )
  /** Valores do token, na ordem do arquivo: [tema claro, tema escuro]. */
  const token = (name: string) =>
    [...css.matchAll(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`, 'g'))].map(
      (match) => match[1]!,
    )
  const themes = ['claro', 'escuro'] as const

  it('o ícone fica sobre o campo (--obs-bg): cor cheia >= 7:1 e apagado >= 3:1', () => {
    const field = token('--obs-bg')
    expect(field).toHaveLength(2)
    themes.forEach((theme, at) => {
      for (const kind of NODE_KINDS) {
        const key = paletteKeyOf(KIND_COLOR_VAR[kind])
        const color = token(PALETTE_TOKENS[key])[at]!
        expect(
          contrast(color, field[at]!),
          `${kind} cheio (${theme})`,
        ).toBeGreaterThanOrEqual(7)
        expect(
          contrast(blend(color, field[at]!, SHAPE_MUTED_OPACITY), field[at]!),
          `${kind} apagado (${theme})`,
        ).toBeGreaterThanOrEqual(3)
      }
    })
  })

  it('por que o ladrilho: as cores do campo não têm contraste direto sobre o chip claro', () => {
    const [lightSurface] = token('--surface')
    for (const kind of NODE_KINDS) {
      const key = paletteKeyOf(KIND_COLOR_VAR[kind])
      const [lightColor] = token(PALETTE_TOKENS[key])
      expect(contrast(lightColor!, lightSurface!)).toBeLessThan(3)
    }
  })
})

describe('legenda compacta do canvas', () => {
  it('traz os tipos (forma, cor e nome curto) e a estrela numa só lista', () => {
    render(<CanvasLegend reducedMotion={false} />)
    const kinds = screen.getByRole('list', {
      name: 'Legenda: tipos de entidade',
    })
    const items = within(kinds).getAllByRole('listitem')
    expect(items).toHaveLength(LEGEND.length + 1)
    for (const entry of LEGEND) {
      const item = kinds.querySelector(`li[data-kind="${entry.kind}"]`)!
      // Nome curto visível; nome completo disponível para leitores de tela.
      expect(item.textContent).toContain(entry.label)
      if (entry.shortLabel !== entry.label) {
        expect(
          item.querySelector('[aria-hidden="true"]:not(svg)')?.textContent,
        ).toBe(entry.shortLabel)
        expect(item.querySelector('.sr-only')?.textContent).toBe(entry.label)
      }
    }
    expect(LEGEND.find((e) => e.kind === 'ip')!.shortLabel).toBe('IP')
    expect(items.at(-1)?.textContent).toBe('Evidência')
  })

  it('os três traços viram o item "Relações": miniaturas com o texto integral para leitores de tela', () => {
    render(<CanvasLegend reducedMotion={false} />)
    const group = document.querySelector(
      '[data-slot="canvas-legend-relations"]',
    )!
    expect(group.textContent).toContain('Relações')
    const edges = within(group as HTMLElement).getByRole('list', {
      name: 'Legenda: tipos de traço',
    })
    const items = within(edges).getAllByRole('listitem')
    expect(items).toHaveLength(EDGE_DASH_SUMMARY.length)
    EDGE_DASH_SUMMARY.forEach(({ dash, label }, at) => {
      expect(items[at]!.getAttribute('data-dash')).toBe(dash)
      expect(items[at]!.getAttribute('title')).toBe(label)
      // O texto existe só como sr-only: a linha visível fica enxuta.
      expect(items[at]!.querySelector('.sr-only')?.textContent).toContain(label)
      expect(items[at]!.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
        'true',
      )
    })
  })

  it('o detalhe completo continua sob demanda, num botão de alvo >= 32 px', () => {
    render(<CanvasLegend reducedMotion={false} />)
    const button = screen.getByRole('button', { name: 'Como ler o grafo' })
    expect(button.className).toContain('h-8')
    expect(button.className).toContain('pointer-coarse:h-11')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)
    const panel = screen.getByRole('region', { name: 'Como ler o grafo' })
    expect(panel.className).toContain('top-[3.5rem]')
    for (const { label } of EDGE_DASH_SUMMARY)
      expect(panel.textContent).toContain(label.split(' ')[0])
  })

  it('numa linha só: sem segunda lista de traços visível e com quebra só se faltar largura', () => {
    render(<CanvasLegend reducedMotion={false} />)
    const legend = document.querySelector('[data-slot="canvas-legend"]')!
    expect(legend.className).toContain('flex-wrap')
    // Os traços só aparecem visualmente a partir de uma largura média.
    expect(
      document.querySelector('[data-slot="canvas-legend-relations"]')!
        .className,
    ).toContain('sr-only')
    expect(legend.className).not.toContain('gap-y-2')
  })
})
