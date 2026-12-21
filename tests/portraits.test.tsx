// @vitest-environment happy-dom
/**
 * Ritratti illustrati (D-049): ogni file corrisponde a un eroe del catalogo, è un WebP leggero, e l'avatar
 * mostra l'illustrazione quando c'è e le iniziali quando manca o non si carica.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { HeroAvatar } from '../src/ui/components/HeroAvatar.tsx';
import { PORTRAIT_NAMES, portraitUrl } from '../src/ui/portraits.ts';
import { realData } from './helpers.ts';

const data = realData();
const hero = (id: string) => data.heroesById.get(id)!;
/** Ora ogni eroe del catalogo ha un ritratto (D-074): per il caso senza file serve un eroe inventato. */
const withoutPortrait = { ...hero('abissa'), id: 'eroe-di-prova', characterId: 'eroe-di-prova', imageUrl: undefined };
const DIR = join(process.cwd(), 'src/ui/portraits');

afterEach(cleanup);

describe('file dei ritratti', () => {
  it('ogni ritratto ha il nome di un eroe (identità o variante) del catalogo', () => {
    const names = new Set(data.heroes.flatMap((h) => [h.id, h.characterId]));
    expect(PORTRAIT_NAMES.length).toBeGreaterThan(0);
    expect(PORTRAIT_NAMES.filter((n) => !names.has(n))).toEqual([]);
  });

  it('nella cartella ci sono solo file WebP 128×128 sotto i 10 kB', () => {
    const files = readdirSync(DIR);
    expect(files.filter((f) => !f.endsWith('.webp'))).toEqual([]);
    expect(files.map((f) => f.slice(0, -5)).sort()).toEqual([...PORTRAIT_NAMES]);
    for (const f of files) {
      const bytes = readFileSync(join(DIR, f));
      expect(bytes.length, f).toBeLessThan(10_000);
      expect(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), f).toBe('RIFFWEBP');
      expect(webpSize(bytes), f).toEqual([128, 128]);
    }
  });
});

describe('portraitUrl', () => {
  it("trova il ritratto dell'eroe, anche per una variante che usa quello della sua identità", () => {
    expect(portraitUrl(hero('abissa'))).toMatch(/abissa\.webp/);
    expect(portraitUrl(hero('ingegno-base'))).toMatch(/ingegno\.webp/);
    expect(portraitUrl(hero('ingegno-armor'))).toBe(portraitUrl(hero('ingegno-base')));
    expect(portraitUrl(hero('nox-redenta'))).toMatch(/nox\.webp/);
  });

  it("senza ritratto non c'è indirizzo; un indirizzo scritto nei dati ha la precedenza", () => {
    expect(portraitUrl(withoutPortrait)).toBeUndefined();
    expect(portraitUrl({ ...hero('abissa'), imageUrl: 'https://example.test/a.png' })).toBe('https://example.test/a.png');
  });
});

describe('HeroAvatar', () => {
  it("mostra l'illustrazione, con il bordo dello schieramento, e torna alle iniziali se non si carica", () => {
    const { container } = render(<HeroAvatar hero={hero('regina-nox')} size="lg" />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toMatch(/nox\.webp/);
    expect(img.className).toBe('avatar avatar-lg align-villain avatar-img');
    expect(img.getAttribute('alt')).toBe('');

    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('RN');
  });

  it('senza ritratto mostra le iniziali su colore', () => {
    const { container } = render(<HeroAvatar hero={withoutPortrait} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.avatar')!.getAttribute('style')).toContain('linear-gradient');
  });
});

/** Larghezza e altezza di un WebP (formati VP8, VP8L e VP8X). */
function webpSize(b: Buffer): [number, number] {
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`WebP non riconosciuto: ${kind}`);
}
