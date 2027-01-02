/**
 * Registro dei personaggi di Cinema 3.0 (D-110): a che punto è ognuno. Un personaggio è «verificato» solo se è stato
 * fotografato e confrontato con il suo ritratto; `npm run personaggi:registro` ne scrive la tabella in `docs/`.
 */
import { isHandMade, specOf } from './scheda';
import type { Spec } from './spec';

export type Stato = 'verificato' | 'da rivedere' | 'su misura' | 'assemblato';
export const STATI: Record<Stato, string> = {
  verificato: 'Modellato su misura e confrontato con il ritratto',
  'da rivedere': 'Controllato, ma con un difetto da correggere',
  'su misura': 'Modellato su misura, non ancora controllato',
  assemblato: 'Assemblato in automatico dalla sua descrizione',
};

const good = (ids: string) => Object.fromEntries(ids.split(/\s+/).filter(Boolean).map((id) => [id, '']));
/** Controllati a vista uno per uno; il testo è il problema rimasto, vuoto se non ce ne sono. */
const CHECKED: Record<string, string> = {
  ...good('voltaria-base voltaria-overload golem-di-fonte lama-neon barbagianni lucerna'),
};

export const noteOf = (id: string) => CHECKED[id] ?? '';
export const statoOf = (id: string): Stato => (id in CHECKED ? (CHECKED[id] ? 'da rivedere' : 'verificato') : isHandMade(id) ? 'su misura' : 'assemblato');

const family = (spec: Spec, ...starts: string[]) => spec.uses.map((u) => u.piece).filter((p) => starts.some((s) => p.startsWith(`${s}-`))).map((p) => p.replace(/^(veste|arma)-/, ''));
/** Una riga del registro. */
export function rowOf(id: string) {
  const spec = specOf(id);
  const matters = new Map<string, number>();
  for (const u of spec.uses) if (u.tones.a) matters.set(u.tones.a.matter, (matters.get(u.tones.a.matter) ?? 0) + 1);
  return {
    id, body: spec.recipe?.body ?? '—', face: spec.bare.includes('testa') ? family(spec, 'testa').join(', ') || 'nessuno' : (spec.recipe?.face ?? '—'), costume: family(spec, 'veste', 'arma', 'corpo'),
    extras: spec.uses.map((u) => u.piece).filter((p) => !/^(veste|arma|corpo|testa)-/.test(p)), matters: [...matters.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m), stato: statoOf(id), note: noteOf(id),
  };
}
