import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// npm runs the frontend suite from its package root in both Vitest environments.
const examples = resolve('..', 'examples')

export function readExample(
  kind: 'requests' | 'responses',
  filename: string,
): unknown {
  return JSON.parse(readFileSync(resolve(examples, kind, filename), 'utf8'))
}
