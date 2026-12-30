import { describe, expect, it } from 'vitest';
import { createGameReducer, initialAppState, screenForRun, type Action, type AppState } from '../src/application/gameReducer.ts';
import { categoryPreview, shareText, teamSynergies } from '../src/application/selectors.ts';
import { getValidRoles } from '../src/domain/draft.ts';
import { runMissions } from '../src/domain/missions.ts';
import { dailySeedFor, GAME_MODES, getMode } from '../src/domain/modes.ts';
import { MISSION_TYPES, ROLES, type Role } from '../src/domain/types.ts';
import { assignSpecials, realData } from './helpers.ts';

const data = realData();
const reduce = createGameReducer(data);
const apply = (s: AppState, ...actions: Action[]) => actions.reduce(reduce, s);

function draftToConfirmation(seed = 'REDUCER'): AppState {
  let s = apply(initialAppState, { type: 'NEW_RUN', runId: `r-${seed}`, seed, modeId: 'classic' });
  while (s.screen === 'draft') {
    const heroId = s.run!.currentOffer!.candidates[0];
    s = apply(s, { type: 'SELECT_CANDIDATE', heroId }, { type: 'SELECT_ROLE', role: getValidRoles(s.run!, heroId, data)[0] }, { type: 'CONFIRM_PICK' });
  }
  return s;
}

/** Fino alla conferma con le abilità speciali già assegnate: si può simulare. */
function readyToSimulate(seed?: string): AppState {
  const s = draftToConfirmation(seed);
  return { ...s, run: assignSpecials(s.run!) };
}

