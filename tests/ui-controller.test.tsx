// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/** «Configura controller» (D-103) e scelta della grafica (D-107), usate come farebbe una persona. Il combattimento è finto. */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaGame, Hud } from '../src/arena/game.ts';
import { GRAPHICS_STORAGE, OPTIONS_STORAGE, type Graphics, type Options as Tweaks } from '../src/arena/graphics.ts';
import { ACTIONS, ACTION_NAMES, KEYS_STORAGE, type Keys } from '../src/arena/keys.ts';
import { openGame, reloadGame, resetBrowser, type User } from './ui-helpers.tsx';

type Options = ConstructorParameters<typeof ArenaGame>[0];
const fights: { options: Options; controls: { keys?: Keys; muted?: boolean }; graphics: Graphics; tweaks?: Tweaks }[] = [];

vi.mock('../src/arena/figures.ts', async (original) => ({
  ...(await original<typeof import('../src/arena/figures.ts')>()),
  loadAssets: async () => ({ bodies: {}, rig: null, clips: new Map() }),
}));
vi.mock('../src/arena/cinema2/gear.ts', () => ({ gearUp: async () => null, warm: async () => {}, dismissPeople: () => {} }));
vi.mock('../src/arena/game.ts', () => ({
  ArenaGame: class {
    controls: { thumb: unknown; releaseAttack: () => void; keys?: Keys; muted?: boolean } = { thumb: { move: { x: 0, z: 0 }, base: null, draw: () => {} }, releaseAttack() {} };
    private readonly fight: (typeof fights)[number];
    stage = { view: () => null, relight() {}, stats: () => ({ moods: [] }) };
    constructor(options: Options) {
      this.fight = { options, controls: this.controls, graphics: options.graphics, tweaks: options.tweaks };
      fights.push(this.fight);
      const hud: Hud = { phase: 'fight', wave: 1, enemies: 3, time: 5, kos: 0, active: 0, heroes: options.team.map(() => ({ hp: 100, max: 100, dead: false })), moves: [0, 1, 2, 3].map(() => ({ left: 0, wait: 5, plus: false })), charge: 0, boss: null, special: null, notice: null, left: null, late: false, locked: null, task: null, fps: 57, cardsDue: false, offer: [], boons: [] };
      options.onHud(hud);
    }
    setPaused() {}
    async setGraphics(graphics: Graphics, tweaks: Tweaks) {
      Object.assign(this.fight, { graphics, tweaks });
    }
    dispose() {}
  },
}));

beforeEach(() => {
  resetBrowser();
  localStorage.removeItem(KEYS_STORAGE);
  localStorage.removeItem(GRAPHICS_STORAGE);
  localStorage.removeItem(OPTIONS_STORAGE);
  fights.length = 0;
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'getGamepads');
  resetBrowser();
});

const saved = () => JSON.parse(localStorage.getItem(KEYS_STORAGE) ?? 'null');
const setup = () => screen.getByRole('dialog', { name: 'Configura controller' });
const row = (action: keyof typeof ACTION_NAMES) => within(setup()).getAllByRole('button').find((b) => b.firstElementChild?.textContent === ACTION_NAMES[action])!;
const asked = () => within(setup()).getByRole('status').textContent;
const press = (code: string) => {
  fireEvent.keyDown(document.activeElement ?? document.body, { code });
  fireEvent.keyUp(document.activeElement ?? document.body, { code });
};

async function enter(user: User) {
  await user.click(screen.getByRole('button', { name: "Entra nell'arena" }));
  await screen.findByRole('button', { name: 'Inizia con Voltaria' }, { timeout: 5000 });
}
async function open(user: User) {
  await enter(user);
  await user.click(screen.getByRole('button', { name: 'Configura controller' }));
}

