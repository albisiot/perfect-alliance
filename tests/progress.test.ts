/** Progressi (D-078): serie della Daily, album degli eroi schierati, obiettivi da sbloccare. */
import { describe, expect, it } from 'vitest';
import { SAVE_KEY, emptySave, loadSave, memoryStorage, recordResult, startDailyAttempt, writeSave, type SaveData } from '../src/application/persistence.ts';
import {
  ACHIEVEMENTS,
  achievementsOfRun,
  advanceStreak,
  albumPages,
  emptyStreak,
  newInAlbum,
  previousDay,
  progressFacts,
  refreshAchievements,
  streakFromDays,
  streakNow,
  unlockAchievements,
} from '../src/application/progress.ts';
import { simulateRun, type RunResult } from '../src/domain/analytics.ts';
import { ENGINE_VERSION } from '../src/domain/config.ts';
import { dailySeedFor } from '../src/domain/modes.ts';
import { autoDraft, realData } from './helpers.ts';

const data = realData();
const versions = { dataVersion: data.dataVersion, rulesetVersion: data.ruleset.version, engineVersion: ENGINE_VERSION };

function classicResult(seed: string, wins?: number): RunResult {
  const run = autoDraft(data, seed);
  const result = simulateRun({ runId: `id-${seed}`, seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
  if (wins !== undefined) result.analysis = { ...result.analysis, wins, losses: 100 - wins };
  return result;
}

/** Inizia e conclude una partita della Daily del giorno, come fa il gioco. */
function playDaily(save: SaveData, day: string, runId: string): SaveData {
  const seed = dailySeedFor(`${day}T10:00:00.000Z`);
  const run = autoDraft(data, seed, 'daily');
  const result = simulateRun({ runId, seed, modeId: 'daily', roster: run.picks, captainId: run.captainId! }, data);
  return recordResult(startDailyAttempt(save, day, runId, 5)!, result, `${day}T11:00:00.000Z`, data);
}

describe('Serie della Daily', () => {
  it('giorni consecutivi allungano la serie, un salto la fa ripartire, il record resta', () => {
    let s = emptyStreak();
    for (const day of ['2026-12-30', '2026-12-31', '2027-01-01']) s = advanceStreak(s, day);
    expect(s).toEqual({ current: 3, best: 3, lastDay: '2027-01-01' });
    expect(advanceStreak(s, '2027-01-01')).toBe(s); // stesso giorno: niente cambia
    expect(advanceStreak(s, '2026-12-31')).toBe(s); // giorno passato: niente cambia
    s = advanceStreak(s, '2027-01-03');
    expect(s).toEqual({ current: 1, best: 3, lastDay: '2027-01-03' });
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
    expect(streakFromDays(['2026-12-21', '2026-12-19', '2026-12-20', '2026-12-15'])).toEqual({ current: 3, best: 3, lastDay: '2026-12-21' });
  });

  it('oggi la serie è viva se l’ultimo giorno è oggi o ieri, altrimenti vale 0', () => {
    const s = { current: 4, best: 6, lastDay: '2026-12-21' };
    expect(streakNow(s, '2026-12-21')).toEqual({ days: 4, playedToday: true });
    expect(streakNow(s, '2026-12-22')).toEqual({ days: 4, playedToday: false });
    expect(streakNow(s, '2026-12-23')).toEqual({ days: 0, playedToday: false });
    expect(streakNow(emptyStreak(), '2026-12-23')).toEqual({ days: 0, playedToday: false });
  });

  it('conta le Daily concluse per giorno del seed, non le partite Classic', () => {
    let save = playDaily(emptySave(), '2026-12-19', 'a');
    save = playDaily(save, '2026-12-20', 'b');
    save = playDaily(save, '2026-12-20', 'c'); // secondo tentativo dello stesso giorno
    save = recordResult(save, classicResult('CLASSICA'), '2026-12-21T09:00:00.000Z', data);
    expect(save.streak).toEqual({ current: 2, best: 2, lastDay: '2026-12-20' });
    save = playDaily(save, '2026-12-21', 'd');
    expect(save.streak.current).toBe(3);
    // Un tentativo iniziato e non concluso non conta.
    const started = startDailyAttempt(save, '2026-12-22', 'e', 5)!;
    expect(started.streak).toBe(save.streak);
  });
});

describe('Album degli eroi', () => {
  it('ogni partita conclusa aggiunge i cinque eroi con partite giocate e miglior record', () => {
    const a = classicResult('ALBUM-A', 80);
    let save = recordResult(emptySave(), a, '2026-12-20T10:00:00.000Z', data);
    expect(Object.keys(save.album).sort()).toEqual(a.roster.map((s) => s.heroId).sort());
    const again = { ...a, runId: 'altra', analysis: { ...a.analysis, wins: 93, losses: 7 } };
    save = recordResult(save, again, '2026-12-21T10:00:00.000Z', data);
    for (const { heroId } of a.roster) expect(save.album[heroId]).toEqual({ runs: 2, bestWins: 93, firstDateIso: '2026-12-20T10:00:00.000Z', firstRunId: a.runId });
    expect(newInAlbum(save.album, data, a.runId).map((h) => h.id).sort()).toEqual(a.roster.map((s) => s.heroId).sort());
    expect(newInAlbum(save.album, data, 'altra')).toEqual([]);
  });

  it('le varianti di uno stesso eroe occupano un solo posto: conta la prima schierata, si mostra la più usata', () => {
    const album = {
      'voltaria-overload': { runs: 3, bestWins: 90, firstDateIso: '2026-12-21T00:00:00.000Z', firstRunId: 'r2' },
      'voltaria-base': { runs: 1, bestWins: 95, firstDateIso: '2026-12-20T00:00:00.000Z', firstRunId: 'r1' },
    };
    const pages = albumPages(album, data);
    expect(pages).toHaveLength(312);
    const voltaria = pages.filter((p) => p.hero.characterId === 'voltaria');
    expect(voltaria).toHaveLength(1);
    expect(voltaria[0]).toMatchObject({ used: true, runs: 4, bestWins: 95, firstRunId: 'r1' });
    expect(voltaria[0].hero.id).toBe('voltaria-overload');
    expect(newInAlbum(album, data, 'r2')).toEqual([]);
    expect(progressFacts({ ...emptySave(), album }, data)).toMatchObject({ albumCount: 1, albumTotal: 312 });
  });
});

describe('Obiettivi', () => {
  it('ID unici e ogni obiettivo ha una condizione', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(!!a.run !== !!a.goal, a.id).toBe(true);
  });

  it('una partita sblocca gli obiettivi raggiunti, una volta sola, con data e partita', () => {
    const result = classicResult('OBIETTIVI', 100);
    const save = recordResult(emptySave(), result, '2026-12-20T10:00:00.000Z', data);
    const ids = achievementsOfRun(save, result.runId).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['games-1', 'wins-90', 'wins-95', 'wins-99', 'perfect']));
    expect(ids).not.toContain('daily');
    expect(save.achievements.perfect).toEqual({ dateIso: '2026-12-20T10:00:00.000Z', runId: result.runId });
    // Una partita successiva non li sblocca di nuovo.
    const next = recordResult(save, classicResult('SECONDA', 100), '2026-12-21T10:00:00.000Z', data);
    expect(next.achievements.perfect).toEqual(save.achievements.perfect);
    expect(achievementsOfRun(next, 'id-SECONDA').map((a) => a.id)).not.toContain('perfect');
  });

  it('Ammazzagiganti richiede tutti i superboss vinti; capitano MVP; Daily', () => {
    const base = classicResult('BOSS');
    const bosses = base.missions.filter((m) => m.type === 'superboss');
    expect(bosses).toHaveLength(5);
    const allWon = { ...base, missions: base.missions.map((m) => (m.type === 'superboss' ? { ...m, success: true } : m)) };
    const oneLost = { ...base, missions: base.missions.map((m) => (m.missionId === bosses[0].missionId ? { ...m, success: false } : m)) };
    const ids = (r: RunResult) => Object.keys(recordResult(emptySave(), r, '2026-12-20T10:00:00.000Z', data).achievements);
    expect(ids(allWon)).toContain('superboss');
    expect(ids(oneLost)).not.toContain('superboss');
    const captainMvp = { ...base, captainId: base.analysis.mvpId };
    expect(ids(captainMvp)).toContain('captain-mvp');
    expect(Object.keys(playDaily(emptySave(), '2026-12-20', 'giornaliera').achievements)).toContain('daily');
  });

  it('i traguardi si misurano su partite, serie e album e mostrano l’avanzamento', () => {
    let save = emptySave();
    for (let i = 0; i < 10; i++) save = recordResult(save, classicResult(`T-${i}`, 70), `2026-12-${10 + i}T10:00:00.000Z`, data);
    const facts = progressFacts(save, data);
    expect(facts.games).toBe(10);
    expect(save.achievements['games-10'].runId).toBe('id-T-9');
    expect(!!save.achievements['album-25']).toBe(facts.albumCount >= 25);
    const goal = ACHIEVEMENTS.find((a) => a.id === 'album-100')!.goal!(facts);
    expect(goal).toEqual({ value: facts.albumCount, target: 100 });
    save = ['2026-12-18', '2026-12-19', '2026-12-20'].reduce((s, d, i) => playDaily(s, d, `serie-${i}`), save);
    expect(save.achievements['streak-3'].runId).toBe('serie-2');
    expect(save.achievements['streak-7']).toBeUndefined();
  });

  it('senza catalogo recordResult registra serie e album ma non controlla gli obiettivi', () => {
    const save = recordResult(emptySave(), classicResult('SENZA'), '2026-12-20T10:00:00.000Z');
    expect(Object.keys(save.album)).toHaveLength(5);
    expect(save.achievements).toEqual({});
    expect(unlockAchievements(save, data, '2026-12-20T10:00:00.000Z').achievements['games-1']).toEqual({ dateIso: '2026-12-20T10:00:00.000Z', runId: null });
  });
});

