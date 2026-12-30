/**
 * La missione sul campo (D-104): finito il draft se ne gioca una nell'arena, a sorpresa, prima delle 100 missioni.
 * Qui si sceglie quale; come si gioca è in `src/arena/missions.ts`. Sta fuori dall'arena perché serve anche a chi non ci
 * entra, e l'arena si scarica solo aprendola. Il suo esito non tocca il risultato della partita.
 */
import type { GameData } from '../domain/catalog';
import type { RunState } from '../domain/draft';
import { runMissions } from '../domain/missions';
import { dailyMode } from '../domain/modes';
import { streamFor } from '../domain/rng';
import type { FieldMission, SaveData } from './persistence';

/** Missioni dell'arena che non sono contro un superboss del catalogo: titolo e tipo. */
export const FREE_MISSIONS = {
  deliver: { title: 'Il convoglio dei cristalli', kind: 'Recupera e consegna' },
  protect: { title: 'Soccorso sulla stazione orbitale', kind: 'Proteggi qualcuno' },
  boss: { title: "Duello nell'arena di Eclipse", kind: 'Batti il boss' },
} as const;

export type FieldKind = keyof typeof FREE_MISSIONS | 'superboss';
/** Quanto spesso esce ogni tipo: i superboss sono dieci, tutti diversi. */
const KINDS: Record<FieldKind, number> = { deliver: 1, protect: 1, boss: 1, superboss: 2 };

export const fieldKind = (missionId: string): FieldKind => (missionId in FREE_MISSIONS ? (missionId as FieldKind) : 'superboss');

/** Tutte le missioni che possono uscire. */
export const fieldMissionIds = (data: GameData): string[] => [...Object.keys(FREE_MISSIONS), ...data.missions.filter((m) => m.type === 'superboss').map((m) => m.id)];

type RunRef = Pick<RunState, 'runId' | 'seed' | 'modeId'>;

/**
 * La missione di una partita. Dipende dal seed e non è mai dello stesso tipo di quella giocata nella partita prima; nella
 * Daily conta solo il seed, perché sia la stessa per tutti. I superboss che la squadra trova già fra le sue 100 missioni
 * non escono: battuti di persona e poi persi dalla squadra, o il contrario, confonderebbero.
 */
export function fieldMissionFor(run: RunRef, save: Pick<SaveData, 'fieldMissions'>, data: GameData): string {
  const before = dailyMode(run.modeId) ? undefined : save.fieldMissions.find((f) => f.runId !== run.runId);
  const kinds = (Object.keys(KINDS) as FieldKind[]).filter((k) => !before || k !== fieldKind(before.missionId));
  const rng = streamFor(run.seed, 'field');
  const kind = rng.weighted(kinds, (k) => KINDS[k]);
  if (kind !== 'superboss') return kind;
  const met = new Set(runMissions(run.seed, data).map((m) => m.id));
  const bosses = fieldMissionIds(data).filter((id) => fieldKind(id) === 'superboss');
  const free = bosses.filter((id) => !met.has(id));
  return rng.pick(free.length ? free : bosses);
}

/** La missione di una partita e com'è andata: null se non è stata ancora finita. */
export type FieldReport = { missionId: string; title: string; played: FieldMission | null };

export function fieldReport(run: RunRef, save: Pick<SaveData, 'fieldMissions'>, data: GameData): FieldReport {
  const played = save.fieldMissions.find((f) => f.runId === run.runId) ?? null;
  const missionId = played?.missionId ?? fieldMissionFor(run, save, data);
  const free = FREE_MISSIONS[missionId as keyof typeof FREE_MISSIONS];
  return { missionId, title: free?.title ?? data.missionsById.get(missionId)?.title ?? '', played };
}
