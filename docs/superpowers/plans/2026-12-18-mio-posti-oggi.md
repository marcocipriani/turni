# Mio: posti liberi oggi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una riga di card scorrevoli in Mio con, per ogni stanza dell'unità, i posti liberi di oggi su totali.

**Architecture:** Mio chiede `/panoramica?da=oggi&a=oggi` accanto a `/mio`. Una funzione pura `postiOggi` trasforma la risposta in card; un componente le disegna sopra l'elenco. Server invariato.

**Tech Stack:** React 19, Tailwind 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-mio-posti-oggi-design.md`

## Global Constraints

- Nessuna modifica al server.
- Card: etichetta stanza + `liberi/totali`; una sola riga, mai a capo.
- Riga assente se: niente risposta, oggi non feriale, festivo, `periodiPubblicati === 0`, nessuna stanza.
- Stanze = `panoramica.stanze` ∩ id di `dati.stanze` di `/mio`.
- `liberi = max(0, capienza − presenti con quel roomId)`.
- Ordine per etichetta, `localeCompare(…, 'it', { numeric: true })`.
- Errore di rete: nessun messaggio.

## Review Focus

- Dirigente: `/panoramica` porta stanze di altre unità → solo quelle di `/mio` (test in Task 1).
- Presente senza stanza (`roomId: null`) → non scala nessuna card (test in Task 1).
- Stanza oltre capienza (dato sporco) → `0`, mai negativo (test in Task 1).
- Sabato, festivo, nessun periodo pubblicato → `[]` (test in Task 1).
- `/panoramica` fallisce o 403 → riga assente, nessun errore a schermo (verifica a mano in Task 2).

---

### Task 1: `postiOggi`

**Files:**
- Modify: `web/src/pagine/Mio.tsx` (export nuovo, vicino a `prossimeInsieme`)
- Test: `web/src/pagine/Mio.test.ts`

**Interfaces:**
- Produces: `export type PostoOggi = { id: number; etichetta: string; liberi: number; capienza: number }`
- Produces: `export function postiOggi(p: DatiGiorni | null, mie: ReadonlySet<number>): PostoOggi[]` — `DatiGiorni` con `import type` da `./Giorni`.

- [ ] **Step 1: test `describe('postiOggi')`** con una panoramica fittizia (un giorno feriale, `periodiPubblicati: 1`):
  - stanze `{id 1, '10', cap 4}`, `{id 2, '2', cap 3}`, `{id 3, '99', cap 2}`; presenti: due in 1, uno in 2, uno con `roomId: null`; `mie = {1, 2}` →
    `[{ id: 2, etichetta: '2', liberi: 2, capienza: 3 }, { id: 1, etichetta: '10', liberi: 2, capienza: 4 }]`
  - stanza con cap 1 e due presenti → `liberi: 0`
  - `null`, `feriale: false`, `festivo: 'Natale'`, `periodiPubblicati: 0` → `[]` ciascuno
- [ ] **Step 2:** `npx --workspace web vitest run src/pagine/Mio.test.ts` → FAIL (`postiOggi` non esportata)
- [ ] **Step 3:** implementa `postiOggi`
- [ ] **Step 4:** stesso comando → PASS
- [ ] **Step 5:** commit `feat(mio): calcolo dei posti liberi di oggi per stanza`

### Task 2: riga in Mio

**Files:**
- Modify: `web/src/pagine/Mio.tsx`

**Interfaces:**
- Consumes: `postiOggi`, `PostoOggi` (Task 1); `getConEta`, `oggiISO` già importati.

- [ ] **Step 1:** stato `panoramica: DatiGiorni | null`; dentro `carica` una seconda `getConEta<DatiGiorni>(`/panoramica?da=${oggiISO()}&a=${oggiISO()}`)`, `.catch` → `null`.
- [ ] **Step 2:** `posti = useMemo(() => postiOggi(panoramica, new Set(stanzaPerId.keys())), …)`; componente `PostiOggi({ posti })` reso dopo `<Scambi>`, prima dello scheletro; `null` se vuoto.
  - `ul` con `aria-label="Posti liberi oggi"`, `tabIndex={0}`, `flex gap-2 overflow-x-auto`; una didascalia iniziale «liberi oggi» (stessa resa della didascalia di settimana) perché in Giorni lo stesso formato `x/y` conta i presenti, non i liberi.
  - card `li`: `mono shrink-0 rounded-r2 border border-border bg-surface px-2.5 py-1 text-sm`; etichetta in grassetto, `liberi/capienza` in `text-ink-muted`; stanza piena → tutta `text-ink-faint`; testo `sr-only` «Stanza X: N posti liberi su M».
- [ ] **Step 3:** `npm run build` e `npm test` → verdi.
- [ ] **Step 4:** verifica nel browser in dev: riga presente su giorno feriale con periodo pubblicato; con `/panoramica` bloccata la pagina resta intatta senza errori.
- [ ] **Step 5:** commit `feat(mio): riga dei posti liberi oggi sopra le giornate`
