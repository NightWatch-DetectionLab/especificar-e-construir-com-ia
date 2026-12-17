import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

/* Guardas estáticas da Fatia 01a: impedem regressões nos critérios de aceite do DS essencial v0.2. */
const ROOT = process.cwd()
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

describe('fundação visual · guardas estáticas', () => {
  it('componentes não usam HEX, rgb/hsl nem o --accent da baseline', () => {
    const dir = join(ROOT, 'src/components/ui')
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
      const source = readFileSync(join(dir, file), 'utf8')
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(source, file).not.toMatch(/\b(?:rgb|hsl|oklch)a?\(/)
      expect(source, file).not.toMatch(/var\(--accent\)/)
      expect(source, file).not.toMatch(/\b(?:bg|text|border)-accent\b(?!-)/)
      expect(source, file).not.toMatch(/--sev-|sev-/)
    }
  })

  it('tokens.css aplica só a P1 no escuro e não mapeia tokens dormentes', () => {
    const css = read('src/styles/tokens.css')
    expect(css).toContain('--focus: #9475e5')
    expect(css).toContain('--ring: oklch(0.642 0.164 294)')
    expect(css).not.toMatch(
      /--color-(sev|cat-dev|cat-app|ocat|obs|d[1-4]|chart)/,
    )
  })

  it('fontes são locais: sem URL externa em CSS e HTML, e com as três licenças', () => {
    for (const file of [
      'src/styles/fonts.css',
      'src/styles/index.css',
      'src/styles/tokens.css',
      'src/styles/typography.css',
      'index.html',
    ]) {
      expect(read(file), file).not.toMatch(/https?:\/\//)
    }
    for (const family of ['ibm-plex-sans', 'jetbrains-mono', 'space-grotesk']) {
      expect(
        existsSync(join(ROOT, 'src/assets/fonts', family, 'LICENSE')),
      ).toBe(true)
    }
  })

  it('expõe os 17 utilitários type-* e mono sem ligaduras', () => {
    const css = read('src/styles/typography.css')
    const roles = [...css.matchAll(/@utility (type-[a-z-]+)/g)].map((m) => m[1])
    expect(roles).toHaveLength(17)
    expect(new Set(roles).size).toBe(17)
    const mono = css.match(/@utility type-(?:code|log) \{[^}]*\}/g) ?? []
    expect(mono).toHaveLength(2)
    for (const block of mono)
      expect(block).toContain('font-variant-ligatures: none')
  })

  it('movimento reduzido anula animações e transições', () => {
    const css = read('src/styles/index.css')
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*transition-duration: 0\.01ms/,
    )
    expect(css).toContain('outline: 2px solid var(--focus)')
    expect(css).toContain('outline-offset: 2px')
  })

  it('index.html referencia favicons existentes em public/', () => {
    const html = read('index.html')
    const hrefs = [
      ...html.matchAll(
        /<link rel="(?:icon|apple-touch-icon)" href="\/([^"]+)"/g,
      ),
    ].map((m) => m[1])
    expect(hrefs.length).toBeGreaterThanOrEqual(4)
    for (const href of hrefs)
      expect(existsSync(join(ROOT, 'public', href)), href).toBe(true)
  })
})

describe('script anti-flash de index.html', () => {
  const script =
    /<script>([\s\S]*?)<\/script>/.exec(read('index.html'))?.[1] ?? ''

  function mockSystem(dark: boolean) {
    window.matchMedia = vi.fn().mockReturnValue({ matches: dark }) as never
  }

  afterEach(() => {
    window.localStorage.clear()
    document.documentElement.className = ''
  })

  it('existe e usa a mesma chave de src/lib/theme.ts', () => {
    expect(script).toContain("'nightwatch-theme'")
    expect(read('src/lib/theme.ts')).toContain("'nightwatch-theme'")
  })

  it('primeira visita segue o sistema', () => {
    mockSystem(true)
    new Function(script)()
    expect(document.documentElement).toHaveClass('dark')
    mockSystem(false)
    new Function(script)()
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('a escolha salva vence o sistema e valores inválidos são ignorados', () => {
    mockSystem(true)
    window.localStorage.setItem('nightwatch-theme', 'light')
    new Function(script)()
    expect(document.documentElement).not.toHaveClass('dark')
    window.localStorage.setItem('nightwatch-theme', 'lixo')
    new Function(script)()
    expect(document.documentElement).toHaveClass('dark')
  })

  it('não quebra se o armazenamento lançar erro', () => {
    mockSystem(true)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(() => new Function(script)()).not.toThrow()
    expect(document.documentElement).toHaveClass('dark')
    vi.restoreAllMocks()
  })
})
