/**
 * Validazione del catalogo all'avvio e in fase di build (npm run validate:data).
 * Gli errori bloccano; gli avvisi documentano lacune (es. poteri senza tag).
 */
import type { Ruleset } from './config';
import { buildGameData, pairKey, resolvePowerTags, type GameData, type RawCatalog } from './catalog';
import { canCompleteRoster } from './matching';
import {
  ALIGNMENTS,
  MISSION_TYPES,
  POWER_TIERS,
  RARITIES,
  ROLES,
  STAT_KEYS,
  UTILITY_KEYS,
  type MissionType,
} from './types';

export type ValidationIssue = { path: string; message: string };
export type ValidationResult = {
  ok: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  /** Poteri del master senza alcun tag funzionale derivato. */
  untaggedPowers: string[];
};

const WEIGHT_TOLERANCE = 1e-6;

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

export function validateCatalog(raw: RawCatalog, ruleset: Ruleset): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const warn = (path: string, message: string) => warnings.push({ path, message });

  const { taxonomy, powers, powerTags, heroes, missions, synergies } = raw;

  // --- Tassonomia --------------------------------------------------------
  const ids = (list: { id: string }[], path: string) => {
    const s = new Set<string>();
    list.forEach((e, i) => {
      if (!e.id) err(`${path}[${i}]`, 'ID mancante');
      if (s.has(e.id)) err(`${path}[${i}]`, `ID duplicato: ${e.id}`);
      s.add(e.id);
    });
    return s;
  };
  const universeIds = ids(taxonomy.universes, 'taxonomy.universes');
  const factionIds = ids(taxonomy.factions, 'taxonomy.factions');
  const originIds = ids(taxonomy.origins, 'taxonomy.origins');
  const categoryIds = ids(taxonomy.powerCategories, 'taxonomy.powerCategories');
  ids(taxonomy.rarities, 'taxonomy.rarities');
  const missionTagIds = new Set(Object.keys(taxonomy.missionTags));
  for (const r of taxonomy.rarities) if (!RARITIES.includes(r.id as never)) err('taxonomy.rarities', `Rarità non supportata dal motore: ${r.id}`);

  // --- Poteri -------------------------------------------------------------
  const powerIds = new Set<string>();
  powers.powers.forEach((p, i) => {
    const path = `powers[${i}:${p.id}]`;
    if (!p.id) err(path, 'ID mancante');
    if (powerIds.has(p.id)) err(path, `ID potere duplicato: ${p.id}`);
    powerIds.add(p.id);
    if (!categoryIds.has(p.categoryId)) err(path, `Categoria sconosciuta: ${p.categoryId}`);
    if (!RARITIES.includes(p.rarity)) err(path, `Rarità non valida: ${p.rarity}`);
    if (!STAT_KEYS.includes(p.primaryStat)) err(path, `Statistica primaria non valida: ${p.primaryStat}`);
    for (const u of UTILITY_KEYS) {
      const v = p.utility?.[u];
      if (!isInt(v) || v < 0 || v > 100) err(path, `Utilità ${u} fuori intervallo 0–100: ${v}`);
    }
    if (Object.keys(p.utility ?? {}).some((k) => !UTILITY_KEYS.includes(k as never))) err(path, 'Chiave di utilità sconosciuta');
  });
  for (const p of powers.powers) {
    for (const ref of [...p.complementaryIds, ...p.antagonistIds]) {
      if (!powerIds.has(ref)) err(`powers[${p.id}]`, `Riferimento a potere inesistente: ${ref}`);
    }
  }
  if (powers.meta.count !== powers.powers.length) err('powers.meta', `Conteggio dichiarato ${powers.meta.count} ≠ effettivo ${powers.powers.length}`);

  // --- Tag dei poteri -----------------------------------------------------
  for (const key of [...Object.keys(powerTags.add), ...Object.keys(powerTags.replace)]) {
    if (!powerIds.has(key)) err(`power-tags[${key}]`, 'Mapping verso un potere inesistente');
  }
  for (const key of Object.keys(powerTags.categoryTags)) if (!categoryIds.has(key)) err(`power-tags.categoryTags[${key}]`, 'Categoria inesistente');
  const resolvedTags = resolvePowerTags(powers.powers, powerTags);
  const tagVocabulary = new Set<string>();
  resolvedTags.forEach((tags) => tags.forEach((t) => tagVocabulary.add(t)));
  for (const t of tagVocabulary) if (!powerTags.labels[t]) warn(`power-tags.labels`, `Tag senza etichetta: ${t}`);
  const untaggedPowers = [...resolvedTags.entries()].filter(([, t]) => t.length === 0).map(([id]) => id);
  if (untaggedPowers.length) warn('power-tags', `${untaggedPowers.length} poteri del master non hanno ancora tag funzionali (non danno copertura alle missioni)`);

  // --- Eroi ---------------------------------------------------------------
  const heroIds = new Set<string>();
  const characterIds = new Set<string>();
  const specialNames = new Set<string>();
  const { min: smin, max: smax } = ruleset.stats;
  const isAllyTagKnown = (t: string) => {
    const [prefix, value] = t.includes(':') ? t.split(':', 2) : ['', t];
    switch (prefix) {
      case '':
        return tagVocabulary.has(value);
      case 'faction':
        return factionIds.has(value);
      case 'origin':
        return originIds.has(value);
      case 'alignment':
        return ALIGNMENTS.includes(value as never);
      case 'tier':
        return POWER_TIERS.includes(value as never);
      case 'universe':
        return universeIds.has(value);
      default:
        return false;
    }
  };
  heroes.heroes.forEach((h, i) => {
    const path = `heroes[${i}:${h.id}]`;
    if (!h.id) err(path, 'ID mancante');
    if (heroIds.has(h.id)) err(path, `ID eroe duplicato: ${h.id}`);
    heroIds.add(h.id);
    if (!h.characterId) err(path, 'characterId mancante');
    characterIds.add(h.characterId);
    if (!h.name?.trim()) err(path, 'Nome mancante');
    const special = h.specialName?.trim().toLowerCase();
    if (!special) err(path, "Nome dell'abilità speciale mancante");
    else if (specialNames.has(special)) err(path, `Nome dell'abilità speciale ripetuto: ${h.specialName}`);
    specialNames.add(special);
    if (!universeIds.has(h.universeId)) err(path, `Universo sconosciuto: ${h.universeId}`);
    if (!h.factionIds?.length) err(path, 'Almeno una fazione richiesta');
    h.factionIds?.forEach((f) => !factionIds.has(f) && err(path, `Fazione sconosciuta: ${f}`));
    if (new Set(h.factionIds).size !== h.factionIds?.length) err(path, 'Fazioni duplicate');
    if (!h.originIds?.length) err(path, 'Almeno un\'origine richiesta');
    h.originIds?.forEach((o) => !originIds.has(o) && err(path, `Origine sconosciuta: ${o}`));
    if (!ALIGNMENTS.includes(h.alignment)) err(path, `Allineamento non valido: ${h.alignment}`);
    if (!POWER_TIERS.includes(h.powerTier)) err(path, `Fascia di potenza non valida: ${h.powerTier}`);

    const statKeys = Object.keys(h.stats ?? {});
    for (const k of statKeys) if (!STAT_KEYS.includes(k as never)) err(path, `Statistica sconosciuta: ${k}`);
    for (const k of STAT_KEYS) {
      const v = h.stats?.[k];
      if (!isInt(v) || v < smin || v > smax) err(path, `Statistica ${k} non valida (intero ${smin}–${smax} atteso): ${v}`);
    }

    const affKeys = Object.keys(h.roleAffinity ?? {});
    for (const k of affKeys) if (!ROLES.includes(k as never)) err(path, `Ruolo sconosciuto in affinità: ${k}`);
    for (const r of ROLES) {
      const v = h.roleAffinity?.[r];
      if (!isInt(v) || v < 0 || v > 100) err(path, `Affinità ${r} non valida (intero 0–100): ${v}`);
    }
    if (!ROLES.some((r) => (h.roleAffinity?.[r] ?? 0) >= ruleset.roles.minAffinity)) err(path, 'Nessun ruolo assegnabile (affinità minima non raggiunta)');

    const seenPowers = new Set<string>();
    if (!h.powers?.length) warn(path, 'Eroe senza poteri: non darà copertura alle missioni');
    h.powers?.forEach((a) => {
      if (!powerIds.has(a.powerId)) err(path, `Potere inesistente: ${a.powerId}`);
      if (seenPowers.has(a.powerId)) err(path, `Potere duplicato: ${a.powerId}`);
      seenPowers.add(a.powerId);
      if (!isInt(a.mastery) || a.mastery < ruleset.mastery.min || a.mastery > ruleset.mastery.max) {
        err(path, `Padronanza di ${a.powerId} non valida (intero ${ruleset.mastery.min}–${ruleset.mastery.max}): ${a.mastery}`);
      }
      const p = powers.powers.find((x) => x.id === a.powerId);
      if (p && ruleset.draft.excludedRarities.includes(p.rarity)) warn(path, `Potere di rarità ${p.rarity} (${p.id}): eroe escluso dal draft standard`);
    });

    const ps = h.passive;
    if (!ps?.id || !ps.name) err(path, 'Passiva incompleta');
    else {
      if (!ps.missionTypes?.length) err(path, 'Passiva senza tipi di missione');
      ps.missionTypes?.forEach((t) => !MISSION_TYPES.includes(t) && err(path, `Tipo missione non valido nella passiva: ${t}`));
      ps.requiredMissionTags?.forEach((t) => !missionTagIds.has(t) && err(path, `Tag missione sconosciuto nella passiva: ${t}`));
      ps.requiredAllyTags?.forEach((t) => !isAllyTagKnown(t) && err(path, `Tag alleato sconosciuto nella passiva: ${t}`));
      if (!isInt(ps.scoreDelta) || ps.scoreDelta < ruleset.passiveDelta.min || ps.scoreDelta > ruleset.passiveDelta.max) {
        err(path, `scoreDelta della passiva fuori intervallo ${ruleset.passiveDelta.min}..${ruleset.passiveDelta.max}: ${ps.scoreDelta}`);
      }
    }
  });

  // --- Missioni -----------------------------------------------------------
  const missionIds = new Set<string>();
  const titles = new Set<string>();
  const countByType = new Map<MissionType, number>();
  missions.missions.forEach((m, i) => {
    const path = `missions[${i}:${m.id}]`;
    if (missionIds.has(m.id)) err(path, `ID missione duplicato: ${m.id}`);
    missionIds.add(m.id);
    if (titles.has(m.title)) err(path, `Titolo duplicato: ${m.title}`);
    titles.add(m.title);
    if (!MISSION_TYPES.includes(m.type)) err(path, `Tipo non valido: ${m.type}`);
    countByType.set(m.type, (countByType.get(m.type) ?? 0) + 1);
    if (!isInt(m.difficulty) || m.difficulty < 1 || m.difficulty > 100) err(path, `Difficoltà non valida: ${m.difficulty}`);
    const checkWeights = (w: Record<string, number | undefined>, keys: readonly string[], label: string) => {
      let sum = 0;
      for (const [k, v] of Object.entries(w ?? {})) {
        if (!keys.includes(k)) err(path, `${label}: chiave sconosciuta ${k}`);
        if (typeof v !== 'number' || v < 0) err(path, `${label}: peso non valido per ${k}`);
        sum += v ?? 0;
      }
      if (Math.abs(sum - 1) > WEIGHT_TOLERANCE) err(path, `${label}: la somma dei pesi è ${sum.toFixed(6)}, attesa 1`);
    };
    checkWeights(m.statWeights, STAT_KEYS, 'statWeights');
    checkWeights(m.utilityWeights, UTILITY_KEYS, 'utilityWeights');
    if (!m.primaryRoles?.length) err(path, 'Almeno un ruolo primario richiesto');
    m.primaryRoles?.forEach((r) => !ROLES.includes(r) && err(path, `Ruolo primario non valido: ${r}`));
    m.tags?.forEach((t) => !missionTagIds.has(t) && err(path, `Tag missione sconosciuto: ${t}`));
    m.requiredPowerTags?.forEach((t) => !tagVocabulary.has(t) && err(path, `Tag di copertura non prodotto da alcun potere: ${t}`));
  });

  // Archivio delle missioni e regola di estrazione (D-077): ogni partita pesca `missionDraw` missioni per
  // categoria e fascia; le somme danno le missioni per partita e l'archivio deve bastare in ogni casella.
  const classic = ruleset.classic;
  const bandOf = (d: number) => classic.difficultyBands.find((b) => d >= b.min && d <= b.max);
  const drawPath = 'ruleset.classic.missionDraw';
  let perRun = 0;
  for (const t of MISSION_TYPES) {
    const draw = classic.missionDraw[t] ?? {};
    const sum = Object.values(draw).reduce((a, n) => a + n, 0);
    perRun += sum;
    if (sum !== classic.missionCounts[t]) err(drawPath, `Categoria ${t}: ${sum} missioni per partita, attese ${classic.missionCounts[t]}`);
    if (!countByType.get(t)) err('missions', `Categoria ${t}: nessuna missione nell'archivio`);
    for (const [bandId, n] of Object.entries(draw)) {
      const band = classic.difficultyBands.find((b) => b.id === bandId);
      if (!band) {
        err(drawPath, `Categoria ${t}: fascia sconosciuta ${bandId}`);
        continue;
      }
      const available = missions.missions.filter((m) => m.type === t && m.difficulty >= band.min && m.difficulty <= band.max).length;
      if (available < n) err('missions', `Categoria ${t}, fascia ${band.id} (${band.min}–${band.max}): servono ${n} missioni a partita, l'archivio ne ha ${available}`);
    }
  }
  if (perRun !== classic.missionCount) err(drawPath, `${perRun} missioni per partita, attese ${classic.missionCount}`);
  for (const band of classic.difficultyBands) {
    const sum = MISSION_TYPES.reduce((a, t) => a + (classic.missionDraw[t]?.[band.id] ?? 0), 0);
    if (sum !== band.count) err(drawPath, `Fascia ${band.id}: ${sum} missioni per partita, attese ${band.count}`);
  }
  for (const m of missions.missions) {
    const band = bandOf(m.difficulty);
    if (!band) err(`missions[${m.id}]`, `Difficoltà ${m.difficulty} fuori da tutte le fasce`);
    else if ((band.id === 'superboss') !== (m.type === 'superboss')) err(`missions[${m.id}]`, 'La fascia superboss contiene tutte e solo le missioni superboss');
    else if (!classic.missionDraw[m.type]?.[band.id]) warn(`missions[${m.id}]`, `Nessuna partita pesca missioni ${m.type} nella fascia ${band.id}: non uscirà mai`);
  }

  // --- Sinergie -----------------------------------------------------------
  const ruleIds = new Set<string>();
  synergies.rules.forEach((r) => {
    if (ruleIds.has(r.id)) err(`synergies.rules[${r.id}]`, 'ID regola duplicato');
    ruleIds.add(r.id);
  });
  synergies.duos.forEach((d, i) => {
    const path = `synergies.duos[${i}]`;
    if (!d.move?.trim()) err(path, 'Mossa combinata senza nome');
    if (!d.missionTypes?.length) err(path, 'Mossa combinata senza categorie di missioni');
    d.missionTypes?.forEach((t) => !MISSION_TYPES.includes(t) && err(path, `Tipo missione non valido: ${t}`));
  });
  for (const [key, pairs] of [
    ['duos', synergies.duos.map((d) => d.heroes)],
    ['rivals', synergies.rivals],
    ['cooperativeBonds', synergies.cooperativeBonds],
  ] as const) {
    const seen = new Set<string>();
    pairs.forEach(([a, b], i) => {
      if (seen.has(pairKey(a, b))) err(`synergies.${key}[${i}]`, `Coppia ripetuta: ${a}–${b}`);
      seen.add(pairKey(a, b));
      if (!characterIds.has(a) || !characterIds.has(b)) err(`synergies.${key}[${i}]`, `Identità sconosciuta nella coppia ${a}–${b}`);
      if (a === b) err(`synergies.${key}[${i}]`, 'Coppia con la stessa identità');
    });
  }
  const comboIds = new Set<string>();
  synergies.combos.forEach((c) => {
    if (comboIds.has(c.id)) err(`synergies.combos[${c.id}]`, 'ID combinazione duplicato');
    comboIds.add(c.id);
    [...c.tagsA, ...c.tagsB].forEach((t) => !tagVocabulary.has(t) && err(`synergies.combos[${c.id}]`, `Tag sconosciuto: ${t}`));
    c.missionTypes.forEach((t) => !MISSION_TYPES.includes(t) && err(`synergies.combos[${c.id}]`, `Tipo missione non valido: ${t}`));
    c.missionTags?.forEach((t) => !missionTagIds.has(t) && err(`synergies.combos[${c.id}]`, `Tag missione sconosciuto: ${t}`));
  });

  // --- Fattibilità del draft ---------------------------------------------
  if (errors.length === 0) {
    const data = buildGameData(raw, ruleset);
    const draftable = (h: { id: string }) => data.derived.get(h.id)!.draftable;
    if (!canCompleteRoster(ROLES, new Set(), data, draftable)) {
      err('heroes', 'Il catalogo non consente di comporre nemmeno un quintetto con 5 identità distinte e 5 ruoli');
    }
    for (const m of data.missions) {
      if (m.requiredPowerTags.length && !data.heroes.some((h) => data.derived.get(h.id)!.powerTags.some((t) => m.requiredPowerTags.includes(t)))) {
        warn(`missions[${m.id}]`, 'Nessun eroe del catalogo copre i tag richiesti: copertura sempre al minimo');
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, untaggedPowers };
}

/** Valida e costruisce i dati di gioco; lancia un errore leggibile se il catalogo non è valido. */
export function loadGameData(raw: RawCatalog, ruleset: Ruleset): GameData {
  const result = validateCatalog(raw, ruleset);
  if (!result.ok) {
    const lines = result.errors.slice(0, 20).map((e) => `• ${e.path}: ${e.message}`);
    throw new Error(`Catalogo non valido (${result.errors.length} errori):\n${lines.join('\n')}`);
  }
  return buildGameData(raw, ruleset);
}
