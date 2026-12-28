// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/**
 * Modellino 3D nella scheda dell'eroe (D-098). Nel browser simulato la grafica 3D non c'è: qui il visore è finto e si prova
 * come si comporta la scheda; l'aspetto si guarda a mano. Che i giocatori non lo vedano è in ui-player.
 */
import { screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HeroVariant } from '../src/domain/types.ts';
import { openGame, resetBrowser } from './ui-helpers.tsx';

type Shown = { hero: HeroVariant; signal: AbortSignal; ready: () => void; fail: (e: Error) => void };
const shown = vi.hoisted(() => [] as Shown[]);

vi.mock('../src/arena/viewer.ts', () => ({
  showModel: (_host: HTMLElement, hero: HeroVariant, _calm: boolean, signal: AbortSignal) => new Promise<void>((ready, fail) => shown.push({ hero, signal, ready, fail })),
}));

beforeEach(() => {
  resetBrowser();
  shown.length = 0;
});
afterEach(resetBrowser);

async function openSheet(index = 0) {
  const before = shown.length;
  await user.click(screen.getAllByRole('button', { name: /^Dettagli/ })[index]);
  await waitFor(() => expect(shown).toHaveLength(before + 1), { timeout: 5000 });
  return { model: shown[before], sheet: within(screen.getByRole('dialog')) };
}

let user: ReturnType<typeof openGame>;
beforeEach(async () => {
  user = openGame();
  await user.click(screen.getByRole('button', { name: 'Catalogo' }));
});

describe('modellino nella scheda dell’eroe', () => {
  it('mostra l’eroe della scheda: prima l’attesa, poi il modellino', async () => {
    const { model, sheet } = await openSheet();
    expect(sheet.getByRole('heading', { level: 2 }).textContent).toContain(model.hero.name);
    const box = sheet.getByRole('img', { name: `Modellino 3D di ${model.hero.name}` });
    expect(sheet.getByText('Carico il modellino…')).toBeTruthy();
    model.ready();
    await waitFor(() => expect(sheet.queryByText('Carico il modellino…')).toBeNull());
    expect(box.getAttribute('aria-busy')).toBe('false');
  });

  it('chiudendo la scheda il modellino si ferma, e un’altra scheda ha il suo', async () => {
    const first = await openSheet(0);
    first.model.ready();
    expect(first.model.signal.aborted).toBe(false);
    await user.click(first.sheet.getByRole('button', { name: 'Chiudi' }));
    await waitFor(() => expect(first.model.signal.aborted).toBe(true));
    const second = await openSheet(1);
    expect(second.model.hero.id).not.toBe(first.model.hero.id);
    expect(second.model.signal.aborted).toBe(false);
  });

  it('senza rete o senza grafica 3D il riquadro sparisce e la scheda resta intera', async () => {
    const { model, sheet } = await openSheet();
    model.fail(new Error('niente grafica 3D'));
    await waitFor(() => expect(sheet.queryByRole('img', { name: /^Modellino/ })).toBeNull());
    expect(sheet.getByText(model.hero.bio)).toBeTruthy();
    expect(sheet.getByRole('heading', { name: /^Statistiche/ })).toBeTruthy();
  });
});
