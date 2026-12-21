// @vitest-environment happy-dom
/**
 * Immagine da condividere (D-076): contenuto della cartolina, disegno (su un canvas finto che registra le
 * chiamate), condivisione o download, e il pulsante con l'anteprima nei risultati.
 */
import { cleanup, render, screen } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { simulateRun } from '../src/domain/analytics.ts';
import { getHero } from '../src/domain/catalog.ts';
import { ROLES } from '../src/domain/types.ts';
import { ShareImage } from '../src/ui/components/ShareImage.tsx';
import { initials, roleName } from '../src/ui/format.ts';
import { drawShareCard, shareAddress, shareCard, shareImage, type ShareCard } from '../src/ui/share-image.ts';
import { autoDraft, realData } from './helpers.ts';

const data = realData();

function resultFor(seed: string, modeId: string) {
  const run = autoDraft(data, seed, modeId);
  return simulateRun({ runId: `r-${seed}`, seed, modeId, roster: run.picks, captainId: run.captainId! }, data);
}

const classic = resultFor('CARTOLINA-1', 'classic');
const daily = resultFor('DAILY-2026-12-20', 'daily');
const card = shareCard(classic, data, { address: 'example.test/gioco/' });

/** Contesto 2D finto: registra testi e immagini disegnati; ogni carattere è largo 14 px. */
function recordingContext() {
  const texts: string[] = [];
  let images = 0;
  const gradient = { addColorStop() {} };
  const target: Record<string, unknown> = {
    fillText: (t: string) => void texts.push(t),
    measureText: (t: string) => ({ width: t.length * 14 }),
    drawImage: () => void images++,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  const ctx = new Proxy(target, { get: (t, k) => (typeof k === 'string' && k in t ? t[k] : () => {}), set: () => true });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, images: () => images };
}

const originals = { canShare: Object.getOwnPropertyDescriptor(navigator, 'canShare'), share: Object.getOwnPropertyDescriptor(navigator, 'share') };

function stubShare(share: (data: ShareData) => Promise<void>) {
  const spy = vi.fn(share);
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d: ShareData) => Boolean(d.files?.length) });
  Object.defineProperty(navigator, 'share', { configurable: true, value: spy });
  return spy;
}

afterEach(() => {
  cleanup();
  for (const [key, desc] of Object.entries(originals)) {
    if (desc) Object.defineProperty(navigator, key, desc);
    else delete (navigator as unknown as Record<string, unknown>)[key];
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('contenuto della cartolina', () => {
  it("indirizzo del gioco senza protocollo, parametri e index.html", () => {
    expect(shareAddress({ host: 'example.test', pathname: '/gioco/index.html' })).toBe('example.test/gioco/');
    expect(shareAddress({ host: 'localhost:5173', pathname: '/' })).toBe('localhost:5173/');
  });

  it('record, voto, squadra nell’ordine dei ruoli, capitano e MVP', () => {
    const { wins, losses, rating, mvpId } = classic.analysis;
    expect(card).toMatchObject({ title: 'Perfect Alliance', tagline: 'Hero Draft · Crisis 100', context: 'Classic Draft', wins, losses, rating });
    expect(card.team.map((h) => h.role)).toEqual(ROLES.map((r) => roleName(data, r)));
    expect(card.team.map((h) => h.hero.id).sort()).toEqual(classic.roster.map((s) => s.heroId).sort());
    expect(card.team.filter((h) => h.captain).map((h) => h.hero.id)).toEqual([classic.captainId]);
    expect(card.team.filter((h) => h.mvp).map((h) => h.hero.id)).toEqual([mvpId]);
    expect(card.mvp.hero.id).toBe(mvpId);
    expect(card.fileName).toBe(`perfect-alliance-${wins}-${losses}.jpg`);
    // Con i seed visibili, il seed è nella riga della modalità.
    expect(shareCard(classic, data, { address: '', seed: true }).context).toBe('Classic Draft · seed CARTOLINA-1');
  });

  it('per la Daily Challenge: giorno della sfida nella riga della modalità e nel nome del file', () => {
    const c = shareCard(daily, data, { address: '' });
    expect(c.context).toBe('Daily Challenge · 20 dicembre 2026');
    expect(c.fileName).toBe(`perfect-alliance-daily-2026-12-20-${daily.analysis.wins}-${daily.analysis.losses}.jpg`);
  });
});

describe('disegno', () => {
  it('scrive titolo, modalità, record, voto, MVP, ruoli, nomi e indirizzo; disegna i ritratti', () => {
    const r = recordingContext();
    const images = new Map(card.team.map((h) => [h.hero.id, {} as CanvasImageSource]));
    drawShareCard(r.ctx, card, images);
    const all = r.texts.join(' ');
    for (const t of ['PERFECT ALLIANCE', 'Hero Draft · Crisis 100', 'Classic Draft', String(card.wins), String(card.losses), card.rating, 'MVP', card.mvp.hero.name, 'example.test/gioco/']) {
      expect(r.texts, t).toContain(t);
    }
    for (const h of card.team) {
      expect(all).toContain(h.role.toUpperCase());
      for (const word of h.hero.name.split(' ')) expect(all).toContain(word);
    }
    // Un ritratto per eroe, più quello grande dell'MVP.
    expect(r.images()).toBe(6);
  });

  it('senza ritratti disegna le iniziali; per un 100-0 scrive «Alleanza perfetta!»', () => {
    const r = recordingContext();
    drawShareCard(r.ctx, { ...card, wins: 100, losses: 0 }, new Map());
    expect(r.images()).toBe(0);
    expect(r.texts).toContain('Alleanza perfetta!');
    expect(r.texts).toContain('100');
    for (const h of card.team) expect(r.texts).toContain(initials(h.hero.name));
  });

  it('i nomi troppo lunghi vanno su due righe e poi si accorciano con «…»', () => {
    const r = recordingContext();
    const long = { ...card.team[0], hero: { ...card.team[0].hero, name: 'Nome lunghissimo con tante parole inutili' } };
    drawShareCard(r.ctx, { ...card, team: [long, ...card.team.slice(1)] }, new Map());
    // Colonna larga 188 px, 14 px per carattere: al massimo 13 caratteri per riga.
    expect(r.texts).toContain('Nome');
    expect(r.texts).toContain('lunghissimo…');
    expect(r.texts.filter((t) => /parole|inutili/.test(t))).toEqual([]);
  });
});

describe('condivisione', () => {
  const blob = new Blob(['jpg'], { type: 'image/jpeg' });

  it('con il pannello del telefono condivide il file JPEG e il testo', async () => {
    const share = stubShare(async () => {});
    expect(await shareImage(blob, 'cartolina.jpg', 'testo')).toBe('shared');
    const sent = share.mock.calls[0][0];
    expect(sent.text).toBe('testo');
    expect(sent.files!.map((f) => [f.name, f.type])).toEqual([['cartolina.jpg', 'image/jpeg']]);
  });

  it('pannello chiuso senza condividere; browser che chiede un nuovo tocco', async () => {
    stubShare(async () => {
      throw new DOMException('chiuso', 'AbortError');
    });
    expect(await shareImage(blob, 'c.jpg', '')).toBe('cancelled');
    stubShare(async () => {
      throw new DOMException('serve un tocco', 'NotAllowedError');
    });
    expect(await shareImage(blob, 'c.jpg', '')).toBe('retry');
  });

  it('senza pannello di condivisione scarica il file', async () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:prova');
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL: vi.fn() }));
    const clicks: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this);
    });
    expect(await shareImage(blob, 'cartolina.jpg', 'testo')).toBe('downloaded');
    expect(clicks.map((a) => [a.getAttribute('href'), a.getAttribute('download')])).toEqual([['blob:prova', 'cartolina.jpg']]);
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova');
  });
});

