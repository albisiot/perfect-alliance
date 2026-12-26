/** Duo dinamici (D-086): dati, offerte con il compagno, bonus legati ai ruoli migliori e alla categoria della mossa. */
import { describe, expect, it } from 'vitest';
import { heroBonds, teamMoves, teamSynergies } from '../src/application/selectors.ts';
import { duoPartner, getDerived, getHero, pairKey } from '../src/domain/catalog.ts';
import { assignableHeroes, createRun, getValidRoles, rerollOffer } from '../src/domain/draft.ts';
import { duoRoundsOf, satisfiesCondition } from '../src/domain/offers.ts';
import { streamFor } from '../src/domain/rng.ts';
import { buildTeam, calculateMissionScore } from '../src/domain/simulation.ts';
import { MISSION_TYPES, ROLES, type HeroVariant, type Role, type SynergiesFile } from '../src/domain/types.ts';
import { validateCatalog } from '../src/domain/validation.ts';
import { DEFAULT_RULESET } from '../src/domain/config.ts';
import { autoDraft, EMPTY_SYNERGIES, fixtureData, makeHero, makeMission, rawCopy, realData, type PickPolicy } from './helpers.ts';

const data = realData();
const characterOf = (heroId: string) => getHero(data, heroId).characterId;
const partnersOf = (characterId: string) => (data.bonds.duosOf.get(characterId) ?? []).map((d) => duoPartner(d, characterId));

describe('dati dei duo', () => {
  it('ogni duo ha una mossa con un nome suo e due categorie diverse; tutte le categorie sono rappresentate', () => {
    const { duos } = data.synergies;
    expect(new Set(duos.map((d) => d.move)).size).toBe(duos.length);
    for (const d of duos) expect(new Set(d.missionTypes).size, d.move).toBe(2);
    for (const t of MISSION_TYPES) expect(duos.filter((d) => d.missionTypes.includes(t)).length, t).toBeGreaterThan(30);
  });

  it('ogni duo può funzionare: esistono due ruoli diversi, ognuno fra i migliori del suo eroe', () => {
    const variants = (id: string) => data.heroes.filter((h) => h.characterId === id).map((h) => getDerived(data, h.id).duoRoles);
    const works = (a: Role[], b: Role[]) => a.some((x) => b.some((y) => x !== y));
    const never = data.synergies.duos.filter(({ heroes: [a, b] }) => !variants(a).some((x) => variants(b).some((y) => works(x, y))));
    expect(never.map((d) => d.move)).toEqual([]);
  });

  it('nessuna coppia è insieme duo e rivale', () => {
    expect(data.synergies.duos.filter((d) => data.bonds.rivals.has(pairKey(...d.heroes)))).toEqual([]);
  });

  it('la validazione segnala coppie ripetute, mosse senza nome e categorie sconosciute', () => {
    const raw = rawCopy();
    const [first] = raw.synergies.duos;
    raw.synergies.duos.push({ heroes: [first.heroes[1], first.heroes[0]], move: ' ', missionTypes: ['ballo' as never] });
    const messages = validateCatalog(raw, DEFAULT_RULESET).errors.map((e) => e.message);
    expect(messages).toContain(`Coppia ripetuta: ${first.heroes[1]}–${first.heroes[0]}`);
    expect(messages).toContain('Mossa combinata senza nome');
    expect(messages).toContain('Tipo missione non valido: ballo');
  });
});

describe('offerte con il compagno', () => {
  const duoRounds = (seed: string) => duoRoundsOf({ data, runRng: streamFor(seed, 'offer-run', 'classic') });

  it('i round dei duo sono quelli previsti dal ruleset, mai il primo, e cambiano da una partita all’altra', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const rounds = duoRounds(`ROUND-${i}`);
      expect(rounds.size).toBe(data.ruleset.draft.duoRounds);
      expect(rounds.has(1)).toBe(false);
      rounds.forEach((r) => seen.add(r));
    }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });

  /** Politica che mette ogni eroe nel suo ruolo migliore fra quelli liberi: così i duo possono funzionare. */
  const bestRole: PickPolicy = (run, _, rng) => {
    const heroId = rng.pick(run.currentOffer!.candidates);
    const role = getValidRoles(run, heroId, data).reduce((a, b) => (getHero(data, heroId).roleAffinity[b] > getHero(data, heroId).roleAffinity[a] ? b : a));
    return { heroId, role };
  };

  it('in quei round, se un duo può ancora funzionare, fra le carte c’è il compagno, anche dopo il cambio offerta; tutte rispettano le condizioni', () => {
    let checked = 0;
    let withoutPartner = 0;
    for (let i = 0; i < 16; i++) {
      const seed = `DUO-${i}`;
      const rounds = duoRounds(seed);
      autoDraft(data, seed, 'classic', bestRole, (r) => {
        if (!rounds.has(r.currentOffer!.round)) return;
        const wanted = new Set(r.picks.filter((p) => getDerived(data, p.heroId).duoRoles.includes(p.role)).flatMap((p) => partnersOf(characterOf(p.heroId))));
        const assignable = assignableHeroes(r, data);
        const partners = new Set(assignable.filter((e) => wanted.has(e.hero.characterId) && e.validRoles.some((x) => e.derived.duoRoles.includes(x))).map((e) => e.hero.id));
        if (!partners.size) return void withoutPartner++;
        checked++;
        for (const offer of [r.currentOffer!, rerollOffer(r, data).currentOffer!]) {
          expect(offer.candidates.some((id) => partners.has(id))).toBe(true);
          for (const id of offer.candidates) expect(offer.conditions.every((c) => satisfiesCondition(assignable.find((e) => e.hero.id === id)!, c))).toBe(true);
        }
      });
    }
    // Quasi sempre un compagno c'è: tutti gli eroi hanno almeno un duo (D-089).
    expect(checked).toBeGreaterThan(withoutPartner * 2);
  }, 20_000);

  it('nel primo round nessuna carta è spinta da un duo e la strategia resta deterministica', () => {
    const a = createRun({ runId: 'a', seed: 'DUO-1', modeId: 'classic' }, data);
    expect(createRun({ runId: 'b', seed: 'DUO-1', modeId: 'classic' }, data).currentOffer).toEqual(a.currentOffer);
  });
});

