// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/** La missione sul campo (D-104) usata come farebbe una persona: dal draft all'arena, poi alle 100 missioni. Il combattimento è finto. */
import { act, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fieldMissionFor, twistFor, TWISTS, type TwistId } from '../src/application/field.ts';
import { emptySave } from '../src/application/persistence.ts';
import type { ArenaGame, Hud } from '../src/arena/game.ts';
import { GRAPHICS_STORAGE } from '../src/arena/graphics.ts';
import { MISSIONS, type MissionId } from '../src/arena/missions.ts';
import { crewOf, SPECIALISTS } from '../src/arena/troops.ts';
import { lockedSlot } from '../src/arena/world.ts';
import { getHero } from '../src/domain/catalog.ts';
import { commitPick, createRun, getValidRoles } from '../src/domain/draft.ts';
import { MISSION_TYPES } from '../src/domain/types.ts';
import { realData } from './helpers.ts';
import { candidateCards, heading, openGame, pickRoleInPanel, playButton, playToResults, reloadGame, resetBrowser, skipRoll, specialTile, WHOLE_GAME_TIMEOUT, type User } from './ui-helpers.tsx';

type Options = ConstructorParameters<typeof ArenaGame>[0];
const data = realData();
const fights: Options[] = [];
const broken = vi.hoisted(() => ({ webgl: false }));

vi.mock('../src/arena/figures.ts', async (original) => ({
  ...(await original<typeof import('../src/arena/figures.ts')>()),
  loadAssets: async () => ({ bodies: {}, rig: null, clips: new Map() }),
}));
vi.mock('../src/arena/game.ts', () => ({
  ArenaGame: class {
    controls = { thumb: { move: { x: 0, z: 0 }, base: null, draw: () => {} }, releaseAttack() {} };
    constructor(options: Options) {
      if (broken.webgl) throw new Error('niente WebGL');
      fights.push(options);
      options.onHud(hud(options, {}));
    }
    setPaused() {}
    dispose() {}
  },
}));
const hud = (options: Options, more: Partial<Hud>): Hud => ({
  phase: 'fight', wave: 1, enemies: 3, time: 83.4, kos: 14, active: 0, heroes: options.team.map(() => ({ hp: 100, max: 100, dead: false })),
  moves: [0, 1, 2, 3].map(() => ({ left: 0, wait: 5, plus: false })), charge: 0, boss: null, special: null, notice: null, left: null, late: false, locked: null, task: null, fps: 60, cardsDue: false, offer: [], boons: [], ...more,
});

beforeEach(() => {
  resetBrowser();
  // Con la Classica il combattimento si apre subito: qui la grafica non c'entra.
  localStorage.setItem(GRAPHICS_STORAGE, 'classic');
  fights.length = 0;
  broken.webgl = false;
});
afterEach(resetBrowser);

const saved = () => JSON.parse(localStorage.getItem('perfect-alliance/save')!);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const report = () => screen.getByRole('region', { name: 'La tua missione' });
const end = async (phase: 'won' | 'lost', title: string | RegExp) => {
  act(() => fights.at(-1)!.onHud(hud(fights.at(-1)!, { phase })));
  return within(await screen.findByRole('dialog', { name: title }, { timeout: 4000 }));
};

