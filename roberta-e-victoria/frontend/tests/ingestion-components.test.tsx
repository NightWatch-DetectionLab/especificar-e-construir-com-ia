import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { AnalysisDraft } from '@/features/analysis/submission'
import {
  BatchPreview,
  BatchSelector,
  OFFICIAL_SAMPLES,
  loadSampleDraft,
  type BatchOrigin,
} from '@/features/ingestion'
import { RulesForm } from '@/features/detection-rules'

function Harness({
  onReplaced,
  disabled,
}: {
  onReplaced?: (draft: AnalysisDraft, origin: BatchOrigin) => void
  disabled?: boolean
}) {
  const [draft, setDraft] = useState<AnalysisDraft | null>(null)
  const [origin, setOrigin] = useState<BatchOrigin | null>(null)
  return (
    <>
      <BatchSelector
        draft={draft}
        origin={origin}
        disabled={disabled}
        onDraftReplaced={(next, nextOrigin) => {
          onReplaced?.(next, nextOrigin)
          setDraft(next)
          setOrigin(nextOrigin)
        }}
      />
      <BatchPreview draft={draft} origin={origin} />
    </>
  )
}

function chooseFile(content: string, name = 'lote.json') {
  const input = screen.getByLabelText(/Importar arquivo JSON/)
  fireEvent.change(input, {
    target: {
      files: [new File([content], name, { type: 'application/json' })],
    },
  })
}