describe('Macchina a stati home → draft → conferma → simulazione → risultati', () => {
  it('percorso completo', () => {
    let s = readyToSimulate();
    expect(s.screen).toBe('confirmation');
    expect(s.run!.picks).toHaveLength(5);
    s = apply(s, { type: 'START_SIMULATION' });
    expect(s.screen).toBe('simulating');
    expect(s.result!.missions).toHaveLength(100);
    s = apply(s, { type: 'SHOW_RESULTS' });
    expect(s.screen).toBe('results');
    expect(screenForRun(s.run)).toBe('results');
  });

  it('doppia conferma e doppia simulazione sono ignorate', () => {
    const conf = readyToSimulate('DOUBLE');
    expect(apply(conf, { type: 'CONFIRM_PICK' })).toBe(conf);
    const sim = apply(conf, { type: 'START_SIMULATION' });
    expect(apply(sim, { type: 'START_SIMULATION' })).toBe(sim);
  });

  it('conferma senza ruolo o con candidato non offerto non cambia lo stato', () => {
    const s = apply(initialAppState, { type: 'NEW_RUN', runId: 'x', seed: 'GUARD', modeId: 'classic' });
    expect(apply(s, { type: 'CONFIRM_PICK' })).toBe(s);
    expect(apply(s, { type: 'SELECT_CANDIDATE', heroId: 'non-offerto' })).toBe(s);
    const heroId = s.run!.currentOffer!.candidates[0];
    const sel = apply(s, { type: 'SELECT_CANDIDATE', heroId });
    const invalid = ROLES.find((r) => !getValidRoles(s.run!, heroId, data).includes(r)) as Role | undefined;
    if (invalid) expect(apply(sel, { type: 'SELECT_ROLE', role: invalid })).toBe(sel);
  });

  it('un tocco sul ruolo illuminato sceglie e conferma (PICK_ROLE)', () => {
    const s = apply(initialAppState, { type: 'NEW_RUN', runId: 'x', seed: 'PICK', modeId: 'classic' });
    const heroId = s.run!.currentOffer!.candidates[0];
    const valid = getValidRoles(s.run!, heroId, data);
    // Senza eroe selezionato non succede nulla.
    expect(apply(s, { type: 'PICK_ROLE', role: valid[0] })).toBe(s);
    const sel = apply(s, { type: 'SELECT_CANDIDATE', heroId });
    // Un ruolo non valido non conferma e lascia la selezione com'era.
    const invalid = ROLES.find((r) => !valid.includes(r));
    if (invalid) expect(apply(sel, { type: 'PICK_ROLE', role: invalid })).toBe(sel);
    const picked = apply(sel, { type: 'PICK_ROLE', role: valid[valid.length - 1] });
    expect(picked.run!.picks).toEqual([{ heroId, role: valid[valid.length - 1] }]);
    expect(picked.selectedHeroId).toBeNull();
    expect(picked.selectedRole).toBeNull();
    expect(picked.run!.currentOffer!.round).toBe(2);
    // Stesso risultato del percorso in due passi (seleziona ruolo, poi conferma).
    const twoSteps = apply(sel, { type: 'SELECT_ROLE', role: valid[valid.length - 1] }, { type: 'CONFIRM_PICK' });
    expect(picked.run).toEqual(twoSteps.run);
  });

  it('con un solo ruolo valido il ruolo viene preselezionato', () => {
    for (let i = 0; i < 40; i++) {
      const s = apply(initialAppState, { type: 'NEW_RUN', runId: 'x', seed: `ONE-${i}`, modeId: 'classic' });
      for (const id of s.run!.currentOffer!.candidates) {
        const roles = getValidRoles(s.run!, id, data);
        const sel = apply(s, { type: 'SELECT_CANDIDATE', heroId: id });
        expect(sel.selectedRole).toBe(roles.length === 1 ? roles[0] : null);
      }
    }
  });

  it('errori di dominio diventano messaggi, senza perdere lo stato', () => {
    const conf = draftToConfirmation('ERR');
    const bad = apply(conf, { type: 'SET_CAPTAIN', heroId: 'non-in-squadra' });
    expect(bad.error).toMatch(/non fa parte/);
    expect(bad.run).toBe(conf.run);
    expect(apply(bad, { type: 'DISMISS_ERROR' }).error).toBeNull();
  });

  it('rigioca seed: stessa seed, nuova partita, stessa prima offerta', () => {
    const s = draftToConfirmation('REPLAY');
    const replay = apply(s, { type: 'REPLAY_SEED', runId: 'nuovo' });
    expect(replay.screen).toBe('draft');
    expect(replay.run!.seed).toBe('REPLAY');
    expect(replay.run!.runId).toBe('nuovo');
    expect(replay.run!.currentOffer).toEqual(s.run!.offerHistory[0]);
  });

  it('abbandono e navigazione', () => {
    const s = draftToConfirmation('NAV');
    expect(apply(s, { type: 'NAVIGATE', screen: 'catalog' }).screen).toBe('catalog');
    expect(apply(s, { type: 'ABANDON_RUN' })).toEqual(initialAppState);
  });

  it('la rivincita (D-101) porta nell’arena solo contro un superboss della partita finita, e il risultato resta lo stesso', () => {
    const s = apply(readyToSimulate('DUELLO'), { type: 'START_SIMULATION' }, { type: 'SHOW_RESULTS' });
    const boss = s.result!.missions.find((m) => m.type === 'superboss')!.missionId;
    const other = s.result!.missions.find((m) => m.type !== 'superboss')!.missionId;
    const duel = apply(s, { type: 'START_DUEL', missionId: boss });
    expect(duel).toEqual({ ...s, screen: 'arena', duel: boss });
    expect(apply(s, { type: 'START_DUEL', missionId: other })).toBe(s);
    expect(apply(initialAppState, { type: 'START_DUEL', missionId: boss })).toBe(initialAppState);
    expect(apply(duel, { type: 'SHOW_RESULTS' }).result).toBe(s.result);
    // Andando nell'arena da un'altra parte si trovano le missioni di sempre.
    expect(apply(duel, { type: 'NAVIGATE', screen: 'arena' }).duel).toBeNull();
  });

  it('la missione sul campo (D-104) si gioca a squadra pronta o dai risultati, e le 100 missioni vengono identiche', () => {
    const ready = readyToSimulate('CAMPO');
    const straight = apply(ready, { type: 'START_SIMULATION' });
    const out = apply(ready, { type: 'START_FIELD', missionId: 'deliver', twist: 'swarm' });
    expect(out).toEqual({ ...ready, screen: 'arena', field: { missionId: 'deliver', twist: 'swarm' } });
    expect(apply(out, { type: 'START_SIMULATION' })).toEqual(straight);
    // Uscendo a metà la partita resta dov'era.
    expect(apply(out, { type: 'NAVIGATE', screen: 'home' })).toEqual({ ...ready, screen: 'home' });

    const results = apply(straight, { type: 'SHOW_RESULTS' });
    const again = apply(results, { type: 'START_DUEL', missionId: results.result!.missions.find((m) => m.type === 'superboss')!.missionId }, { type: 'SHOW_RESULTS' }, { type: 'START_FIELD', missionId: 'superboss-03', twist: null });
    expect(again).toMatchObject({ screen: 'arena', field: { missionId: 'superboss-03', twist: null }, duel: null });
    expect(again.result).toBe(results.result);
    expect(apply(again, { type: 'SHOW_RESULTS' })).toMatchObject({ screen: 'results', field: null });

    expect(apply(ready, { type: 'START_FIELD', missionId: 'combat-001', twist: null })).toBe(ready);
    expect(apply(initialAppState, { type: 'START_FIELD', missionId: 'deliver', twist: 'swarm' })).toBe(initialAppState);
    const unready = { ...ready, run: { ...ready.run!, picks: ready.run!.picks.map(({ special: _, ...p }) => p) } };
    expect(apply(unready, { type: 'START_FIELD', missionId: 'deliver', twist: 'swarm' })).toBe(unready);
  });
});

