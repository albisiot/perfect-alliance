/**
 * Formato compatto del catalogo nel file del gioco (D-044).
 *
 * Il catalogo è fatto di lunghi elenchi di oggetti con gli stessi campi (243 eroi, 506 poteri, 100 missioni):
 * scritti così, i nomi dei campi si ripetono migliaia di volte e i valori simili (le statistiche, le utilità)
 * finiscono lontani tra loro, quindi si comprimono male. `compact` li riscrive per colonne: un elenco di oggetti
 * con gli stessi campi diventa l'elenco dei campi più un elenco di valori per campo. `expand` ricostruisce gli
 * stessi dati, con i campi nello stesso ordine.
 *
 * `compact` lo usa la build (scripts/lib/catalog-bundle-plugin.ts); nel gioco serve solo `expand`, che lascia
 * com'è qualunque dato non compattato (in sviluppo e nei test il catalogo arriva dai file JSON originali).
 */

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

/** Marcatori del formato; nessuna chiave del catalogo può iniziare con «$» (lo controlla `compact`). */
const ROOT = '$compact';
const COLUMNS = '$fields';
const GROUPS = '$lengths';
const VALUES = '$values';

const isObject = (v: unknown): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Campi comuni a tutti gli elementi, nello stesso ordine; null se l'elenco non è fatto di oggetti uguali. */
function sharedFields(items: Json[]): string[] | null {
  if (items.length < 2 || !items.every(isObject)) return null;
  const fields = Object.keys(items[0] as JsonObject);
  if (fields.length === 0) return null;
  const same = (items as JsonObject[]).every((o) => {
    const k = Object.keys(o);
    return k.length === fields.length && k.every((f, i) => f === fields[i]);
  });
  return same ? fields : null;
}

function encode(value: Json): Json {
  if (Array.isArray(value)) {
    const fields = sharedFields(value);
    if (fields) {
      return { [COLUMNS]: fields, [VALUES]: fields.map((f) => encode((value as JsonObject[]).map((o) => o[f]))) };
    }
    // Elenco di elenchi di oggetti uguali (es. i poteri di ogni eroe): uniti in un solo elenco per colonne.
    if (value.length > 1 && value.every(Array.isArray)) {
      const flat = (value as Json[][]).flat();
      if (sharedFields(flat)) return { [GROUPS]: (value as Json[][]).map((a) => a.length), [VALUES]: encode(flat) };
    }
    return value.map(encode);
  }
  if (isObject(value)) {
    const out: JsonObject = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$')) throw new Error(`Chiave non ammessa nel catalogo compatto: ${k}`);
      out[k] = encode(v);
    }
    return out;
  }
  return value;
}

function decode(value: Json): Json {
  if (Array.isArray(value)) return value.map(decode);
  if (!isObject(value)) return value;
  if (COLUMNS in value) {
    const fields = value[COLUMNS] as string[];
    const columns = (value[VALUES] as Json[]).map((c) => decode(c) as Json[]);
    return columns[0].map((_, i) => {
      const o: JsonObject = {};
      fields.forEach((f, j) => (o[f] = columns[j][i]));
      return o;
    });
  }
  if (GROUPS in value) {
    const flat = decode(value[VALUES]) as Json[];
    let at = 0;
    return (value[GROUPS] as number[]).map((n) => flat.slice(at, (at += n)));
  }
  const out: JsonObject = {};
  for (const [k, v] of Object.entries(value)) out[k] = decode(v);
  return out;
}

/** Riscrive i dati nel formato compatto (solo build e test). */
export function compact(data: unknown): Json {
  return { [ROOT]: 1, [VALUES]: encode(data as Json) };
}

/** Dati originali da quelli compatti; i dati non compattati tornano così come sono. */
export function expand<T>(data: T): T {
  return isObject(data) && ROOT in data ? (decode(data[VALUES]) as T) : data;
}