describe('BatchSelector', () => {
  it('mostra o estado vazio e as cinco amostras como radios nomeados', () => {
    render(<Harness />)
    expect(screen.getByText(/Nenhum lote selecionado/)).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(5)
    for (const sample of OFFICIAL_SAMPLES) {
      expect(
        screen.getByRole('radio', { name: new RegExp(sample.title) }),
      ).toBeInTheDocument()
    }
    expect(
      screen.getByRole('group', { name: 'Amostras oficiais' }),
    ).toBeInTheDocument()
  })

  it('seleciona uma amostra e exibe a prévia com a origem', () => {
    const onReplaced = vi.fn()
    render(<Harness onReplaced={onReplaced} />)
    fireEvent.click(screen.getByRole('radio', { name: /Força bruta/ }))
    expect(onReplaced).toHaveBeenCalledWith(loadSampleDraft('01_forca_bruta'), {
      kind: 'sample',
      sampleId: '01_forca_bruta',
      title: 'Força bruta',
    })
    expect(screen.getByRole('radio', { name: /Força bruta/ })).toBeChecked()
    expect(
      screen.getByRole('region', { name: 'Prévia do lote' }),
    ).toHaveTextContent('Amostra: Força bruta')
  })

  it('importa um arquivo e mostra o nome como origem', async () => {
    render(<Harness />)
    chooseFile(
      JSON.stringify([
        {
          id: 'A',
          timestamp: '2026-12-10T05:00:00Z',
          source_ip: '203.0.113.1',
          username: 'ana',
          status: 'failure',
        },
      ]),
      'meu-lote.json',
    )
    await waitFor(() =>
      expect(
        screen.getByRole('region', { name: 'Prévia do lote' }),
      ).toHaveTextContent('Arquivo: meu-lote.json'),
    )
  })

  it('anuncia falha de importação com role alert e limpa ao acertar', async () => {
    const onReplaced = vi.fn()
    render(<Harness onReplaced={onReplaced} />)
    chooseFile('{"events": [')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/não é um JSON válido/)
    expect(onReplaced).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('radio', { name: /Sem alertas/ }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('mostra o estado de leitura enquanto o arquivo é lido', async () => {
    render(<Harness />)
    const file = new File(['[]'], 'lento.json')
    file.text = () =>
      new Promise((resolve) => setTimeout(() => resolve('[]'), 20))
    fireEvent.change(screen.getByLabelText(/Importar arquivo JSON/), {
      target: { files: [file] },
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Lendo lento.json',
    )
    await waitFor(() =>
      expect(screen.queryByText(/Lendo lento/)).not.toBeInTheDocument(),
    )
  })

  it('bloqueia amostras e arquivo quando desabilitado', () => {
    render(<Harness disabled />)
    for (const radio of screen.getAllByRole('radio'))
      expect(radio).toBeDisabled()
    expect(screen.getByLabelText(/Importar arquivo JSON/)).toBeDisabled()
  })

  it('permite escolher a amostra pelo teclado (radio focável)', () => {
    render(<Harness />)
    const radio = screen.getByRole('radio', { name: /Sem alertas/ })
    radio.focus()
    expect(radio).toHaveFocus()
    expect(radio).toHaveAttribute('type', 'radio')
  })
})

describe('BatchPreview', () => {
  it('conta eventos não reconhecidos sem quebrar e renderiza como texto', () => {
    const draft: AnalysisDraft = {
      kind: 'imported',
      payload: { events: ['<img src=x onerror=alert(1)>', null] },
    }
    render(
      <BatchPreview
        draft={draft}
        origin={{ kind: 'file', fileName: '<b>x</b>.json' }}
      />,
    )
    expect(screen.getByText(/2 eventos não reconhecidos/)).toBeInTheDocument()
    expect(screen.getByText('Arquivo: <b>x</b>.json')).toBeInTheDocument()
    expect(document.querySelector('img, b')).toBeNull()
  })

  it('não renderiza nada sem rascunho', () => {
    const { container } = render(<BatchPreview draft={null} origin={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('RulesForm', () => {
  function RulesHarness({ disabled }: { disabled?: boolean }) {
    const [draft, setDraft] = useState<AnalysisDraft | null>(
      loadSampleDraft('04_cenario_completo_com_validacao'),
    )
    return (
      <RulesForm draft={draft} onDraftUpdated={setDraft} disabled={disabled} />
    )
  }

  it('mostra um grupo por regra com campos rotulados', () => {
    render(<RulesHarness />)
    expect(screen.getAllByRole('group')).toHaveLength(3)
    expect(screen.getByRole('group', { name: /AUTH-003/ })).toBeInTheDocument()
    expect(screen.getAllByLabelText('Mínimo de falhas')).toHaveLength(2)
    expect(screen.getByLabelText('Início do horário permitido')).toHaveValue(
      '07:00',
    )
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('edita, associa o aviso por aria-describedby e restaura por regra e geral', () => {
    render(<RulesHarness />)
    const [first] = screen.getAllByLabelText('Mínimo de falhas')
    if (!first) throw new Error('campo ausente')
    fireEvent.change(first, { target: { value: '1' } })
    expect(first).toHaveValue('1')
    expect(first).toHaveAttribute('aria-invalid', 'true')
    const describedBy = first.getAttribute('aria-describedby') ?? ''
    const text = describedBy
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .join(' ')
    expect(text).toMatch(/Valor fora do esperado/)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Restaurar padrões da regra AUTH-001',
      }),
    )
    expect(first).toHaveValue('5')
    expect(first).not.toHaveAttribute('aria-invalid')
    expect(screen.getByRole('status')).toHaveTextContent(/AUTH-001 restaurados/)

    fireEvent.change(screen.getByLabelText('Fuso horário'), {
      target: { value: 'Nada' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Restaurar todos os padrões' }),
    )
    expect(screen.getByLabelText('Fuso horário')).toHaveValue(
      'America/Sao_Paulo',
    )
    expect(screen.getByLabelText('Início do horário permitido')).toHaveValue(
      '08:00',
    )
  })

  it('desabilita todos os controles durante o envio', () => {
    render(<RulesHarness disabled />)
    for (const input of screen.getAllByRole('textbox'))
      expect(input).toBeDisabled()
    for (const button of screen.getAllByRole('button'))
      expect(button).toBeDisabled()
  })

  it('orienta a escolher um lote quando não há rascunho', () => {
    render(<RulesForm draft={null} onDraftUpdated={() => undefined} />)
    expect(screen.getByText(/Escolha um lote/)).toBeInTheDocument()
  })
})