describe('punti dei duo', () => {
  const synergies: SynergiesFile = {
    ...EMPTY_SYNERGIES,
    rules: data.synergies.rules.filter((r) => r.type === 'duoBond' || r.type === 'duoMove' || r.type === 'declaredPairs'),
    duos: [{ heroes: ['a', 'b'], move: 'Prova', missionTypes: ['rescue', 'magic'] }],
    rivals: [['a', 'c']],
  };
  // A e C rendono allo stesso modo ovunque; B ha come ruoli migliori quelli indicati.
  const heroes = (bestOfB: Role[]): HeroVariant[] =>
    ['a', 'b', 'c'].map((id) => makeHero({ id, baseAffinity: 60, affinity: id === 'b' ? Object.fromEntries(bestOfB.map((r) => [r, 90])) : {} }));
  const suited = ROLES.slice(0, 2);
  const scoreOf = (bestOfB: Role[], ids: string[], type: 'rescue' | 'combat') => {
    const mission = makeMission({ id: 'm', type });
    const fx = fixtureData({ heroes: heroes(bestOfB), missions: [mission], synergies });
    return calculateMissionScore(buildTeam(ids.map((heroId, i) => ({ heroId, role: ROLES[i] as Role })), fx), null, mission, fx).synergy.items;
  };
  const delta = (type: 'duoBond' | 'duoMove') => synergies.rules.reduce((s, r) => (r.type === type ? s + r.deltaPerDuo : s), 0);

  it('duo nei ruoli migliori: bonus in ogni missione, mossa combinata solo nelle sue categorie', () => {
    expect(scoreOf(suited, ['a', 'b'], 'combat').map((m) => m.delta)).toEqual([delta('duoBond')]);
    const inMove = scoreOf(suited, ['a', 'b'], 'rescue');
    expect(inMove.map((m) => m.delta)).toEqual([delta('duoBond'), delta('duoMove')]);
    expect(inMove[1].label).toBe('Mossa combinata: Prova (A e B)');
    expect(scoreOf(suited, ['b', 'a'], 'rescue').map((m) => m.delta)).toEqual(inMove.map((m) => m.delta));
  });

  it('se uno dei due non è in un suo ruolo migliore il duo non dà punti; senza compagno nemmeno; i rivali li tolgono comunque', () => {
    expect(scoreOf(ROLES.slice(2, 4), ['a', 'b'], 'rescue')).toEqual([]);
    expect(scoreOf(suited, ['b', 'c'], 'rescue')).toEqual([]);
    expect(scoreOf(suited, ['a', 'c'], 'rescue').every((m) => m.delta < 0)).toBe(true);
  });
});

describe('selettori per l’interfaccia', () => {
  const duo = data.synergies.duos[0];
  const [first, second] = duo.heroes.map((id) => data.heroes.find((h) => h.characterId === id)!);
  const bestRoles = (a: HeroVariant, b: HeroVariant) => {
    for (const x of ROLES) for (const y of ROLES) if (x !== y && getDerived(data, a.id).duoRoles.includes(x) && getDerived(data, b.id).duoRoles.includes(y)) return [x, y] as const;
    return null;
  };

  it('la scheda elenca tutti i duo e i rivali; con la squadra solo quelli già presi', () => {
    expect(heroBonds(first.characterId, data).duos.map((d) => d.partner.characterId)).toContain(second.characterId);
    expect(heroBonds(first.characterId, data, [])).toEqual({ duos: [], rivals: [] });
    const inTeam = heroBonds(first.characterId, data, [{ heroId: second.id, role: 'tank' }]);
    expect(inTeam.duos).toHaveLength(1);
    expect(inTeam.duos[0]).toMatchObject({ move: duo.move, missionTypes: duo.missionTypes });
    const [a, b] = data.synergies.rivals[0];
    const rival = data.heroes.find((h) => h.characterId === b)!;
    expect(heroBonds(a, data, [{ heroId: rival.id, role: 'tank' }]).rivals.map((h) => h.id)).toEqual([rival.id]);
  });

  it('la mossa combinata compare con le sue categorie, a parte dalle sinergie valide sempre', () => {
    const [x, y] = bestRoles(first, second)!;
    const roster = [{ heroId: first.id, role: x }, { heroId: second.id, role: y }];
    expect(teamMoves(roster, data)).toMatchObject([{ move: duo.move, active: true, missionTypes: duo.missionTypes }]);
    const items = teamSynergies(roster, data);
    expect(items.some((m) => m.id.startsWith('duo:'))).toBe(true);
    expect(items.some((m) => m.id.startsWith('duo-move:'))).toBe(false);
  });
});
