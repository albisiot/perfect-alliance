/**
 * Mestieri dei nemici comuni (D-105): ognuno combatte a modo suo e si batte in un modo solo suo. Qui ci sono i dati, le
 * regole sono in `world.ts` e il segno che li fa riconoscere (scudo, sfera, croce…) in `badges.ts`.
 *
 * Ogni superboss ha i suoi due, sempre gli stessi; il Cartello Cromo assolda ogni volta gente diversa, secondo il seed.
 */
import { streamFor } from '../domain/rng';
import type { MissionId } from './missions';

export const SPECIALISTS = {
  shooter: { name: 'Tiratori', tip: 'Esci dalla linea rossa, poi vagli addosso', color: 0xff8a5a },
  guard: { name: 'Scudieri', tip: 'Parano davanti: un colpo pesante abbassa lo scudo', color: 0x7ab8ff },
  bomber: { name: 'Esplosivi', tip: 'Scappa dal cerchio, o falli scoppiare in mezzo ai loro', color: 0xff3a3a },
  healer: { name: 'Guaritori', tip: 'Curano gli altri: eliminali per primi', color: 0x5aff8a },
  leaper: { name: 'Saltatori', tip: 'Ti saltano addosso: spostati da dove atterrano', color: 0xffe04a },
} as const;
export type Specialist = keyof typeof SPECIALISTS;
export type Trade = Specialist | 'plain';

export const TRADES = Object.keys(SPECIALISTS) as Specialist[];

/** I due mestieri di chi accompagna ogni superboss. */
const CREWS: Partial<Record<MissionId, readonly [Specialist, Specialist]>> = {
  'superboss-01': ['guard', 'shooter'],
  'superboss-02': ['leaper', 'healer'],
  'superboss-03': ['bomber', 'leaper'],
  'superboss-04': ['leaper', 'shooter'],
  'superboss-05': ['shooter', 'bomber'],
  'superboss-06': ['bomber', 'healer'],
  'superboss-07': ['healer', 'leaper'],
  'superboss-08': ['guard', 'bomber'],
  'superboss-09': ['shooter', 'healer'],
  'superboss-10': ['guard', 'healer'],
};

/** Chi si incontra in questa missione, nell'ordine in cui compare: il secondo arriva dalla seconda ondata. */
export const crewOf = (mission: MissionId, seed: string): readonly Specialist[] => CREWS[mission] ?? streamFor(seed, 'truppa').shuffle(TRADES).slice(0, 2);
