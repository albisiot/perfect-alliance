/**
 * Sinergie (sezione 8.1) e abilità passive (sezione 8.2).
 * Le regole sono dati dichiarativi (synergies.json); ogni `type` ha un valutatore registrato qui.
 * Per aggiungere un nuovo tipo di regola: aggiungere il caso a SynergyRule e un valutatore.
 */
import type { GameData, HeroDerived } from './catalog';
import type { HeroVariant, Mission, Modifier, Role, SynergyRule } from './types';

export type TeamMember = { hero: HeroVariant; derived: HeroDerived; role: Role };

export type SynergyContext = {
  data: GameData;
  members: TeamMember[]; // solo slot occupati
  mission: Mission;
};

type Evaluator<T extends SynergyRule> = (rule: T, ctx: SynergyContext) => Modifier[];

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function presentPairs(pairs: [string, string][], members: TeamMember[]): [string, string][] {
  const ids = new Set(members.map((m) => m.hero.characterId));
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (const [a, b] of pairs) {
    const k = pairKey(a, b);
    if (ids.has(a) && ids.has(b) && !seen.has(k)) {
      seen.add(k);
      out.push([a, b]);
    }
  }
  return out;
}

function nameOfCharacter(ctx: SynergyContext, characterId: string): string {
  return ctx.members.find((m) => m.hero.characterId === characterId)?.hero.name ?? characterId;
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
  declaredPairs(rule, ctx) {
    const pairs = presentPairs(ctx.data.synergies[rule.pairs], ctx.members);
    const items = pairs.map(([a, b]) => ({
      id: `${rule.id}:${pairKey(a, b)}`,
      label: `${rule.label}: ${nameOfCharacter(ctx, a)} e ${nameOfCharacter(ctx, b)}`,
      delta: rule.deltaPerPair,
    }));
    return limitItems(items, rule.limit, rule.id, rule.label);
  },
  moralConflict(rule, ctx) {
    const heroes = ctx.members.filter((m) => m.hero.alignment === 'hero');
    const villains = ctx.members.filter((m) => m.hero.alignment === 'villain');
    if (!heroes.length || !villains.length) return [];
    const bonds = new Set(ctx.data.synergies.cooperativeBonds.map(([a, b]) => pairKey(a, b)));
    const unbonded = heroes.some((h) => villains.some((v) => !bonds.has(pairKey(h.hero.characterId, v.hero.characterId))));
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

/** Sinergie indipendenti dalla missione (per la schermata di conferma). */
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
  return evaluateSynergies({ data, members, mission: neutral }, new Set(['complementaryCombos']));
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
