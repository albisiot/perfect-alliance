// @vitest-environment happy-dom
/**
 * Interfaccia nella versione dei giocatori (indirizzo senza ?dev): una sola modalità, seed casuale.
 * Il gioco vero in un browser simulato, usato con tocchi e tasti come farebbe una persona.
 */
import { fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { candidateCards, heading, openGame, pickRoleInPanel, playButton, reloadGame, resetBrowser, rolePanel, shownRecord, skipRoll, team, type User } from './ui-helpers.tsx';
import { assignSpecials, autoDraft, realData } from './helpers.ts';
import { createGameReducer, initialAppState } from '../src/application/gameReducer.ts';
import { emptySave, recordResult, withCurrentRun, writeSave } from '../src/application/persistence.ts';
import { roleName } from '../src/ui/format.ts';
import { getValidRoles, type RunState } from '../src/domain/draft.ts';

const data = realData();

beforeEach(resetBrowser);
afterEach(resetBrowser);

/** Partita in corso salvata dal gioco (per sapere offerta e ruoli validi senza leggere lo stato interno). */
function savedRun(): RunState {
  return JSON.parse(localStorage.getItem('perfect-alliance/save')!).currentRun;
}

async function startDraft(): Promise<User> {
  const user = openGame();
  await user.click(playButton());
  await skipRoll(user);
  return user;
}

describe('home e draft (versione dei giocatori)', () => {
  it('con «Gioca» parte il draft: prima si estraggono le condizioni, poi compaiono le carte; un tocco salta l’animazione', async () => {
    const user = openGame();
    expect(screen.queryByText('Catalogo')).toBeNull(); // pagina solo per lo sviluppo
    await user.click(playButton());
    expect(heading()).toBe('Round 1/5');
    expect(candidateCards()).toHaveLength(0);
    await user.click(screen.getByText('Tocca per saltare'));
    expect(screen.queryByText('Tocca per saltare')).toBeNull();
    expect(candidateCards()).toHaveLength(savedRun().currentOffer!.candidates.length);
    // L'avatar delle carte è quello da 40 px (D-050), non quello piccolo della squadra.
    for (const card of candidateCards()) expect(card.querySelector('.avatar')!.classList.contains('avatar-card')).toBe(true);
    // Nella versione dei giocatori le carte del draft non hanno «Dettagli».
    expect(screen.queryByRole('button', { name: /^Dettagli/ })).toBeNull();
  });

  it('toccando una carta compaiono i suoi ruoli; «Annulla» o un secondo tocco la deselezionano', async () => {
    const user = await startDraft();
    const card = candidateCards()[0];
    await user.click(card);
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(rolePanel()).not.toBeNull();
    await user.click(within(rolePanel()!).getByRole('button', { name: 'Annulla' }));
    expect(rolePanel()).toBeNull();
    expect(card.getAttribute('aria-pressed')).toBe('false');

    await user.click(card);
    expect(rolePanel()).not.toBeNull();
    await user.click(card);
    expect(rolePanel()).toBeNull();
  });

  it('un tocco su un ruolo illuminato conferma la scelta e passa al round successivo', async () => {
    const user = await startDraft();
    const run = savedRun();
    const heroId = run.currentOffer!.candidates[0];
    const role = getValidRoles(run, heroId, data)[0];
    const heroName = data.heroesById.get(heroId)!.name;

    await user.click(candidateCards()[0]);
    await pickRoleInPanel(user, data, role);
    expect(heading()).toBe('Round 2/5');
    expect(savedRun().picks).toEqual([{ heroId, role }]);
    expect(within(team()).getByText(heroName)).toBeTruthy();
  });

  it('si può scegliere il ruolo anche dalla squadra in alto', async () => {
    const user = await startDraft();
    const run = savedRun();
    const heroId = run.currentOffer!.candidates[1];
    const role = getValidRoles(run, heroId, data).at(-1)!;
    const heroName = data.heroesById.get(heroId)!.name;

    await user.click(candidateCards()[1]);
    await user.click(within(team()).getByRole('button', { name: new RegExp(`^${heroName} come ${roleName(data, role)}`) }));
    expect(heading()).toBe('Round 2/5');
    expect(savedRun().picks).toEqual([{ heroId, role }]);
  });

  it('la partita in corso resta salvata: ricaricando la pagina si riprende dal round raggiunto', async () => {
    let user = await startDraft();
    const run = savedRun();
    const heroId = run.currentOffer!.candidates[0];
    await user.click(candidateCards()[0]);
    await pickRoleInPanel(user, data, getValidRoles(run, heroId, data)[0]);
    expect(heading()).toBe('Round 2/5');

    user = reloadGame();
    expect(screen.getByRole('heading', { name: 'Partita in corso' })).toBeTruthy();
    expect(screen.getByText(/1\/5 eroi scelti/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Riprendi partita' }));
    expect(heading()).toBe('Round 2/5');
    expect(within(team()).getByText(data.heroesById.get(heroId)!.name)).toBeTruthy();

    // «Abbandona partita» la toglie anche dal salvataggio.
    await user.click(screen.getByRole('button', { name: 'Home' }));
    await user.click(screen.getByRole('button', { name: 'Abbandona partita' }));
    expect(screen.queryByRole('heading', { name: 'Partita in corso' })).toBeNull();
    expect(savedRun()).toBeNull();
  });

  it('la scheda di un eroe in squadra si apre e si chiude con «Chiudi» o con Esc; il focus torna al pulsante', async () => {
    const user = await startDraft();
    const run = savedRun();
    const heroId = run.currentOffer!.candidates[0];
    const heroName = data.heroesById.get(heroId)!.name;
    await user.click(candidateCards()[0]);
    await pickRoleInPanel(user, data, getValidRoles(run, heroId, data)[0]);
    await skipRoll(user);

    const opener = within(team()).getByRole('button', { name: new RegExp(heroName) });
    await user.click(opener);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2 }).textContent).toContain(heroName);
    // Il modellino 3D per ora è solo per lo sviluppo (D-098).
    expect(dialog.querySelector('.hero-model')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Chiudi' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);

    await user.click(opener);
    // Con Esc il browser manda alla finestra l'evento «cancel».
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('con una partita in corso «Gioca» chiede conferma: si può riprendere quella in corso o iniziarne una nuova', async () => {
    const user = await startDraft();
    const run = savedRun();
    const heroId = run.currentOffer!.candidates[0];
    await user.click(candidateCards()[0]);
    await pickRoleInPanel(user, data, getValidRoles(run, heroId, data)[0]);
    await user.click(screen.getByRole('button', { name: 'Home' }));

    // «Riprendi quella in corso»: si torna al round raggiunto, con la stessa partita.
    await user.click(playButton());
    let dialog = screen.getByRole('dialog', { name: 'Iniziare una nuova partita?' });
    expect(dialog.textContent).toContain('La partita in corso (Classic Draft · 1/5 eroi scelti) verrà abbandonata.');
    expect(dialog.textContent).not.toContain('tentativo');
    await user.click(within(dialog).getByRole('button', { name: 'Riprendi quella in corso' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(heading()).toBe('Round 2/5');
    expect(savedRun().runId).toBe(run.runId);

    // Chiudendo la finestra (Esc) non succede nulla.
    await user.click(screen.getByRole('button', { name: 'Home' }));
    await user.click(playButton());
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Partita in corso' })).toBeTruthy();
    expect(savedRun().runId).toBe(run.runId);

    // «Sì, nuova partita»: parte un nuovo draft e quella in corso è abbandonata.
    await user.click(playButton());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sì, nuova partita' }));
    expect(heading()).toBe('Round 1/5');
    expect(savedRun().runId).not.toBe(run.runId);
    expect(savedRun().picks).toEqual([]);
  });

  it('senza partite in corso «Gioca» parte subito, senza conferma', async () => {
    const user = openGame();
    await user.click(playButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(heading()).toBe('Round 1/5');
  });

  it('le regole si aprono dalla home e «Home» riporta indietro', async () => {
    const user = openGame();
    await user.click(screen.getByRole('button', { name: 'Regole' }));
    expect(heading()).toBe('Regole');
    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(playButton()).toBeTruthy();
  });

  it('l’arena 3D è un prototipo: ai giocatori non compare (D-091)', () => {
    openGame();
    expect(playButton()).toBeTruthy();
    expect(screen.queryByText(/arena/i)).toBeNull();
  });

  it('nemmeno nei risultati: niente arena e niente rivincita contro i superboss (D-101)', async () => {
    const run = autoDraft(data, 'RISULTATI');
    const done = createGameReducer(data)({ ...initialAppState, run: assignSpecials(run), screen: 'confirmation' }, { type: 'START_SIMULATION' });
    writeSave(localStorage, withCurrentRun(recordResult(emptySave(), done.result!, '2026-12-28T10:00:00.000Z', data), done.run));
    const user = openGame();
    await user.click(screen.getByRole('button', { name: 'Rivedi i risultati' }));
    expect(shownRecord()).toBe(`${done.result!.analysis.wins}-${100 - done.result!.analysis.wins}`);
    // «Arena» compare anche nei titoli di qualche missione: si cercano la sezione e i pulsanti per nome.
    expect(screen.queryByRole('region', { name: 'La rivincita' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Affronta |Porta la squadra nell'arena)/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'La tua missione' })).toBeNull();
  });

  it('a squadra pronta si simula e basta, senza missione da giocare (D-104)', async () => {
    const run = assignSpecials(autoDraft(data, 'PRONTA'));
    writeSave(localStorage, withCurrentRun(emptySave(), run));
    const user = openGame();
    await user.click(screen.getByRole('button', { name: /^Riprendi/ }));
    expect(heading()).toBe('La tua squadra');
    expect(screen.queryByRole('button', { name: 'Vai in missione' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Simula 100 missioni' }));
    expect(heading()).toBe('Simulazione in corso');
  });
});