describe('configura controller', () => {
  it('si impostano tutti i tasti di seguito, e ricaricando la pagina ci sono ancora', async () => {
    const user = openGame();
    await open(user);
    expect(row('up').textContent).toBe('SuW↑');
    await user.click(within(setup()).getByRole('button', { name: 'Imposta tutti i tasti' }));
    const codes = [...'CDEFJIHGMKLR'].map((l) => `Key${l}`);
    codes.forEach((code, i) => {
      expect(asked()).toBe(`Premi il tasto per ${ACTION_NAMES[ACTIONS[i]]}`);
      expect(setup().textContent).toContain(`${i + 1} di 15`);
      press(code);
      // Lo stesso tasto non può servire a due cose: lo dice e aspetta.
      if (i === 0) {
        press(code);
        expect(within(setup()).getByRole('alert').textContent).toBe('«C» è già Su: premine un altro.');
      }
    });
    // Il controller non ha tasti per gli ultimi due eroi. Fino alla fine non si salva niente.
    expect(saved()).toBeNull();
    await user.click(within(setup()).getByRole('button', { name: 'Salta' }));
    await user.click(within(setup()).getByRole('button', { name: 'Salta' }));
    expect(asked()).toBe('Premi il tasto per Pausa');
    press('Enter');
    expect(asked()).toContain('Fatto.');
    const want = Object.fromEntries([...codes, null, null, 'Enter'].map((code, i) => [ACTIONS[i], code]).filter(([, code]) => code));
    expect(saved()).toEqual(want);
    expect(row('up').textContent).toBe('SuC');
    expect(row('hero4').textContent).toBe('Eroe 44');

    const again = reloadGame();
    await open(again);
    expect(row('pause').textContent).toBe('PausaInvio');
    await again.click(within(setup()).getByRole('button', { name: 'Rimetti quelli di partenza' }));
    expect(saved()).toBeNull();
    expect(row('pause').textContent).toBe('PausaEscP');
  });

  it('si cambia un tasto solo toccando la riga; se serviva ad altro lo dice', async () => {
    const user = openGame();
    await open(user);
    await user.click(row('attack'));
    press('KeyB');
    expect(asked()).toBe('Attacco: B.');
    await user.click(row('move1'));
    press('KeyB');
    expect(asked()).toBe('Prima mossa: B. Prima lo usava Attacco, che ora va scelto di nuovo.');
    expect(saved()).toEqual({ move1: 'KeyB' });
    // Esc si può scegliere come gli altri, e annullando non cambia niente.
    await user.click(row('pause'));
    await user.click(within(setup()).getByRole('button', { name: 'Annulla' }));
    expect(saved()).toEqual({ move1: 'KeyB' });
    await user.click(row('pause'));
    press('Escape');
    expect(saved()).toEqual({ move1: 'KeyB', pause: 'Escape' });
  });

  it('nell’elenco premendo un tasto si accende la sua riga, e niente viene premuto per sbaglio', async () => {
    const user = openGame();
    await open(user);
    const lit = () => ACTIONS.filter((a) => row(a).classList.contains('is-lit'));
    expect(fireEvent.keyDown(document.activeElement!, { code: 'Space' })).toBe(false);
    fireEvent.keyDown(document.activeElement!, { code: 'KeyD' });
    expect(lit()).toEqual(['right', 'attack']);
    expect(document.activeElement!.tagName).not.toBe('BUTTON');
    fireEvent.keyUp(document.activeElement!, { code: 'Space' });
    expect(lit()).toEqual(['right']);
    // Tab resta a chi usa la tastiera.
    expect(fireEvent.keyDown(document.activeElement!, { code: 'Tab' })).toBe(true);
  });

  it('gamepad: si vede che è collegato, con i suoi pulsanti, e si scelgono allo stesso modo', async () => {
    const button = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [{ connected: true, mapping: 'standard', buttons: button, axes: [0, 0] }] });
    const user = openGame();
    await open(user);
    expect(setup().textContent).toContain('Gamepad collegato.');
    expect(row('attack').textContent).toBe('AttaccoPulsante sotto');
    expect(row('hero5').textContent).toBe('Eroe 5da scegliere');
    await user.click(row('hero5'));
    button[10].pressed = true;
    await vi.waitFor(() => expect(saved()).toEqual({ hero5: 'b10' }));
    expect(row('hero5').textContent).toBe('Eroe 5Levetta sinistra');
  });

  it('dalla pausa: i tasti nuovi valgono subito, e intanto la partita non sente il controller', async () => {
    const user = openGame();
    await enter(user);
    await user.click(screen.getByRole('button', { name: 'Inizia con Voltaria' }));
    const { options, controls } = fights[0];
    expect(options.keys).toEqual({});
    const attack = () => screen.getByRole('button', { name: 'Attacca' }).querySelector('kbd')!.textContent;
    expect(attack()).toBe('Spazio');
    act(() => options.onPause());
    await user.click(within(screen.getByRole('dialog', { name: 'Pausa' })).getByRole('button', { name: 'Configura controller' }));
    expect(controls.muted).toBe(true);
    const outside = vi.fn();
    window.addEventListener('keydown', outside);
    await user.click(row('attack'));
    press('KeyJ');
    window.removeEventListener('keydown', outside);
    expect(outside).not.toHaveBeenCalled();
    expect(controls.keys).toEqual({ attack: 'KeyJ' });
    await user.click(within(setup()).getByRole('button', { name: 'Chiudi' }));
    expect(screen.queryByRole('dialog', { name: 'Configura controller' })).toBeNull();
    expect(controls.muted).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Pausa' }));
    expect(attack()).toBe('J');
    // L'aiuto non elenca più i tasti di serie.
    expect(screen.getByRole('dialog', { name: 'Pausa' }).textContent).toContain('valgono i tasti che hai scelto');
    expect(fights).toHaveLength(1);
  });
});

