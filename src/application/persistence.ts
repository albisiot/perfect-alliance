/**
 * Salvataggi locali versionati (sezione 11). Nessun backend.
 * - Partita in corso: lo stato del draft (seed, scelte, offerta corrente, capitano, versioni).
 * - Storico: ultime 50 partite concluse (solo riepilogo; il dettaglio è ricostruibile se le versioni coincidono).
 * - Record per modalità e ruleset, totali, preferenze.
 * - Daily Challenge: per ogni giorno, i tentativi iniziati e il miglior risultato (D-047).
 * - Progressi (D-078): serie di giorni nella Daily, album degli eroi schierati, obiettivi sbloccati (`progress.ts`).
 * - Rivincite nell'arena (D-101): superboss battuti di persona. Stanno a parte: non toccano record, Daily e progressi.
 * - Missioni sul campo (D-104): com'è andata quella giocata di persona dopo il draft. Anche queste stanno a parte.
 * Storage non disponibile o danneggiato: recupero controllato, mai blocco dell'avvio.
 */
import type { RunResult } from '../domain/analytics';
import type { GameData } from '../domain/catalog';
import type { RunState } from '../domain/draft';
import { RUN_SCHEMA_VERSION } from '../domain/draft';
import { dailyDayOfSeed, dailyMode } from '../domain/modes';
import type { RosterSlot } from '../domain/types';
import { addToAlbum, advanceStreak, albumFromHistory, emptyStreak, streakFromDays, unlockAchievements, type AchievementUnlock, type AlbumEntry, type DailyStreak } from './progress';

export const SAVE_KEY = 'perfect-alliance/save';
export const CORRUPT_BACKUP_KEY = 'perfect-alliance/save-corrupt';
export const SAVE_SCHEMA_VERSION = 1;
export const HISTORY_LIMIT = 50;
/** Giorni della Daily Challenge conservati (i più recenti). */
export const DAILY_DAYS_LIMIT = 30;
/** Rivincite nell'arena conservate (le più recenti). */
export const DUELS_LIMIT = 100;
/** Missioni sul campo conservate (le più recenti). */
export const FIELD_LIMIT = 100;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type Preferences = { reducedMotion: 'system' | 'on' | 'off'; language: 'it' };

export type RunSummary = {
  runId: string;
  dateIso: string;
  seed: string;
  modeId: string;
  wins: number;
  losses: number;
  expectedWins: number;
  rating: string;
  roster: RosterSlot[];
  captainId: string;
  mvpId: string;
  dataVersion: string;
  rulesetVersion: string;
  engineVersion: string;
};

export type BestRecord = { wins: number; expectedWins: number; runId: string; dateIso: string; seed: string };

/** Un giorno della Daily Challenge: partite iniziate in ordine (ogni partita è un tentativo) e risultato migliore. */
export type DailyDay = { runIds: string[]; best?: { wins: number; losses: number; expectedWins: number; runId: string } };

/** Un superboss di una partita battuto di persona nell'arena, con il tempo migliore. */
export type DuelWin = { runId: string; missionId: string; seconds: number; dateIso: string };

/** La missione giocata di persona dopo il draft di una partita: una per partita, con l'esito migliore. */
export type FieldMission = { runId: string; missionId: string; twist: string | null; won: boolean; seconds: number; dateIso: string };

export type SaveData = {
  schemaVersion: number;
  currentRun: RunState | null;
  history: RunSummary[];
  bests: Record<string, BestRecord>;
  totals: Record<string, { games: number; wins: number }>;
  prefs: Preferences;
  /** Daily Challenge per giorno UTC (AAAA-MM-GG). */
  daily: Record<string, DailyDay>;
  /** Serie di giorni consecutivi con una Daily conclusa (D-078). */
  streak: DailyStreak;
  /** Album: varianti schierate in partite concluse (D-078). */
  album: Record<string, AlbumEntry>;
  /** Obiettivi sbloccati per ID (D-078). */
  achievements: Record<string, AchievementUnlock>;
  /** Superboss battuti di persona nell'arena, dal più recente (D-101). */
  duels: DuelWin[];
  /** Missioni sul campo, dalla più recente (D-104). */
  fieldMissions: FieldMission[];
  /** Dati di versioni incompatibili conservati senza perdita silenziosa. */
  legacy: unknown[];
};

export type Versions = { dataVersion: string; rulesetVersion: string; engineVersion: string };
export type LoadResult = { save: SaveData; notices: string[]; available: boolean };

export function emptySave(): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    currentRun: null,
    history: [],
    bests: {},
    totals: {},
    prefs: { reducedMotion: 'system', language: 'it' },
    daily: {},
    streak: emptyStreak(),
    album: {},
    achievements: {},
    duels: [],
    fieldMissions: [],
    legacy: [],
  };
}

