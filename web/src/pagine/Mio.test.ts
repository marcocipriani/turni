import { describe, expect, it } from 'vitest'
import type { DatiGiorni } from './Giorni'
import { type Collega, type GiornoMio, postiOggi, prossimeInsieme, rigaImmagine } from './Mio'

const g = (x: Partial<GiornoMio>): GiornoMio => ({
  data: '2026-09-11', stato: 'presenza', causale: null, periodId: 1, roomId: null,
  scrivania: null, bloccata: false, colleghi: [], ...x,
})
const stanze = new Map([[7, { etichetta: '101' }]])

describe('rigaImmagine', () => {
  it('in sede: stanza e scrivania, o da assegnare', () => {
    expect(rigaImmagine(g({ roomId: 7, scrivania: '3' }), stanze)).toEqual(['In sede', '101 · scriv. 3'])
    expect(rigaImmagine(g({}), stanze)).toEqual(['In sede', 'da assegnare'])
  })
  it('assenza con causale, remoto senza dove', () => {
    expect(rigaImmagine(g({ stato: 'assenza', causale: 'Ferie' }), stanze)).toEqual(['Assenza · Ferie', ''])
    expect(rigaImmagine(g({ stato: 'smart', roomId: 7 }), stanze)).toEqual(['Da remoto', ''])
  })
})

describe('prossimeInsieme', () => {
  const col = (userId: number): Collega =>
    ({ userId, nome: 'N', cognome: 'C', sectorId: null, roomId: null, scrivania: null })
  const giorni = [
    g({ data: '2026-09-14', colleghi: [col(5)] }),
    g({ data: '2026-09-15', colleghi: [col(6)] }),
    g({ data: '2026-09-16', colleghi: [col(5), col(6)] }),
    g({ data: '2026-09-17', stato: 'smart', colleghi: [] }),
    g({ data: '2026-09-18', colleghi: [col(5)] }),
    g({ data: '2026-09-21', colleghi: [col(5)] }),
  ]
  it('dà le prossime date insieme dopo quella indicata', () => {
    expect(prossimeInsieme(giorni, 5, '2026-09-14')).toEqual(['2026-09-16', '2026-09-18', '2026-09-21'])
  })
  it('si ferma a quante ne servono', () => {
    expect(prossimeInsieme(giorni, 5, '2026-09-13', 2)).toEqual(['2026-09-14', '2026-09-16'])
  })
  it('è vuota se non ci si incontra più', () => {
    expect(prossimeInsieme(giorni, 6, '2026-09-16')).toEqual([])
  })
})

describe('postiOggi', () => {
  const presente = (id: number, roomId: number | null) =>
    ({ userId: id, nome: 'N', cognome: `C${id}`, unitId: 1, sectorId: null, roomId, scrivania: null })
  const panoramica = (giorno: Partial<DatiGiorni['giorni'][number]> = {}, x: Partial<DatiGiorni> = {}): DatiGiorni => ({
    da: '2026-12-18', a: '2026-12-18', stanzeRiservate: [], settori: [], persone: [], periodiPubblicati: 1,
    stanze: [
      { id: 1, etichetta: '10', soprannome: null, piano: null, capienza: 4 },
      { id: 2, etichetta: '2', soprannome: null, piano: null, capienza: 3 },
      { id: 3, etichetta: '99', soprannome: null, piano: null, capienza: 2 },
    ],
    giorni: [{
      data: '2026-12-18', feriale: true, festivo: null, remoti: [], assenti: [], capienza: 9,
      ioCiSono: false, ioAssente: false,
      presenti: [presente(1, 1), presente(2, 1), presente(3, 2), presente(4, null), presente(5, 3)],
      ...giorno,
    }],
    ...x,
  })

  it('liberi su totali, solo le stanze di Mio, in ordine numerico; chi è senza stanza non occupa', () => {
    expect(postiOggi(panoramica(), new Set([1, 2]))).toEqual([
      { id: 2, etichetta: '2', liberi: 2, capienza: 3 },
      { id: 1, etichetta: '10', liberi: 2, capienza: 4 },
    ])
  })

  it('una stanza oltre capienza resta a zero, mai sotto', () => {
    const p = panoramica({}, { stanze: [{ id: 1, etichetta: '10', soprannome: null, piano: null, capienza: 1 }] })
    expect(postiOggi(p, new Set([1]))).toEqual([{ id: 1, etichetta: '10', liberi: 0, capienza: 1 }])
  })

  it('niente riga senza risposta, di sabato, nei festivi, senza programmazione pubblicata', () => {
    const mie = new Set([1, 2])
    expect(postiOggi(null, mie)).toEqual([])
    expect(postiOggi(panoramica({ feriale: false }), mie)).toEqual([])
    expect(postiOggi(panoramica({ festivo: 'Natale' }), mie)).toEqual([])
    expect(postiOggi(panoramica({}, { periodiPubblicati: 0 }), mie)).toEqual([])
  })
})
