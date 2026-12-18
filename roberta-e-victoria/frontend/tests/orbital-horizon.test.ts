import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')
const css = read('src/styles/orbital-horizon.css')
const tsx = read('src/layouts/orbital-horizon.tsx')

/** Linhas `{ orbit: …, period: …, phase: … }` da tabela de corpos. */
const bodies = [
  ...tsx.matchAll(
    /orbit: (\d+),\s*size: ([\d.]+),\s*color: '([^']+)',\s*opacity: ([\d.]+),\s*period: (\d+),\s*phase: ([\d.]+)/g,
  ),
].map((m) => ({
  orbit: Number(m[1]),
  size: Number(m[2]),
  color: m[3]!,
  period: Number(m[5]),
  phase: Number(m[6]),
}))

describe('Horizonte Orbital · composição', () => {
  it('tem vários corpos, em órbitas diferentes, com durações e fases próprias', () => {
    expect(bodies.length).toBeGreaterThanOrEqual(12)
    expect(new Set(bodies.map((b) => b.orbit)).size).toBeGreaterThanOrEqual(4)
    expect(new Set(bodies.map((b) => b.size)).size).toBeGreaterThanOrEqual(4)
    expect(new Set(bodies.map((b) => b.period)).size).toBeGreaterThanOrEqual(
      bodies.length - 3,
    )
    // Lento: nenhuma volta completa em menos de 60 s.
    expect(Math.min(...bodies.map((b) => b.period))).toBeGreaterThanOrEqual(60)
    expect(bodies.every((b) => b.phase >= 0 && b.phase < 1)).toBe(true)
  })

  it('usa o acento pêssego em um único corpo e só tokens nos demais', () => {
    const accent = bodies.filter((b) => b.color === 'var(--nav-marker)')
    expect(accent).toHaveLength(1)
    expect(bodies.every((b) => /^var\(--nav-[a-z0-9-]+\)$/.test(b.color))).toBe(
      true,
    )
    // Nenhuma cor literal no componente; o violeta é a variável local do CSS.
    expect(tsx).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code.match(/#[0-9a-fA-F]{3,8}\b/g)).toEqual(['#9475e5'])
  })

  it('mantém a geometria oficial: inclinação de -22,5° e razão ~2,35', () => {
    expect(tsx).toContain('const TILT = -22.5')
    expect(tsx).toContain('const RATIO = 2.35')
    expect(css).toContain('rotate(-22.5deg)')
    expect(tsx).toContain('M0 -50 C15 3 -3 -15 50 0')
  })
})

describe('Horizonte Orbital · movimento e recursos', () => {
  it('anima só `rotate` por CSS, sem estado, quadro a quadro ou filtros', () => {
    const frames = [
      ...css.matchAll(/@keyframes orbital-[a-z]+ \{[\s\S]*?\n\}/g),
    ]
    expect(frames).toHaveLength(2) // giro do braço e contra-giro do corpo
    for (const [block] of frames) {
      expect(block.match(/(?<=\s)[a-z-]+(?=:)/g)).toEqual(['rotate', 'rotate'])
    }
    expect(css).toMatch(
      /animation: orbital-spin var\(--period\) linear var\(--delay\) infinite/,
    )
    expect(css).not.toMatch(/steps\(|filter|blur|offset-path/)
    expect(tsx).not.toMatch(
      /useState|requestAnimationFrame|setInterval|setTimeout/,
    )
  })

  it('respeita movimento reduzido, alto contraste e aba oculta', () => {
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\) \{[\s\S]*animation: none/,
    )
    expect(css).toMatch(
      /forced-colors: active\) \{\s*\[data-slot='nav-universe'\] \{\s*display: none/,
    )
    expect(css).toMatch(
      /\[data-paused\] \.orbital-spin,\s*\.orbital-stage\[data-paused\] \.orbital-body \{\s*animation-play-state: paused/,
    )
    expect(tsx).toContain("document.addEventListener('visibilitychange'")
    expect(tsx).toContain("removeEventListener('visibilitychange'")
  })

  it('não captura ponteiro nem faz overflow: contém a pintura e recorta o palco', () => {
    expect(css).toMatch(/contain: paint/)
    expect(css).toMatch(/\.orbital-stage \{[\s\S]*position: absolute/)
    expect(tsx).toContain('pointer-events-none')
  })
})