export const bestKey = (modeId: string, rulesetVersion: string) => `${modeId}@${rulesetVersion}`;

/** Accesso sicuro a localStorage: null se non disponibile (modalità privata, permessi, SSR). */
export function browserStorage(): StorageLike | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const probe = '__pa_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function memoryStorage(initial: Record<string, string> = {}): StorageLike & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function isRunCompatible(run: RunState, v: Versions): boolean {
  return run.schemaVersion === RUN_SCHEMA_VERSION && run.dataVersion === v.dataVersion && run.rulesetVersion === v.rulesetVersion && run.engineVersion === v.engineVersion;
}

const isDay = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);

/** Giorni della Daily letti dal salvataggio: si tengono solo le voci ben formate (i salvataggi precedenti non ne hanno). */
function readDaily(v: unknown): Record<string, DailyDay> {
  if (!isObj(v)) return {};
  const out: Record<string, DailyDay> = {};
  for (const [day, d] of Object.entries(v)) {
    if (!isDay(day) || !isObj(d) || !Array.isArray(d.runIds)) continue;
    const entry: DailyDay = { runIds: d.runIds.filter((id): id is string => typeof id === 'string') };
    const b = d.best;
    if (isObj(b) && typeof b.wins === 'number' && typeof b.losses === 'number' && typeof b.expectedWins === 'number' && typeof b.runId === 'string')
      entry.best = { wins: b.wins, losses: b.losses, expectedWins: b.expectedWins, runId: b.runId };
    out[day] = entry;
  }
  return keepRecentDays(out);
}