describe('Salvataggi precedenti a D-078', () => {
  it('serie, album e obiettivi vengono ricostruiti da storico e giorni della Daily, una volta sola', () => {
    let full = emptySave();
    full = recordResult(full, classicResult('VECCHIA-1', 96), '2026-12-18T10:00:00.000Z');
    full = playDaily(full, '2026-12-19', 'v2');
    full = playDaily(full, '2026-12-20', 'v3');
    // Come lo scriveva la versione precedente: senza i campi nuovi.
    const { streak: _s, album: _a, achievements: _x, ...old } = full;
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify(old));
    const loaded = loadSave(storage, versions);
    expect(loaded.notices).toEqual([]);
    expect(loaded.save.streak).toEqual({ current: 2, best: 2, lastDay: '2026-12-20' });
    expect(loaded.save.album).toEqual(full.album);
    const refreshed = refreshAchievements(loaded.save, data, '2026-12-22T08:00:00.000Z');
    expect(refreshed.achievements['wins-95']).toEqual({ dateIso: '2026-12-18T10:00:00.000Z', runId: 'id-VECCHIA-1' });
    expect(refreshed.achievements.daily).toEqual({ dateIso: '2026-12-19T11:00:00.000Z', runId: 'v2' });
    expect(refreshed.achievements['games-1']).toEqual({ dateIso: '2026-12-22T08:00:00.000Z', runId: null });
    expect(refreshAchievements(refreshed, data, '2026-12-23T08:00:00.000Z')).toBe(refreshed);
  });

  it('i campi nuovi si salvano e si rileggono uguali; valori non validi vengono scartati', () => {
    const save = playDaily(recordResult(emptySave(), classicResult('RILETTURA', 99), '2026-12-19T10:00:00.000Z', data), '2026-12-20', 'r2');
    const storage = memoryStorage();
    writeSave(storage, save);
    const loaded = loadSave(storage, versions).save;
    expect(loaded.streak).toEqual(save.streak);
    expect(loaded.album).toEqual(save.album);
    expect(loaded.achievements).toEqual(save.achievements);
    const raw = JSON.parse(storage.getItem(SAVE_KEY)!);
    storage.setItem(SAVE_KEY, JSON.stringify({ ...raw, streak: { current: -1 }, album: { x: { runs: 'tante' } }, achievements: { perfect: 'sì' } }));
    const broken = loadSave(storage, versions).save;
    expect(broken.streak).toEqual({ current: 1, best: 1, lastDay: '2026-12-20' }); // ricostruita dai giorni
    expect(broken.album).toEqual({});
    expect(broken.achievements).toEqual({});
  });
});
