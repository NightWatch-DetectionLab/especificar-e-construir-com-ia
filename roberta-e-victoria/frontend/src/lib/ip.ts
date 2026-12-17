/*
  Identidade canônica de endereço IP.

  O backend canonicaliza `source_ip` com `str(ipaddress.ip_address(valor))`
  (`backend/services/normalizer.py`), então alertas e validação trazem
  `2001:db8:a::5b`, enquanto os eventos do lote mantêm a grafia original
  (`2001:0DB8:000A:0000:0000:0000:0000:005B`). Esta função reproduz esse
  resultado para que o cliente compare, agrupe e use IPs como chave de
  entidade sem tratar grafias do mesmo endereço como endereços distintos.

  Uso restrito a comparação, agrupamento e chave: NÃO altera dados, não vai no
  payload e não substitui o valor original exibido nas evidências. Não é
  detecção: só reconhece o texto, sem regra de segurança.

  Contrato:
  - IPv4 em decimal padrão (4 octetos ASCII de 0 a 255, sem zeros à esquerda,
    como o `ipaddress` do Python aceita); nada é "corrigido".
  - IPv6 completo: `::` em qualquer posição, zeros à esquerda, caixa, sufixo
    IPv4 dotado e escopo (`%eth0`, preservado como veio); saída em minúsculas,
    sem zeros à esquerda, maior sequência de zeros (2 ou mais grupos)
    comprimida, a primeira em caso de empate (RFC 5952). IPv4 mapeado sai
    dotado (`::ffff:1.2.3.4`), como no Python 3.13.
  - Texto que não é IP válido é devolvido sem alteração, sem lançar erro.
*/

const MAX_OCTET = 255
const HEXTET_COUNT = 8

function parseIpv4(text: string): number[] | null {
  const parts = text.split('.')
  if (parts.length !== 4) return null
  const octets: number[] = []
  for (const part of parts) {
    if (!/^[0-9]{1,3}$/.test(part)) return null
    if (part !== '0' && part.startsWith('0')) return null
    const octet = Number(part)
    if (octet > MAX_OCTET) return null
    octets.push(octet)
  }
  return octets
}

function parseHextet(text: string): number | null {
  return /^[0-9a-fA-F]{1,4}$/.test(text) ? parseInt(text, 16) : null
}

function parseHextets(parts: string[]): number[] | null {
  const out: number[] = []
  for (const part of parts) {
    const value = parseHextet(part)
    if (value === null) return null
    out.push(value)
  }
  return out
}

/** Oito grupos de 16 bits, ou `null` quando o texto não é IPv6 válido. */
function parseIpv6(address: string): number[] | null {
  const parts = address.split(':')
  if (parts.length < 3) return null

  // Sufixo IPv4 dotado ocupa os dois últimos grupos.
  const last = parts[parts.length - 1] as string
  if (last.includes('.')) {
    const octets = parseIpv4(last)
    if (octets === null) return null
    const [a, b, c, d] = octets as [number, number, number, number]
    parts.splice(
      parts.length - 1,
      1,
      ((a << 8) | b).toString(16),
      ((c << 8) | d).toString(16),
    )
  }
  if (parts.length > HEXTET_COUNT + 1) return null

  let skipIndex = -1
  for (let i = 1; i < parts.length - 1; i += 1) {
    if (parts[i] === '') {
      if (skipIndex !== -1) return null
      skipIndex = i
    }
  }

  if (skipIndex !== -1) {
    let hi = skipIndex
    let lo = parts.length - skipIndex - 1
    if (parts[0] === '') {
      hi -= 1
      if (hi !== 0) return null
    }
    if (parts[parts.length - 1] === '') {
      lo -= 1
      if (lo !== 0) return null
    }
    if (HEXTET_COUNT - (hi + lo) < 1) return null
    const head = parseHextets(parts.slice(0, hi))
    const tail = parseHextets(parts.slice(parts.length - lo))
    if (head === null || tail === null) return null
    return [
      ...head,
      ...new Array<number>(HEXTET_COUNT - hi - lo).fill(0),
      ...tail,
    ]
  }

  if (parts.length !== HEXTET_COUNT) return null
  if (parts[0] === '' || parts[parts.length - 1] === '') return null
  return parseHextets(parts)
}

function formatIpv6(hextets: readonly number[]): string {
  const isMapped =
    hextets.slice(0, 5).every((value) => value === 0) && hextets[5] === 0xffff
  if (isMapped) {
    const high = hextets[6] as number
    const low = hextets[7] as number
    return `::ffff:${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`
  }

  let bestStart = -1
  let bestLength = 0
  let runStart = -1
  let runLength = 0
  hextets.forEach((value, index) => {
    if (value === 0) {
      if (runStart === -1) runStart = index
      runLength += 1
      if (runLength > bestLength) {
        bestStart = runStart
        bestLength = runLength
      }
    } else {
      runStart = -1
      runLength = 0
    }
  })

  const hex = (values: readonly number[]) =>
    values.map((value) => value.toString(16)).join(':')
  if (bestLength < 2) return hex(hextets)
  return `${hex(hextets.slice(0, bestStart))}::${hex(
    hextets.slice(bestStart + bestLength),
  )}`
}

/**
 * Forma canônica do IP (igual a `str(ipaddress.ip_address(valor))` do Python)
 * ou o próprio texto quando não for um IP válido. Use apenas como chave de
 * comparação/agrupamento; exiba sempre o valor original do evento.
 */
export function canonicalIp(value: string): string {
  const ipv4 = parseIpv4(value)
  if (ipv4 !== null) return ipv4.join('.')

  const separator = value.indexOf('%')
  const address = separator === -1 ? value : value.slice(0, separator)
  const scope = separator === -1 ? null : value.slice(separator + 1)
  if (scope !== null && (scope === '' || scope.includes('%'))) return value

  const hextets = address.includes(':') ? parseIpv6(address) : null
  if (hextets === null) return value
  const text = formatIpv6(hextets)
  return scope === null ? text : `${text}%${scope}`
}

/** Dois textos designam o mesmo endereço IP (ou são idênticos, se inválidos). */
export function sameIp(a: string, b: string): boolean {
  return canonicalIp(a) === canonicalIp(b)
}