/** Dalla home alla squadra pronta, con le abilità assegnate. */
async function ready(user: User, seed: string) {
  await user.type(screen.getByLabelText(/^Seed personalizzato/), seed);
  await user.click(playButton('Classic Draft'));
  let run = createRun({ runId: 'x', seed, modeId: 'classic' }, data);
  for (let round = 1; round <= 5; round++) {
    await skipRoll(user);
    const { candidates } = run.currentOffer!;
    const index = candidates.findIndex((id) => getValidRoles(run, id, data).length > 0);
    const role = getValidRoles(run, candidates[index], data)[0];
    await user.click(candidateCards()[index]);
    await pickRoleInPanel(user, data, role);
    run = commitPick(run, candidates[index], role, data);
  }
  expect(screen.queryByRole('button', { name: 'Vai in missione' })).toBeNull();
  for (let i = 0; i < 5; i++) await user.click(specialTile(MISSION_TYPES[i]));
  return run;
}
async function toMission(user: User) {
  await user.click(button('Vai in missione'));
  return screen.findAllByRole('button', { name: /^Inizia con / }, { timeout: 5000 });
}
async function toResults(user: User) {
  await user.click(button('Salta animazione'));
  await user.click(button('Vedi risultati'));
}
/** Un seed in cui, alla prima partita, escono la missione e l'imprevisto voluti. */
const seedFor = (want: (id: string) => boolean, twist: TwistId = 'swarm') => {
  for (let i = 0; i < 5000; i++) {
    const run = { runId: 'x', seed: `CAMPO-${i}`, modeId: 'classic' };
    if (twistFor(run, emptySave()) === twist && want(fieldMissionFor(run, emptySave(), data))) return run.seed;
  }
  throw new Error('nessun seed');
};

