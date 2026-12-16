/**
 * Utilità per i test dell'interfaccia: il gioco vero (App) in un browser simulato (happy-dom), usato come farebbe
 * una persona con @testing-library (tocchi e tasti veri, elementi cercati per testo e ruolo).
 * Il file di test deve iniziare con `// @vitest-environment happy-dom`.
 */
import { cleanup, render, screen, within } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { getHero, type GameData } from '../src/domain/catalog.ts';
import type { RunState } from '../src/domain/draft.ts';
import type { Role } from '../src/domain/types.ts';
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
