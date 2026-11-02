import { describe, expect, it } from 'vitest'
import { eachDay, ISO } from './dates'

describe('eachDay', () => {
  it('elenca i giorni, estremi compresi', () => {
    expect(eachDay('2026-02-27', '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01'])
  })

  it('si ferma se la fine non è una data: «abc» viene dopo qualunque giorno', () => {
    expect(() => eachDay('2026-01-01', 'abc')).toThrow(RangeError)
  })
})

describe('data che arriva da fuori', () => {
  it.each(['2026-02-28', '2028-02-29', '2000-01-01', '2100-12-31'])('accetta %s', (d) => {
    expect(ISO.safeParse(d).success).toBe(true)
  })

  it.each(['abc', '', '2026-1-1', '2026-13-45', '2026-02-30', '1999-12-31', '2101-01-01', '9999-12-31'])('rifiuta «%s»', (d) => {
    expect(ISO.safeParse(d).success).toBe(false)
  })
})