describe('la missione dopo il draft', () => {
  it('a squadra pronta si va in missione, si vince, si passa alle 100 missioni e nei risultati ci sono entrambe', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const seed = seedFor((id) => id.startsWith('superboss'));
    const missionId = fieldMissionFor({ runId: 'x', seed, modeId: 'classic' }, emptySave(), data) as MissionId;
    const user = openGame();
    const run = await ready(user, seed);
    const starters = await toMission(user);
    expect(heading()).toBe('La tua missione');
    expect(starters.map((b) => b.textContent)).toEqual(run.picks.map((s) => `Inizia con ${getHero(data, s.heroId).name}`));
    // Una sola, senza niente da scegliere: titolo, come si schiva il suo attacco e punto debole.
    const { title, foe } = MISSIONS[missionId];
    const brief = screen.getByRole('region', { name: title });
    expect(brief.textContent).toContain(foe.special!.name);
    expect(brief.textContent).toContain('Punto debole');
    // Chi combatte in modo particolare e l'imprevisto si sanno prima di scegliere con chi iniziare.
    for (const t of crewOf(missionId, seed)) expect(brief.textContent).toContain(`${SPECIALISTS[t].name}. ${SPECIALISTS[t].tip}.`);
    expect(brief.textContent).toContain(`Imprevisto, sciame: ${TWISTS.swarm.help}`);
    expect(screen.queryAllByRole('radio')).toEqual([]);

    await user.click(starters[1]);
    expect(fights[0]).toMatchObject({ mission: missionId, twist: 'swarm', seed, start: 1 });
    expect(fights[0].team.map((m) => m.kit.heroId)).toEqual(run.picks.map((s) => s.heroId));
    const panel = await end('won', 'Superboss battuto!');
    await user.click(panel.getByRole('button', { name: 'Passa alle 100 missioni' }));
    await toResults(user);
    expect(within(report()).getByText(title)).toBeTruthy();
    expect(report().textContent).toContain('Imprevisto: sciame✓ Riuscita in 1:23');
    expect(saved().fieldMissions).toMatchObject([{ missionId, twist: 'swarm', won: true, seconds: 83.4 }]);
    // Sta a parte: la rivincita e la storia della partita non ne sanno niente.
    expect(saved().duels).toEqual([]);
    expect(saved().history).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'La rivincita' }).textContent).not.toContain(title);

    const again = reloadGame();
    await again.click(button('Rivedi i risultati'));
    expect(report().textContent).toContain('✓ Riuscita in 1:23');
  });

  it('chi perde può riprovare subito, andare avanti lo stesso e riprovare dai risultati', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    await ready(user, seedFor((id) => id === 'deliver'));
    await user.click((await toMission(user))[0]);
    let panel = await end('lost', 'Squadra a terra');
    await user.click(panel.getByRole('button', { name: 'Ricomincia' }));
    expect(fights).toHaveLength(2);
    panel = await end('lost', 'Squadra a terra');
    await user.click(panel.getByRole('button', { name: 'Passa alle 100 missioni' }));
    await toResults(user);
    expect(report().textContent).toContain(`${MISSIONS.deliver.title}Imprevisto: sciameNon riuscita`);
    const results = heading();

    await user.click(button('Riprova la missione'));
    await user.click((await screen.findAllByRole('button', { name: /^Inizia con / }, { timeout: 5000 }))[0]);
    panel = await end('won', MISSIONS.deliver.won);
    await user.click(panel.getByRole('button', { name: 'Torna ai risultati' }));
    expect(heading()).toBe(results);
    expect(report().textContent).toContain('✓ Riuscita in 1:23');
    expect(saved().history).toHaveLength(1);
  });

  it('«Fuori uno»: chi non può scendere in campo si vede, e non si può scegliere né chiamare', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    const seed = seedFor((id) => id === 'boss', 'locked');
    const run = await ready(user, seed);
    const starters = await toMission(user);
    const slot = lockedSlot(seed, 5);
    const out = getHero(data, run.picks[slot].heroId).name;
    expect(starters).toHaveLength(4);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Non può scendere in campo' }).disabled).toBe(true);
    expect(screen.getByRole('region', { name: MISSIONS.boss.title }).textContent).toContain(`Imprevisto, fuori uno: ${out} non può scendere in campo`);
    await user.click(starters[0]);
    act(() => fights[0].onHud(hud(fights[0], { locked: slot, heroes: run.picks.map((_, i) => ({ hp: i === slot ? 0 : 100, max: 100, dead: i === slot })) })));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: `${out}, non può scendere in campo` }).disabled).toBe(true);
  });

  it('in campo si leggono il tempo che resta e come si battono i nemici appena incontrati', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    await ready(user, seedFor((id) => id === 'boss', 'hurry'));
    await user.click((await toMission(user))[0]);
    const status = () => screen.getByRole('status').textContent;
    act(() => fights[0].onHud(hud(fights[0], { phase: 'pause', wave: 0, left: 200 })));
    expect(status()).toContain(`${TWISTS.hurry.name} ${TWISTS.hurry.help}`);
    act(() => fights[0].onHud(hud(fights[0], { wave: 0, left: 141.2, notice: SPECIALISTS.guard })));
    expect(status()).toBe(`Ondata 1/4 · 3 nemici⧗ 2:22Scudieri ${SPECIALISTS.guard.tip}`);
    expect((await (async () => { act(() => fights[0].onHud(hud(fights[0], { phase: 'lost', left: 0, late: true }))); return screen.findByRole('dialog', { name: 'Tempo scaduto' }, { timeout: 4000 }); })())).toBeTruthy();
  });

  it('si può saltare; nei risultati aspetta ancora, senza dire quale sarà', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    const seed = seedFor((id) => id === 'protect');
    await user.type(screen.getByLabelText(/^Seed personalizzato/), seed);
    await user.click(playButton('Classic Draft'));
    await playToResults(user, data, seed, 'classic');
    expect(report().textContent).toBe('La tua missioneUna missione a sorpresaNon ancora giocataGioca la missione');
    expect(saved().fieldMissions).toEqual([]);
    await user.click(button('Gioca la missione'));
    expect(await screen.findByRole('region', { name: MISSIONS.protect.title }, { timeout: 5000 })).toBeTruthy();
  });

  it('uscendo a metà la partita aspetta, e senza grafica 3D si va avanti lo stesso', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = openGame();
    await ready(user, seedFor((id) => id === 'boss'));
    await toMission(user);
    await user.click(button('Torna alla home'));
    await user.click(button(/^Riprendi/));
    expect(heading()).toBe('La tua squadra');
    broken.webgl = true;
    await user.click((await toMission(user))[0]);
    expect((await screen.findByRole('alert')).textContent).toContain('grafica 3D');
    await user.click(button('Passa alle 100 missioni'));
    await toResults(user);
    expect(saved().history).toHaveLength(1);
    vi.restoreAllMocks();
  });
});
