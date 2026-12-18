import { draftFromJson } from './draft'
import { isJsonObject } from './json-shape'
import {
  MAX_EVENTS,
  MAX_EVENTS_LABEL,
  MAX_REQUEST_BODY_BYTES,
  MAX_REQUEST_BODY_LABEL,
} from './limits'
import type { ImportFailure, ImportResult } from './types'

function fail(
  cause: ImportFailure['cause'],
  message: string,
  location?: ImportFailure['location'],
): ImportResult {
  return {
    ok: false,
    error: location ? { cause, message, location } : { cause, message },
  }
}

/**
 * Extrai linha e coluna (1-based, como o motor do navegador informa) da
 * mensagem de erro do JSON.parse. Devolve undefined quando não houver.
 */
export function parseErrorLocation(
  message: string,
): ImportFailure['location'] | undefined {
  const match = /line (\d+) column (\d+)/i.exec(message)
  if (!match) return undefined
  const line = Number(match[1])
  const column = Number(match[2])
  return line >= 1 && column >= 1 ? { line, column } : undefined
}

/**
 * Converte o texto de um arquivo em rascunho. Reconhece só a estrutura mínima
 * (lista de eventos ou envelope com `events`); campos extras, omissões e
 * valores inválidos seguem intactos para a API validar.
 */
export function importJsonText(text: string): ImportResult {
  const content = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  if (content.trim() === '') {
    return fail(
      'empty',
      'O arquivo está vazio. Escolha um arquivo JSON com eventos.',
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch (error) {
    return fail(
      'malformed-json',
      'O arquivo não é um JSON válido. Confira vírgulas, aspas e chaves.',
      error instanceof Error ? parseErrorLocation(error.message) : undefined,
    )
  }

  let body: unknown
  if (Array.isArray(parsed)) {
    body = { events: parsed }
  } else if (isJsonObject(parsed) && Array.isArray(parsed.events)) {
    body = parsed
  } else {
    return fail(
      'unsupported-shape',
      'Formato não reconhecido. Use uma lista de eventos ou um objeto com o campo "events".',
    )
  }

  // O JSON.parse aceita aninhamentos que o JSON.stringify não consegue
  // percorrer (estouro de pilha); isso é falha de importação, não exceção.
  let bytes: number
  try {
    bytes = new TextEncoder().encode(JSON.stringify(body)).byteLength
  } catch {
    return fail(
      'unsupported-shape',
      'O arquivo tem estrutura aninhada demais para ser processada. Simplifique os níveis de objetos e listas.',
    )
  }
  if (bytes > MAX_REQUEST_BODY_BYTES) {
    return fail(
      'body-limit',
      `O corpo JSON excede o limite de ${MAX_REQUEST_BODY_LABEL}.`,
    )
  }
  const { events } = body as { events: unknown[] }
  if (events.length > MAX_EVENTS) {
    return fail(
      'event-limit',
      `O lote excede o limite de ${MAX_EVENTS_LABEL} eventos.`,
    )
  }

  return { ok: true, draft: draftFromJson(body) }
}

function readText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

/** Lê o arquivo como texto e importa. Falhas de leitura viram `read-failed`. */
export async function importJsonFile(file: File): Promise<ImportResult> {
  let text: string
  try {
    text = await readText(file)
  } catch {
    return fail(
      'read-failed',
      'Não foi possível ler o arquivo. Tente novamente.',
    )
  }
  return importJsonText(text)
}
