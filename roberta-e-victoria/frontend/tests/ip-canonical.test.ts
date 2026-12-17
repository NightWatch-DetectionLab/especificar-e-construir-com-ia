import { describe, expect, it } from 'vitest'
import { canonicalIp, sameIp } from '@/lib/ip'

/*
  Identidade canônica de IP. A tabela `BACKEND_CASES` foi gerada com o
  `ipaddress` do Python 3.13 (o mesmo de `backend/services/normalizer.py`):
  [entrada, str(ip_address(entrada))], ou a própria entrada quando o Python a
  rejeita. Para endereços inválidos a função devolve o texto original.
*/
const BACKEND_CASES: ReadonlyArray<readonly [string, string]> = [
  ['::ffff:1.2.3.4', '::ffff:1.2.3.4'],
  ['::FFFF:0102:0304', '::ffff:1.2.3.4'],
  ['fe80::1%eth0', 'fe80::1%eth0'],
  ['fe80::1%', 'fe80::1%'],
  ['fe80::1%a%b', 'fe80::1%a%b'],
  ['::', '::'],
  ['::1', '::1'],
  ['1:0:0:2:0:0:0:3', '1:0:0:2::3'],
  ['1:0:0:0:2:0:0:3', '1::2:0:0:3'],
  ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'],
  ['1:0:2:3:4:5:6:7', '1:0:2:3:4:5:6:7'],
  ['0:0:0:0:0:0:0:0', '::'],
  ['::1.2.3.4', '::102:304'],
  ['64:ff9b::1.2.3.4', '64:ff9b::102:304'],
  ['1.2.3.4', '1.2.3.4'],
  ['001.2.3.4', '001.2.3.4'],
  [' 1.2.3.4', ' 1.2.3.4'],
  ['1.2.3.4\n', '1.2.3.4\n'],
  ['256.1.1.1', '256.1.1.1'],
  ['1.2.3', '1.2.3'],
  ['1.2.3.4.5', '1.2.3.4.5'],
  ['0.0.0.0', '0.0.0.0'],
  ['255.255.255.255', '255.255.255.255'],
  ['1::', '1::'],
  ['::2:0:0:0:3', '::2:0:0:0:3'],
  ['1:2:3:4:5:6:7::', '1:2:3:4:5:6:7:0'],
  ['::2:3:4:5:6:7:8', '0:2:3:4:5:6:7:8'],
  ['1:2:3:4:5:6:7:8:9', '1:2:3:4:5:6:7:8:9'],
  ['1:2:3:4:5:6:7:8', '1:2:3:4:5:6:7:8'],
  ['1::2::3', '1::2::3'],
  [':1:2:3:4:5:6:7', ':1:2:3:4:5:6:7'],
  [':::', ':::'],
  ['12345::1', '12345::1'],
  ['g::1', 'g::1'],
  ['2001:0DB8:000A:0000:0000:0000:0000:005B', '2001:db8:a::5b'],
  ['2001:db8::', '2001:db8::'],
  ['2001:DB8:0:0:1:0:0:1', '2001:db8::1:0:0:1'],
  ['::ffff:0:0', '::ffff:0.0.0.0'],
  ['::ffff:01.2.3.4', '::ffff:01.2.3.4'],
  ['1:2:3:4:5:6:1.2.3.4', '1:2:3:4:5:6:102:304'],
  ['1:2:3:4:5:6:7:1.2.3.4', '1:2:3:4:5:6:7:1.2.3.4'],
  ['::1:2:3:4:5:6:7', '0:1:2:3:4:5:6:7'],
  ['1:2:3:4:5:6::', '1:2:3:4:5:6::'],
  ['abc', 'abc'],
  ['', ''],
  ['::ffff:1.2.3.4%x', '::ffff:1.2.3.4%x'],
  ['1.2.3.4%x', '1.2.3.4%x'],
  ['0:0:1:0:0:1:0:0', '::1:0:0:1:0:0'],
  ['0:0:1:0:0:0:1:0', '0:0:1::1:0'],
  ['host.example', 'host.example'],
  ['::0.0.0.1', '::1'],
  ['::ffff:ffff:ffff', '::ffff:255.255.255.255'],
  ['1:0:0::ffff:0:1:0:0', '1:0:0::ffff:0:1:0:0'],
  ['::ffff:0:bb31:0:ffff:0:1', '0:ffff:0:bb31:0:ffff:0:1'],
  ['127.10.192.127', '127.10.192.127'],
  ['0:e70f::9893:0:0', '0:e70f::9893:0:0'],
  ['0:FFFF:5819:8D5E:0000:0:0000:8394', '0:ffff:5819:8d5e::8394'],
  ['8f69:0:1::9f2d:0:0:0:0', '8f69:0:1::9f2d:0:0:0:0'],
  ['0:947:43d9:93ba:0:1::0:0', '0:947:43d9:93ba:0:1::0:0'],
  ['de4f:cb68:ffff:ae85::1:9d74', 'de4f:cb68:ffff:ae85::1:9d74'],
  ['192.0.127.10', '192.0.127.10'],
  ['0:0:0:0:0::d7aa:b6e0', '::d7aa:b6e0'],
  ['192.49.127.0', '192.49.127.0'],
  ['127.0.225.1', '127.0.225.1'],
  ['10.255.10.127', '10.255.10.127'],
  ['1DE6:0000:0:0000:0000:0:0:0000', '1de6::'],
  ['0:0:1:0:0::ffff:0:bbde', '0:0:1:0:0::ffff:0:bbde'],
  ['0:0:d4dc:ffff:ffff:0000:6C70:0000', '::d4dc:ffff:ffff:0:6c70:0'],
  ['0000:0:0000:90c9:0000:ffff:038A:0000', '::90c9:0:ffff:38a:0'],
  ['0:0:0:0000:0000:0:10E0:0000', '::10e0:0'],
  ['0000:ffff:0000:0000:0000:0:0000:0001', '0:ffff::1'],
  ['::0:0:0:5d52', '::5d52'],
]

