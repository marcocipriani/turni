import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'
import { dataDa, type Env, gestisciErrore, HttpError, idPercorso } from './context'

vi.mock('./db/index', () => ({ db: {}, schema: {} }))

describe('parametri del percorso', () => {
  it('un id numerico passa', () => {
    expect(idPercorso('12')).toBe(12)
  })

  it.each(['abc', '1.5', '99999999999999999999999'])('«%s» non è un id: la risorsa non esiste', (v) => {
    expect(() => idPercorso(v)).toThrow(expect.objectContaining({ status: 404 }))
  })

  it('una data vera passa, il resto no', () => {
    expect(dataDa('2026-11-02')).toBe('2026-11-02')
    expect(() => dataDa('abc')).toThrow(expect.objectContaining({ status: 422 }))
  })
})

describe('risposta agli errori', () => {
  const app = new Hono<Env>()
    .post('/json', async (c) => c.json(await c.req.json()))
    .get('/vietato', () => { throw new HttpError(403, 'No') })
    .get('/rotto', () => { throw new Error('dettaglio interno') })
    .onError(gestisciErrore)

  it('un corpo che non è JSON è un errore di chi chiama', async () => {
    const r = await app.request('/json', { method: 'POST', body: '{' })
    expect(r.status).toBe(400)
  })

  it('un errore previsto dice il suo stato', async () => {
    expect((await app.request('/vietato')).status).toBe(403)
  })

  it('un errore imprevisto non racconta i dettagli', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await app.request('/rotto')
    expect(r.status).toBe(500)
    expect(await r.text()).not.toContain('dettaglio interno')
    log.mockRestore()
  })
})
