import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiStatus } from '@/components/shared/api-status'
import {
  RunHeader,
  type RunHeaderProps,
  type RunState,
} from '@/components/shared/run-header'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { useApiHealth } from '@/features/health/useApiHealth'
import type { ApiClient } from '@/services/api/client'
import { registerShellCleanup } from './shell-helpers'

registerShellCleanup()

describe('ThemeToggle', () => {
  it('é um radiogroup "Claro"/"Escuro" com roving tabindex e setas', () => {
    const onThemeChange = vi.fn()
    render(<ThemeToggle theme="light" onThemeChange={onThemeChange} />)

    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument()
    const light = screen.getByRole('radio', { name: 'Claro' })
    const dark = screen.getByRole('radio', { name: 'Escuro' })
    expect(light).toHaveAttribute('aria-checked', 'true')
    expect(light).toHaveAttribute('tabindex', '0')
    expect(dark).toHaveAttribute('tabindex', '-1')

    fireEvent.keyDown(light, { key: 'ArrowRight' })
    expect(onThemeChange).toHaveBeenCalledWith('dark')
    expect(dark).toHaveFocus()

    fireEvent.click(dark)
    expect(onThemeChange).toHaveBeenLastCalledWith('dark')
  })

  it('vira um botão único que alterna quando recolhido', () => {
    const onThemeChange = vi.fn()
    render(<ThemeToggle theme="dark" onThemeChange={onThemeChange} collapsed />)

    expect(screen.queryByRole('radiogroup')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Usar tema claro' }))
    expect(onThemeChange).toHaveBeenCalledWith('light')
  })
})

describe('ApiStatus', () => {
  it('mostra "Verificando API…" sem ação de repetição', () => {
    render(<ApiStatus status="checking" onRetry={() => undefined} />)
    expect(screen.getByRole('status')).toHaveTextContent('Verificando API…')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('mostra a versão quando conectada', () => {
    render(
      <ApiStatus status="online" version="0.1.0" onRetry={() => undefined} />,
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'API conectada · v0.1.0',
    )
  })

  it('mostra indisponível com "Tentar novamente"', () => {
    const onRetry = vi.fn()
    render(<ApiStatus status="offline" onRetry={onRetry} />)

    expect(screen.getByRole('status')).toHaveTextContent('API indisponível')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('recolhido mantém o texto para leitores de tela e o botão de nova tentativa', () => {
    const onRetry = vi.fn()
    const { rerender } = render(
      <ApiStatus status="online" version="0.1.0" onRetry={onRetry} collapsed />,
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'API conectada · v0.1.0',
    )

    rerender(<ApiStatus status="offline" onRetry={onRetry} collapsed />)
    fireEvent.click(
      screen.getByRole('button', {
        name: 'API indisponível. Tentar novamente',
      }),
    )
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

function header(overrides: Partial<RunHeaderProps> = {}) {
  return (
    <RunHeader
      viewTitle="Resultado"
      runState="idle"
      draftChanged={false}
      canRun
      onRun={() => undefined}
      onCancel={() => undefined}
      {...overrides}
    />
  )
}

describe('RunHeader', () => {
  const LABELS: [RunState, string][] = [
    ['idle', 'Sem lote'],
    ['ready', 'Pronto para análise'],
    ['running', 'Analisando…'],
    ['done', 'Concluída'],
    ['error', 'Erro'],
    ['cancelled', 'Cancelada'],
  ]

  it.each(LABELS)(
    'exibe o estado %s como texto e o anuncia',
    (runState, label) => {
      render(header({ runState }))

      expect(
        screen.getByRole('heading', { level: 1, name: 'Resultado' }),
      ).toBeInTheDocument()
      expect(
        document.querySelector('[data-slot="run-state-chip"]'),
      ).toHaveTextContent(label)
      expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
        label,
      )
    },
  )

  it('resume a execução e avisa quando o rascunho mudou', () => {
    render(
      header({
        runState: 'done',
        run: {
          number: 3,
          sourceLabel: 'Amostra 01',
          eventCount: 12,
          finishedAtLabel: '10:00 UTC',
        },
        draftChanged: true,
      }),
    )

    expect(
      screen.getByText(/Amostra 01 · 12 eventos · 10:00 UTC/),
    ).toBeInTheDocument()
    expect(
      screen.getByText('O lote ou os parâmetros mudaram desde a execução #3', {
        exact: false,
      }),
    ).toBeInTheDocument()
  })

  it('não mostra o aviso de rascunho alterado sem alteração', () => {
    render(
      header({
        runState: 'done',
        run: { number: 1, sourceLabel: 'Amostra 01', eventCount: 1 },
      }),
    )
    expect(screen.getByText(/1 evento\b/)).toBeInTheDocument()
    expect(screen.queryByText(/mudaram desde/)).toBeNull()
  })

  it('executa, desabilita sem lote e vira Cancelar durante a análise', () => {
    const onRun = vi.fn()
    const onCancel = vi.fn()
    const { rerender } = render(header({ onRun, onCancel }))

    fireEvent.click(screen.getByRole('button', { name: 'Executar análise' }))
    expect(onRun).toHaveBeenCalledTimes(1)

    rerender(header({ onRun, onCancel, canRun: false, runState: 'idle' }))
    expect(
      screen.getByRole('button', { name: 'Executar análise' }),
    ).toBeDisabled()

    rerender(header({ onRun, onCancel, runState: 'running' }))
    expect(
      screen.queryByRole('button', { name: 'Executar análise' }),
    ).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="run-progress"]')).not.toBeNull()
  })

  it('mostra o botão de navegação só quando onOpenNav existe', () => {
    const onOpenNav = vi.fn()
    const { rerender } = render(header())
    expect(screen.queryByRole('button', { name: 'Abrir navegação' })).toBeNull()

    rerender(header({ onOpenNav }))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegação' }))
    expect(onOpenNav).toHaveBeenCalledTimes(1)
  })
})

function clientWith(health: ApiClient['health']): Pick<ApiClient, 'health'> {
  return { health }
}

describe('useApiHealth', () => {
  it('consulta ao montar e informa a versão', async () => {
    const health = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      requestId: null,
      data: { status: 'ok', version: '0.1.0' },
    })
    const client = clientWith(health)
    const { result } = renderHook(() => useApiHealth(client))

    expect(result.current.health).toEqual({ status: 'checking' })
    await waitFor(() =>
      expect(result.current.health).toEqual({
        status: 'online',
        version: '0.1.0',
      }),
    )
    expect(health).toHaveBeenCalledTimes(1)
  })

  it('marca como indisponível e tenta de novo sob demanda', async () => {
    const health = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        error: { kind: 'network', message: 'Falha de comunicação com a API.' },
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        requestId: null,
        data: { status: 'ok', version: '0.2.0' },
      })
    const client = clientWith(health)
    const { result } = renderHook(() => useApiHealth(client))

    await waitFor(() =>
      expect(result.current.health).toEqual({ status: 'offline' }),
    )

    act(() => result.current.retry())
    await waitFor(() =>
      expect(result.current.health).toEqual({
        status: 'online',
        version: '0.2.0',
      }),
    )
    expect(health).toHaveBeenCalledTimes(2)
  })

  it('ignora o resultado cancelado ao desmontar', async () => {
    let signal: AbortSignal | undefined
    const health = vi.fn((s?: AbortSignal) => {
      signal = s
      return new Promise<never>(() => undefined)
    })
    const client = clientWith(health)
    const { unmount } = renderHook(() => useApiHealth(client))
    unmount()
    expect(signal?.aborted).toBe(true)
  })
})
