import { isIP } from 'node:net'
import { bodyLimit } from 'hono/body-limit'

/**
 * Un corpo enorme è o un errore o un tentativo: non lo si legge nemmeno. Si
 * contano i byte, non content-length: chi manda a pezzi non lo dichiara.
 */
export const limiteCorpo = bodyLimit({
  maxSize: 256 * 1024,
  onError: (c) => c.json({ errore: 'Richiesta troppo grande' }, 413),
})

/**
 * Freno ai tentativi di accesso ripetuti.
 *
 * Sta in memoria e non nel database: il processo è uno solo, e un contatore
 * che si azzera al riavvio è comunque quello che serve — un attacco a forza
 * bruta dura minuti, non riavvii. Una tabella costerebbe una scrittura per
 * ogni tentativo fallito, cioè esattamente il carico che l'attacco vuole.
 */

const FINESTRA = 15 * 60_000
const SOGLIA = 8
// Un ufficio intero esce da un indirizzo solo: qui si ferma chi prova molte
// caselle, non chi sbaglia la propria.
const SOGLIA_IP = 40

type Voce = { tentativi: number; dimenticaDopo: number; bloccatoFino: number }
const voci = new Map<string, Voce>()

/** Pulizia opportunistica: la mappa non deve crescere per sempre. */
function scada(ora: number) {
  if (voci.size < 5000) return
  for (const [k, v] of voci) if (ora > v.dimenticaDopo) voci.delete(k)
}

/**
 * L'indirizzo di chi chiama, come chiave del freno. Il CDN davanti al server
 * aggiunge in fondo a X-Forwarded-For chi si è connesso a lui: quella voce è
 * sua, le precedenti le scrive il client. Senza quella voce (in sviluppo, senza
 * proxy) non c'è chiave, e resta il solo freno per casella. Un IPv6 conta per la
 * sua /64: chi ne ha una ne ha miliardi.
 *
 * ponytail: un proxy solo davanti, come dichiara l'hosting. Con un secondo proxy
 * l'ultima voce sarebbe la sua: servirebbe contare i salti, e la soglia alta
 * evita che nel frattempo si fermi l'ufficio. Una botnet resta fuori: per quella
 * c'è il freno per casella.
 */
export function ipCliente(inoltro: string | undefined): string | null {
  const ip = inoltro?.split(',').at(-1)?.trim().replace(/^::ffff:/i, '') ?? ''
  const famiglia = isIP(ip)
  if (famiglia === 0) return null
  if (famiglia === 4) return ip
  return [...ip.split('::')[0]!.split(':'), 0, 0, 0].slice(0, 4).join(':')
}

/** Secondi di attesa rimanenti, oppure 0 se il tentativo è ammesso. */
export function attesaResidua(chiave: string, ora = Date.now()): number {
  const v = voci.get(chiave)
  if (!v || ora >= v.bloccatoFino) return 0
  return Math.ceil((v.bloccatoFino - ora) / 1000)
}

export function tentativoFallito(chiave: string, ora = Date.now(), soglia = SOGLIA) {
  scada(ora)
  const v = voci.get(chiave)
  if (!v || ora > v.dimenticaDopo) {
    voci.set(chiave, { tentativi: 1, dimenticaDopo: ora + FINESTRA, bloccatoFino: 0 })
    return
  }
  v.tentativi++
  v.dimenticaDopo = ora + FINESTRA
  if (v.tentativi >= soglia) {
    // Il blocco cresce con i tentativi: 1, 2, 4, 8 minuti, fino a un'ora. La
    // finestra riparte da quando si scioglie, o il conto si azzererebbe da solo.
    const minuti = Math.min(60, 2 ** (v.tentativi - soglia))
    v.bloccatoFino = ora + minuti * 60_000
    v.dimenticaDopo = v.bloccatoFino + FINESTRA
  }
}

export const tentativoFallitoDaIp = (ip: string, ora = Date.now()) => tentativoFallito(ip, ora, SOGLIA_IP)

export function tentativoRiuscito(chiave: string) {
  voci.delete(chiave)
}

/** Solo per i test: riporta il freno allo stato iniziale. */
export function azzera() {
  voci.clear()
}
