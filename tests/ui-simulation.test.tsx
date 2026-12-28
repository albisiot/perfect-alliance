// @vitest-environment happy-dom
/** La simulazione raccontata (D-100), usata come farebbe una persona: tocchi, tasti, «Salta», animazioni ridotte. */
import { act, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptySave, SAVE_KEY } from '../src/application/persistence.ts';
import { runStory } from '../src/application/story.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { getHero } from '../src/domain/catalog.ts';
import { beatsFor, duration } from '../src/ui/playback.ts';
import { assignSpecials, autoDraft, realData } from './helpers.ts';
import { heading, openGame, resetBrowser, shownRecord, winsOf } from './ui-helpers.tsx';

const data = realData();
const run = assignSpecials(autoDraft(data, 'RACCONTO'));
const result = simulateRun({ runId: run.runId, seed: run.seed, modeId: run.modeId, roster: run.picks, captainId: run.captainId! }, data);
const { stops } = runStory(result, data);
const titleOf = (i: number) => data.missionsById.get(result.missions[i].missionId)!.title;
const scene = () => document.querySelector<HTMLElement>('.scene')!;
const counter = () => document.querySelector('.sim-counter')!.textContent;

beforeEach(resetBrowser);
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetBrowser();
});

/** Dalla home alla simulazione, con la squadra già pronta nel salvataggio. */
async function startSimulation(reducedMotion: 'on' | 'off') {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...emptySave(), currentRun: run, prefs: { reducedMotion, language: 'it' } }));
  const user = openGame();
  await user.click(screen.getByRole('button', { name: 'Riprendi partita' }));
  await user.click(screen.getByRole('button', { name: 'Simula 100 missioni' }));
  return user;
}

function expectEnd() {
  expect(heading()).toBe('Simulazione completata');
  expect(counter()).toContain(`${winsOf(result)} – ${100 - winsOf(result)}`);
  expect(within(scene()).getByText(getHero(data, result.analysis.mvpId).name)).toBeTruthy();
  expect(document.querySelectorAll('.scene-recap li')).toHaveLength(stops.filter((s) => s.kind !== 'boss').length);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Vedi risultati' }));
}

describe('simulazione raccontata', () => {
  it('a tocchi: ogni pausa mostra prima la missione, poi l’esito, e i superboss uno alla volta', async () => {
    const user = await startSimulation('off');
    const main = document.querySelector<HTMLElement>('#main')!;
    for (const stop of stops) {
      await user.click(main);
      expect(scene().textContent).toContain(titleOf(stop.index));
      expect(scene().className).toContain('is-tense');
      expect(document.querySelector('[aria-live]')!.textContent).toBe('');
      await user.click(main);
      expect(scene().className).toContain(result.missions[stop.index].success ? 'is-win' : 'is-loss');
      if (stop.decider) expect(scene().textContent).toContain(stop.decider.name);
      expect(document.querySelector('[aria-live]')!.textContent).toContain(titleOf(stop.index));
    }
    await user.click(main);
    expectEnd();
    await user.click(screen.getByRole('button', { name: 'Vedi risultati' }));
    expect(shownRecord()).toBe(`${winsOf(result)}-${100 - winsOf(result)}`);
  });

  it('da sola arriva in fondo nel tempo previsto, e aspetta se la pagina resta in secondo piano', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    await startSimulation('off');
    const pass = (ms: number) =>
      act(() => {
        for (let t = 0; t < ms; t += 40) {
          now += 40;
          vi.advanceTimersByTime(40);
        }
      });
    const total = duration(beatsFor(stops, result.missions));
    await pass(total / 2);
    // Un minuto in cui il browser non ha fatto girare la pagina: il racconto riprende da dov'era.
    now += 60_000;
    await pass(total / 2 - 1000);
    expect(heading()).toBe('Simulazione in corso');
    await pass(1500);
    expectEnd();
  });

  it('«Salta animazione» va subito alla fine', async () => {
    const user = await startSimulation('off');
    await user.click(screen.getByRole('button', { name: 'Salta animazione' }));
    expectEnd();
  });

  it('con le animazioni ridotte niente si muove da solo: si va avanti con il pulsante, da un esito all’altro', async () => {
    const user = await startSimulation('on');
    for (const [i, stop] of stops.entries()) {
      expect(scene().textContent).toContain(titleOf(stop.index));
      expect(scene().className).toContain(result.missions[stop.index].success ? 'is-win' : 'is-loss');
      if (i === 0) {
        const before = counter();
        await new Promise((r) => setTimeout(r, 200));
        expect(counter()).toBe(before);
      }
      await user.click(screen.getByRole('button', { name: 'Avanti' }));
    }
    expectEnd();
  });
});
