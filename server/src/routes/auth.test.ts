import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Env, gestisciErrore } from '../context'
import { azzera } from '../lib/limite'
import { auth } from './auth'

const verifica = vi.hoisted(() => vi.fn(async () => false))
const archivio = vi.hoisted(() => ({ utenti: [] as unknown[] }))
vi.mock('../lib/password', () => ({ hashPassword: async () => 'impronta', verifyPassword: verifica }))
vi.mock('../db/index', () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => archivio.utenti }) }) }),
    insert: () => ({ values: async () => {} }),
    delete: () => ({ where: async () => {} }),
  },
  schema: { user: {}, session: {} },
}))

const app = new Hono<Env>().route('/', auth)
app.onError(gestisciErrore)

const accedi = (email: string, ip?: string) => app.request('/login', {
  method: 'POST', body: JSON.stringify({ email, password: 'sbagliata' }),
  headers: ip ? { 'x-forwarded-for': ip } : {},
})
const IP = '203.0.113.7'

describe('accesso', () => {
  beforeEach(() => { azzera(); verifica.mockClear(); archivio.utenti = [] })

  it('verifica la password anche per un indirizzo che non esiste', async () => {
    const r = await accedi('nessuno@esempio.it')

    expect(r.status).toBe(401)
    expect(verifica).toHaveBeenCalledOnce()
  })

  it('un IP che prova troppe caselle si ferma, anche se ogni casella è nuova', async () => {
    for (let i = 0; i < 40; i++) expect((await accedi(`p${i}@esempio.it`, IP)).status).toBe(401)

    expect((await accedi('nuova@esempio.it', IP)).status).toBe(429)
    expect(verifica).toHaveBeenCalledTimes(40)
  })

  it('scrivere un altro indirizzo davanti non fa ricominciare il conto', async () => {
    for (let i = 0; i < 40; i++) await accedi(`p${i}@esempio.it`, `198.51.100.${i}, ${IP}`)

    expect((await accedi('nuova@esempio.it', `192.0.2.1, ${IP}`)).status).toBe(429)
  })

  it('chi arriva da un altro indirizzo non paga per lui', async () => {
    for (let i = 0; i < 40; i++) await accedi(`p${i}@esempio.it`, IP)

    expect((await accedi('nuova@esempio.it', '203.0.113.8')).status).toBe(401)
  })

  it('un accesso riuscito non azzera il conto dell\'IP: basterebbe un account proprio', async () => {
    for (let i = 0; i < 39; i++) await accedi(`p${i}@esempio.it`, IP)

    archivio.utenti = [{ id: 1, attivo: true, passwordHash: 'x', passwordDaCambiare: false }]
    verifica.mockResolvedValueOnce(true)
    expect((await accedi('mia@esempio.it', IP)).status).toBe(200)

    archivio.utenti = []
    await accedi('altra@esempio.it', IP)
    expect((await accedi('nuova@esempio.it', IP)).status).toBe(429)
  })

  it('senza l\'indirizzo del proxy resta il freno per casella', async () => {
    for (let i = 0; i < 8; i++) await accedi('stessa@esempio.it')

    expect((await accedi('stessa@esempio.it')).status).toBe(429)
    expect((await accedi('altra@esempio.it')).status).toBe(401)
  })
})

describe('cambio password', () => {
  beforeEach(() => { azzera(); verifica.mockClear() })

  it('la password attuale non si indovina a forza di tentativi', async () => {
    const conSessione = new Hono<Env>()
    conSessione.use('*', async (c, next) => {
      c.set('attore', { id: 1, ruolo: 'dipendente', unitId: 2, organizzatoreDi: [] })
      await next()
    })
    conSessione.route('/', auth).onError(gestisciErrore)
    archivio.utenti = [{ id: 1, email: 'Mia@esempio.it', passwordHash: 'x' }]
    const cambia = () => conSessione.request('/password', {
      method: 'POST', body: JSON.stringify({ attuale: 'sbagliata', nuova: 'nuovapassword' }),
    })

    for (let i = 0; i < 8; i++) expect((await cambia()).status).toBe(401)

    expect((await cambia()).status).toBe(429)
    expect(verifica).toHaveBeenCalledTimes(8)
  })
})
