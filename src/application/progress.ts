/**
 * Motivi per tornare a giocare (D-078): serie di giorni nella Daily Challenge, obiettivi da sbloccare e album degli
 * eroi schierati. Tutto resta nel salvataggio locale e niente qui cambia le regole della partita.
 *
 * - Serie: giorni UTC consecutivi in cui si è conclusa almeno una partita della Daily (conta il giorno del seed).
 * - Album: per ogni variante schierata, partite giocate, miglior record e prima partita; nell'interfaccia le varianti
 *   si raggruppano per identità (312 eroi).
 * - Obiettivi: sbloccati una volta per sempre, anche se cambiano le regole. Quelli che dipendono da una partita si
 *   controllano su ogni partita registrata; quelli a traguardo (partite, serie, album) sullo stato complessivo.
 */
import type { RunResult } from '../domain/analytics';
import type { GameData } from '../domain/catalog';
import { dailyMode } from '../domain/modes';
import type { HeroVariant, RosterSlot } from '../domain/types';
import type { RunSummary, SaveData } from './persistence';

// --- Serie della Daily ---------------------------------------------------------

export type DailyStreak = { current: number; best: number; lastDay: string | null };

export const emptyStreak = (): DailyStreak => ({ current: 0, best: 0, lastDay: null });

/** Giorno UTC precedente (AAAA-MM-GG). */
export function previousDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Aggiunge un giorno giocato: il giorno dopo l'ultimo allunga la serie, un salto la fa ripartire da 1. */
export function advanceStreak(s: DailyStreak, day: string): DailyStreak {
  if (s.lastDay !== null && day <= s.lastDay) return s;
  const current = s.lastDay !== null && previousDay(day) === s.lastDay ? s.current + 1 : 1;
  return { current, best: Math.max(s.best, current), lastDay: day };
}

/** Serie ricostruita dai giorni giocati (salvataggi precedenti a D-078). */
export function streakFromDays(days: string[]): DailyStreak {
  return [...days].sort().reduce(advanceStreak, emptyStreak());
}

/**
 * Serie com'è oggi: resta viva se l'ultimo giorno giocato è oggi o ieri (in quel caso giocando oggi si allunga),
 * altrimenti è interrotta e vale 0.
 */
export function streakNow(s: DailyStreak, today: string): { days: number; playedToday: boolean } {
  if (s.lastDay === today) return { days: s.current, playedToday: true };
  if (s.lastDay !== null && s.lastDay === previousDay(today)) return { days: s.current, playedToday: false };
  return { days: 0, playedToday: false };
}

// --- Album degli eroi ----------------------------------------------------------

/** Una variante schierata almeno una volta in una partita conclusa. */
export type AlbumEntry = { runs: number; bestWins: number; firstDateIso: string; firstRunId: string };

export function addToAlbum(album: Record<string, AlbumEntry>, roster: RosterSlot[], wins: number, runId: string, dateIso: string): Record<string, AlbumEntry> {
  const next = { ...album };
  for (const { heroId } of roster) {
    const prev = next[heroId];
    next[heroId] = prev ? { ...prev, runs: prev.runs + 1, bestWins: Math.max(prev.bestWins, wins) } : { runs: 1, bestWins: wins, firstDateIso: dateIso, firstRunId: runId };
  }
  return next;
}

/** Album ricostruito dallo storico (salvataggi precedenti a D-078: solo le ultime partite conservate). */
export function albumFromHistory(history: RunSummary[]): Record<string, AlbumEntry> {
  return [...history].reverse().reduce((album, h) => addToAlbum(album, h.roster, h.wins, h.runId, h.dateIso), {} as Record<string, AlbumEntry>);
}

/** Un eroe dell'album (tutte le sue varianti insieme). */
export type AlbumHero = { hero: HeroVariant; used: boolean; runs: number; bestWins: number; firstRunId: string | null };

