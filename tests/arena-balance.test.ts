/** Difficoltà delle missioni dell'arena, misurata con giocatori simulati (D-095, D-106). In un file suo perché gioca molte partite intere. */
import { describe, expect, it } from 'vitest';
import { draftWith } from '../scripts/balance.ts';
import { MISSION_IDS } from '../src/arena/missions.ts';
import { NO_INPUT, type World } from '../src/arena/world.ts';
import { bot, masher, novice, ON_FOOT, play, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

const data = realData();
const team = teamFor(data, ON_FOOT);
const MANY_GAMES = 180_000;
const wins = (list: World[]) => list.filter((w) => w.phase === 'won').length / list.length;

describe('difficoltà delle missioni', () => {
  it.each(MISSION_IDS)('%s: chi gioca bene vince in pochi minuti, chi sta fermo o tiene premuto attacco perde', { timeout: MANY_GAMES }, (id) => {
    const good = team.map((_, start) => play(team, `bravo${start}`, start, bot, 400, id));
    expect(wins(good)).toBeGreaterThanOrEqual(0.8);
    for (const w of good) if (w.phase === 'won') expect(w.time).toBeLessThan(300);
    expect(wins(team.map((_, start) => play(team, `a caso${start}`, start, masher, 400, id)))).toBeLessThanOrEqual(0.2);
    expect(play(team, 'fermo', 0, () => NO_INPUT, 400, id).phase).toBe('lost');
  });

  it('la squadra scelta bene rende molto più di quella scelta male', { timeout: MANY_GAMES }, () => {
    // Tre partite per missione, ogni volta con draft diversi: se ne provano venti.
    const games = (strategy: 'balanced' | 'worst') =>
      MISSION_IDS.flatMap((id, m) =>
        [0, 1, 2].map((k) => {
          const i = (m * 3 + k) % 20;
          return play(teamFor(data, draftWith(strategy, `ARENA-${i}`).picks), `s${i}`, i % 5, novice, 400, id);
        }),
      );
    const [good, bad] = [wins(games('balanced')), wins(games('worst'))];
    expect(good - bad, `${good} contro ${bad}`).toBeGreaterThanOrEqual(0.3);
  });
});
