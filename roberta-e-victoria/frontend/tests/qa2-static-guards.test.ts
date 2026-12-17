import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
  QA (Onda 5): guardas estáticas sobre o código-fonte. Reprovam se alguém
  introduzir HTML dinâmico, armazenamento de dados de análise, logs, testes
  desativados ou dependências entre features fora do desenho atual.
*/

const ROOT = process.cwd()
const SRC = join(ROOT, 'src')
const TESTS = join(ROOT, 'tests')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.(ts|tsx)$/.test(name) ? [full] : []
  })
}

const rel = (file: string) => relative(ROOT, file).split(sep).join('/')
const sources = walk(SRC).map((file) => ({
  file: rel(file),
  text: readFileSync(file, 'utf8'),
}))

function offenders(pattern: RegExp, files = sources): string[] {
  return files.filter(({ text }) => pattern.test(text)).map(({ file }) => file)
}

describe('guardas estáticas · código de produção', () => {
  it('nenhum dado do usuário vira HTML (sem innerHTML / dangerouslySetInnerHTML / document.write)', () => {
    expect(
      offenders(
        /dangerouslySetInnerHTML|\.innerHTML|outerHTML|insertAdjacentHTML|document\.write/,
      ),
    ).toEqual([])
  })

  it('o grafo não usa rótulo HTML da biblioteca (nodeLabel neutro, desenho em canvas)', () => {
    const inner = sources.find((s) =>
      s.file.endsWith('observatory/components/graph-canvas-inner.tsx'),
    )
    expect(inner).toBeDefined()
    // `nodeLabel` HTML do react-force-graph interpretaria o texto como HTML.
    expect(inner!.text).toMatch(/nodeLabel=\{NO_LABEL\}/)
    expect(inner!.text).toMatch(/NO_LABEL\s*=\s*(\(\)\s*=>\s*)?(''|""|null)/)
    expect(offenders(/(?:linkLabel|nodeLabel)=\{(?!NO_LABEL\})/)).toEqual([])
  })

  it('somente o tema usa Web Storage; nada de IndexedDB, cookies ou Cache API', () => {
    expect(offenders(/localStorage|sessionStorage/)).toEqual([
      'src/lib/theme.ts',
    ])
    expect(
      offenders(/indexedDB|document\.cookie|caches\.open|navigator\.storage/),
    ).toEqual([])
    const theme = sources.find((s) => s.file === 'src/lib/theme.ts')!
    const keys = [...theme.text.matchAll(/THEME_STORAGE_KEY\s*=\s*'([^']+)'/g)]
    expect(keys.map((m) => m[1])).toEqual(['nightwatch-theme'])
    expect(theme.text).not.toMatch(/setItem\((?!THEME_STORAGE_KEY)/)
  })

  it('sem console.*, debugger, TODO/FIXME/HACK nem testes desativados', () => {
    expect(offenders(/\bconsole\.\w+|\bdebugger\b/)).toEqual([])
    expect(offenders(/\b(TODO|FIXME|HACK|XXX)\b/)).toEqual([])
    expect(offenders(/\b(describe|it|test)\.(only|skip|todo)\b/)).toEqual([])
  })

  it('nenhum teste usa .only/.skip/fdescribe/xit', () => {
    const own = rel(join(TESTS, 'qa2-static-guards.test.ts'))
    const tests = walk(TESTS)
      .filter((file) => rel(file) !== own)
      .map((file) => ({ file: rel(file), text: readFileSync(file, 'utf8') }))
    expect(
      offenders(
        /\b(describe|it|test)\.(only|skip)\b|\b(fdescribe|fit|xit|xdescribe)\(/,
        tests,
      ),
    ).toEqual([])
  })

  it('sem fetch/XHR fora de services/api (rede centralizada)', () => {
    const outside = sources.filter(
      ({ file }) => !file.startsWith('src/services/api/'),
    )
    expect(
      offenders(
        /\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|new EventSource/,
        outside,
      ),
    ).toEqual([])
  })
})

describe('guardas estáticas · direção das dependências', () => {
  const importRe = /from\s+'(@\/[^']+|\.{1,2}\/[^']*)'/g

  function featureOf(file: string): string | null {
    const m = /^src\/features\/([^/]+)\//.exec(file)
    return m ? m[1]! : null
  }

  /*
    Arestas entre features hoje existentes e aceitas: `analysis` é o núcleo de
    tipos/estado compartilhado (todos o leem); `ingestion` e `analysis`
    compartilham tipos de rascunho/limites; `detection-rules` lê `ingestion`.
    Qualquer aresta nova é uma decisão arquitetural e precisa ser aprovada.
  */
  const ALLOWED = new Set([
    'alerts>analysis',
    'events>analysis',
    'observatory>analysis',
    'scenario-validation>analysis',
    'ingestion>analysis',
    'analysis>ingestion',
    'detection-rules>analysis',
    'detection-rules>ingestion',
  ])

  it('features só importam as features permitidas e nunca camadas superiores', () => {
    const edges = new Set<string>()
    const upward: string[] = []
    for (const { file, text } of sources) {
      const from = featureOf(file)
      if (!from) continue
      for (const match of text.matchAll(importRe)) {
        const spec = match[1]!
        const target = /^@\/features\/([^/]+)/.exec(spec)?.[1]
        if (target && target !== from) edges.add(`${from}>${target}`)
        if (/^@\/(pages|layouts|app)\b/.test(spec))
          upward.push(`${file} -> ${spec}`)
        if (spec.startsWith('.')) {
          // relativo que sai da própria feature
          const crossing = /^(\.\.\/){1,}features\//.test(spec)
          if (crossing) upward.push(`${file} -> ${spec}`)
        }
      }
    }
    expect(upward).toEqual([])
    expect([...edges].filter((edge) => !ALLOWED.has(edge))).toEqual([])
  })

  it('camadas base (components, lib, services, types) não importam features, layouts nem pages', () => {
    const base = sources.filter(({ file }) =>
      /^src\/(components|lib|services|types)\//.test(file),
    )
    expect(offenders(/from\s+'@\/(features|layouts|pages)\b/, base)).toEqual([])
  })

  it('layouts não importam features (o shell é agnóstico à funcionalidade)', () => {
    const layouts = sources.filter(({ file }) =>
      file.startsWith('src/layouts/'),
    )
    expect(offenders(/from\s+'@\/(features|pages)\b/, layouts)).toEqual([])
  })
})