/** Pagine dell'album: un posto per identità, nell'ordine del catalogo; si mostra la variante usata più spesso. */
export function albumPages(album: Record<string, AlbumEntry>, data: GameData): AlbumHero[] {
  const pages = new Map<string, AlbumHero & { firstDateIso: string }>();
  for (const hero of data.heroes) {
    let page = pages.get(hero.characterId);
    if (!page) {
      page = { hero, used: false, runs: 0, bestWins: 0, firstRunId: null, firstDateIso: '' };
      pages.set(hero.characterId, page);
    }
    const entry = album[hero.id];
    if (!entry) continue;
    // La prima partita dell'identità è quella della variante schierata per prima.
    if (!page.used || entry.firstDateIso < page.firstDateIso) {
      page.firstRunId = entry.firstRunId;
      page.firstDateIso = entry.firstDateIso;
    }
    if (entry.runs > (album[page.hero.id]?.runs ?? 0)) page.hero = hero;
    page.used = true;
    page.runs += entry.runs;
    page.bestWins = Math.max(page.bestWins, entry.bestWins);
  }
  return [...pages.values()].map(({ firstDateIso: _, ...page }) => page);
}

/** Eroi schierati per la prima volta nella partita indicata. */
export function newInAlbum(album: Record<string, AlbumEntry>, data: GameData, runId: string): HeroVariant[] {
  return albumPages(album, data)
    .filter((p) => p.firstRunId === runId)
    .map((p) => p.hero);
}

// --- Obiettivi -----------------------------------------------------------------

export type AchievementUnlock = { dateIso: string; runId: string | null };

/** Numeri su cui si misurano gli obiettivi a traguardo. */
export type ProgressFacts = { games: number; bestStreak: number; albumCount: number; albumTotal: number };

export type Achievement = {
  id: string;
  name: string;
  description: string;
  /** Condizione su una partita (riepilogo; con il risultato completo quando c'è, cioè appena conclusa). */
  run?: (s: RunSummary, r: RunResult | undefined) => boolean;
  /** Traguardo: valore attuale e obiettivo. */
  goal?: (f: ProgressFacts) => { value: number; target: number };
};

const superbossSweep = (r: RunResult | undefined) => {
  const bosses = r?.missions.filter((m) => m.type === 'superboss') ?? [];
  return bosses.length > 0 && bosses.every((m) => m.success);
};

/** Elenco degli obiettivi, nell'ordine in cui si mostrano. Gli ID non vanno cambiati: sono nei salvataggi. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'games-1', name: 'Prima alleanza', description: 'Concludi la tua prima partita.', goal: (f) => ({ value: f.games, target: 1 }) },
  { id: 'wins-90', name: "Squadra d'élite", description: 'Vinci almeno 90 missioni in una partita.', run: (s) => s.wins >= 90 },
  { id: 'wins-95', name: 'Quasi impeccabili', description: 'Vinci almeno 95 missioni in una partita.', run: (s) => s.wins >= 95 },
  { id: 'wins-99', name: 'A un soffio', description: 'Vinci almeno 99 missioni in una partita.', run: (s) => s.wins >= 99 },
  { id: 'perfect', name: 'Alleanza perfetta', description: 'Chiudi una partita 100-0.', run: (s) => s.wins === 100 },
  { id: 'rating-a', name: 'Pieni voti', description: 'Ottieni il voto A o S.', run: (s) => s.rating === 'A' || s.rating === 'S' },
  { id: 'rating-s', name: 'Squadra leggendaria', description: 'Ottieni il voto S.', run: (s) => s.rating === 'S' },
  { id: 'superboss', name: 'Ammazzagiganti', description: 'Vinci tutti i superboss di una partita.', run: (_, r) => superbossSweep(r) },
  { id: 'captain-mvp', name: "Il capitano dà l'esempio", description: "Il capitano è anche l'MVP della partita.", run: (s) => s.captainId === s.mvpId },
  { id: 'lucky', name: 'Giornata fortunata', description: 'Vinci almeno 5 missioni in più di quelle attese.', run: (s) => s.wins >= s.expectedWins + 5 },
  { id: 'daily', name: 'Sfida del giorno', description: 'Concludi una Daily Challenge.', run: (s) => !!dailyMode(s.modeId) },
  { id: 'streak-3', name: 'Tre giorni di fila', description: 'Gioca la Daily Challenge 3 giorni di fila.', goal: (f) => ({ value: f.bestStreak, target: 3 }) },
  { id: 'streak-7', name: 'Una settimana di fila', description: 'Gioca la Daily Challenge 7 giorni di fila.', goal: (f) => ({ value: f.bestStreak, target: 7 }) },
  { id: 'streak-30', name: 'Un mese di fila', description: 'Gioca la Daily Challenge 30 giorni di fila.', goal: (f) => ({ value: f.bestStreak, target: 30 }) },
  { id: 'games-10', name: 'Veterano', description: 'Concludi 10 partite.', goal: (f) => ({ value: f.games, target: 10 }) },
  { id: 'games-50', name: 'Comandante', description: 'Concludi 50 partite.', goal: (f) => ({ value: f.games, target: 50 }) },
  { id: 'album-25', name: 'Collezionista', description: 'Schiera 25 eroi diversi.', goal: (f) => ({ value: f.albumCount, target: 25 }) },
  { id: 'album-100', name: 'Grande collezionista', description: 'Schiera 100 eroi diversi.', goal: (f) => ({ value: f.albumCount, target: 100 }) },
  { id: 'album-all', name: 'Album completo', description: 'Schiera tutti gli eroi almeno una volta.', goal: (f) => ({ value: f.albumCount, target: f.albumTotal }) },
];

/** Partite concluse in tutto (tutte le modalità e versioni delle regole). */
export const totalGames = (save: SaveData) => Object.values(save.totals).reduce((s, t) => s + t.games, 0);

