import { readFileSync } from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ThemeToggle } from '@/components/shared/theme-toggle'

const css = (path: string) => readFileSync(`src/styles/${path}`, 'utf8')

describe('overrides semânticos · tema escuro C', () => {
  const overrides = css('overrides.css')

  it('é importado depois da baseline, da ponte e dos tokens do projeto', () => {
    const index = css('index.css')
    const at = (name: string) => index.indexOf(name)
    expect(at('overrides.css')).toBeGreaterThan(
      at('nightwatch-shadcn-v0.1.css'),
    )
    expect(at('overrides.css')).toBeGreaterThan(at('./tokens.css'))
  })

  it('aplica os valores da alternativa C e espelha os nomes da ponte', () => {
    for (const decl of [
      '--bg: #1b234c',
      '--surface: #232b5b',
      '--raised: #303967',
      '--border: #42477d',
      '--border-strong: #8b95af',
      '--background: var(--bg)',
      '--card: var(--surface)',
      '--popover: var(--raised)',
    ]) {
      expect(overrides).toContain(decl)
    }
  })

  it('não toca na sidebar nem em nenhum outro token de navegação', () => {
    const declared = [...overrides.matchAll(/^\s*(--[\w-]+):/gm)].map(
      (m) => m[1],
    )
    expect(
      declared.filter(
        (n) => n.startsWith('--nav-') && !n.startsWith('--nav-header-'),
      ),
    ).toEqual([])
    expect(declared).not.toContain('--sidebar')
  })

  it('mantém os arquivos da baseline sem override de cor da sidebar', () => {
    const colors = css('tokens/nightwatch-colors-v0.1.css')
    expect(colors.match(/--nav-bg: #131B40/g)).toHaveLength(2)
  })

  it('cabeçalho da sidebar: token próprio, igual ao de sempre no claro', () => {
    expect(overrides).toMatch(
      /:root\s*{[^}]*--nav-header-bg: var\(--nav-raised\)/,
    )
    expect(overrides).toMatch(/\.dark\s*{[^}]*--nav-header-bg: var\(--nav-bg\)/)
  })
})

describe('ThemeToggle · tom nav', () => {
  it('marca a opção selecionada com ícone de verificação, além do fundo', () => {
    render(<ThemeToggle theme="dark" onThemeChange={() => {}} tone="nav" />)
    const group = screen.getByRole('radiogroup', { name: 'Tema' })
    const dark = within(group).getByRole('radio', { name: 'Escuro' })
    const light = within(group).getByRole('radio', { name: 'Claro' })
    expect(dark.querySelector('[data-slot="theme-check"]')).not.toBeNull()
    expect(light.querySelector('[data-slot="theme-check"]')).toBeNull()
  })
})
