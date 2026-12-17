import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Tabs } from '@/components/ui/tabs'
import {
  NAV_GROUPS,
  OBSERVATORY_OPERATIONAL,
  VIEWS,
  buildNavGroups,
} from '@/layouts/views'
import { AnalysisPage } from '@/pages/AnalysisPage'
import { mockViewport, registerShellCleanup } from './shell-helpers'

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000')
})
registerShellCleanup()

const nav = () =>
  screen.getByRole('navigation', { name: 'Navegação principal' })

describe('Arquitetura de informação', () => {
  it('agrupa em Análise, Investigação e Laboratório, com o Observatório operacional', () => {
    expect(OBSERVATORY_OPERATIONAL).toBe(true)
    expect(NAV_GROUPS.map((g) => [g.label, g.views])).toEqual([
      ['Análise', ['panel', 'events']],
      ['Investigação', ['alerts', 'observatory']],
      ['Laboratório', ['rules', 'samples']],
    ])
    expect(buildNavGroups(true)[1]!.views).toEqual(['alerts', 'observatory'])
    expect(buildNavGroups(false)[1]!.views).toEqual(['alerts'])
    expect(VIEWS.panel.title).toBe('Painel')
    expect(VIEWS.samples.title).toBe('Amostras e importação')
  })

  it('o Painel é a visão inicial; sem lote, oferece carregar amostra ou importar', () => {
    mockViewport(1440)
    render(<AnalysisPage />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Painel' }),
    ).toBeInTheDocument()
    expect(
      within(nav()).getByRole('button', { name: 'Painel' }),
    ).toHaveAttribute('aria-current', 'page')
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Carregar amostra ou importar arquivo',
      }),
    )
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Amostras e importação',
      }),
    ).toBeInTheDocument()
  })

  it('regras têm visão própria, e a validação de cenário é aba do Painel', () => {
    mockViewport(1440)
    render(<AnalysisPage />)
    fireEvent.click(
      within(nav()).getByRole('button', { name: 'Regras de detecção' }),
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'Regras de detecção' }),
    ).toBeInTheDocument()
    fireEvent.click(within(nav()).getByRole('button', { name: 'Painel' }))
    expect(
      screen.getByRole('tab', { name: 'Validação de cenário' }),
    ).toBeInTheDocument()
    expect(
      within(nav()).queryByRole('button', { name: /Validação de cenário/ }),
    ).toBeNull()
  })
})

describe('Tabs', () => {
  function Harness() {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a')
    return (
      <Tabs
        label="Seções"
        tabs={[
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
          { id: 'c', label: 'C' },
        ]}
        value={v}
        onValueChange={setV}
      >
        <p>painel {v}</p>
      </Tabs>
    )
  }

  it('usa roving tabindex e setas/Home/End, ligando aba e painel', () => {
    render(<Harness />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
    ])
    tabs[0]!.focus()
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' })
    expect(tabs[1]).toHaveFocus()
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('B')
    fireEvent.keyDown(tabs[1]!, { key: 'End' })
    expect(tabs[2]).toHaveFocus()
    fireEvent.keyDown(tabs[2]!, { key: 'ArrowRight' })
    expect(tabs[0]).toHaveFocus()
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowLeft' })
    expect(tabs[2]).toHaveFocus()
    expect(screen.getByText('painel c')).toBeInTheDocument()
  })
})

describe('Tabs · foco', () => {
  it('o painel da aba não entra na ordem de tabulação (sem anel de foco em volta da visão)', () => {
    render(
      <Tabs
        label="Seções"
        tabs={[{ id: 'a', label: 'A' }]}
        value="a"
        onValueChange={() => {}}
      >
        <button type="button">controle</button>
      </Tabs>,
    )
    expect(screen.getByRole('tabpanel')).not.toHaveAttribute('tabindex')
  })
})

describe('Tabs · conteúdo sem controles', () => {
  it('o painel só de leitura recebe tabindex=0 para o teclado alcançar o conteúdo', () => {
    render(
      <Tabs
        label="Seções"
        tabs={[{ id: 'a', label: 'A' }]}
        value="a"
        onValueChange={() => {}}
      >
        <p>Somente texto</p>
      </Tabs>,
    )
    expect(screen.getByRole('tabpanel')).toHaveAttribute('tabindex', '0')
  })
})
