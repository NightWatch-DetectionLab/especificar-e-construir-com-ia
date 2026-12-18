import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')
const tokens = read('src/styles/tokens.css')
const css = read('src/styles/index.css')
const px = (name: string): number => {
  const match = tokens.match(new RegExp(`--${name}:\\s*([\\d.]+)px`))
  expect(match, `token --${name}`).not.toBeNull()
  return Number(match![1])
}

/** Geometria do SVG oficial da assinatura horizontal (viewBox 7812,4 x 1960). */
const VB = { w: 7812.4, h: 1960, margin: 245, artW: 7322.4, artH: 1470, x: 700 }
const scale = (art: number) => art / VB.artH

describe('App Shell · tokens de dimensão', () => {
  it('centraliza as dimensões do shell em tokens.css', () => {
    expect(px('app-header-h')).toBe(68)
    expect(px('sidebar-w')).toBe(228)
    expect(px('sidebar-w-collapsed')).toBe(64)
    expect(px('header-h')).toBe(56)
  })

  it('remove os tokens e estilos do layout anterior', () => {
    expect(tokens).not.toContain('--sidebar-header-h')
    expect(tokens).not.toMatch(/@media \(min-width: 768px\)\s*{\s*:root/)
    const overrides = read('src/styles/overrides.css')
    expect(overrides).not.toContain('--nav-header')
    const sidebar = read('src/layouts/sidebar-nav.tsx')
    expect(sidebar).not.toContain('sidebar-header')
    expect(sidebar).not.toContain('onToggleCollapsed')
  })

  it('a altura do cabeçalho comporta o desenho de 34 px mais a proteção acima e abaixo', () => {
    const s = scale(34)
    expect(34 + 2 * VB.x * s).toBeCloseTo(66.4, 1)
    expect(px('app-header-h')).toBeGreaterThanOrEqual(34 + 2 * VB.x * s)
    // O elemento (com a margem interna do arquivo) também cabe.
    expect(px('app-header-h')).toBeGreaterThanOrEqual(VB.h * s)
  })

  it('o conteúdo útil a partir de 1280 px tem 1052 px', () => {
    expect(1280 - px('sidebar-w')).toBe(1052)
  })

  it('as sidebars calculam a altura a partir do cabeçalho global', () => {
    const shell = read('src/layouts/app-shell.tsx')
    expect(shell).toContain('h-[calc(100dvh-var(--app-header-h))]')
    expect(shell).toContain('top-(--app-header-h)')
    expect(read('src/layouts/nav-drawer.tsx')).toContain('top-(--app-header-h)')
    expect(read('src/components/shared/run-header.tsx')).toContain(
      'top-(--app-header-h)',
    )
    expect(css).toContain('--app-header-h')
  })
})

describe('App Shell · marca e variantes', () => {
  it.each([
    ['signature', 34, 'principal'],
    ['signature-sm', 28, 'principal'],
    ['compact', 26, 'compacta'],
  ])('os tokens %s seguem a proporção do SVG oficial (%i px)', (name, art) => {
    const s = scale(art)
    const w = name === 'signature' ? 'brand-signature-w' : `brand-${name}-w`
    const h = name === 'signature' ? 'brand-signature-h' : `brand-${name}-h`
    expect(px(w)).toBeCloseTo(VB.w * s, 1)
    expect(px(h)).toBeCloseTo(VB.h * s, 1)
  })

  it('o símbolo é quadrado de 24 px', () => {
    expect(px('brand-symbol')).toBe(24)
  })

  it('o botão em x = 32 px (mesmo eixo da sidebar recolhida) e proteção respeitada', () => {
    expect(16 + 32 / 2).toBe(px('sidebar-w-collapsed') / 2)
    const s = scale(34)
    const artLeft = 16 + 32 + 12 + VB.margin * s
    expect(artLeft - (16 + 32)).toBeGreaterThanOrEqual(VB.x * s)
    expect(artLeft - (16 + 32)).toBeCloseTo(17.67, 1)
  })

  it.each([
    // [desenho, limiar em rem, desenho+proteção em px]
    [34, 22.5, 180.69 + (VB.x - VB.margin) * scale(34)],
    [28, 20, 148.81 + (VB.x - VB.margin) * scale(28)],
    [26, 18.5, 138.18 + (VB.x - VB.margin) * scale(26)],
  ])(
    'a variante de %i px cabe no limiar de %f rem (controles do móvel)',
    (_art, rem, brandPx) => {
      // 12 padding + 32 botão + 12 folga + 80 controles (32 + 4 + 32 + 12).
      const controlsPx = 12 + 32 + 12 + 80
      expect(controlsPx).toBe(136)
      expect(rem * 16).toBeGreaterThan(controlsPx + brandPx)
      // Folga mínima de 10 px sobre a necessidade.
      expect(rem * 16 - (controlsPx + brandPx)).toBeGreaterThan(10)
    },
  )

  it('escolhe a variante só por container query em rem', () => {
    expect(css).toMatch(/@container app-header \(width < 22\.5rem\)/)
    expect(css).toMatch(/@container app-header \(width < 20rem\)/)
    expect(css).toMatch(/@container app-header \(width < 18\.5rem\)/)
    expect(read('src/layouts/app-header.tsx')).toContain(
      '[container-name:app-header]',
    )
    expect(read('src/layouts/app-header.tsx')).toContain(
      '[container-type:inline-size]',
    )
  })

  it('usa os SVG oficiais sem alterações e nenhum arquivo extra', () => {
    const svg = read(
      'src/assets/brand/nightwatch-horizontal-principal-escuro.svg',
    )
    expect(svg).toContain('id="estrelas-secundarias"')
    expect(svg).toMatch(/id="estrela-principal" fill="#EDBBA9"/)
    expect(
      existsSync('src/assets/brand/nightwatch-horizontal-principal-claro.svg'),
    ).toBe(false)
    const mark = read('src/components/shared/brand-mark.tsx')
    expect(mark).toContain('nightwatch-horizontal-principal-escuro.svg')
    expect(mark).toContain('nightwatch-horizontal-compacta-escuro.svg')
    expect(mark).toContain('nightwatch-simbolo-essencial-escuro.svg')
  })
})

describe('App Shell · universo visual (assets)', () => {
  const COPY = 'src/assets/illustrations/orbitas-operacional-escuro.svg'
  // SHA-256 do original oficial (NightWatch-Knowledge-Base, 03-identidade-visual/
  // assets/universo-visual/02-trajetorias/orbitas-operacional-escuro.svg), conferido
  // byte a byte na importação. O teste é autocontido: não lê nada fora do repositório.
  // Se o asset oficial mudar de propósito, atualize o hash junto com a cópia.
  const OFFICIAL_SHA256 =
    '2895df6029d4420f7f0d682f60164e8c131b5c73104ca56cd0288b8d8b015cdb'

  it('a cópia versionada mantém a integridade do SVG oficial (SHA-256)', () => {
    const hash = createHash('sha256').update(readFileSync(COPY)).digest('hex')
    expect(hash).toBe(OFFICIAL_SHA256)
  })

  it('o SVG é operacional escuro: sem gradiente e com um só acento pêssego', () => {
    const svg = read(COPY)
    expect(svg).not.toMatch(/gradient|filter|feTurbulence/i)
    expect(svg.match(/#EDBBA9/g)).toHaveLength(1)
    expect(svg).toContain('rotate(-22.5')
  })

  it('só a arte usada foi copiada e a ocultação é por espaço sobrando', () => {
    expect(
      existsSync('src/assets/illustrations/constelacao-operacional-escuro.svg'),
    ).toBe(false)
    const horizon = read('src/styles/orbital-horizon.css')
    expect(read('src/styles/index.css')).toContain(
      "@import './orbital-horizon.css'",
    )
    expect(horizon).toMatch(/@container \(min-height: 8\.75rem\)/)
    expect(horizon).toMatch(/\.orbital-stage \{\s*display: none/)
    expect(horizon).toMatch(/forced-colors: active/)
    const sidebar = read('src/layouts/sidebar-nav.tsx')
    expect(sidebar).toContain('<OrbitalHorizon')
    const component = read('src/layouts/orbital-horizon.tsx')
    expect(component).toContain('flex-[1_1_0]')
    expect(component).toContain('min-h-0')
    expect(component).toContain('[container-type:size]')
    expect(component).toContain('overflow-hidden')
  })
})

describe('Observatório · universo visual (assets)', () => {
  it('usa só o ornamento de órbitas já oficial, sem rótulos de fontes de dados', () => {
    const empty = read(
      'src/features/observatory/components/observatory-empty.tsx',
    )
    expect(empty).toContain('orbitas-operacional-escuro.svg')
    expect(empty).toMatch(/alt=""/)
    expect(empty).toMatch(/aria-hidden="true"/)
    // A arte de correlação traz rótulos (auth, vpn, idp, endpoint) que o
    // contrato da API não tem: não deve ser versionada nem usada.
    expect(
      existsSync('src/assets/illustrations/correlacao-operacional-escuro.svg'),
    ).toBe(false)
  })
})
