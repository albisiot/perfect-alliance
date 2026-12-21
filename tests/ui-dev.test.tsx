// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/**
 * Interfaccia in modalità sviluppo (?dev): seed personalizzato, tutte le modalità, Catalogo.
 * Una partita giocata toccando lo schermo deve dare le stesse offerte e lo stesso risultato del motore.
 */
import { screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RunResult } from '../src/domain/analytics.ts';
import { canReroll, createRun, rerollOffer, type RunState } from '../src/domain/draft.ts';
import { realData } from './helpers.ts';
import { candidateCards, candidateNames, heading, offerNames, openGame, playButton, playToResults, resetBrowser, rolePanel, skipRoll, type User, WHOLE_GAME_TIMEOUT } from './ui-helpers.tsx';

const data = realData();
const SEED = 'BENCH-1';

beforeEach(resetBrowser);
afterEach(resetBrowser);

async function startWithSeed(user: User, seed: string, modeName = 'Classic Draft') {
  await user.type(screen.getByLabelText('Seed personalizzato (facoltativo)'), seed);
  await user.click(playButton(modeName));
}

/** Partita intera in Classic con il seed indicato, dalla home ai risultati (vedi `playToResults`). */
async function playWholeGame(user: User, seed: string): Promise<{ run: RunState; result: RunResult }> {
  await startWithSeed(user, seed);
  return playToResults(user, data, seed, 'classic');
}

const missionRows = () => [...document.querySelectorAll('.mission-list .mission-row')];
const titleOf = (row: Element) => row.querySelector('.mission-title')!.textContent;
const titles = (missionIds: string[]) => missionIds.map((id) => data.missionsById.get(id)!.title).sort();

describe('interfaccia in modalità sviluppo', () => {
  it('una partita intera giocata toccando lo schermo dà le stesse offerte e lo stesso risultato del motore', async () => {
    const user = openGame();
    const { result } = await playWholeGame(user, SEED);
    const wins = result.missions.filter((m) => m.success).length;
    const record = screen.getByRole('heading', { level: 1 });
    expect(record.querySelector('.is-win')!.textContent).toBe(String(wins));
    expect(record.querySelector('.is-loss')!.textContent).toBe(String(100 - wins));
    expect(screen.getByText(`Seed ${SEED}`, { exact: false })).toBeTruthy();
  }, WHOLE_GAME_TIMEOUT);

  it('nei risultati «Solo fallimenti» mostra le missioni perse, togliendo la spunta tutte e 100', async () => {
    const user = openGame();
    const { result } = await playWholeGame(user, SEED);
    const lost = result.missions.filter((m) => !m.success).map((m) => m.missionId);
    expect(lost.length).toBeGreaterThan(0);
    const onlyFailures = screen.getByRole('checkbox', { name: /Solo fallimenti/ });
    expect(onlyFailures).toHaveProperty('checked', true);
    expect(missionRows().map(titleOf).sort()).toEqual(titles(lost));

    await user.click(onlyFailures);
    expect(missionRows().map(titleOf).sort()).toEqual(titles(result.missions.map((m) => m.missionId)));

    // Ogni missione si apre nel dettaglio.
    await user.click(missionRows()[0]);
    expect(within(screen.getByRole('dialog')).getByText(titleOf(missionRows()[0])!, { exact: false })).toBeTruthy();
  }, WHOLE_GAME_TIMEOUT);

  it('«Rigioca stesso seed» riparte dal primo round con le stesse offerte', async () => {
    const user = openGame();
    await playWholeGame(user, SEED);
    await user.click(screen.getByRole('button', { name: 'Rigioca stesso seed' }));
    await skipRoll(user);
    expect(heading()).toBe('Round 1/5');
    expect(candidateNames()).toEqual(offerNames(createRun({ runId: 'x', seed: SEED, modeId: 'classic' }, data), data));
  }, WHOLE_GAME_TIMEOUT);

  it('«Cambia offerta» chiede conferma, mostra l’offerta alternativa del motore e si può usare una volta sola', async () => {
    const run = createRun({ runId: 'x', seed: SEED, modeId: 'classic' }, data);
    expect(canReroll(run, data)).toBe(true);
    const user = openGame();
    await startWithSeed(user, SEED);
    await skipRoll(user);

    await user.click(screen.getByRole('button', { name: 'Cambia offerta (1 per partita)' }));
    expect(screen.getByText(/Cambiare le condizioni di questo round\?/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'No' }));
    expect(candidateNames()).toEqual(offerNames(run, data));

    await user.click(screen.getByRole('button', { name: 'Cambia offerta (1 per partita)' }));
    await user.click(screen.getByRole('button', { name: 'Sì' }));
    await skipRoll(user);
    expect(candidateNames()).toEqual(offerNames(rerollOffer(run, data), data));
    expect(screen.getByRole('button', { name: 'Cambio offerta già usato' })).toHaveProperty('disabled', true);
  });

  it('in Hero IQ le carte, i ruoli e l’anteprima non mostrano numeri', async () => {
    const user = openGame();
    await startWithSeed(user, SEED, 'Hero IQ');
    await skipRoll(user);
    expect(candidateCards().length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.candidate-grid .overall, .candidate-grid .top-stats, .candidate-grid .power-mastery')).toHaveLength(0);
    await user.click(candidateCards()[0]);
    expect(rolePanel()!.querySelectorAll('.role-chip').length).toBeGreaterThan(0);
    expect(rolePanel()!.querySelectorAll('.role-chip-affinity')).toHaveLength(0);
    expect(screen.getByText(/In Hero IQ l'anteprima numerica resta nascosta/)).toBeTruthy();
  });

  it('nel Catalogo la ricerca filtra gli eroi mentre si scrive', async () => {
    const user = openGame();
    await user.click(screen.getByRole('button', { name: 'Catalogo' }));
    expect(heading()).toBe('Catalogo');
    expect(screen.getByText(`${data.heroes.length} varianti`)).toBeTruthy();

    const search = screen.getByRole('searchbox', { name: 'Cerca eroi' });
    await user.type(search, 'veth');
    // Senza uscire dal campo: il conteggio si aggiorna a ogni lettera.
    expect(document.activeElement).toBe(search);
    const expected = data.heroes.filter((h) => `${h.name} ${h.variantName}`.toLowerCase().includes('veth'));
    expect(expected.length).toBeGreaterThan(0);
    expect(screen.getByText(`${expected.length} varianti`)).toBeTruthy();
    const shown = [...document.querySelectorAll('.candidate-grid .hero-name')].map((n) => n.textContent);
    expect(shown.sort()).toEqual(expected.map((h) => h.name).sort());

    await user.clear(search);
    expect(screen.getByText(`${data.heroes.length} varianti`)).toBeTruthy();
  });
});
