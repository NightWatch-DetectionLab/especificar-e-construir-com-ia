import { readFileSync } from 'node:fs'

const examples = new URL('../../../examples/', import.meta.url)

export function readExample(
  kind: 'requests' | 'responses',
  filename: string,
): unknown {
  return JSON.parse(
    readFileSync(new URL(`${kind}/${filename}`, examples), 'utf8'),
  )
}
