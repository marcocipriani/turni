# Mio: posti liberi oggi, stanza per stanza

Piccola modifica. Design breve.

## Perché

Chi apre Mio vuole sapere a colpo d'occhio quanto è piena oggi ogni stanza
della propria unità, senza passare dalla pagina Giorni.

## Cosa

- Una sola riga, sopra l'elenco delle giornate di Mio, di card piccole che
  scorrono in orizzontale (mai a capo).
- Una card per stanza: etichetta (il numero) e `liberi/totali`, es. `101 3/8`.
- Solo oggi.

**Non** fa parte: altri giorni, nomi, soprannome o piano, azioni sulle card,
modifiche al server.

**Da evitare:** una riga che mente. Se oggi non è feriale, è festivo, o nessuna
programmazione pubblicata copre oggi, la riga non compare: «8/8 liberi» di
sabato sembra un dato e non lo è.

## Approcci

- **A — Mio chiede anche `GET /panoramica?da=oggi&a=oggi`.** Scelto. Riusa
  l'endpoint della pagina Giorni, che già esclude le stanze riservate e quelle
  senza scrivanie, toglie gli assenti dai presenti e dice se oggi è feriale,
  festivo, coperto. Nessuna modifica al server.
- **B — `/mio` restituisce anche i conteggi di oggi.** Una chiamata sola, ma
  ricopia sul server le regole di `/panoramica` (riservate, precedenza
  dell'assenza): due posti da tenere allineati.

Scelto A dall'utente.

## Come

- Dati: `getConEta<DatiGiorni>('/panoramica?da=<oggiISO()>&a=<oggiISO()>')`,
  caricato insieme a `/mio`. Tipo `DatiGiorni` da `Giorni.tsx`, solo import di
  tipo.
- Riga visibile solo se: risposta arrivata, `giorni[0].feriale`,
  `!giorni[0].festivo`, `periodiPubblicati > 0`, almeno una stanza.
- Stanze: `panoramica.stanze` (già condivise e con capienza > 0) ristrette agli
  id presenti in `dati.stanze` di `/mio`, cioè l'unità di programmazione. Per il
  dirigente `/panoramica` porta tutto il sottoalbero; la riga resta sulla sua
  unità, come il resto di Mio.
- `liberi = max(0, capienza − presenti con quel roomId)`. Chi è in sede senza
  stanza («da assegnare») non occupa nessuna card.
- Ordine: etichetta, confronto numerico (`localeCompare(…, 'it', { numeric: true })`).
- Logica in una funzione pura esportata da `Mio.tsx`, provata in `Mio.test.ts`.
- Errore di rete o risposta mancante: la riga semplicemente non c'è, nessun
  messaggio (è un'informazione di contorno, non deve coprire le giornate).
  Offline: il service worker conserva `/api/panoramica` per URL esatto, quindi
  si vede la copia di oggi se c'è, altrimenti niente.
- Accessibilità: elenco (`ul`/`li`) con etichetta «Posti liberi oggi»; ogni card
  ha un nome leggibile per esteso («Stanza 101: 3 posti liberi su 8»); il
  contenitore che scorre è raggiungibile da tastiera.

## Lasciato a chi costruisce

Stile delle card dentro i token esistenti (bordo, `rounded-r2`, mono, testo
piccolo); posizione esatta fra gli avvisi e l'elenco; resa della stanza piena
(proposta: testo attenuato).