describe('grafica dell\'arena', () => {
  const pause = () => screen.getByRole('dialog', { name: 'Pausa' });
  const choice = (name: string) => within(pause()).getByRole('button', { name });
  const start = async (user: User) => {
    const n = fights.length;
    await user.click(screen.getByRole('button', { name: 'Inizia con Voltaria' }));
    await waitFor(() => expect(fights).toHaveLength(n + 1));
  };

  it('dalla pausa si cambia modalità a metà partita, e la scelta resta per le volte dopo', async () => {
    const user = openGame();
    await enter(user);
    await start(user);
    expect(fights[0].graphics).toBe('auto');
    act(() => fights[0].options.onPause());
    expect(choice('Automatica').getAttribute('aria-pressed')).toBe('true');
    await user.click(choice('Classica'));
    expect(fights).toHaveLength(1);
    expect(fights[0].graphics).toBe('classic');
    expect(choice('Classica').getAttribute('aria-pressed')).toBe('true');
    expect(choice('Automatica').getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem(GRAPHICS_STORAGE)).toBe('classic');
    // Con la Classica non c'è altro da regolare, e la 1.0 non si offre a chi gioca.
    expect(within(pause()).queryByLabelText('Ombre')).toBeNull();
    expect(within(pause()).queryByRole('button', { name: 'Cinema 1.0' })).toBeNull();
    const again = reloadGame();
    await enter(again);
    await start(again);
    expect(fights[1].options.graphics).toBe('classic');
  });

  it('una voce sola si cambia, si conta e si rimette a posto', async () => {
    const user = openGame();
    await enter(user);
    await start(user);
    act(() => fights[0].options.onPause());
    await user.click(choice('Cinema media'));
    await user.selectOptions(within(pause()).getByLabelText('Ombre'), 'No');
    expect(fights[0]).toMatchObject({ graphics: 'medium', tweaks: { shadow: 'off' } });
    expect(JSON.parse(localStorage.getItem(OPTIONS_STORAGE)!)).toEqual({ shadow: 'off' });
    expect(pause().textContent).toContain('Regola ogni voce (1 cambiata)');
    await user.click(choice('Torna alla modalità scelta'));
    expect(fights[0].tweaks).toEqual({});
  });

  it('chi mostra i fotogrammi li vede in campo', async () => {
    localStorage.setItem(OPTIONS_STORAGE, '{"meter":"on"}');
    const user = openGame();
    await enter(user);
    await start(user);
    expect(screen.getByText('57 al secondo')).toBeTruthy();
  });

  it('dalle impostazioni della home vale per la partita che si apre', async () => {
    const user = openGame();
    await user.click(screen.getByRole('button', { name: 'Impostazioni' }));
    expect(screen.getByRole('button', { name: 'Automatica' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Cinema bassa' }));
    await user.selectOptions(screen.getByLabelText('Limite di fotogrammi'), '30 al secondo');
    expect(localStorage.getItem(GRAPHICS_STORAGE)).toBe('low');
    await user.click(screen.getByRole('button', { name: 'Chiudi' }));
    await enter(user);
    await start(user);
    expect(fights[0].options).toMatchObject({ graphics: 'low', tweaks: { fps: '30' } });
  });

  it('il Graphics Lab prova luoghi, eroi e grafica senza toccare niente di salvato', async () => {
    const user = openGame();
    const before = JSON.stringify({ ...localStorage });
    await user.click(screen.getByRole('button', { name: 'Graphics Lab' }));
    await screen.findByLabelText('Luogo e missione', undefined, { timeout: 5000 });
    await waitFor(() => expect(fights).toHaveLength(1));
    expect(fights[0].options).toMatchObject({ mission: 'deliver', seed: 'lab' });
    expect(fights[0].options.lab!.foes).toBe(false);
    await user.click(screen.getByLabelText('Nemici'));
    expect(fights[0].options.lab!.foes).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Cinema 1.0' }));
    await waitFor(() => expect(fights[0].graphics).toBe('one'));
    await user.selectOptions(screen.getByLabelText('Luogo e missione'), 'boss');
    await waitFor(() => expect(fights).toHaveLength(2));
    await user.selectOptions(screen.getByLabelText('Eroe'), 'Lucerna');
    await waitFor(() => expect(fights).toHaveLength(3));
    expect(fights[2].options).toMatchObject({ mission: 'boss', graphics: 'one' });
    expect(fights[2].options.team).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Torna alla home' }));
    expect(JSON.stringify({ ...localStorage })).toBe(before);
  }, 20_000);
});