describe('Modalità', () => {
  it('registro con modalità P0/P1 disponibili e P2 non disponibili', () => {
    expect(getMode('classic').available).toBe(true);
    expect(GAME_MODES.filter((m) => m.priority === 'P2').every((m) => !m.available)).toBe(true);
    expect(() => getMode('sconosciuta')).toThrow();
  });

  it('Daily: seed derivata dalla data UTC', () => {
    expect(dailySeedFor('2026-12-14T23:59:00.000Z')).toBe('DAILY-2026-12-14');
  });
});

describe('Selettori', () => {
  it('anteprima per categoria, sinergie e testo di condivisione', () => {
    const s = apply(readyToSimulate('SEL'), { type: 'START_SIMULATION' });
    const preview = categoryPreview(s.run!.picks, data, runMissions(s.run!.seed, data));
    expect(preview.map((p) => p.type)).toEqual([...MISSION_TYPES]);
    for (const p of preview) {
      expect(p.bestContribution).toBeGreaterThan(0);
      expect(p.coveredMissions).toBeLessThanOrEqual(p.missionsWithRequirements);
    }
    expect(Array.isArray(teamSynergies(s.run!.picks, data))).toBe(true);
    const roleNames = Object.fromEntries(data.taxonomy.roles.map((r) => [r.id, r.name])) as Record<Role, string>;
    const text = shareText(s.result!, data, roleNames, 'Perfect Alliance');
    expect(text).toContain(`${s.result!.analysis.wins}-${s.result!.analysis.losses}`);
    expect(text).toContain('SEL');
    // Versione semplificata (seed e statistiche avanzate nascosti): niente seed né successi attesi.
    const simple = shareText(s.result!, data, roleNames, 'Perfect Alliance', { seed: false, expected: false });
    expect(simple).toContain(`${s.result!.analysis.wins}-${s.result!.analysis.losses}`);
    expect(simple).not.toContain('SEL');
    expect(simple).not.toContain('attese');
    expect(simple.split('\n')).toHaveLength(2);
  });
});
