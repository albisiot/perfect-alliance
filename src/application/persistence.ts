/**
 * Salvataggi locali versionati (sezione 11). Nessun backend.
 * - Partita in corso: lo stato del draft (seed, scelte, offerta corrente, capitano, versioni).
 * - Storico: ultime 50 partite concluse (solo riepilogo; il dettaglio è ricostruibile se le versioni coincidono).
 * - Record per modalità e ruleset, totali, preferenze.
 * Storage non disponibile o danneggiato: recupero controllato, mai blocco dell'avvio.
 */
import type { RunResult } from '../domain/analytics';
import type { RunState } from '../domain/draft';
import { RUN_SCHEMA_VERSION } from '../domain/draft';
import type { RosterSlot } from '../domain/types';

export const SAVE_KEY = 'perfect-alliance/save';
export const CORRUPT_BACKUP_KEY = 'perfect-alliance/save-corrupt';
export const SAVE_SCHEMA_VERSION = 1;
export const HISTORY_LIMIT = 50;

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

export type SaveData = {
  schemaVersion: number;
  currentRun: RunState | null;
  history: RunSummary[];
  bests: Record<string, BestRecord>;
  totals: Record<string, { games: number; wins: number }>;
  prefs: Preferences;
  /** Dati di versioni incompatibili conservati senza perdita silenziosa. */
  legacy: unknown[];
};

export type Versions = { dataVersion: string; rulesetVersion: string; engineVersion: string };
export type LoadResult = { save: SaveData; notices: string[]; available: boolean };

export function emptySave(): SaveData {
  return { schemaVersion: SAVE_SCHEMA_VERSION, currentRun: null, history: [], bests: {}, totals: {}, prefs: { reducedMotion: 'system', language: 'it' }, legacy: [] };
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

/** Registra un risultato. Idempotente: lo stesso runId viene conteggiato una sola volta. */
export function recordResult(save: SaveData, result: RunResult, dateIso: string): SaveData {
  if (save.history.some((h) => h.runId === result.runId)) return save;
  const summary = summarize(result, dateIso);
  const key = bestKey(result.modeId, result.rulesetVersion);
  const prevBest = save.bests[key];
  const better = !prevBest || summary.wins > prevBest.wins || (summary.wins === prevBest.wins && summary.expectedWins > prevBest.expectedWins);
  const totals = save.totals[key] ?? { games: 0, wins: 0 };
  return {
    ...save,
    history: [summary, ...save.history].slice(0, HISTORY_LIMIT),
    bests: better ? { ...save.bests, [key]: { wins: summary.wins, expectedWins: summary.expectedWins, runId: summary.runId, dateIso, seed: summary.seed } } : save.bests,
    totals: { ...save.totals, [key]: { games: totals.games + 1, wins: totals.wins + summary.wins } },
  };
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
