import { describe, expect, it } from 'vitest';
import heroesFile from '../src/data/heroes.json';
import { hasPiece } from '../src/arena/cinema3/library';
import { MATTER3 } from '../src/arena/cinema3/matter';
import { BASE_PIECES, CINEMA3_IDS, specOf } from '../src/arena/cinema3/scheda';
import { SLOTS } from '../src/arena/cinema3/spec';
import { FOE_LOOKS } from '../src/arena/foe-looks';

const heroes = (heroesFile as unknown as { heroes: { id: string }[] }).heroes;

describe('Cinema 3.0: schede estetiche', () => {
  it('ogni eroe, nemico e boss ha la sua scheda', () => {
    const ids = new Set(CINEMA3_IDS);
    for (const { id } of heroes) expect(ids.has(id), id).toBe(true);
    for (const id of Object.keys(FOE_LOOKS)) expect(ids.has(id), id).toBe(true);
  });

  it('ogni scheda usa solo pezzi, colori e materiali che esistono', () => {
    const bad: string[] = [];
    for (const id of CINEMA3_IDS) {
      const spec = specOf(id);
      if (spec.id !== id) bad.push(`${id}: id ${spec.id}`);
      for (const u of spec.uses) {
        if (!hasPiece(u.piece)) bad.push(`${id}: manca il pezzo ${u.piece}`);
        for (const s of SLOTS) { const t = u.tones[s]; if (t && (!(t.matter in MATTER3) || !(t.color >= 0 && t.color <= 0xffffff))) bad.push(`${id}: ${u.piece}.${s} ${t.matter} ${t.color}`); }
      }
      for (const l of spec.paint.layers) if (l.matter && !(l.matter in MATTER3)) bad.push(`${id}: disegno ${l.matter}`);
      if (!(spec.scale > 0.5 && spec.scale < 3)) bad.push(`${id}: scala ${spec.scale}`);
      if (new Set(spec.uses.map((u) => u.piece)).size !== spec.uses.length) bad.push(`${id}: pezzo doppio`);
    }
    expect(bad).toEqual([]);
  });

  it('la stessa scheda esce sempre uguale', () => {
    for (const id of ['barbagianni', 'lucerna', 'tiranno']) expect(JSON.stringify(specOf(id))).toBe(JSON.stringify(specOf(id)));
    expect(BASE_PIECES.every(hasPiece)).toBe(true);
  });
});
