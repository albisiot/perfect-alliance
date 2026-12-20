/** Daily Challenge (D-047): tentativi al giorno, record del giorno, data nel testo da condividere. */
import { describe, expect, it } from 'vitest';
import {
  DAILY_DAYS_LIMIT,
  SAVE_KEY,
  bestKey,
  dailyAttemptNumber,
  dailyAttemptsLeft,
  dailyDay,
  emptySave,
  loadSave,
  memoryStorage,
  recordResult,
  startDailyAttempt,
  writeSave,
  type SaveData,
} from '../src/application/persistence.ts';
import { dayLabel, shareText } from '../src/application/selectors.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { ENGINE_VERSION } from '../src/domain/config.ts';
import { dailyDayOfSeed, dailyMode, dailySeedFor, getMode, utcDay } from '../src/domain/modes.ts';
import { autoDraft, realData } from './helpers.ts';

const data = realData();
const versions = { dataVersion: data.dataVersion, rulesetVersion: data.ruleset.version, engineVersion: ENGINE_VERSION };
const MAX = getMode('daily').dailyAttempts;
const DAY = '2026-12-20';

/** Risultato di una partita automatica della Daily del giorno indicato. */
function dailyResult(day: string, runId: string) {
  const seed = dailySeedFor(`${day}T10:00:00.000Z`);
  const run = autoDraft(data, seed, 'daily');
  return simulateRun({ runId, seed, modeId: 'daily', roster: run.picks, captainId: run.captainId! }, data);
}

/** Inizia e conclude una partita della Daily, come fa il gioco. */
function playDaily(save: SaveData, day: string, runId: string, wins?: number): SaveData {
  const started = startDailyAttempt(save, day, runId, MAX)!;
  const result = dailyResult(day, runId);
  if (wins !== undefined) result.analysis = { ...result.analysis, wins, losses: 100 - wins };
  return recordResult(started, result, `${day}T11:00:00.000Z`);
}

describe('Daily Challenge: seed e giorno (D-047)', () => {
  it('il seed è il giorno UTC e dal seed si ricava il giorno', () => {
    expect(MAX).toBe(5);
    expect(dailySeedFor('2026-12-20T23:59:59.000Z')).toBe('DAILY-2026-12-20');
    expect(utcDay('2026-12-21T00:00:00.000Z')).toBe('2026-12-21');
    expect(dailyDayOfSeed('DAILY-2026-12-20')).toBe(DAY);
    expect(dailyDayOfSeed('BENCH-1')).toBeNull();
    expect(dailyDayOfSeed('DAILY-oggi')).toBeNull();
    expect(dailyMode('daily')?.id).toBe('daily');
    expect(dailyMode('classic')).toBeUndefined();
    expect(dailyMode('sconosciuta')).toBeUndefined();
  });

  it('data in italiano per il testo da condividere', () => {
    expect(dayLabel('2026-12-20')).toBe('20 dicembre 2026');
    expect(dayLabel('2027-01-05')).toBe('5 gennaio 2027');
  });
});

describe('Daily Challenge: tentativi', () => {
  it('si possono iniziare 5 partite al giorno; il giorno dopo si riparte da 5', () => {
    let save = emptySave();
    for (let i = 1; i <= 5; i++) {
      expect(dailyAttemptsLeft(save, DAY, MAX)).toBe(6 - i);
      save = startDailyAttempt(save, DAY, `r${i}`, MAX)!;
      expect(dailyAttemptNumber(save, DAY, `r${i}`)).toBe(i);
    }
    expect(dailyAttemptsLeft(save, DAY, MAX)).toBe(0);
    expect(startDailyAttempt(save, DAY, 'r6', MAX)).toBeNull();
    expect(dailyAttemptsLeft(save, '2026-12-21', MAX)).toBe(5);
    expect(startDailyAttempt(save, '2026-12-21', 'r7', MAX)).not.toBeNull();
  });

  it('una partita abbandonata resta un tentativo usato', () => {
    const save = startDailyAttempt(emptySave(), DAY, 'abbandonata', MAX)!;
    expect(dailyDay(save, DAY)).toEqual({ runIds: ['abbandonata'] });
    expect(dailyAttemptsLeft(save, DAY, MAX)).toBe(4);
  });

  it('senza limite nella modalità i tentativi sono infiniti', () => {
    expect(dailyAttemptsLeft(emptySave(), DAY, undefined)).toBe(Infinity);
  });
});