describe('pulsante con anteprima', () => {
  /** Canvas finto che disegna sul contesto registratore e restituisce un JPEG; i ritratti non si caricano (iniziali). */
  function stubCanvas() {
    const r = recordingContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => r.ctx) as never);
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(new Blob(['jpg'], { type: 'image/jpeg' })));
    vi.stubGlobal(
      'Image',
      class {
        onerror: (() => void) | null = null;
        crossOrigin = '';
        set src(_: string) {
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: vi.fn(() => 'blob:anteprima'), revokeObjectURL: vi.fn() }));
    return { ...r, toBlob };
  }

  const renderButton = (c: ShareCard = card) => render(<ShareImage card={c} text="testo da condividere" />);

  it('prepara l’immagine, mostra l’anteprima e la condivide al tocco', async () => {
    const r = stubCanvas();
    const share = stubShare(async () => {});
    renderButton();
    const button = await screen.findByRole('button', { name: 'Condividi immagine' });
    expect(screen.getByRole('img', { name: 'Anteprima dell’immagine da condividere' }).getAttribute('src')).toBe('blob:anteprima');
    expect(r.texts).toContain(card.mvp.hero.name);
    expect(r.toBlob.mock.calls[0].slice(1)).toEqual(['image/jpeg', 0.9]);
    await userEvent.setup().click(button);
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].files![0].name).toBe(card.fileName);
  });

  it('senza pannello di condivisione il pulsante scarica l’immagine e lo dice', async () => {
    stubCanvas();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderButton();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Scarica immagine' }));
    expect(screen.getByRole('status').textContent).toBe('Immagine scaricata');
  });

  it('se il browser chiede un nuovo tocco lo dice; al secondo tocco condivide', async () => {
    stubCanvas();
    let calls = 0;
    const share = stubShare(async () => {
      if (++calls === 1) throw new DOMException('serve un tocco', 'NotAllowedError');
    });
    renderButton();
    const user = userEvent.setup();
    const button = await screen.findByRole('button', { name: 'Condividi immagine' });
    await user.click(button);
    expect(screen.getByRole('status').textContent).toBe('Immagine pronta: tocca di nuovo per condividerla');
    await user.click(button);
    expect(share).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('se il browser non sa disegnare lo dice e non mostra il pulsante', async () => {
    renderButton();
    expect(await screen.findByText(/Immagine non disponibile/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('dati di prova', () => {
  it('le due partite usate qui hanno cinque eroi diversi e un MVP in squadra', () => {
    for (const r of [classic, daily]) {
      expect(new Set(r.roster.map((s) => s.heroId)).size).toBe(5);
      expect(r.roster.map((s) => s.heroId)).toContain(r.analysis.mvpId);
      expect(getHero(data, r.analysis.mvpId)).toBeTruthy();
    }
  });
});
