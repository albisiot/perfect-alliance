import { describe, expect, it } from 'vitest';
import { detailOf, firstStep, GRAPHICS, GRAPHICS_STORAGE, LADDER, loadGraphics, loadOptions, OPTION_IDS, OPTIONS, OPTIONS_STORAGE, QUALITY, saveGraphics, saveOptions, URGENT } from '../src/arena/graphics';
import { Pace } from '../src/arena/pace';

const shelf = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};
const forbidden = { getItem: () => { throw new Error('vietato'); }, setItem: () => { throw new Error('vietato'); }, removeItem() {} };

describe('scelta della grafica (D-107, D-109)', () => {
  it('parte dall’Automatica e ricorda la scelta', () => {
    const storage = shelf();
    expect(loadGraphics(storage)).toBe('auto');
    for (const g of GRAPHICS) {
      saveGraphics(storage, g);
      expect(loadGraphics(storage)).toBe(g);
    }
  });

  it('chi aveva scelto la Classica la ritrova, chi aveva la prima Cinema passa all’Automatica', () => {
    expect(loadGraphics(shelf({ [GRAPHICS_STORAGE]: 'classic' }))).toBe('classic');
    expect(loadGraphics(shelf({ [GRAPHICS_STORAGE]: 'cinema' }))).toBe('auto');
  });

  it('senza memoria o con un valore sconosciuto vale l’Automatica; la 1.0 non si può salvare come scelta', () => {
    for (const storage of [null, forbidden, shelf({ [GRAPHICS_STORAGE]: 'altro' }), shelf({ [GRAPHICS_STORAGE]: 'one' })]) expect(loadGraphics(storage)).toBe('auto');
    expect(() => saveGraphics(forbidden, 'classic')).not.toThrow();
  });
});

describe('voci singole della grafica (D-109)', () => {
  it('ricorda le voci forzate e ignora quelle che non conosce', () => {
    const storage = shelf();
    expect(loadOptions(storage)).toEqual({});
    saveOptions(storage, { ao: 'off', fps: '30' });
    expect(loadOptions(storage)).toEqual({ ao: 'off', fps: '30' });
    expect(loadOptions(shelf({ [OPTIONS_STORAGE]: '{"ao":"forse","nuova":"on","bloom":"off"}' }))).toEqual({ bloom: 'off' });
    for (const text of ['', 'null', '[1]', '{']) expect(loadOptions(shelf({ [OPTIONS_STORAGE]: text }))).toEqual({});
    expect(loadOptions(forbidden)).toEqual({});
  });

  it('una voce forzata vale con qualsiasi qualità, le altre seguono la qualità', () => {
    for (const q of ['ultra', 'high', 'medium', 'low'] as const) {
      expect(detailOf(q)).toEqual(QUALITY[q]);
      expect(detailOf(q, { ao: 'on', shadow: 'off' })).toEqual({ ...QUALITY[q], ao: true, shadow: 0 });
    }
  });

  it('ogni scelta di ogni voce arriva al disegno', () => {
    for (const id of OPTION_IDS) for (const [key, , value] of OPTIONS[id].choices) expect(detailOf('medium', { [id]: key })[id]).toBe(value);
  });

  it('chi chiede la risoluzione piena non ha il tetto di pixel', () => {
    expect(detailOf('low', { scale: '100' })).toMatchObject({ scale: 1, most: Infinity });
  });

  it('scendendo di qualità non si chiede mai di più alla scheda grafica', () => {
    const order = [QUALITY.ultra, QUALITY.high, QUALITY.medium, QUALITY.low];
    for (let i = 1; i < order.length; i++) for (const k of ['scale', 'textures', 'samples', 'shadow', 'far', 'green', 'dust', 'mirror', 'most'] as const) expect(order[i][k]).toBeLessThanOrEqual(order[i - 1][k]);
  });
});

describe('da dove parte l’Automatica', () => {
  const at = (gpu: string, coarse = false, cores = 8) => LADDER[firstStep(gpu, coarse, cores)].quality;
  it('dal meglio su un computer con una scheda vera, a metà con quella integrata, in basso senza scheda', () => {
    expect(at('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)')).toBe('high');
    expect(at('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)')).toBe('medium');
    expect(at('ANGLE (Intel, Intel(R) UHD Graphics (0x00009A60) Direct3D11)')).toBe('low');
    expect(at('Google SwiftShader')).toBe('low');
  });
  it('a metà sui telefoni, iPhone e iPad compresi', () => {
    expect(at('Apple GPU', true, 6)).toBe('medium');
    expect(at('Adreno (TM) 740', true)).toBe('medium');
    expect(at('Mali-G57', true)).toBe('medium');
  });
  it('ogni gradino pesa meno di quello prima e gli ultimi servono solo a restare sopra i 30', () => {
    const load = ({ quality, scale }: (typeof LADDER)[number]) => scale ** 2 * { ultra: 8, high: 4, medium: 2, low: 1 }[quality];
    for (let i = 1; i < LADDER.length; i++) expect(load(LADDER[i])).toBeLessThan(load(LADDER[i - 1]));
    expect(LADDER[URGENT].quality).toBe('low');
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

  it('può partire da metà scala e di lì risalire, se c’è margine', () => {
    const p = new Pace(6, 4, 3);
    expect(p.level).toBe(3);
    run(p, () => 1 / 60, 120);
    expect(p.level).toBe(0);
  });
});
