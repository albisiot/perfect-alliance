// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/**
 * Arena 3D (D-091, D-092, D-094): ingresso dalla home e dai risultati in modalità sviluppo, scelta della missione e dell'eroe, comandi. La grafica 3D
 * non c'è nel browser simulato: i modelli sono finti e la scena si prova a mano. Che i giocatori non la vedano è in ui-player.
 */
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Controls } from '../src/arena/controls.ts';
import { DEMO_TEAM } from '../src/arena/kits.ts';
import { MISSIONS, MISSION_IDS } from '../src/arena/missions.ts';
import { getHero } from '../src/domain/catalog.ts';
import { realData } from './helpers.ts';
import { heading, openGame, playButton, playToResults, resetBrowser, WHOLE_GAME_TIMEOUT } from './ui-helpers.tsx';

const data = realData();
const starters = () => screen.getAllByRole('button', { name: /^Inizia con / }).map((b) => b.textContent!.replace('Inizia con ', ''));

vi.mock('../src/arena/figures.ts', async (original) => ({
  ...(await original<typeof import('../src/arena/figures.ts')>()),
  loadAssets: async () => ({ bodies: {}, rig: null, clips: new Map() }),
}));

beforeEach(resetBrowser);
afterEach(resetBrowser);

describe('arena 3D', () => {
  it('dalla home, senza partite finite, c’è la squadra di prova con le sue mosse e si torna indietro', async () => {
    const user = openGame();
    await user.click(screen.getByRole('button', { name: "Entra nell'arena" }));
    await screen.findByRole('button', { name: 'Inizia con Golem di Fonte' }, { timeout: 5000 });
    expect(heading()).toBe('Arena');
    expect(starters()).toEqual(DEMO_TEAM.map((s) => getHero(data, s.heroId).name));
    expect(screen.queryByRole('button', { name: 'Torna ai risultati' })).toBeNull();
    for (const text of ['Voltaria', 'Golem di Fonte', 'Lama Neon', 'Fulmine', 'Cresta di roccia', 'Mantello ottico']) expect(screen.getByText(text)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Torna alla home' }));
    expect(screen.getByRole('button', { name: "Entra nell'arena" })).toBeTruthy();
  });

  it('dai risultati si porta la squadra del draft, ognuno nel suo ruolo, e poi si torna ai risultati', { timeout: WHOLE_GAME_TIMEOUT }, async () => {
    const user = openGame();
    await user.type(screen.getByLabelText(/^Seed personalizzato/), 'ARENA');
    await user.click(playButton('Classic Draft'));
    const { run } = await playToResults(user, data, 'ARENA', 'classic');
    const results = heading();
    await user.click(screen.getByRole('button', { name: "Porta la squadra nell'arena" }));
    await screen.findAllByRole('button', { name: /^Inizia con / }, { timeout: 5000 });
    expect(starters()).toEqual(run.picks.map((s) => getHero(data, s.heroId).name));
    for (const s of run.picks) expect(screen.getByText(getHero(data, s.heroId).specialName)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Torna ai risultati' }));
    expect(heading()).toBe(results);
  });

  it('si sceglie una missione fra otto, e chi legge lo schermo a voce ne sente titolo e spiegazione', async () => {
    const user = openGame();
    await user.click(screen.getByRole('button', { name: "Entra nell'arena" }));
    await screen.findByRole('button', { name: 'Inizia con Voltaria' }, { timeout: 5000 });
    expect(screen.getByRole('group', { name: 'Missione' })).toBeTruthy();
    const options = screen.getAllByRole<HTMLInputElement>('radio');
    const chosen = () => options.flatMap((o, i) => (o.checked ? [MISSION_IDS[i]] : []));
    expect(options).toHaveLength(8);
    expect(chosen()).toEqual(['deliver']);
    MISSION_IDS.forEach((id, i) => {
      expect(options[i].closest('label')!.textContent).toContain(MISSIONS[id].title);
      expect(document.getElementById(options[i].getAttribute('aria-describedby')!)!.textContent).toBe(MISSIONS[id].brief);
    });
    await user.click(screen.getByText(MISSIONS.protect.title));
    expect(chosen()).toEqual(['protect']);
  });

  it('se il dispositivo non ha la grafica 3D lo dice e resta sulla scelta', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = openGame();
    await user.click(screen.getByRole('button', { name: "Entra nell'arena" }));
    await user.click(await screen.findByRole('button', { name: 'Inizia con Voltaria' }, { timeout: 5000 }));
    // Prima prova a caricare la Cinema 2.0: la prima volta ci vuole un po'.
    expect((await screen.findByRole('alert', {}, { timeout: 5000 })).textContent).toContain('grafica 3D');
    expect(screen.getByRole('button', { name: 'Inizia con Voltaria' })).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe('comandi dell’arena', () => {
  const pause = vi.fn();
  let c: Controls;
  beforeEach(() => {
    cleanup();
    pause.mockClear();
    c = new Controls(pause);
  });
  afterEach(() => c.dispose());
  const key = (code: string, more = {}) => fireEvent.keyDown(document.body, { code, ...more });

  it('tastiera: movimento anche in diagonale alla stessa velocità, mosse e cambi una volta per tasto', () => {
    key('KeyW');
    key('ArrowRight');
    const { move } = c.read();
    expect(Math.hypot(move.x, move.z)).toBeCloseTo(1);
    expect(move.x).toBeGreaterThan(0);
    expect(move.z).toBeLessThan(0);
    fireEvent.keyUp(document.body, { code: 'KeyW' });
    expect(c.read().move).toEqual({ x: 1, z: 0 });

    key('KeyE');
    key('Digit5');
    expect(c.read()).toMatchObject({ cast: 1, swap: 4 });
    // Fra un'ondata e l'altra gli stessi numeri scelgono il potenziamento.
    key('Digit2');
    expect(c.read()).toMatchObject({ pick: 1 });
    expect(c.read().pick).toBeNull();
    expect(c.read()).toMatchObject({ cast: null, swap: null, pick: null });
    key('KeyE', { repeat: true });
    expect(c.read().cast).toBeNull();
    key('Escape');
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('un tocco sull’attacco più breve di un fotogramma vale lo stesso, poi l’attacco si ferma', () => {
    c.pressAttack();
    c.releaseAttack();
    expect(c.read().attack).toBe(true);
    for (let i = 0; i < 30; i++) c.read();
    expect(c.read().attack).toBe(false);
    c.pressAttack();
    for (let i = 0; i < 30; i++) c.read();
    expect(c.read().attack).toBe(true);
  });

  it('cambiando finestra si lasciano tutti i comandi', () => {
    key('KeyD');
    key('Space');
    c.thumb.move = { x: 0, z: 1 };
    window.dispatchEvent(new Event('blur'));
    expect(c.read()).toEqual({ move: { x: 0, z: 0 }, attack: false, cast: null, swap: null, pick: null });
  });
});
