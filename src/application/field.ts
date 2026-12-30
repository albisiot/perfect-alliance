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
  escape: { title: 'Eruzione a Monte Cenere', kind: 'Scappa dalla lava' },
  capture: { title: 'Teppisti corazzati al luna park', kind: 'Conquista le zone' },
  sabotage: { title: 'La nave madre aliena', kind: 'Sabota le macchine' },
  escort: { title: 'Scuolabus sul ponte ghiacciato', kind: 'Scorta il mezzo' },
  hunt: { title: "Cavalieri dell'ombra a Rift", kind: 'Trova i bersagli' },
} as const;

/**
 * Imprevisti (D-105): ogni missione dopo il draft ne ha uno, che ne cambia una regola. Qui nome e spiegazione, gli effetti
 * sono in `src/arena/world.ts` (`TWIST`). Nessuno rallenta l'eroe: andare piano dà fastidio e basta.
 */
export const TWISTS = {
  blackout: { icon: '☾', name: 'Blackout', help: 'È andata via la luce: si vede bene solo intorno a chi è in campo.' },
  hurry: { icon: '⧗', name: 'Contro il tempo', help: 'C’è un tempo massimo: finito quello, la missione è persa.' },
  swarm: { icon: '⁂', name: 'Sciame', help: 'I nemici sono il doppio, ma molto più deboli.' },
  locked: { icon: '⊘', name: 'Fuori uno', help: 'Uno dei cinque non può scendere in campo: gli altri quattro reggono di più.' },
  chiefs: { icon: '♛', name: 'Troppi capi', help: 'In ogni ondata c’è un caposquadra in più.' },
  fury: { icon: '⚡︎', name: 'Furia', help: 'I nemici sono più veloci, ma reggono meno colpi.' },
  glass: { icon: '◇', name: 'Tutto di vetro', help: 'Ogni colpo fa il 50% in più, ai nemici e a voi.' },
  meteors: { icon: '☄︎', name: 'Pioggia di meteore', help: 'Cadono dove sei: spostati, e falle cadere sui nemici.' },
  adrenaline: { icon: '✦', name: 'Adrenalina', help: 'La mossa finale si carica due volte più in fretta, ma i nemici sono più resistenti.' },
  supplies: { icon: '✚', name: 'Rifornimenti', help: 'Si comincia scegliendo subito un potenziamento.' },
} as const;
export type TwistId = keyof typeof TWISTS;
export const TWIST_IDS = Object.keys(TWISTS) as TwistId[];
export const isTwist = (id: unknown): id is TwistId => typeof id === 'string' && id in TWISTS;

export type FieldKind = keyof typeof FREE_MISSIONS | 'superboss';
/** Quanto spesso esce ogni tipo: i superboss sono dieci, tutti diversi. */
const KINDS: Record<FieldKind, number> = { deliver: 1, protect: 1, boss: 1, escape: 1, capture: 1, sabotage: 1, escort: 1, hunt: 1, superboss: 3 };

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

/** L'imprevisto di una partita: anche lui dal seed, e mai quello della partita prima (tranne nella Daily). */
export function twistFor(run: RunRef, save: Pick<SaveData, 'fieldMissions'>): TwistId {
  const before = dailyMode(run.modeId) ? undefined : save.fieldMissions.find((f) => f.runId !== run.runId);
  return streamFor(run.seed, 'imprevisto').pick(TWIST_IDS.filter((t) => t !== before?.twist));
}

/** Quello che serve per giocare la missione di una partita. */
export type FieldPlan = { missionId: string; twist: TwistId | null };
/** La missione di una partita e com'è andata: `played` è null se non è stata ancora finita. */
export type FieldReport = FieldPlan & { title: string; played: FieldMission | null };

export function fieldReport(run: RunRef, save: Pick<SaveData, 'fieldMissions'>, data: GameData): FieldReport {
  const played = save.fieldMissions.find((f) => f.runId === run.runId) ?? null;
  const missionId = played?.missionId ?? fieldMissionFor(run, save, data);
  const twist = played ? (isTwist(played.twist) ? played.twist : null) : twistFor(run, save);
  const free = FREE_MISSIONS[missionId as keyof typeof FREE_MISSIONS];
  return { missionId, twist, title: free?.title ?? data.missionsById.get(missionId)?.title ?? '', played };
}