export function progressFacts(save: SaveData, data: GameData): ProgressFacts {
  const pages = albumPages(save.album, data);
  return { games: totalGames(save), bestStreak: save.streak.best, albumCount: pages.filter((p) => p.used).length, albumTotal: pages.length };
}

function withUnlocks(save: SaveData, add: [string, AchievementUnlock][]): SaveData {
  const fresh = add.filter(([id]) => !save.achievements[id]);
  return fresh.length === 0 ? save : { ...save, achievements: { ...save.achievements, ...Object.fromEntries(fresh) } };
}

/** Obiettivi che dipendono da una partita, attribuiti a quella partita. */
function unlockRunAchievements(save: SaveData, run: { summary: RunSummary; result?: RunResult }): SaveData {
  const unlock: AchievementUnlock = { dateIso: run.summary.dateIso, runId: run.summary.runId };
  return withUnlocks(
    save,
    ACHIEVEMENTS.filter((a) => a.run?.(run.summary, run.result)).map((a) => [a.id, unlock]),
  );
}

/** Traguardi raggiunti dallo stato complessivo; se scattano con una partita, le vengono attribuiti. */
function unlockGoals(save: SaveData, data: GameData, unlock: AchievementUnlock): SaveData {
  const facts = progressFacts(save, data);
  return withUnlocks(
    save,
    ACHIEVEMENTS.filter((a) => {
      const g = a.goal?.(facts);
      return !!g && g.target > 0 && g.value >= g.target;
    }).map((a) => [a.id, unlock]),
  );
}

/**
 * Sblocca gli obiettivi raggiunti: con `run` quelli di quella partita (appena registrata), poi i traguardi.
 * Restituisce lo stesso oggetto se non cambia nulla.
 */
export function unlockAchievements(save: SaveData, data: GameData, dateIso: string, run?: { summary: RunSummary; result?: RunResult }): SaveData {
  const next = run ? unlockRunAchievements(save, run) : save;
  return unlockGoals(next, data, run ? { dateIso: run.summary.dateIso, runId: run.summary.runId } : { dateIso, runId: null });
}

/**
 * All'avvio: sblocca ciò che le partite dello storico e lo stato complessivo hanno già raggiunto. Serve ai
 * salvataggi precedenti a D-078 e agli obiettivi aggiunti in versioni successive. I traguardi raggiunti così non
 * si attribuiscono a una partita: non si sa con quale siano scattati.
 */
export function refreshAchievements(save: SaveData, data: GameData, dateIso: string): SaveData {
  const fromHistory = [...save.history].reverse().reduce((s, summary) => unlockRunAchievements(s, { summary }), save);
  return unlockGoals(fromHistory, data, { dateIso, runId: null });
}

/** Obiettivi sbloccati dalla partita indicata, nell'ordine dell'elenco. */
export function achievementsOfRun(save: SaveData, runId: string): Achievement[] {
  return ACHIEVEMENTS.filter((a) => save.achievements[a.id]?.runId === runId);
}
