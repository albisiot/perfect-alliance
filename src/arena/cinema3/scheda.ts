/**
 * Scheda estetica di ogni personaggio di Cinema 3.0 (D-110). Vince, nell'ordine: la scheda salvata con l'editor in
 * `schede/<id>.json`, poi la riga di `ritratti.ts` sopra a quella di `looks.ts`. Solo aspetto: statistiche e regole stanno altrove.
 */
import { lookOf } from '../figures';
import { FOE_LOOKS } from '../foe-looks';
import { LOOKS } from '../looks';
import { hasPiece } from './library';
import { MATTER3 } from './matter';
import { sew } from './parole';
import { PORTRAITS } from './ritratti';
import { SLOTS, type Spec } from './spec';

const SAVED = import.meta.glob<Spec>('./schede/*.json', { import: 'default', eager: true });
const savedOf = (id: string) => tried.get(id) ?? SAVED[`./schede/${id}.json`];
/** Prove dell'editor non ancora entrate nel progetto: valgono solo in questa finestra, e solo con `?dev`. */
const tried = new Map<string, Spec>();
export function tryOn(id: string, spec: Spec | null) {
  if (spec) tried.set(id, spec); else tried.delete(id);
  specs.delete(id);
  specs.delete(`${id}+`);
}
/** Descrizioni degli eroi che nella grafica Classica sono scritti a mano in `costume.ts`. */
const LINES: Record<string, string> = {
  'voltaria-base': 'f:1.02 s:fdc iris:3a6 long:a42,c63 suit:e8e6e0,2a7a80,c87a3a gloves:2a7a80 smile fx:ffb454',
  'voltaria-overload': 'f:1.06 s:fdc eyes:9df blown:b43,fd8 suit:2a7a80,e8e6e0,ffc46a gloves:e8e6e0 orbit:embers,fd8,9df orbs:bdf,fff grim fx:ffc46a',
  'ingegno-armor': 'm:1.1 s:eb9 short:554,887 glasses:abc armor:8a94a4,334,4ef orbit:shards,4ef,2ad grim fx:4ef',
  'nox-redenta': 'f s:edc bob:112 iris:a4f coat:ccd,334,a4f capemantle:eee mist:88a,ccd fringe:112 smile fx:c9a6ff',
  'golem-di-fonte': 'x golem:8b8c92,6c6e76,7d7f86 head:block,8b8c92,6c6e76,2fdc86 moss:6f9a35,587a2a fx:2fdc86',
  'lama-neon': 'f:1.05 s:643 buzz:221 iris:421 eye:2ee6ff suit:1d1a2b,2b2836,ff3ea5 capemantle:c6e fx:ff3ea5',
  martello: 'm:1.16 s:c98d70 buzz:332 apron:4a3324 bare:3a2a22 pads:556,f72 implant:f72 armr:4a4a52,333 hammer:533,556 grim fx:ff7a1a',
  sgherro: 'm suit:2a2c38,1c1d26 vest:3a3c4a,1c1d26 helmet:9aa0b4,ff3b4f pole:6b7188,444 fx:6a4cff',
  caposquadra: 'm:1.1 armor:9aa0b4,23242e,ffa52e helmet:9aa0b4,ffa52e hammer:6b7188,ffa52e fx:ffa52e',
  zik: 'm s:63d9a8 head:constellation,63d9a8,3a9a78,f4efe2,111827 antennae:63d9a8,ffe14a suit:f08a24,f4efe2,7dffb0 pack:3a4152 arms4:63d9a8 wrench:b9c4d2 fx:7dffb0',
  boss: 'm:1.16 s:c98d70 buzz:332 bare:3a2a22 armor:4a4a58,2a2228,ff3ea5 implant:ff3ea5 armr:4a4a52,333 hammer:533,556 grim fx:ff3ea5',
};
/** Eroi senza riga in `looks.ts`: la statura la decide comunque la grafica di prima, così non cambia la sagoma in gioco. */
const KEEP = new Set(['voltaria-base', 'ingegno-armor', 'nox-redenta']);
/** Tutti i personaggi che hanno una scheda: eroi, nemici e boss. */
export const CINEMA3_IDS: readonly string[] = [...new Set([...Object.keys(LINES), ...Object.keys(LOOKS), ...Object.keys(FOE_LOOKS)])];
/** Pezzi che si preparano all'avvio, perché li usa quasi chiunque. */
export const BASE_PIECES: readonly string[] = ['veste-cintura', 'veste-stivali', 'veste-calzoni', 'veste-guanti'];
const specs = new Map<string, Spec>();

export const lineOf3 = (id: string): string | undefined => LINES[id] ?? LOOKS[id] ?? FOE_LOOKS[id]?.line;
export const isHandMade = (id: string) => id in PORTRAITS || !!savedOf(id);
export const knows3 = (id: string) => !!savedOf(id) || lineOf3(id.replace(/\+$/, '')) !== undefined;

export function specOf(id: string): Spec {
  let spec = specs.get(id);
  if (spec) return spec;
  const key = id.replace(/\+$/, '');
  const old = lookOf(id);
  const saved = savedOf(key);
  if (saved) spec = key === id ? saved : { ...saved, id, scale: old.scale, rim: old.rim };
  else {
    const line = lineOf3(key);
    if (line === undefined) throw new Error(`Nessuna scheda per ${id}`);
    const foe = key in FOE_LOOKS || !(key in LOOKS);
    spec = { ...sew(key, line, PORTRAITS[key], foe && !KEEP.has(key) || key !== id ? { scale: old.scale, rim: old.rim, idle: old.idle, hover: old.hover, bones: old.bones } : {}), id };
  }
  specs.set(id, spec);
  return spec;
}

/** Controlla una scheda arrivata da un file: dice che cosa non va, oppure niente. */
export function wrongWith(x: unknown): string | null {
  const s = x as Spec;
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !Array.isArray(s.uses) || !s.body || !s.paint?.face || !Array.isArray(s.paint.layers) || !Array.isArray(s.bare)) return 'Il file non è una scheda di Cinema 3.0.';
  if (!(s.scale > 0.4 && s.scale < 4)) return 'La grandezza del personaggio non è valida.';
  for (const u of s.uses) {
    if (!hasPiece(u.piece)) return `Il pezzo «${u.piece}» non esiste.`;
    for (const slot of SLOTS) { const t = u.tones?.[slot]; if (t && !(t.matter in MATTER3)) return `Il materiale «${t.matter}» non esiste.`; }
  }
  return null;
}
