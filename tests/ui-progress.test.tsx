// @vitest-environment happy-dom
/**
 * Progressi nella versione dei giocatori (D-078): obiettivi e album nei risultati, schermata «Progressi» dalla
 * home, serie della Daily nella scheda della home. Data fissata (20 dicembre 2026, ore 10 UTC), tocchi veri.
 */
import { screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY, emptySave } from '../src/application/persistence.ts';
import { ACHIEVEMENTS } from '../src/application/progress.ts';
import { getHero } from '../src/domain/catalog.ts';
import { realData } from './helpers.ts';
import { heading, openGame, playToResults, reloadGame, resetBrowser, WHOLE_GAME_TIMEOUT } from './ui-helpers.tsx';

const data = realData();
const SEED = 'DAILY-2026-12-20';

beforeEach(() => {
  resetBrowser();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-20T10:00:00.000Z'));
});
afterEach(() => {
  resetBrowser();
  vi.useRealTimers();
});

const dailyCard = () => screen.getByRole('region', { name: 'Daily Challenge' });
const cardText = () => dailyCard().textContent!.replace(/\s+/g, ' ');

describe('Progressi nella versione dei giocatori', () => {
  it('una Daily conclusa sblocca obiettivi, riempie l’album e avvia la serie', async () => {
    const user = openGame();
    expect(screen.queryByText(/^Serie:/)).toBeNull();
    await user.click(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (1/5)' }));
    const { result } = await playToResults(user, data, SEED, 'daily');

    // Nei risultati: obiettivi sbloccati da questa partita ed eroi nuovi nell'album.
    const box = screen.getByRole('region', { name: 'Progressi' });
    const unlocked = within(box).getAllByRole('listitem').map((li) => li.textContent!);
    expect(unlocked.some((t) => t.includes('Prima alleanza'))).toBe(true);
    expect(unlocked.some((t) => t.includes('Sfida del giorno'))).toBe(true);
    const names = result.roster.map((s) => getHero(data, s.heroId).name);
    expect(box.textContent).toContain(`Nuovi nell’album (+5): ${names.join(', ')} · album 5/337`);

    // Schermata «Progressi»: riepilogo, obiettivi, album; si torna ai risultati.
    await user.click(within(box).getByRole('button', { name: 'Vedi i progressi' }));
    expect(heading()).toBe('Progressi');
    const summary = document.querySelector('.progress-summary')!.textContent!;
    const count = Object.keys(JSON.parse(localStorage.getItem(SAVE_KEY)!).achievements).length;
    expect(summary).toContain(`Obiettivi${count}/${ACHIEVEMENTS.length}`);
    expect(summary).toContain('Album5/337');
    expect(summary).toContain('Serie della Daily1 giorno');
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(ACHIEVEMENTS.length);
    expect(items.find((li) => li.textContent!.includes('Prima alleanza'))!.textContent).toContain('Sbloccato il 20/12/2026');
    expect(screen.getByRole('progressbar', { name: 'Collezionista: 5 su 25' })).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Album' }));
    const heroes = screen.getAllByRole('button').filter((b) => b.classList.contains('album-btn'));
    expect(heroes.map((b) => b.querySelector('.album-name')!.textContent).sort()).toEqual([...names].sort());
    expect(document.querySelectorAll('.album-slot.is-empty')).toHaveLength(332);
    await user.click(screen.getByRole('checkbox', { name: /Solo schierati/ }));
    expect(document.querySelectorAll('.album-slot')).toHaveLength(5);
    await user.click(heroes[0]);
    expect(screen.getByRole('dialog')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Chiudi' }));

    await user.click(screen.getByRole('button', { name: 'Risultati' }));
    expect(document.querySelector('.results')).toBeTruthy();

    // In home: la serie nella scheda della Daily e il pulsante «Progressi» nella barra.
    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(cardText()).toContain('Serie: 1 giorno di fila');
    expect(cardText()).not.toContain('gioca oggi');
    await user.click(screen.getByRole('button', { name: 'Progressi' }));
    expect(heading()).toBe('Progressi');
    expect(screen.queryByRole('button', { name: 'Risultati' })).toBeTruthy();

    // Il giorno dopo la serie è ancora viva e invita a giocare; due giorni dopo è interrotta.
    vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));
    reloadGame();
    expect(cardText()).toContain('Serie: 1 giorno di fila · gioca oggi per allungarla');
    vi.setSystemTime(new Date('2026-12-22T10:00:00.000Z'));
    reloadGame();
    expect(screen.queryByText(/^Serie:/)).toBeNull();
  }, WHOLE_GAME_TIMEOUT);

  it('un salvataggio precedente agli obiettivi li ottiene all’apertura, senza attribuirli a una partita', async () => {
    const history = [{ runId: 'vecchia', dateIso: '2026-12-18T10:00:00.000Z', seed: 'X', modeId: 'classic', wins: 96, losses: 4, expectedWins: 90.5, rating: 'A', roster: [], captainId: 'a', mvpId: 'b', dataVersion: '0', rulesetVersion: '0', engineVersion: '0' }];
    const { streak: _s, album: _a, achievements: _x, ...old } = { ...emptySave(), history, totals: { 'classic@0': { games: 1, wins: 96 } } };
    localStorage.setItem(SAVE_KEY, JSON.stringify(old));
    const user = openGame();
    await user.click(screen.getByRole('button', { name: 'Progressi' }));
    const items = screen.getAllByRole('listitem');
    const text = (name: string) => items.find((li) => li.querySelector('.achievement-name')!.textContent === name)!.textContent!;
    expect(text('Quasi impeccabili')).toContain('Sbloccato il 18/12/2026');
    expect(text('Pieni voti')).toContain('Sbloccato il 18/12/2026');
    expect(text('Prima alleanza')).toContain('Sbloccato il 20/12/2026');
    expect(text('A un soffio')).not.toContain('Sbloccato');
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY)!);
    expect(saved.achievements['games-1']).toEqual({ dateIso: '2026-12-20T10:00:00.000Z', runId: null });
  });
});
