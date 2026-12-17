import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import {
  AnalysisConfigSummary,
  RulesForm,
  isRuleAtDefault,
  readRules,
  summarizeRule,
} from '@/features/detection-rules'
import type { AnalysisDraft } from '@/features/analysis/submission'
import {
  BatchPreview,
  BatchSelector,
  MAX_EVENTS_LABEL,
  MAX_REQUEST_BODY_LABEL,
  formatCount,
  importJsonText,
  loadSampleDraft,
  parseErrorLocation,
  type BatchOrigin,
} from '@/features/ingestion'

function Harness({ disabled }: { disabled?: boolean }) {
  const [draft, setDraft] = useState<AnalysisDraft | null>(null)
  const [origin, setOrigin] = useState<BatchOrigin | null>(null)
  return (
    <>
      <BatchSelector
        draft={draft}
        origin={origin}
        disabled={disabled}
        onDraftReplaced={(next, nextOrigin) => {
          setDraft(next)
          setOrigin(nextOrigin)
        }}
      />
      <BatchPreview draft={draft} origin={origin} />
    </>
  )
}

function dropFile(content: string, name: string) {
  const zone = document.querySelector('[data-slot="file-drop"]')
  if (!zone) throw new Error('área ausente')
  const file = new File([content], name, { type: 'application/json' })
  fireEvent.dragOver(zone, { dataTransfer: { files: [file] } })
  expect(zone).toHaveAttribute('data-state', 'dragging')
  fireEvent.drop(zone, { dataTransfer: { files: [file] } })
  return zone
}

describe('limites e formatação', () => {
  it('deriva os rótulos das constantes', () => {
    expect(formatCount(10_000)).toBe('10.000')
    expect(formatCount(999)).toBe('999')
    expect(MAX_EVENTS_LABEL).toBe('10.000')
    expect(MAX_REQUEST_BODY_LABEL).toBe('2 MiB')
  })

  it('extrai a posição humana do erro de sintaxe quando existe', () => {
    expect(parseErrorLocation('x (line 3 column 7)')).toEqual({
      line: 3,
      column: 7,
    })
    expect(parseErrorLocation('Unexpected end of JSON input')).toBeUndefined()
    const result = importJsonText('{"events": [')
    expect(result.ok).toBe(false)
  })
})

describe('BatchSelector refinado', () => {
  it('marca a amostra selecionada com texto, além do radio', () => {
    render(<Harness />)
    expect(screen.queryByText('Selecionada')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Sem alertas/ }))
    expect(screen.getByText('Selecionada')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Sem alertas/ })).toBeChecked()
  })

  it('importa por arrastar e soltar e confirma com mensagem de sucesso', async () => {
    render(<Harness />)
    const zone = dropFile(
      JSON.stringify([
        {
          id: 'A',
          timestamp: '2026-12-10T05:00:00Z',
          source_ip: '203.0.113.1',
          username: 'ana',
          status: 'failure',
        },
      ]),
      'solto.json',
    )
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'solto.json importado: 1 evento.',
      ),
    )
    expect(zone).toHaveAttribute('data-state', 'idle')
  })

  it('não importa ao soltar quando desabilitado e explica o motivo', () => {
    render(<Harness disabled />)
    const zone = document.querySelector('[data-slot="file-drop"]')
    expect(zone).toHaveAttribute('data-state', 'disabled')
    expect(screen.getByText(/Indisponível enquanto/)).toBeInTheDocument()
    fireEvent.drop(zone as Element, {
      dataTransfer: { files: [new File(['[]'], 'x.json')] },
    })
    expect(screen.queryByText(/Lendo/)).not.toBeInTheDocument()
  })

  it('usa um seletor de arquivo real, nomeado e descrito', () => {
    render(<Harness />)
    const input = screen.getByLabelText('Importar arquivo JSON')
    expect(input).toHaveAttribute('type', 'file')
    const help = document.getElementById(
      input.getAttribute('aria-describedby') ?? '',
    )
    expect(help).toHaveTextContent(MAX_EVENTS_LABEL)
    expect(help).toHaveTextContent(MAX_REQUEST_BODY_LABEL)
  })

  it('titula a falha por causa', async () => {
    render(<Harness />)
    dropFile('', 'vazio.json')
    expect(await screen.findByRole('alert')).toHaveTextContent('Arquivo vazio')
  })
})

describe('BatchPreview com limites', () => {
  it('mostra o uso dos limites com texto', () => {
    render(
      <BatchPreview
        draft={loadSampleDraft('01_forca_bruta')}
        origin={{ kind: 'file', fileName: 'a.json' }}
      />,
    )
    const section = screen.getByRole('region', { name: 'Prévia do lote' })
    expect(section).toHaveTextContent('Limites do envio')
    expect(section).toHaveTextContent(`de ${MAX_EVENTS_LABEL}`)
    expect(section).toHaveTextContent(`de ${MAX_REQUEST_BODY_LABEL}`)
    expect(screen.queryByText(/Acima do limite/)).not.toBeInTheDocument()
  })
})

describe('Regras de detecção refinadas', () => {
  function RulesHarness() {
    const [draft, setDraft] = useState<AnalysisDraft | null>(
      loadSampleDraft('05_sem_alertas'),
    )
    return (
      <RulesForm
        draft={draft}
        onDraftUpdated={setDraft}
        origin={{ kind: 'file', fileName: 'meu.json' }}
      />
    )
  }

  it('mostra finalidade, padrão visível e resumo da próxima execução', () => {
    render(<RulesHarness />)
    expect(
      screen.getByRole('region', { name: 'Configuração da próxima execução' }),
    ).toHaveTextContent('Arquivo: meu.json')
    expect(screen.getByText(/Estes valores serão usados/)).toBeInTheDocument()
    expect(screen.getAllByText(/Padrão: 5\./).length).toBeGreaterThan(0)
    expect(screen.getByText(/Padrão: America\/Sao_Paulo\./)).toBeInTheDocument()
    expect(
      screen.getAllByText(/Valores padrão|Valores alterados/),
    ).toHaveLength(3)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Parâmetros das regras' }),
    ).toBeInTheDocument()
  })

  it('reflete a alteração no resumo e no estado da regra', () => {
    render(<RulesHarness />)
    const [first] = screen.getAllByLabelText('Mínimo de falhas')
    if (!first) throw new Error('campo ausente')
    fireEvent.change(first, { target: { value: '7' } })
    expect(screen.getAllByText('Valores alterados')).toHaveLength(1)
    expect(screen.getByText(/7 falhas em até 300 s/)).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: 'Restaurar todos os padrões' }),
    )
    expect(screen.queryByText('Valores alterados')).not.toBeInTheDocument()
  })

  it('resume o rascunho por props, sem render quando não há lote', () => {
    const draft = loadSampleDraft('04_cenario_completo_com_validacao')
    render(<AnalysisConfigSummary draft={draft} />)
    expect(screen.getByText('Não informada')).toBeInTheDocument()
    const models = readRules(draft)
    expect(models.map(isRuleAtDefault)).toContain(false)
    expect(summarizeRule(models[2]!)).toMatch(/07:00 a /)
    const { container } = render(<AnalysisConfigSummary draft={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
