import { describe, expect, it } from 'vitest';
import { GRAPHICS, GRAPHICS_STORAGE, loadGraphics, saveGraphics } from '../src/arena/graphics';
import { Pace } from '../src/arena/pace';

const shelf = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};

describe('scelta della grafica (D-107)', () => {
  it('parte da Cinema e ricorda la scelta', () => {
    const storage = shelf();
    expect(loadGraphics(storage)).toBe('cinema');
    for (const g of GRAPHICS) {
      saveGraphics(storage, g);
      expect(loadGraphics(storage)).toBe(g);
    }
  });

  it('senza memoria o con un valore sconosciuto resta Cinema', () => {
    expect(loadGraphics(null)).toBe('cinema');
    expect(() => saveGraphics(null, 'classic')).not.toThrow();
    expect(loadGraphics(shelf({ [GRAPHICS_STORAGE]: 'altro' }))).toBe('cinema');
  });
});

/** Un dispositivo che a ogni livello impiega `cost(livello)` secondi per fotogramma. */
function run(pace: Pace, cost: (level: number) => number, seconds: number) {
  const seen: number[] = [pace.level];
  for (let t = 0; t < seconds; ) {
    const dt = cost(pace.level);
    if (pace.tick(dt)) seen.push(pace.level);
    t += dt;
  }
  return seen;
}

describe('ritmo della grafica Cinema (D-107)', () => {
  const pace = () => new Pace(4, 2);

  it('un dispositivo potente resta al meglio, anche con qualche fotogramma in ritardo', () => {
    let n = 0;
    expect(run(pace(), () => (n++ % 10 ? 1 / 60 : 0.05), 60)).toEqual([0]);
  });

  it('uno scatto ogni cinque fotogrammi si vede: si alleggerisce', () => {
    const p = pace();
    let n = 0;
    run(p, (l) => (l || n++ % 5 ? 1 / 60 : 1 / 30), 11);
    expect(p.level).toBe(1);
  });

  it('chi non regge i 60 perde un po’ di nitidezza, non di più, finché resta sopra i 30', () => {
    const p = pace();
    run(p, () => 0.027, 30);
    expect(p.level).toBe(1);
  });

  it('sotto i 30 scende fino al livello che li regge', () => {
    const p = pace();
    run(p, (l) => [0.06, 0.05, 0.04, 0.028, 0.02][l], 10);
    expect(p.level).toBe(3);
  });

  it('dopo un rallentamento passeggero torna al meglio', () => {
    const p = pace();
    run(p, () => 0.04, 2);
    expect(p.level).toBeGreaterThan(0);
    run(p, () => 1 / 60, 90);
    expect(p.level).toBe(0);
  });

  it('se risalire non regge riprova sempre più di rado', () => {
    const seen = run(pace(), (l) => (l ? 0.016 : 0.03), 300);
    // Ogni tentativo è un passaggio da 1 a 0: in cinque minuti pochi, non uno ogni dodici secondi.
    expect(seen.filter((l) => l === 0).length).toBeLessThan(7);
  });

  it('se disegnare meno non serve torna al meglio e ci resta', () => {
    const p = pace();
    run(p, () => 0.04, 60);
    expect(p.level).toBe(0);
    expect(run(p, () => 0.04, 60)).toEqual([0]);
  });

  it('una pausa della pagina non conta', () => {
    const p = pace();
    for (let i = 0; i < 100; i++) expect(p.tick(3)).toBe(false);
    expect(p.level).toBe(0);
  });
});