function keepRecentDays(daily: Record<string, DailyDay>): Record<string, DailyDay> {
  const days = Object.keys(daily).sort().reverse();
  if (days.length <= DAILY_DAYS_LIMIT) return daily;
  return Object.fromEntries(days.slice(0, DAILY_DAYS_LIMIT).map((d) => [d, daily[d]]));
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Serie salvata, oppure ricostruita dai giorni della Daily conclusi (salvataggi precedenti a D-078). */
function readStreak(v: unknown, daily: Record<string, DailyDay>): DailyStreak {
  if (isObj(v) && isCount(v.current) && isCount(v.best) && (v.lastDay === null || (typeof v.lastDay === 'string' && isDay(v.lastDay))))
    return { current: v.current, best: Math.max(v.best, v.current), lastDay: v.lastDay };
  return streakFromDays(Object.keys(daily).filter((d) => daily[d].best));
}

/** Album salvato, oppure ricostruito dallo storico (salvataggi precedenti a D-078). */
function readAlbum(v: unknown, history: RunSummary[]): Record<string, AlbumEntry> {
  if (!isObj(v)) return albumFromHistory(history);
  const out: Record<string, AlbumEntry> = {};
  for (const [heroId, e] of Object.entries(v)) {
    if (isObj(e) && isCount(e.runs) && e.runs > 0 && typeof e.bestWins === 'number' && typeof e.firstDateIso === 'string' && typeof e.firstRunId === 'string')
      out[heroId] = { runs: e.runs, bestWins: e.bestWins, firstDateIso: e.firstDateIso, firstRunId: e.firstRunId };
  }
  return out;
}

function readAchievements(v: unknown): Record<string, AchievementUnlock> {
  if (!isObj(v)) return {};
  const out: Record<string, AchievementUnlock> = {};
  for (const [id, u] of Object.entries(v)) {
    if (isObj(u) && typeof u.dateIso === 'string' && (u.runId === null || typeof u.runId === 'string')) out[id] = { dateIso: u.dateIso, runId: u.runId };
  }
  return out;
}

function readDuels(v: unknown): DuelWin[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((d) => isObj(d) && typeof d.runId === 'string' && typeof d.missionId === 'string' && typeof d.seconds === 'number' && d.seconds > 0 && typeof d.dateIso === 'string')
    .map(({ runId, missionId, seconds, dateIso }) => ({ runId, missionId, seconds, dateIso }))
    .slice(0, DUELS_LIMIT);
}

function readFieldMissions(v: unknown): FieldMission[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((d) => isObj(d) && typeof d.runId === 'string' && typeof d.missionId === 'string' && typeof d.won === 'boolean' && typeof d.seconds === 'number' && d.seconds > 0 && typeof d.dateIso === 'string')
    // Le prime missioni giocate non avevano imprevisti.
    .map(({ runId, missionId, twist, won, seconds, dateIso }) => ({ runId, missionId, twist: typeof twist === 'string' ? twist : null, won, seconds, dateIso }))
    .slice(0, FIELD_LIMIT);
}

function looksLikeRun(v: unknown): v is RunState {
  return isObj(v) && typeof v.runId === 'string' && typeof v.seed === 'string' && Array.isArray(v.picks) && typeof v.phase === 'string';
}

export function loadSave(storage: StorageLike | null, versions: Versions): LoadResult {
  if (!storage) return { save: emptySave(), notices: ['Salvataggio locale non disponibile: i progressi di questa sessione non verranno conservati.'], available: false };
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return { save: emptySave(), notices: ['Impossibile leggere il salvataggio locale: si parte da zero.'], available: false };
  }
  if (raw === null) return { save: emptySave(), notices: [], available: true };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    try {
      storage.setItem(CORRUPT_BACKUP_KEY, raw);
    } catch {
      /* ignora */
    }
    return { save: emptySave(), notices: ['Il salvataggio era danneggiato ed è stato reimpostato (copia di sicurezza conservata).'], available: true };
  }
  if (!isObj(parsed)) return { save: emptySave(), notices: ['Il salvataggio non era leggibile ed è stato reimpostato.'], available: true };

  const notices: string[] = [];
  const save = emptySave();
  if (parsed.schemaVersion !== SAVE_SCHEMA_VERSION) {
    save.legacy.push(parsed);
    notices.push('Il salvataggio apparteneva a un formato diverso: i vecchi record sono conservati ma non confrontabili.');
    return { save, notices, available: true };
  }
  save.history = Array.isArray(parsed.history) ? (parsed.history as RunSummary[]).filter((h) => isObj(h) && typeof h.runId === 'string').slice(0, HISTORY_LIMIT) : [];
  save.bests = isObj(parsed.bests) ? (parsed.bests as SaveData['bests']) : {};
  save.totals = isObj(parsed.totals) ? (parsed.totals as SaveData['totals']) : {};
  save.legacy = Array.isArray(parsed.legacy) ? parsed.legacy : [];
  save.daily = readDaily(parsed.daily);
  save.streak = readStreak(parsed.streak, save.daily);
  save.album = readAlbum(parsed.album, save.history);
  save.achievements = readAchievements(parsed.achievements);
  save.duels = readDuels(parsed.duels);
  save.fieldMissions = readFieldMissions(parsed.fieldMissions);
  if (isObj(parsed.prefs)) save.prefs = { ...save.prefs, ...(parsed.prefs as Partial<Preferences>) };
  if (parsed.currentRun) {
    if (looksLikeRun(parsed.currentRun) && isRunCompatible(parsed.currentRun, versions)) save.currentRun = parsed.currentRun;
    else if (looksLikeRun(parsed.currentRun) && parsed.currentRun.phase === 'simulated') {
      // Partita già conclusa e registrata nello storico: non serve conservarla né avvisare.
    } else {
      save.legacy.push({ kind: 'incompatible-run', run: parsed.currentRun });
      notices.push('La partita in corso apparteneva a una versione precedente delle regole: avvia un nuovo draft. I record sono stati conservati.');
    }
  }
  return { save, notices, available: true };
}