describe('canonicalIp · equivalência com o ipaddress do backend', () => {
  it.each(BACKEND_CASES)('%j -> %j', (input, expected) => {
    expect(canonicalIp(input)).toBe(expected)
  })
})

describe('canonicalIp · propriedades', () => {
  it('une grafias do mesmo IPv6 (caixa, zeros à esquerda, compressão)', () => {
    const spellings = [
      '2001:0DB8:000A:0000:0000:0000:0000:005B',
      '2001:db8:a:0:0:0:0:5b',
      '2001:DB8:A::5B',
      '2001:db8:a::5b',
      '2001:0db8:000a::005b',
    ]
    expect(new Set(spellings.map(canonicalIp))).toEqual(
      new Set(['2001:db8:a::5b']),
    )
  })

  it('não comprime um único grupo zero e comprime a maior sequência', () => {
    expect(canonicalIp('2001:db8:0:1:1:1:1:1')).toBe('2001:db8:0:1:1:1:1:1')
    expect(canonicalIp('1:0:0:2:0:0:0:3')).toBe('1:0:0:2::3')
    expect(canonicalIp('1:0:0:2:3:0:0:4')).toBe('1::2:3:0:0:4')
  })

  it('IPv4-mapeado, IPv4 e IPv6 equivalentes em hex coincidem', () => {
    expect(sameIp('::ffff:1.2.3.4', '::FFFF:0102:0304')).toBe(true)
    expect(sameIp('::ffff:1.2.3.4', '1.2.3.4')).toBe(false)
  })

  it('nunca une endereços distintos', () => {
    const distinct = [
      '192.0.2.1',
      '192.0.2.10',
      '2001:db8::1',
      '2001:db8::10',
      '2001:db8:0:1::1',
      '2001:db8::1:0:0:1',
      '::',
      '::1',
      '1::',
      '::ffff:1.2.3.4',
      '::102:304',
      'fe80::1%eth0',
      'fe80::1%eth1',
      'fe80::1',
    ]
    expect(new Set(distinct.map(canonicalIp)).size).toBe(distinct.length)
  })

  it('é idempotente', () => {
    for (const [input] of BACKEND_CASES) {
      const once = canonicalIp(input)
      expect(canonicalIp(once)).toBe(once)
    }
  })

  it('endereço inválido volta intacto, sem lançar erro', () => {
    for (const text of [
      '',
      ' ',
      'abc',
      '001.2.3.4',
      ' 1.2.3.4',
      '1.2.3',
      '1::2::3',
      'g::1',
    ]) {
      expect(canonicalIp(text)).toBe(text)
    }
  })
})
