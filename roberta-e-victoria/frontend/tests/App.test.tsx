import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from '@/app/App'

// A página de verificação do design system fica em `#verificacao` (só em DEV);
// a rota padrão agora é o App Shell.
describe('Fundação do frontend', () => {
  beforeEach(() => {
    window.location.hash = '#verificacao'
  })
  afterEach(() => {
    window.location.hash = ''
  })

  it('exibe o nome do laboratório e a confirmação de configuração', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        name: 'NightWatch Detection Lab',
        level: 1,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ambiente de frontend configurado.')).toBeVisible()
  })

  it('permite alternar o tema pelos controles da tela', () => {
    render(<App />)

    const main = screen.getByRole('main')
    const toggle = screen.getByRole('button', { name: 'Alternar tema' })
    expect(main).not.toHaveAttribute('data-theme')

    fireEvent.click(toggle)
    expect(main).toHaveAttribute('data-theme', 'dark')

    fireEvent.click(toggle)
    expect(main).toHaveAttribute('data-theme', 'light')
  })
})
