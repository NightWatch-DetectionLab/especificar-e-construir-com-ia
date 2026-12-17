import { describe, expect, it } from 'vitest'
import {
  analyzeHighlight,
  buildEventsView,
  filterRows,
  findFirstHighlightedPage,
  indexEventRows,
  paginate,
  sortRows,
  type EventsQuery,
} from '@/features/events'
import { readExample } from './fixtures/api-examples'

function event(
  id: string,
  timestamp: string,
  sourceIp: string,
  username: string,
  status: 'success' | 'failure' = 'failure',
) {
  return { id, timestamp, source_ip: sourceIp, username, status }
}

const payload = {
  events: [
    event('E02', '2026-12-09T14:01:00Z', '192.0.2.10', 'Maria'),
    event('E01', '2026-12-09T11:00:00-03:00', '192.0.2.9', 'joao', 'success'),
    event('E10', 'ontem', '192.0.2.45', 'ana'),
    event('E03', '2026-12-09T14:01:00Z', '192.0.2.100', 'ana', 'success'),
  ],
}

const baseQuery: EventsQuery = {
  search: '',
  status: 'all',
  sortKey: 'position',
  sortDirection: 'asc',
  page: 1,
  pageSize: 50,
}

describe('indexEventRows', () => {
  it('preserva posição humana e índice original', () => {
    const { rows } = indexEventRows(payload)
    expect(rows.map((row) => [row.position, row.originalIndex])).toEqual([
      [1, 0],
      [2, 1],
      [3, 2],
      [4, 3],
    ])
    expect(rows[2]?.instant).toBeNull()
    expect(rows[0]?.instant).toBe(Date.parse('2026-12-09T14:01:00Z'))
  })

  it('marca e conta linhas malformadas sem descartá-las', () => {
    const index = indexEventRows({
      events: [
        event('E01', '2026-12-09T14:00:00Z', '192.0.2.1', 'a'),
        null,
        'texto',
        { id: 'E04', status: 'maybe' },
      ],
    })
    expect(index.rows).toHaveLength(4)
    expect(index.malformedCount).toBe(3)
    expect(index.rows[3]).toMatchObject({
      malformed: true,
      id: 'E04',
      status: null,
      username: null,
    })
    expect(index.rows[0]?.malformed).toBe(false)
  })

  it('aceita payloads inesperados como lote vazio', () => {
    for (const value of [null, 3, 'x', {}, { events: 'x' }]) {
      expect(indexEventRows(value).rows).toEqual([])
    }
  })

  it('detecta IDs duplicados e memoiza por payload', () => {
    const duplicated = {
      events: [
        event('E01', '2026-12-09T14:00:00Z', '192.0.2.1', 'a'),
        event('E01', '2026-12-09T14:01:00Z', '192.0.2.1', 'a'),
      ],
    }
    const index = indexEventRows(duplicated)
    expect([...index.duplicateIds]).toEqual(['E01'])
    expect(index.rows.every((row) => row.duplicateId)).toBe(true)
    expect(indexEventRows(duplicated)).toBe(index)
  })
})

describe('filterRows', () => {
  const { rows } = indexEventRows(payload)

  it('busca parcial, sem diferenciar caixa, em ID, IP e conta', () => {
    expect(filterRows(rows, '  e0 ', 'all').map((r) => r.id)).toEqual([
      'E02',
      'E01',
      'E03',
    ])
    expect(filterRows(rows, '192.0.2.10', 'all').map((r) => r.id)).toEqual([
      'E02',
      'E03',
    ])
    expect(filterRows(rows, 'MARIA', 'all').map((r) => r.id)).toEqual(['E02'])
  })

  it('filtra por status e combina com a busca', () => {
    expect(filterRows(rows, '', 'success').map((r) => r.id)).toEqual([
      'E01',
      'E03',
    ])
    expect(filterRows(rows, 'ana', 'success').map((r) => r.id)).toEqual(['E03'])
  })

  it('sem busca nem filtro devolve todas as linhas', () => {
    expect(filterRows(rows, '   ', 'all')).toHaveLength(4)
  })
})

