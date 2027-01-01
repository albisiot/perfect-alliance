// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/**
 * La rivincita (D-101): dai risultati si affronta di persona un superboss della partita. Il combattimento è finto (nel
 * browser simulato non c'è la grafica 3D): qui si controlla come ci si arriva, che cosa si legge e che cosa resta salvato.
 */
import { act, cleanup, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SUPERBOSSES } from '../src/arena/foes.ts';
import type { ArenaGame, Hud } from '../src/arena/game.ts';
import { GRAPHICS_STORAGE } from '../src/arena/graphics.ts';
import { fearedOf } from '../src/arena/kits.ts';
import type { MissionId } from '../src/arena/missions.ts';
import { getHero } from '../src/domain/catalog.ts';
import { autoDraft, realData } from './helpers.ts';
import { emptySave } from '../src/application/persistence.ts';
import { initialAppState } from '../src/application/gameReducer.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { Rematches } from '../src/ui/components/Rematches.tsx';
import { GameContext, type GameContextValue } from '../src/ui/context.ts';
import { heading, openGame, playButton, playToResults, reloadGame, resetBrowser, WHOLE_GAME_TIMEOUT, type User } from './ui-helpers.tsx';

type Options = ConstructorParameters<typeof ArenaGame>[0];
const data = realData();
const fights: Options[] = [];
const hud = (options: Options, more: Partial<Hud>): Hud => ({
  phase: 'fight', wave: 2, enemies: 1, time: 83.4, kos: 14, active: 0, heroes: options.team.map(() => ({ hp: 100, max: 100, dead: false })),
  moves: [0, 1, 2, 3].map(() => ({ left: 0, wait: 5, plus: false })), charge: 0, boss: { hp: 340, max: 1000 }, special: null, notice: null, left: null, late: false, locked: null, task: null, fps: 60, cardsDue: false, offer: [], boons: [], ...more,
});

vi.mock('../src/arena/figures.ts', async (original) => ({
  ...(await original<typeof import('../src/arena/figures.ts')>()),
  loadAssets: async () => ({ bodies: {}, rig: null, clips: new Map() }),
}));
vi.mock('../src/arena/game.ts', () => ({
  ArenaGame: class {
    controls = { thumb: { move: { x: 0, z: 0 }, base: null, draw: () => {} }, pressAttack() {}, releaseAttack() {}, pressCast() {}, pressSwap() {}, pressCard() {} };
    constructor(options: Options) {
      fights.push(options);
      options.onHud(hud(options, { boss: null }));
    }
    setPaused() {}
    dispose() {}
  },
}));

beforeEach(() => {
  resetBrowser();
  // Con la Classica il combattimento si apre subito: qui la grafica non c'entra.
  localStorage.setItem(GRAPHICS_STORAGE, 'classic');
  fights.length = 0;
});
afterEach(resetBrowser);

const saved = () => JSON.parse(localStorage.getItem('perfect-alliance/save')!);
const rematches = () => screen.getByRole('region', { name: 'La rivincita' });
const rows = () => within(rematches()).getAllByRole('listitem').map((li) => li.textContent!);

/** Una partita vera fino ai risultati, con i suoi superboss: prima quelli persi. */
async function finished(user: User, seed: string) {
  await user.type(screen.getByLabelText(/^Seed personalizzato/), seed);
  await user.click(playButton('Classic Draft'));
  const { run, result } = await playToResults(user, data, seed, 'classic');
  const bosses = result.missions.filter((m) => m.type === 'superboss').map((m) => ({ ...m, title: data.missionsById.get(m.missionId)!.title }));
  return { run, bosses: [...bosses.filter((m) => !m.success), ...bosses.filter((m) => m.success)] };
}

describe('la rivincita', () => {
  it('dai risultati si affronta un superboss della partita con la propria squadra, e chi vince lo ritrova scritto lì', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    const { run, bosses } = await finished(user, 'DUELLO');
    expect(bosses).toHaveLength(5);
    expect(bosses.map((b) => b.success)).toEqual([false, false, true, true, true]);
    expect(rematches().textContent).toContain('La squadra ha perso contro 2 superboss');
    expect(rows()).toEqual(bosses.map((b) => `${b.title}${b.success ? 'Missione vinta' : 'Missione persa'}Affronta`));
    const results = heading();
    const before = saved();

    // Si sceglie il primo che qualcuno in squadra sa ferire di più: nell'arena è già selezionato, e ci sono solo i superboss di questa partita.
    const strongAgainst = (id: string) => run.picks.filter((s) => fearedOf(data, id as MissionId, s.heroId).length > 0);
    const at = bosses.findIndex((b) => strongAgainst(b.missionId).length > 0);
    const target = bosses[at];
    const strong = strongAgainst(target.missionId);
    await user.click(within(rematches()).getAllByRole('button', { name: /^Affronta / })[at]);
    const starters = await screen.findAllByRole('button', { name: /^Inizia con / }, { timeout: 5000 });
    expect(heading()).toBe('La rivincita');
    expect(starters.map((b) => b.textContent)).toEqual(run.picks.map((s) => `Inizia con ${getHero(data, s.heroId).name}`));
    const options = within(screen.getByRole('group', { name: 'Chi affronti?' })).getAllByRole<HTMLInputElement>('radio');
    expect(options.map((o) => o.checked)).toEqual(bosses.map((_, i) => i === at));
    expect(options.map((o) => o.closest('label')!.querySelector('b')!.textContent)).toEqual(bosses.map((b) => b.title));
    const info = document.getElementById(options[at].getAttribute('aria-describedby')!)!.textContent!;
    expect(info).toContain(SUPERBOSSES[target.missionId as keyof typeof SUPERBOSSES].special!.name);
    expect(info).toContain('Punto debole');
    expect(document.querySelectorAll('.arena-edge')).toHaveLength(strong.length);
    for (const s of strong) expect(info).toContain(getHero(data, s.heroId).name);

    await user.click(starters[0]);
    expect(fights).toHaveLength(1);
    expect(fights[0]).toMatchObject({ mission: target.missionId, start: 0 });
    expect(fights[0].team.map((m) => [m.kit.heroId, m.edge])).toEqual(run.picks.map((s) => [s.heroId, strong.includes(s)]));

    // Mentre il superboss fa il suo attacco si legge come schivarlo.
    act(() => fights[0].onHud(hud(fights[0], { special: { name: 'Croce di fuoco', tip: 'Resta negli spazi' } })));
    expect(screen.getByRole('status').textContent).toBe(`${target.title}Croce di fuoco Resta negli spazi`);

    act(() => fights[0].onHud(hud(fights[0], { phase: 'won', boss: { hp: 0, max: 1000 } })));
    const panel = await screen.findByRole('dialog', { name: 'Rivincita!' }, { timeout: 4000 });
    expect(panel.textContent).toContain('14 nemici sconfitti in 1:23');
    await user.click(within(panel).getByRole('button', { name: 'Torna ai risultati' }));

    expect(heading()).toBe(results);
    expect(rows().filter((r) => r.includes('Rivincita'))).toEqual([`${target.title}✓ Rivincita in 1:23Affronta`]);
    // Cambia solo quella riga: storico, record, Daily, album e obiettivi restano identici.
    const { duels, ...rest } = saved();
    expect(duels).toMatchObject([{ missionId: target.missionId, seconds: 83.4 }]);
    const { duels: none, ...untouched } = before;
    expect(none).toEqual([]);
    expect(rest).toEqual(untouched);

    // Ricaricando la pagina la rivincita c'è ancora.
    const again = reloadGame();
    await again.click(screen.getByRole('button', { name: 'Rivedi i risultati' }));
    expect(rows().filter((r) => r.includes('Rivincita in 1:23'))).toHaveLength(1);
  });

  it('chi perde può riprovare, e nei risultati non cambia niente', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    const { bosses } = await finished(user, 'DUELLO');
    const before = rows();
    await user.click(within(rematches()).getAllByRole('button', { name: /^Affronta / })[0]);
    await user.click((await screen.findAllByRole('button', { name: /^Inizia con / }, { timeout: 5000 }))[0]);
    act(() => fights[0].onHud(hud(fights[0], { phase: 'lost' })));
    const panel = await screen.findByRole('dialog', { name: 'Squadra a terra' }, { timeout: 4000 });
    expect(panel.textContent).toContain('ancora 34% di vita');
    expect(panel.textContent).toContain(bosses[0].title.slice(1));
    await user.click(within(panel).getByRole('button', { name: 'Ricomincia' }));
    expect(fights).toHaveLength(2);
    act(() => fights[1].onHud(hud(fights[1], { phase: 'lost' })));
    await user.click(within(await screen.findByRole('dialog', { name: 'Squadra a terra' }, { timeout: 4000 })).getByRole('button', { name: 'Cambia superboss o eroe' }));
    expect(heading()).toBe('La rivincita');
    await user.click(screen.getByRole('button', { name: 'Torna ai risultati' }));
    expect(rows()).toEqual(before);
    expect(saved().duels).toEqual([]);
    // Dal pulsante in fondo si va invece alle missioni libere dell'arena.
    await user.click(screen.getByRole('button', { name: "Porta la squadra nell'arena" }));
    expect(await screen.findByRole('group', { name: 'Missione' }, { timeout: 5000 })).toBeTruthy();
  });

  it('la frase cambia se i superboss persi sono nessuno, uno o di più', () => {
    const run = autoDraft(data, 'FRASE');
    const base = simulateRun({ runId: 'frase', seed: 'FRASE', modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    const text = (lost: number) => {
      let left = lost;
      const result = { ...base, missions: base.missions.map((m) => (m.type === 'superboss' ? { ...m, success: left-- <= 0 } : m)) };
      const value = { data, state: { ...initialAppState, screen: 'results', result }, save: emptySave(), dispatch: () => {} } as unknown as GameContextValue;
      cleanup();
      render(<GameContext.Provider value={value}><Rematches /></GameContext.Provider>);
      return rematches().querySelector('p')!.textContent;
    };
    expect(text(0)).toBe('La squadra li ha battuti tutti. Vuoi provarci di persona?');
    expect(text(1)).toBe("La squadra ha perso contro un superboss: scendi nell'arena e battilo di persona, con i tuoi eroi.");
    expect(text(2)).toBe("La squadra ha perso contro 2 superboss: scendi nell'arena e battili di persona, con i tuoi eroi.");
  });
});
