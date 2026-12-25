import { describe, expect, it } from 'vitest';
import { tagLabel } from '../src/ui/format.ts';
import { realData } from './helpers.ts';

const data = realData();

describe('nomi leggibili dei tag (D-088)', () => {
  it('fazioni e origini chieste dalle passive hanno il nome italiano, non il codice', () => {
    expect(tagLabel(data, 'faction:star_legion')).toBe('fazione Legione Stellare');
    expect(tagLabel(data, 'origin:psychic')).toBe('origine Psichica');
    expect(tagLabel(data, 'plants')).toBe('Piante');
  });

  it('nessuna passiva del catalogo mostra un tag senza nome', () => {
    const { factions, origins, missionTags } = data.taxonomy;
    const known = new Set([
      ...factions.map((f) => `faction:${f.id}`),
      ...origins.map((o) => `origin:${o.id}`),
      ...Object.keys(data.tagLabels),
      ...Object.keys(missionTags),
    ]);
    const tags = data.heroes.flatMap((h) => [...(h.passive.requiredAllyTags ?? []), ...(h.passive.requiredMissionTags ?? [])]);
    expect(tags.filter((t) => !known.has(t))).toEqual([]);
  });
});
