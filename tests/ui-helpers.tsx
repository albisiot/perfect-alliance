/**
 * Utilità per i test dell'interfaccia: il gioco vero (App) in un browser simulato (happy-dom), usato come farebbe
 * una persona con @testing-library (tocchi e tasti veri, elementi cercati per testo e ruolo).
 * Il file di test deve iniziare con `// @vitest-environment happy-dom`.
 */
import { cleanup, render, screen, within } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { simulateRun, type RunResult } from '../src/domain/analytics.ts';
import { getHero, type GameData } from '../src/domain/catalog.ts';
import { commitPick, createRun, getValidRoles, setCaptain, setSpecial, type RunState } from '../src/domain/draft.ts';
import { MISSION_TYPES, type MissionType, type Role } from '../src/domain/types.ts';
import { App } from '../src/ui/App.tsx';
import { roleName } from '../src/ui/format.ts';

export type User = ReturnType<typeof userEvent.setup>;

/** Apre il gioco come alla prima visita (salvataggio vuoto). */
export function openGame(): User {
  const user = userEvent.setup();
  render(<App />);
  return user;
}

/** Chiude il gioco e lo riapre con lo stesso salvataggio, come ricaricando la pagina. */
export function reloadGame(): User {
  cleanup();
  return openGame();
}

export function resetBrowser() {
  cleanup();
  localStorage.clear();
}

export const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

/** Ferma l'estrazione animata delle condizioni con un tocco, se è in corso. */
export async function skipRoll(user: User) {
  const hint = screen.queryByText('Tocca per saltare');
  if (hint) await user.click(hint);
}

/** Pulsanti delle carte da scegliere, nell'ordine dell'offerta. */
export function candidateCards(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.candidate-grid .hero-card-main')];
}

export const candidateNames = () => candidateCards().map((c) => c.querySelector('.hero-name')!.textContent);

export const offerNames = (run: RunState, data: GameData) => run.currentOffer!.candidates.map((id) => getHero(data, id).name);

/** Pannello dei ruoli sotto la carta selezionata. */
export const rolePanel = () => document.querySelector<HTMLElement>('.role-panel');

/** Tocca il ruolo nel pannello sotto la carta selezionata. */
export async function pickRoleInPanel(user: User, data: GameData, role: Role) {
  const chips = [...rolePanel()!.querySelectorAll<HTMLElement>('.role-chip')];
  const chip = chips.find((c) => c.textContent!.startsWith(roleName(data, role)));
  if (!chip) throw new Error(`Ruolo ${role} non disponibile: ${chips.map((c) => c.textContent).join(', ')}`);
  await user.click(chip);
}

export const team = () => screen.getByRole('list', { name: 'Squadra' });

/** Pulsante «Gioca» della modalità (in sviluppo ce n'è uno per ogni modalità). */
export function playButton(modeName?: string): HTMLElement {
  if (!modeName) return screen.getByRole('button', { name: 'Gioca' });
  const card = screen.getByRole('heading', { name: modeName }).closest('article')!;
  return within(card).getByRole('button', { name: 'Gioca' });
}

/** Casella di una categoria nel riquadro delle abilità speciali. */
export const specialTile = (type: MissionType) => document.querySelectorAll<HTMLElement>('.special-tile')[MISSION_TYPES.indexOf(type)];

/**
 * Dal primo round del draft ai risultati, toccando lo schermo e, in parallelo, con le funzioni del motore; a ogni
 * round controlla che le carte mostrate siano quelle dell'offerta. Per non scegliere sempre la prima carta e il primo
 * ruolo, al round n parte dalla carta n e prende l'ultimo ruolo valido. Capitano: il primo eroe scelto diverso da
 * quello proposto. Abilità speciali: gli eroi nell'ordine di scelta nelle ultime cinque categorie. Restituisce la partita e il risultato calcolati dal motore.
 */
/**
 * Limite di tempo per i test che giocano una partita intera con `playToResults`. Da soli durano 1–2 secondi, ma con
 * tutti i file di test in parallelo possono superare i 5 secondi predefiniti di Vitest (è successo: 5,1 s).
 */
export const WHOLE_GAME_TIMEOUT = 20_000;

export async function playToResults(user: User, data: GameData, seed: string, modeId: string): Promise<{ run: RunState; result: RunResult }> {
  let run = createRun({ runId: 'ui-test', seed, modeId }, data);
  for (let round = 1; round <= data.ruleset.draft.rounds; round++) {
    await skipRoll(user);
    expect(heading()).toBe(`Round ${round}/${data.ruleset.draft.rounds}`);
    expect(candidateNames()).toEqual(offerNames(run, data));
    const candidates = run.currentOffer!.candidates;
    const index = candidates.map((_, k) => (k + round - 1) % candidates.length).find((k) => getValidRoles(run, candidates[k], data).length > 0)!;
    const heroId = candidates[index];
    const role = getValidRoles(run, heroId, data).at(-1)!;
    await user.click(candidateCards()[index]);
    await pickRoleInPanel(user, data, role);
    run = commitPick(run, heroId, role, data);
  }

  expect(heading()).toBe('La tua squadra');
  // Il capitano proposto è quello del motore; poi se ne sceglie un altro.
  const radio = (heroId: string) => screen.getByRole('radio', { name: new RegExp(`^${getHero(data, heroId).name}`) });
  expect(screen.getAllByRole('radio', { checked: true })).toEqual([radio(run.captainId!)]);
  const captainId = run.picks.map((p) => p.heroId).find((id) => id !== run.captainId)!;
  await user.click(radio(captainId));
  expect(radio(captainId).getAttribute('aria-checked')).toBe('true');
  run = setCaptain(run, captainId);
  // Finché manca un'abilità non si può simulare; dopo ogni scelta tocca da solo all'eroe successivo.
  for (const [i, { heroId }] of run.picks.entries()) {
    expect(screen.queryByRole('button', { name: 'Simula 100 missioni' })).toBeNull();
    await user.click(specialTile(MISSION_TYPES[8 - i]));
    run = setSpecial(run, heroId, MISSION_TYPES[8 - i]);
  }
  await user.click(screen.getByRole('button', { name: 'Simula 100 missioni' }));
  await user.click(screen.getByRole('button', { name: 'Salta animazione' }));
  await user.click(screen.getByRole('button', { name: 'Vedi risultati' }));
  const result = simulateRun({ runId: run.runId, seed, modeId, roster: run.picks, captainId }, data);
  return { run, result };
}

/** Vittorie e sconfitte mostrate nel titolo dei risultati. */
export function shownRecord(): string {
  const record = screen.getByRole('heading', { level: 1 });
  return `${record.querySelector('.is-win')!.textContent}-${record.querySelector('.is-loss')!.textContent}`;
}

export const winsOf = (result: RunResult) => result.missions.filter((m) => m.success).length;
