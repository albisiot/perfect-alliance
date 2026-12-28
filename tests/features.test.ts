import { describe, expect, it } from 'vitest';
import { GAME_MODES } from '../src/domain/modes.ts';
import { DEFAULT_MODE_ID, devFromSearch, FEATURES, isModeVisible, PLAYER_FEATURES, roadmap, visibleModes, type FeatureSettings } from '../src/ui/features.ts';

describe('funzioni visibili ai giocatori (D-031)', () => {
  it('le modalità visibili esistono, sono disponibili e comprendono quella di partenza', () => {
    expect(PLAYER_FEATURES.modes.length).toBeGreaterThan(0);
    for (const id of PLAYER_FEATURES.modes) expect(GAME_MODES.find((m) => m.id === id)?.available).toBe(true);
    expect(isModeVisible(DEFAULT_MODE_ID, PLAYER_FEATURES)).toBe(true);
    expect(visibleModes(PLAYER_FEATURES).map((m) => m.id)).toEqual(GAME_MODES.filter((m) => PLAYER_FEATURES.modes.includes(m.id)).map((m) => m.id));
  });

  it('una modalità non ancora realizzata non diventa visibile anche se elencata', () => {
    const f: FeatureSettings = { ...PLAYER_FEATURES, modes: ['classic', 'boss-rush'] };
    expect(isModeVisible('boss-rush', f)).toBe(false);
    expect(visibleModes(f).map((m) => m.id)).toEqual(['classic']);
  });

  it('senza ?dev nei test vale la versione dei giocatori', () => {
    expect(FEATURES).toBe(PLAYER_FEATURES);
  });

  it('riconosce ?dev nell’indirizzo', () => {
    expect(devFromSearch('?dev')).toBe(true);
    expect(devFromSearch('?dev=1')).toBe(true);
    expect(devFromSearch('?a=2&dev')).toBe(true);
    expect(devFromSearch('')).toBe(false);
    expect(devFromSearch('?dev=0')).toBe(false);
    expect(devFromSearch('?dev=false')).toBe(false);
    expect(devFromSearch('?developer')).toBe(false);
  });

  it('«In arrivo» elenca le funzioni pronte ma nascoste e le modalità future', () => {
    const r = roadmap(PLAYER_FEATURES);
    const hidden = GAME_MODES.filter((m) => m.available && !PLAYER_FEATURES.modes.includes(m.id)).map((m) => m.id);
    expect(r.ready.map((e) => e.id)).toEqual([...hidden, ...(PLAYER_FEATURES.seeds ? [] : ['seeds']), ...(PLAYER_FEATURES.catalog ? [] : ['catalog'])]);
    expect(r.modes.map((e) => e.id)).toEqual(GAME_MODES.filter((m) => !m.available).map((m) => m.id));
    expect(r.ideas.length).toBeGreaterThan(0);
    const ids = [...r.ready, ...r.modes, ...r.ideas].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('una funzione attivata sparisce da «In arrivo»', () => {
    const all: FeatureSettings = { modes: GAME_MODES.filter((m) => m.available).map((m) => m.id), seeds: true, advancedStats: true, versionInfo: true, catalog: true, draftCardDetails: true, arena: true, heroModel: true };
    expect(roadmap(all).ready).toEqual([]);
    expect(roadmap({ ...PLAYER_FEATURES, modes: [...PLAYER_FEATURES.modes, 'daily'] }).ready.map((e) => e.id)).not.toContain('daily');
  });
});