export function writeSave(storage: StorageLike | null, save: SaveData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function summarize(result: RunResult, dateIso: string): RunSummary {
  return {
    runId: result.runId,
    dateIso,
    seed: result.seed,
    modeId: result.modeId,
    wins: result.analysis.wins,
    losses: result.analysis.losses,
    expectedWins: result.analysis.expectedWins,
    rating: result.analysis.rating,
    roster: result.roster,
    captainId: result.captainId,
    mvpId: result.analysis.mvpId,
    dataVersion: result.dataVersion,
    rulesetVersion: result.rulesetVersion,
    engineVersion: result.engineVersion,
  };
}

/** Un risultato è migliore di un altro se vince più missioni; a parità, se ne aveva più attese. */
const isBetter = (a: { wins: number; expectedWins: number }, b: { wins: number; expectedWins: number } | undefined) =>
  !b || a.wins > b.wins || (a.wins === b.wins && a.expectedWins > b.expectedWins);

/**
 * Registra un risultato. Idempotente: lo stesso runId viene conteggiato una sola volta. Con il catalogo (`data`)
 * controlla anche gli obiettivi, che per l'album devono sapere a quale eroe appartiene ogni variante.
 */
export function recordResult(save: SaveData, result: RunResult, dateIso: string, data?: GameData): SaveData {
  if (save.history.some((h) => h.runId === result.runId)) return save;
  const summary = summarize(result, dateIso);
  const key = bestKey(result.modeId, result.rulesetVersion);
  const prevBest = save.bests[key];
  const totals = save.totals[key] ?? { games: 0, wins: 0 };
  const day = dailyMode(summary.modeId) ? dailyDayOfSeed(summary.seed) : null;
  const next: SaveData = {
    ...save,
    history: [summary, ...save.history].slice(0, HISTORY_LIMIT),
    bests: isBetter(summary, prevBest) ? { ...save.bests, [key]: { wins: summary.wins, expectedWins: summary.expectedWins, runId: summary.runId, dateIso, seed: summary.seed } } : save.bests,
    totals: { ...save.totals, [key]: { games: totals.games + 1, wins: totals.wins + summary.wins } },
    daily: recordDailyResult(save.daily, summary),
    streak: day ? advanceStreak(save.streak, day) : save.streak,
    album: addToAlbum(save.album, summary.roster, summary.wins, summary.runId, dateIso),
  };
  return data ? unlockAchievements(next, data, dateIso, { summary, result }) : next;
}

/** Segna un superboss battuto di persona nell'arena. Vale una volta per partita e tiene il tempo migliore; tutto il resto non cambia. */
export function recordDuel(save: SaveData, win: DuelWin): SaveData {
  const same = (d: DuelWin) => d.runId === win.runId && d.missionId === win.missionId;
  const old = save.duels.find(same);
  if (old && old.seconds <= win.seconds) return save;
  return { ...save, duels: [win, ...save.duels.filter((d) => !same(d))].slice(0, DUELS_LIMIT) };
}

/** Segna com'è andata la missione sul campo di una partita. Riprovando resta l'esito migliore: vinta, poi più veloce. */
export function recordField(save: SaveData, played: FieldMission): SaveData {
  const old = save.fieldMissions.find((f) => f.runId === played.runId);
  if (old && (played.won ? old.won && old.seconds <= played.seconds : true)) return save;
  return { ...save, fieldMissions: [played, ...save.fieldMissions.filter((f) => f !== old)].slice(0, FIELD_LIMIT) };
}

/** Daily Challenge: aggiorna il miglior risultato del giorno del seed (non del giorno in cui la partita finisce). */
function recordDailyResult(daily: Record<string, DailyDay>, summary: RunSummary): Record<string, DailyDay> {
  const day = dailyMode(summary.modeId) ? dailyDayOfSeed(summary.seed) : null;
  if (!day) return daily;
  const prev = daily[day] ?? { runIds: [] };
  // Partita iniziata prima che i tentativi venissero contati: diventa un tentativo ora.
  const runIds = prev.runIds.includes(summary.runId) ? prev.runIds : [...prev.runIds, summary.runId];
  const best = isBetter(summary, prev.best) ? { wins: summary.wins, losses: summary.losses, expectedWins: summary.expectedWins, runId: summary.runId } : prev.best;
  return keepRecentDays({ ...daily, [day]: { runIds, best } });
}

/** Giorno della Daily Challenge (vuoto se non ancora giocato). */
export function dailyDay(save: SaveData, day: string): DailyDay {
  return save.daily[day] ?? { runIds: [] };
}

/** Tentativi rimasti per la Daily del giorno; Infinity se la modalità non ha limite. */
export function dailyAttemptsLeft(save: SaveData, day: string, maxAttempts: number | undefined): number {
  return maxAttempts === undefined ? Infinity : Math.max(0, maxAttempts - dailyDay(save, day).runIds.length);
}

/**
 * Conta una nuova partita della Daily del giorno. Il tentativo vale dall'inizio: abbandonare una partita non lo
 * restituisce, altrimenti si potrebbero guardare le offerte e ricominciare. Null se i tentativi sono finiti.
 */
export function startDailyAttempt(save: SaveData, day: string, runId: string, maxAttempts: number | undefined): SaveData | null {
  if (dailyAttemptsLeft(save, day, maxAttempts) <= 0) return null;
  const prev = dailyDay(save, day);
  return { ...save, daily: keepRecentDays({ ...save.daily, [day]: { ...prev, runIds: [...prev.runIds, runId] } }) };
}

/** Numero del tentativo (da 1) di una partita della Daily, oppure null se non è tra quelle contate. */
export function dailyAttemptNumber(save: SaveData, day: string, runId: string): number | null {
  const i = dailyDay(save, day).runIds.indexOf(runId);
  return i < 0 ? null : i + 1;
}

export function withCurrentRun(save: SaveData, run: RunState | null): SaveData {
  return { ...save, currentRun: run };
}

export function resetSave(storage: StorageLike | null): SaveData {
  try {
    storage?.removeItem(SAVE_KEY);
  } catch {
    /* ignora */
  }
  return emptySave();
}
