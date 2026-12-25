// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/** Abilità speciali nelle schermate (D-087): nome sulla carta, assegnazione con scambio, segni nella simulazione, resoconto, Hero IQ. */
import { screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { specialReports } from '../src/application/selectors.ts';
import { getHero } from '../src/domain/catalog.ts';
import { createRun, commitPick, getValidRoles, type RunState } from '../src/domain/draft.ts';
import { MISSION_TYPES } from '../src/domain/types.ts';
import { realData } from './helpers.ts';
import { candidateCards, heading, openGame, pickRoleInPanel, playButton, playToResults, resetBrowser, skipRoll, specialTile, type User, WHOLE_GAME_TIMEOUT } from './ui-helpers.tsx';

const data = realData();
const simulate = () => screen.queryByRole('button', { name: 'Simula 100 missioni' });
const heroButtons = () => [...document.querySelectorAll<HTMLElement>('.special-hero')];
const activeHero = () => document.querySelector('.special-hero[aria-pressed="true"] .special-hero-name')!.textContent;

beforeEach(resetBrowser);
afterEach(resetBrowser);

async function start(user: User, seed: string, modeName: string) {
  await user.type(screen.getByLabelText('Seed personalizzato (facoltativo)'), seed);
  await user.click(playButton(modeName));
  await skipRoll(user);
}

/** Draft con la prima carta e il primo ruolo valido, fino alla conferma. */
async function toConfirmation(user: User, seed: string, modeName: string, modeId: string): Promise<RunState> {
  await start(user, seed, modeName);
  let run = createRun({ runId: 'x', seed, modeId }, data);
  while (run.phase === 'draft') {
    await skipRoll(user);
    const [heroId] = run.currentOffer!.candidates;
    const [role] = getValidRoles(run, heroId, data);
    await user.click(candidateCards()[0]);
    await pickRoleInPanel(user, data, role);
    run = commitPick(run, heroId, role, data);
  }
  expect(heading()).toBe('La tua squadra');
  return run;
}

describe('abilità speciali nelle schermate', () => {
  it('ogni carta del draft mostra il nome dell’abilità e dove è forte', async () => {
    const user = openGame();
    await start(user, 'SPECIAL-1', 'Classic Draft');
    const run = createRun({ runId: 'x', seed: 'SPECIAL-1', modeId: 'classic' }, data);
    candidateCards().forEach((card, i) => {
      const text = card.querySelector('.hero-special')!.textContent;
      expect(text).toContain(getHero(data, run.currentOffer!.candidates[i]).specialName);
      expect(text).toContain('forte in');
    });
  });

  it('si assegna un eroe alla volta, una categoria presa si scambia e solo alla fine si simula', async () => {
    const user = openGame();
    const run = await toConfirmation(user, 'SPECIAL-2', 'Classic Draft', 'classic');
    const names = run.picks.map((p) => getHero(data, p.heroId).name);
    expect(simulate()).toBeNull();
    expect(screen.getByRole('button', { name: 'Assegna le abilità (0/5)' })).toBeTruthy();
    expect(activeHero()).toBe(names[0]);
    expect(document.querySelectorAll('.special-tile .pips')).toHaveLength(MISSION_TYPES.length);

    await user.click(specialTile('combat'));
    expect(activeHero()).toBe(names[1]);
    expect(specialTile('combat').textContent).toContain(names[0]);
    // Il secondo prende la categoria del primo, che resta senza ed è il prossimo da sistemare.
    await user.click(specialTile('combat'));
    expect(activeHero()).toBe(names[0]);
    expect(specialTile('combat').textContent).toContain(names[1]);
    for (const type of ['rescue', 'magic', 'cosmic', 'mental'] as const) await user.click(specialTile(type));
    expect(simulate()).toBeTruthy();

    // A squadra completa si può ancora cambiare: i due eroi si scambiano e nessuno resta senza.
    await user.click(heroButtons()[0]);
    expect(specialTile('rescue').getAttribute('aria-pressed')).toBe('true');
    await user.click(specialTile('combat'));
    expect(specialTile('combat').getAttribute('aria-pressed')).toBe('true');
    expect(specialTile('rescue').textContent).toContain(names[1]);
    expect(simulate()).toBeTruthy();
  }, WHOLE_GAME_TIMEOUT);

  it('i risultati dicono com’è andata ogni abilità', async () => {
    const user = openGame();
    await start(user, 'SPECIAL-3', 'Classic Draft');
    const { result } = await playToResults(user, data, 'SPECIAL-3', 'classic');
    const reports = specialReports(result, data);
    const rows = within(screen.getByRole('heading', { name: 'Abilità speciali' }).closest('section')!).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    rows.forEach((row, i) => {
      expect(row.textContent).toContain(getHero(data, reports[i].heroId).specialName);
      expect(row.textContent).toContain(`${reports[i].wins}/5`);
      expect(row.textContent).toContain(reports[i].saved ? `${reports[i].saved} grazie a lei` : 'nessuna in più');
    });
  }, WHOLE_GAME_TIMEOUT);

  it('in Hero IQ si assegnano senza vedere potenza e situazione', async () => {
    const user = openGame();
    await start(user, 'SPECIAL-4', 'Hero IQ');
    expect(document.querySelector('.hero-special')!.textContent).not.toContain('forte in');
    resetBrowser();
    const again = openGame();
    await toConfirmation(again, 'SPECIAL-4', 'Hero IQ', 'hero-iq');
    expect(document.querySelectorAll('.special-tile')).toHaveLength(MISSION_TYPES.length);
    expect(document.querySelectorAll('.special-tile .pips, .special-outlook')).toHaveLength(0);
  }, WHOLE_GAME_TIMEOUT);
});
