import { Hono } from 'hono'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  attesaResidua, azzera, ipCliente, limiteCorpo, tentativoFallito, tentativoFallitoDaIp, tentativoRiuscito,
} from './limite'

describe('limite del corpo', () => {
  const app = new Hono().post('/', limiteCorpo, async (c) => c.text(String((await c.req.arrayBuffer()).byteLength)))
  // Un flusso non ha content-length: è ciò che arriva con Transfer-Encoding: chunked.
  const chunked = (byte: number) => app.request('/', {
    method: 'POST', duplex: 'half', body: new Blob([new Uint8Array(byte)]).stream(),
  } as RequestInit)

  it('ferma un corpo chunked oltre il limite', async () => {
    expect((await chunked(256 * 1024 + 1)).status).toBe(413)
  })

  it('lascia passare un corpo chunked nel limite', async () => {
    expect(await (await chunked(256 * 1024)).text()).toBe(String(256 * 1024))
  })
})

describe('freno ai tentativi di accesso', () => {
  beforeEach(azzera)

  it('lascia passare i primi tentativi', () => {
    for (let i = 0; i < 7; i++) tentativoFallito('a')
    expect(attesaResidua('a')).toBe(0)
  })

  it('blocca dall\'ottavo, e allunga a ogni tentativo in più', () => {
    for (let i = 0; i < 8; i++) tentativoFallito('a')
    const primo = attesaResidua('a')
    expect(primo).toBeGreaterThan(0)
    tentativoFallito('a')
    expect(attesaResidua('a')).toBeGreaterThan(primo)
  })

  it('non blocca oltre un\'ora', () => {
    for (let i = 0; i < 40; i++) tentativoFallito('a')
    expect(attesaResidua('a')).toBeLessThanOrEqual(3600)
  })

  it('se si insiste il blocco arriva a un\'ora', () => {
    let ora = Date.now(), attesa = 0
    for (let i = 0; i < 14; i++) {
      tentativoFallito('a', ora)
      attesa = attesaResidua('a', ora)
      ora += attesa * 1000 // riprova appena si scioglie
    }
    expect(attesa).toBe(3600)
  })

  it('un accesso riuscito azzera il conto', () => {
    for (let i = 0; i < 10; i++) tentativoFallito('a')
    tentativoRiuscito('a')
    expect(attesaResidua('a')).toBe(0)
  })

  it('conta ogni chiave per conto suo', () => {
    for (let i = 0; i < 10; i++) tentativoFallito('a')
    expect(attesaResidua('b')).toBe(0)
  })

  it('dimentica i tentativi fuori dalla finestra', () => {
    const ora = Date.now()
    for (let i = 0; i < 7; i++) tentativoFallito('a', ora)
    // Oltre i quindici minuti il conteggio riparte da capo.
    tentativoFallito('a', ora + 16 * 60_000)
    expect(attesaResidua('a', ora + 16 * 60_000)).toBe(0)
  })

  it('per un IP la soglia è più alta: un ufficio esce da un indirizzo solo', () => {
    for (let i = 0; i < 39; i++) tentativoFallitoDaIp('203.0.113.7')
    expect(attesaResidua('203.0.113.7')).toBe(0)
    tentativoFallitoDaIp('203.0.113.7')
    expect(attesaResidua('203.0.113.7')).toBeGreaterThan(0)
  })
})

describe('indirizzo di chi chiama', () => {
  it('vale l\'ultima voce: quelle prima le scrive il client', () => {
    expect(ipCliente('1.1.1.1, 2.2.2.2, 203.0.113.7')).toBe('203.0.113.7')
  })

  it('un IPv6 conta per la sua /64: chi ne ha una ne ha miliardi', () => {
    expect(ipCliente('2001:db8:1:2:aaaa::1')).toBe(ipCliente('2001:db8:1:2:bbbb::2'))
    expect(ipCliente('2001:db8:1:2::1')).not.toBe(ipCliente('2001:db8:1:3::1'))
    expect(ipCliente('2001:db8::1')).toBe('2001:db8:0:0')
  })

  it('un IPv4 scritto alla IPv6 resta quell\'IPv4', () => {
    expect(ipCliente('::ffff:203.0.113.7')).toBe('203.0.113.7')
  })

  it.each([undefined, '', 'unknown', '1.1.1.1, unknown'])('da «%s» non ricava niente', (v) => {
    expect(ipCliente(v)).toBeNull()
  })
})