describe('Daily Challenge: record del giorno e della modalità', () => {
  it('il record del giorno è il migliore dei tentativi; quello della modalità il migliore di sempre', () => {
    let save = playDaily(emptySave(), DAY, 'a', 80);
    save = playDaily(save, DAY, 'b', 93);
    save = playDaily(save, DAY, 'c', 85);
    expect(dailyDay(save, DAY).best).toMatchObject({ wins: 93, losses: 7, runId: 'b' });
    expect(dailyDay(save, DAY).runIds).toEqual(['a', 'b', 'c']);

    save = playDaily(save, '2026-12-21', 'd', 88);
    expect(dailyDay(save, '2026-12-21').best).toMatchObject({ wins: 88, runId: 'd' });
    expect(dailyDay(save, DAY).best?.wins).toBe(93);
    expect(save.bests[bestKey('daily', data.ruleset.version)]).toMatchObject({ wins: 93, runId: 'b' });
  });

  it('il risultato conta per il giorno del seed, anche se la partita finisce dopo mezzanotte', () => {
    const started = startDailyAttempt(emptySave(), DAY, 'notte', MAX)!;
    const save = recordResult(started, dailyResult(DAY, 'notte'), '2026-12-21T00:20:00.000Z');
    expect(dailyDay(save, DAY).best?.runId).toBe('notte');
    expect(save.daily['2026-12-21']).toBeUndefined();
  });

  it('registrare due volte lo stesso risultato non cambia nulla; le altre modalità non toccano la Daily', () => {
    const started = startDailyAttempt(emptySave(), DAY, 'x', MAX)!;
    const result = dailyResult(DAY, 'x');
    const once = recordResult(started, result, `${DAY}T11:00:00.000Z`);
    expect(recordResult(once, result, `${DAY}T12:00:00.000Z`)).toBe(once);

    const run = autoDraft(data, 'CLASSIC-1');
    const classic = simulateRun({ runId: 'classic', seed: 'CLASSIC-1', modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    expect(recordResult(once, classic, `${DAY}T13:00:00.000Z`).daily).toBe(once.daily);
  });

  it('una partita della Daily iniziata prima che i tentativi fossero contati diventa un tentativo quando finisce', () => {
    const save = recordResult(emptySave(), dailyResult(DAY, 'vecchia'), `${DAY}T11:00:00.000Z`);
    expect(dailyDay(save, DAY).runIds).toEqual(['vecchia']);
    expect(dailyDay(save, DAY).best?.runId).toBe('vecchia');
  });
});

describe('Daily Challenge: salvataggio', () => {
  it('tentativi e record del giorno sopravvivono al ricaricamento', () => {
    const storage = memoryStorage();
    const save = playDaily(startDailyAttempt(emptySave(), DAY, 'abbandonata', MAX)!, DAY, 'finita');
    writeSave(storage, save);
    const loaded = loadSave(storage, versions).save;
    expect(loaded.daily).toEqual(save.daily);
    expect(dailyAttemptsLeft(loaded, DAY, MAX)).toBe(3);
  });

  it('un salvataggio di prima della Daily (senza tentativi) si apre senza avvisi', () => {
    const { daily, ...old } = emptySave();
    void daily;
    const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify(old) });
    const { save, notices } = loadSave(storage, versions);
    expect(save.daily).toEqual({});
    expect(notices).toEqual([]);
  });

  it('voci danneggiate vengono scartate e si tengono solo gli ultimi 30 giorni', () => {
    const days: Record<string, unknown> = {
      oggi: { runIds: ['a'] },
      '2026-12-19': { runIds: 'non-un-elenco' },
      '2026-12-18': { runIds: ['b', 7], best: { wins: 'tanti' } },
    };
    for (let i = 1; i <= DAILY_DAYS_LIMIT + 5; i++) days[`2026-10-${String(i).padStart(2, '0')}`] = { runIds: [`r${i}`] };
    const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...emptySave(), daily: days }) });
    const { daily } = loadSave(storage, versions).save;
    expect(daily['oggi']).toBeUndefined();
    expect(daily['2026-12-19']).toBeUndefined();
    expect(daily['2026-12-18']).toEqual({ runIds: ['b'] });
    expect(Object.keys(daily)).toHaveLength(DAILY_DAYS_LIMIT);
    expect(Object.keys(daily).sort()[0]).toBe('2026-10-07');
  });

  it('dopo 30 giorni i più vecchi lasciano il posto ai nuovi', () => {
    let save = emptySave();
    for (let i = 0; i < DAILY_DAYS_LIMIT + 3; i++) {
      const day = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
      save = startDailyAttempt(save, day, `r${i}`, MAX)!;
    }
    const days = Object.keys(save.daily).sort();
    expect(days).toHaveLength(DAILY_DAYS_LIMIT);
    expect(days[0]).toBe('2026-11-04');
  });
});

describe('Daily Challenge: testo da condividere', () => {
  const roleNames = Object.fromEntries(data.taxonomy.roles.map((r) => [r.id, r.name])) as Parameters<typeof shareText>[2];

  it('dice di quale giorno è la sfida, anche senza la riga del seed', () => {
    const text = shareText(dailyResult(DAY, 'share'), data, roleNames, 'Perfect Alliance', { seed: false, expected: false });
    expect(text.split('\n')[0]).toMatch(/^Perfect Alliance · Daily Challenge del 20 dicembre 2026 — \d+-\d+ \(rating [A-Z+]+\)$/);
  });

  it('per le altre modalità resta com’era', () => {
    const run = autoDraft(data, 'CLASSIC-1');
    const classic = simulateRun({ runId: 'c', seed: 'CLASSIC-1', modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    expect(shareText(classic, data, roleNames, 'Perfect Alliance', { seed: false }).split('\n')[0]).toMatch(/^Perfect Alliance — \d+-\d+ /);
  });
});