describe('sortRows', () => {
  const { rows } = indexEventRows(payload)
  const ids = (list: readonly { id: string | null }[]) =>
    list.map((row) => row.id)

  it('não muta o array de origem', () => {
    const before = [...rows]
    sortRows(rows, 'id', 'desc')
    expect(rows).toEqual(before)
  })

  it('ordena por ID de forma natural', () => {
    expect(ids(sortRows(rows, 'id', 'asc'))).toEqual([
      'E01',
      'E02',
      'E03',
      'E10',
    ])
    expect(ids(sortRows(rows, 'id', 'desc'))).toEqual([
      'E10',
      'E03',
      'E02',
      'E01',
    ])
  })

  it('ordena timestamps como instantes e deixa inválidos por último', () => {
    // E01 (14:00Z) vem antes de E02 e E03 (14:01Z), apesar do fuso no texto.
    expect(ids(sortRows(rows, 'timestamp', 'asc'))).toEqual([
      'E01',
      'E02',
      'E03',
      'E10',
    ])
    expect(ids(sortRows(rows, 'timestamp', 'desc'))).toEqual([
      'E02',
      'E03',
      'E01',
      'E10',
    ])
  })

  it('ordena IP numericamente por segmento e por conta sem caixa', () => {
    expect(
      sortRows(rows, 'sourceIp', 'asc').map((row) => row.sourceIp),
    ).toEqual(['192.0.2.9', '192.0.2.10', '192.0.2.45', '192.0.2.100'])
    expect(ids(sortRows(rows, 'username', 'asc'))).toEqual([
      'E10',
      'E03',
      'E01',
      'E02',
    ])
  })

  it('ordena por status e mantém empates na ordem original (estável)', () => {
    expect(ids(sortRows(rows, 'status', 'asc'))).toEqual([
      'E02',
      'E10',
      'E01',
      'E03',
    ])
    expect(ids(sortRows(rows, 'position', 'desc'))).toEqual([
      'E03',
      'E10',
      'E01',
      'E02',
    ])
  })
})

describe('paginate', () => {
  it('calcula intervalo e ajusta a página ao total', () => {
    expect(paginate(120, 2, 50)).toMatchObject({
      page: 2,
      pageCount: 3,
      start: 50,
      end: 100,
    })
    expect(paginate(120, 9, 50).page).toBe(3)
    expect(paginate(120, 3, 50)).toMatchObject({ start: 100, end: 120 })
    expect(paginate(10, 3, 50)).toMatchObject({ page: 1, start: 0, end: 10 })
    expect(paginate(0, 5, 50)).toMatchObject({
      page: 1,
      pageCount: 1,
      start: 0,
      end: 0,
    })
    expect(paginate(10, 0, 25).page).toBe(1)
  })
})

describe('destaque', () => {
  const index = indexEventRows({
    events: [
      event('E01', '2026-12-09T14:00:00Z', '192.0.2.1', 'a'),
      event('E02', '2026-12-09T14:01:00Z', '192.0.2.1', 'a'),
      event('E02', '2026-12-09T14:02:00Z', '192.0.2.1', 'a'),
      event('E04', '2026-12-09T14:03:00Z', '192.0.2.1', 'a'),
    ],
  })

  it('marca presentes, informa ausentes e duplicados', () => {
    const result = analyzeHighlight(index, ['E04', 'E02', 'E99', 'E04'])
    expect([...result.rowIndexes].sort()).toEqual([1, 2, 3])
    expect(result.missingIds).toEqual(['E99'])
    expect(result.duplicateIds).toEqual(['E02'])
    expect(result.uniqueIds).toEqual(['E04', 'E02', 'E99'])
  })

  it('sem IDs não destaca nada', () => {
    expect(analyzeHighlight(index, []).rowIndexes.size).toBe(0)
  })

  it('encontra a página do primeiro destacado na visão ordenada', () => {
    const rows = sortRows(index.rows, 'position', 'asc')
    const set = new Set([3])
    expect(findFirstHighlightedPage(rows, set, 2)).toBe(2)
    expect(findFirstHighlightedPage(rows, set, 50)).toBe(1)
    expect(findFirstHighlightedPage(rows, new Set([99]), 2)).toBeNull()
    expect(findFirstHighlightedPage(rows, new Set(), 2)).toBeNull()
    const desc = sortRows(index.rows, 'position', 'desc')
    expect(findFirstHighlightedPage(desc, set, 2)).toBe(1)
  })
})

describe('amostras versionadas', () => {
  it('indexa o lote 01 na ordem original', () => {
    const index = indexEventRows(readExample('requests', '01_forca_bruta.json'))
    expect(index.rows.map((row) => row.id)).toEqual([
      'E01',
      'E02',
      'E03',
      'E04',
      'E05',
      'E06',
      'E07',
    ])
    expect(index.malformedCount).toBe(0)
  })
})

describe('desempenho com 10.000 eventos', () => {
  it('ordena, filtra e pagina abaixo do limite folgado', () => {
    const events = Array.from({ length: 10_000 }, (_, i) =>
      event(
        `E${String(i + 1).padStart(5, '0')}`,
        new Date(
          Date.UTC(2026, 11, 9, 0, 0, 0) + ((i * 7919) % 100_000) * 1000,
        ).toISOString(),
        `192.0.2.${i % 250}`,
        `user${i % 97}`,
        i % 3 === 0 ? 'success' : 'failure',
      ),
    )
    const started = performance.now()
    const index = indexEventRows({ events })
    const view = buildEventsView(index, {
      ...baseQuery,
      search: '192.0.2.1',
      status: 'failure',
      sortKey: 'timestamp',
      sortDirection: 'desc',
      page: 3,
    })
    const elapsed = performance.now() - started

    expect(index.rows).toHaveLength(10_000)
    expect(view.pagination.page).toBe(3)
    expect(view.pageRows).toHaveLength(50)
    expect(elapsed).toBeLessThan(1000)
  })
})
