import { describe, expect, it } from 'vitest'
import {
  gridStep,
  paintBackdrop,
  smoothstep,
} from '@/features/observatory/canvas-backdrops'
import * as backdrops from '@/features/observatory/canvas-backdrops'
import { FALLBACK_PALETTE } from '@/features/observatory/canvas-palette'
import { fakeContext } from './observatory-canvas-helpers'

/*
  Fundo do canvas de dados: só a instrumentação em coordenadas de mundo
  (retícula, anéis, eixos, órbitas). Campo, brilhos, vinheta e estrelas vivem na
  camada atmosférica (ver observatory-atmosphere*.test).
*/

const context = { width: 800, height: 500, worldRadius: 600 }

describe('fundo · composição única (instrumentação)', () => {
  it('desenha retícula, anéis, eixos e as três órbitas inclinadas', () => {
    const { ctx, count, colors } = fakeContext()
    paintBackdrop(ctx, 1, FALLBACK_PALETTE, context)
    expect(count('arc')).toBeGreaterThanOrEqual(5)
    expect(count('ellipse')).toBe(3)
    expect(count('lineTo')).toBeGreaterThan(40)
    expect(colors).toContain(FALLBACK_PALETTE.grid)
    expect(colors).toContain(FALLBACK_PALETTE.orbit)
  })

  it('não desenha nada decorativo de tela: sem estrelas, sem imagens, sem gradientes', () => {
    const { ctx, count } = fakeContext()
    paintBackdrop(ctx, 1, FALLBACK_PALETTE, context)
    expect(count('rect')).toBe(0)
    expect(count('drawImage')).toBe(0)
    expect(count('createRadialGradient')).toBe(0)
    expect(count('createLinearGradient')).toBe(0)
    expect(count('fillRect')).toBe(0)
  })

  it('não preenche o campo: o canvas de dados é transparente', () => {
    const { ctx, count, colors } = fakeContext()
    paintBackdrop(ctx, 1, FALLBACK_PALETTE, context)
    expect(count('fill')).toBe(0)
    expect(colors).not.toContain(FALLBACK_PALETTE.bg)
  })

  it('nunca usa a cor pêssego', () => {
    const { ctx, colors } = fakeContext()
    paintBackdrop(ctx, 1, FALLBACK_PALETTE, context)
    const peach = FALLBACK_PALETTE.marker.toLowerCase()
    for (const color of colors)
      expect(String(color).toLowerCase()).not.toBe(peach)
  })

  it('não lança com contexto 2D falso, sem contexto e com transformação real', () => {
    const plain = fakeContext()
    expect(() => paintBackdrop(plain.ctx, 1, FALLBACK_PALETTE)).not.toThrow()
    const real = fakeContext({
      transform: { a: 2, b: 0, c: 0, d: 2, e: 800, f: 500 } as DOMMatrix,
    })
    expect(() =>
      paintBackdrop(real.ctx, 1, FALLBACK_PALETTE, context),
    ).not.toThrow()
    expect(plain.calls.filter((c) => c.name === 'save')).toHaveLength(
      plain.calls.filter((c) => c.name === 'restore').length,
    )
  })

  it('é discreto (intensidade abaixo de 1) e não anima nem usa blur', () => {
    const { ctx, state, calls } = fakeContext()
    const alphas: number[] = []
    const proxy = new Proxy(ctx, {
      set(target, prop, value) {
        if (prop === 'globalAlpha') alphas.push(value as number)
        return Reflect.set(target, prop, value)
      },
    })
    paintBackdrop(proxy, 1, FALLBACK_PALETTE, context)
    expect(Math.max(...alphas)).toBeLessThan(1)
    expect(state.filter).toBeUndefined()
    expect(calls.some((c) => c.name === 'getImageData')).toBe(false)
  })

  it('as variantes e o seletor antigos não existem mais', () => {
    const exported = Object.keys(backdrops)
    for (const gone of [
      'generateStarfield',
      'starfieldRadius',
      'STAR_COUNT',
      'STAR_SEED',
      'mulberry32',
      'resetBackdropCaches',
    ])
      expect(exported).not.toContain(gone)
  })

  it('smoothstep é monotônico entre os limites', () => {
    expect(smoothstep(0, 1, 3)).toBe(0)
    expect(smoothstep(3, 1, 3)).toBe(1)
    expect(smoothstep(2, 1, 3)).toBeCloseTo(0.5)
  })
})

describe('fundos · retícula e anéis acompanham o zoom sem estalos', () => {
  it('o passo mantém o espaçamento na tela entre o mínimo e o dobro', () => {
    for (const scale of [0.02, 0.1, 0.37, 1, 2.5, 8]) {
      const { px } = gridStep(60, scale, 34)
      expect(px).toBeGreaterThanOrEqual(34 - 1e-9)
      expect(px).toBeLessThan(68)
    }
  })

  it('anéis não se subdividem abaixo do passo-base ao aproximar', () => {
    expect(gridStep(90, 8, 44, 0).step).toBe(90)
    expect(gridStep(90, 0.05, 44, 0).step).toBeGreaterThan(90)
  })
})
