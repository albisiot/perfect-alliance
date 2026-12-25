/**
 * Sinergie (sezione 8.1) e abilità passive (sezione 8.2).
 * Le regole sono dati dichiarativi (synergies.json); ogni `type` ha un valutatore registrato qui.
 * Per aggiungere un nuovo tipo di regola: aggiungere il caso a SynergyRule e un valutatore.
 */
import { pairKey, type GameData, type HeroDerived } from './catalog';
import type { Duo, HeroVariant, Mission, Modifier, Role, SynergyRule } from './types';

export type TeamMember = { hero: HeroVariant; derived: HeroDerived; role: Role };

export type SynergyContext = {
  data: GameData;
  members: TeamMember[]; // solo slot occupati
  mission: Mission;
};

type Evaluator<T extends SynergyRule> = (rule: T, ctx: SynergyContext) => Modifier[];

type MemberPair = { key: string; a: TeamMember; b: TeamMember };

/** Coppie di compagni di squadra con la loro chiave (`pairKey`), nell'ordine della squadra. */
function memberPairs(members: TeamMember[]): MemberPair[] {
  return members.flatMap((a, i) => members.slice(i + 1).map((b) => ({ key: pairKey(a.hero.characterId, b.hero.characterId), a, b })));
}

/** Duo formati dalla squadra; `active` se ognuno dei due è in uno dei suoi ruoli migliori (`duoRoles`): solo allora danno punti. */
export type PresentDuo = MemberPair & { duo: Duo; active: boolean };

export function presentDuos(data: GameData, members: TeamMember[]): PresentDuo[] {
  return memberPairs(members).flatMap((p) => {
    const duo = data.bonds.duos.get(p.key);
    return duo ? [{ ...p, duo, active: [p.a, p.b].every((m) => m.derived.duoRoles.includes(m.role)) }] : [];
  });
}

/** Applica un limite (positivo o negativo) a una lista di modificatori, aggiungendo una voce di riconciliazione. */
function limitItems(items: Modifier[], limit: number, id: string, label: string): Modifier[] {
  const total = items.reduce((s, i) => s + i.delta, 0);
  const capped = limit >= 0 ? Math.min(total, limit) : Math.max(total, limit);
  if (capped === total) return items;
  return [...items, { id: `${id}:limit`, label: `${label}: limite ${limit > 0 ? '+' : ''}${limit}`, delta: capped - total }];
}

const evaluators: { [K in SynergyRule['type']]: Evaluator<Extract<SynergyRule, { type: K }>> } = {
  sharedFaction(rule, ctx) {
    const generic = new Set(ctx.data.taxonomy.factions.filter((f) => f.generic).map((f) => f.id));
    const counts = new Map<string, number>();
    for (const m of ctx.members) for (const f of new Set(m.hero.factionIds)) if (!generic.has(f)) counts.set(f, (counts.get(f) ?? 0) + 1);
    let best: { id: string; n: number } | null = null;
    for (const [id, n] of [...counts.entries()].sort()) if (!best || n > best.n) best = { id, n };
    if (!best || best.n < rule.minMembers) return [];
    const name = ctx.data.taxonomy.factions.find((f) => f.id === best!.id)?.name ?? best.id;
    return [{ id: rule.id, label: `${rule.label} (${name}, ${best.n} membri)`, delta: rule.delta }];
  },
  duoBond(rule, ctx) {
    const items = presentDuos(ctx.data, ctx.members)
      .filter(({ active }) => active)
      .map(({ key, a, b }) => ({ id: `${rule.id}:${key}`, label: `${rule.label}: ${a.hero.name} e ${b.hero.name}`, delta: rule.deltaPerDuo }));
    return limitItems(items, rule.limit, rule.id, rule.label);
  },
  duoMove(rule, ctx) {
    const items = presentDuos(ctx.data, ctx.members)
      .filter(({ active, duo }) => active && duo.missionTypes.includes(ctx.mission.type))
      .map(({ key, duo, a, b }) => ({ id: `${rule.id}:${key}`, label: `${rule.label}: ${duo.move} (${a.hero.name} e ${b.hero.name})`, delta: rule.deltaPerDuo }));
    return limitItems(items, rule.limit, rule.id, rule.label);
  },
  declaredPairs(rule, ctx) {
    const items = memberPairs(ctx.members)
      .filter((p) => ctx.data.bonds[rule.pairs].has(p.key))
      .map(({ key, a, b }) => ({ id: `${rule.id}:${key}`, label: `${rule.label}: ${a.hero.name} e ${b.hero.name}`, delta: rule.deltaPerPair }));
    return limitItems(items, rule.limit, rule.id, rule.label);
  },
  moralConflict(rule, ctx) {
    const heroes = ctx.members.filter((m) => m.hero.alignment === 'hero');
    const villains = ctx.members.filter((m) => m.hero.alignment === 'villain');
    if (!heroes.length || !villains.length) return [];
    const unbonded = heroes.some((h) => villains.some((v) => !ctx.data.bonds.cooperative.has(pairKey(h.hero.characterId, v.hero.characterId))));
    return unbonded ? [{ id: rule.id, label: rule.label, delta: rule.delta }] : [];
  },
  captainFitCrowd(rule, ctx) {
    const leaders = ctx.members.filter((m) => m.derived.captainFit >= rule.threshold);
    return leaders.length >= rule.minMembers ? [{ id: rule.id, label: `${rule.label} (${leaders.length})`, delta: rule.delta }] : [];
  },
  distinctPowerFamilies(rule, ctx) {
    const families = new Set(ctx.members.flatMap((m) => m.derived.categories));
    return families.size >= rule.min ? [{ id: rule.id, label: `${rule.label} (${families.size} famiglie)`, delta: rule.delta }] : [];
  },
  complementaryCombos(rule, ctx) {
    const items: Modifier[] = [];
    for (const combo of ctx.data.synergies.combos) {
      if (!combo.missionTypes.includes(ctx.mission.type)) continue;
      if (combo.missionTags?.some((t) => !ctx.mission.tags.includes(t))) continue;
      const hasA = ctx.members.filter((m) => m.derived.powerTags.some((t) => combo.tagsA.includes(t)));
      const hasB = ctx.members.filter((m) => m.derived.powerTags.some((t) => combo.tagsB.includes(t)));
      const ok = hasA.some((a) => hasB.some((b) => a.hero.id !== b.hero.id));
      if (ok) items.push({ id: `${rule.id}:${combo.id}`, label: `${rule.label}: ${combo.label}`, delta: rule.deltaPerCombo });
    }
    return limitItems(items, rule.limit, rule.id, rule.label);
  },
};

