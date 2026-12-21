// @vitest-environment happy-dom
/**
 * Daily Challenge nella versione dei giocatori (D-047): scheda in home con il risultato di oggi, 5 tentativi al
 * giorno, giorno e tentativo nei risultati, data nel testo da condividere, record di ogni giorno nello storico.
 * La data è fissata (20 dicembre 2026, ore 10 UTC) e il gioco è usato con tocchi veri.
 */
import { screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY, emptySave } from '../src/application/persistence.ts';
import { getHero } from '../src/domain/catalog.ts';
import { realData } from './helpers.ts';
import { heading, openGame, playToResults, reloadGame, resetBrowser, shownRecord, skipRoll, winsOf, WHOLE_GAME_TIMEOUT } from './ui-helpers.tsx';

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
const savedRun = () => JSON.parse(localStorage.getItem(SAVE_KEY)!).currentRun;

/** Salvataggio con `n` tentativi già usati oggi (partite abbandonate). */
function attemptsUsedToday(n: number) {
  const runIds = Array.from({ length: n }, (_, i) => `prima-${i + 1}`);
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...emptySave(), daily: { '2026-12-20': { runIds } } }));
}

describe('Daily Challenge nella versione dei giocatori', () => {
  it('si gioca dalla scheda in home: stesso risultato del motore col seed del giorno, data nei risultati e nel testo da condividere', async () => {
    const user = openGame();
    expect(screen.getByRole('button', { name: 'Gioca' })).toBeTruthy(); // il grande pulsante resta quello di Classic
    expect(cardText()).toContain('20 dicembre 2026');
    expect(cardText()).toContain('Oggi non ancora giocata · tentativi 0/5');

    await user.click(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (1/5)' }));
    expect(savedRun().seed).toBe(SEED);
    const { result } = await playToResults(user, data, SEED, 'daily');
    const record = `${winsOf(result)}-${100 - winsOf(result)}`;
    expect(shownRecord()).toBe(record);
    expect(screen.getByText(`Sfida del 20 dicembre 2026 · tentativo 1/5 · migliore del giorno ${record}`)).toBeTruthy();
    const share = document.querySelector('.share-text')!.textContent!;
    expect(share.split('\n')[0]).toMatch(new RegExp(`^Perfect Alliance · Daily Challenge del 20 dicembre 2026 — ${record} \\(rating [A-Z+]+\\)$`));

    // MVP in evidenza e squadra con i ritratti grandi (D-076); un tocco su un ritratto apre la scheda.
    const mvp = getHero(data, result.analysis.mvpId);
    expect(within(screen.getByRole('region', { name: 'MVP' })).getByRole('button').textContent).toContain(mvp.name);
    const tiles = within(screen.getByRole('list', { name: 'Squadra' })).getAllByRole('button');
    expect(tiles).toHaveLength(5);
    expect(tiles.filter((t) => t.getAttribute('aria-label')!.endsWith(', MVP')).map((t) => t.textContent)).toEqual([expect.stringContaining(mvp.name)]);
    const captain = getHero(data, result.captainId).name;
    expect(tiles.filter((t) => t.getAttribute('aria-label')!.includes(', Capitano')).map((t) => t.getAttribute('aria-label')!.split(',')[0])).toEqual([captain]);
    for (const t of tiles) expect(t.querySelector('img.avatar-tile')!.getAttribute('src')).toMatch(/portraits-grandi\//);
    await user.click(tiles[0]);
    expect(screen.getByRole('dialog', { name: new RegExp(tiles[0].getAttribute('aria-label')!.split(',')[0]) })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Chiudi' }));
    // Il browser simulato non sa disegnare: l'immagine da condividere non c'è e resta il testo.
    expect(await screen.findByText(/Immagine non disponibile/)).toBeTruthy();

    // La Daily non si rigioca con lo stesso seed: c'è il tentativo successivo.
    expect(screen.queryByRole('button', { name: 'Rigioca stesso seed' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Nuovo tentativo (2/5)' })).toBeTruthy();

    // In home: risultato di oggi, tentativi usati e record della modalità.
    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(cardText()).toContain(`Oggi ${record} · tentativi 1/5 · record ${record}`);
    expect(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (2/5)' })).toBeTruthy();

    // Nello storico: il record di ogni giorno.
    await user.click(screen.getByRole('button', { name: 'Storico' }));
    const days = within(screen.getByRole('dialog')).getByRole('region', { name: 'Daily Challenge: record di ogni giorno' });
    expect(days.textContent).toContain(record);
    expect(days.textContent).toContain('20 dicembre 2026');
    expect(days.textContent).toContain('1 tentativo');
  }, WHOLE_GAME_TIMEOUT);

  it('un tentativo iniziato conta anche se abbandonato; finché è in corso si riprende dalla scheda', async () => {
    const user = openGame();
    await user.click(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (1/5)' }));
    await skipRoll(user);
    expect(heading()).toBe('Round 1/5');

    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(cardText()).toContain('tentativi 1/5');
    await user.click(within(dailyCard()).getByRole('button', { name: 'Riprendi il tentativo 1/5' }));
    expect(heading()).toBe('Round 1/5');

    await user.click(screen.getByRole('button', { name: 'Home' }));
    await user.click(screen.getByRole('button', { name: 'Abbandona partita' }));
    expect(cardText()).toContain('Oggi non ancora giocata · tentativi 1/5');
    expect(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (2/5)' })).toBeTruthy();
  });

  it('con un tentativo della Daily in corso, «Gioca» di Classic avvisa che il tentativo resta usato', async () => {
    const user = openGame();
    await user.click(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (1/5)' }));
    await user.click(screen.getByRole('button', { name: 'Home' }));

    await user.click(screen.getByRole('button', { name: 'Gioca' }));
    const dialog = screen.getByRole('dialog', { name: 'Iniziare una nuova partita?' });
    expect(dialog.textContent).toContain('La partita in corso (Daily Challenge · 0/5 eroi scelti) verrà abbandonata.');
    expect(dialog.textContent).toContain('È un tentativo della Daily Challenge: anche abbandonandola resta usato.');
    await user.click(within(dialog).getByRole('button', { name: 'Sì, nuova partita' }));
    expect(savedRun().modeId).toBe('classic');

    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(cardText()).toContain('Oggi non ancora giocata · tentativi 1/5');
    // Con Classic in corso, anche la sfida di oggi chiede conferma prima di partire.
    await user.click(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (2/5)' }));
    const again = screen.getByRole('dialog', { name: 'Iniziare una nuova partita?' });
    expect(again.textContent).toContain('Classic Draft · 0/5 eroi scelti');
    await user.click(within(again).getByRole('button', { name: 'Sì, nuova partita' }));
    expect(savedRun().modeId).toBe('daily');
    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(cardText()).toContain('tentativi 2/5');
  });

  it('dopo 5 tentativi la sfida di oggi non si gioca più; dopo la mezzanotte UTC ne arriva una nuova', async () => {
    attemptsUsedToday(5);
    openGame();
    expect(cardText()).toContain('tentativi 5/5');
    expect(cardText()).toContain('Tentativi di oggi finiti: nuova sfida domani alle');
    expect(within(dailyCard()).queryByRole('button')).toBeNull();

    vi.setSystemTime(new Date('2026-12-21T00:30:00.000Z'));
    reloadGame();
    expect(cardText()).toContain('21 dicembre 2026');
    expect(cardText()).toContain('Oggi non ancora giocata · tentativi 0/5');
    expect(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (1/5)' })).toBeTruthy();
  });

  it('dai risultati si inizia il tentativo successivo; dopo il quinto il pulsante si spegne', async () => {
    attemptsUsedToday(3);
    const user = openGame();
    await user.click(within(dailyCard()).getByRole('button', { name: 'Gioca la sfida di oggi (4/5)' }));
    await playToResults(user, data, SEED, 'daily');
    expect(screen.getByText(/^Sfida del 20 dicembre 2026 · tentativo 4\/5/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Nuovo tentativo (5/5)' }));
    expect(savedRun().seed).toBe(SEED);
    await playToResults(user, data, SEED, 'daily');
    expect(screen.getByText(/^Sfida del 20 dicembre 2026 · tentativo 5\/5/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentativi di oggi finiti' })).toHaveProperty('disabled', true);
  }, WHOLE_GAME_TIMEOUT);
});