/** Modificatori di sinergia per una missione (prima del cap complessivo). */
export function evaluateSynergies(ctx: SynergyContext, skipTypes: ReadonlySet<SynergyRule['type']> = new Set()): Modifier[] {
  const out: Modifier[] = [];
  for (const rule of ctx.data.synergies.rules) {
    if (skipTypes.has(rule.type)) continue;
    const ev = evaluators[rule.type] as Evaluator<SynergyRule> | undefined;
    if (!ev) throw new Error(`Tipo di regola di sinergia non supportato: ${rule.type}`);
    out.push(...ev(rule, ctx));
  }
  return out;
}

/** Regole che dipendono dalla missione: fuori dalle sinergie di squadra mostrate prima della simulazione. */
const MISSION_RULES: ReadonlySet<SynergyRule['type']> = new Set(['complementaryCombos', 'duoMove']);

/** Punti di una regola dei duo (0 se il catalogo non la usa), per mostrarli nell'interfaccia. */
export function duoDelta(data: GameData, type: 'duoBond' | 'duoMove'): number {
  return data.synergies.rules.reduce((s, r) => (r.type === type ? s + r.deltaPerDuo : s), 0);
}

/** Sinergie indipendenti dalla missione (per il draft e la schermata di conferma). */
export function evaluateTeamSynergies(data: GameData, members: TeamMember[]): Modifier[] {
  const neutral: Mission = {
    id: '__team__',
    title: '',
    type: 'combat',
    difficulty: 50,
    tags: [],
    requiredPowerTags: [],
    utilityWeights: {},
    statWeights: {},
    primaryRoles: [],
  };
  return evaluateSynergies({ data, members, mission: neutral }, MISSION_RULES);
}

/** Passive attive: al massimo una attivazione per eroe; i tag alleati sono verificati solo sui compagni. */
export function evaluatePassives(ctx: SynergyContext): Modifier[] {
  const out: Modifier[] = [];
  for (const m of ctx.members) {
    if (passiveApplies(m, ctx)) {
      const p = m.hero.passive;
      out.push({ id: `passive:${m.hero.id}:${p.id}`, label: `${m.hero.name} — ${p.name}`, delta: p.scoreDelta });
    }
  }
  return out;
}

export function passiveApplies(owner: TeamMember, ctx: SynergyContext): boolean {
  const p = owner.hero.passive;
  if (!p.missionTypes.includes(ctx.mission.type)) return false;
  if (p.requiredMissionTags?.some((t) => !ctx.mission.tags.includes(t))) return false;
  if (p.requiredAllyTags?.length) {
    const allyTags = new Set(ctx.members.filter((m) => m.hero.id !== owner.hero.id).flatMap((m) => m.derived.allyTags));
    if (p.requiredAllyTags.some((t) => !allyTags.has(t))) return false;
  }
  return true;
}
