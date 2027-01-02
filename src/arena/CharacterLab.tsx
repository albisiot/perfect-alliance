/**
 * Character Lab (D-110), solo con `?dev`: ogni personaggio del gioco da vicino, accanto al suo ritratto e alla versione di
 * Cinema 2.0, e l'editor del suo aspetto. Fuori dalle partite: cambia solo figure, mai statistiche, salvataggi o progressi.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { browserStorage } from '../application/persistence';
import { ROLES, type Role } from '../domain/types';
import { useGame } from '../ui/context';
import { roleName } from '../ui/format';
import { largePortraitUrl } from '../ui/portraits';
import './arena.css';
import './lab.css';
import './chlab.css';
import { CharacterEditor } from './CharacterEditor';
import { BODIES } from './cinema3/corpi';
import { rowOf, STATI, statoOf } from './cinema3/registro';
import { CINEMA3_IDS, specOf, tryOn, wrongWith } from './cinema3/scheda';
import type { Spec } from './cinema3/spec';
import { BACKS, DEFAULTS, LIGHTS, Studio, SURFACES, VIEWS, type Facts, type Settings, type ViewName } from './cinema3/studio';
import { flightOf } from './kits';

const FOES: Record<string, string> = {
  sgherro: 'Sgherro del Cartello', caposquadra: 'Caposquadra', zik: 'Zik, il tecnico', boss: 'Martello, boss', tiranno: 'Tiranno', 'regina-incubi': 'Regina degli Incubi', sovrano: 'Sovrano', idra: 'Idra', eclissi: 'Eclissi', matrona: 'Matrona', 're-spettrale': 'Re Spettrale', colosso: 'Colosso', mente: 'Mente', tessitore: 'Tessitore',
  automa: 'Automa', ombra: 'Ombra', demone: 'Demone', rettile: 'Rettile', frammento: 'Frammento', larva: 'Larva', spettro: 'Spettro', maceria: 'Maceria', servo: 'Servo', ingranaggio: 'Ingranaggio',
};
const BOSSES = new Set(['boss', 'tiranno', 'regina-incubi', 'sovrano', 'idra', 'eclissi', 'matrona', 're-spettrale', 'colosso', 'mente', 'tessitore']);
const CLIPS: Record<string, string> = {
  '': 'Riposo del personaggio', Idle_Loop: 'Fermo', Sword_Idle: 'Fermo, in guardia', Jog_Fwd_Loop: 'Corsa', Sprint_Loop: 'Scatto', Punch_Jab: 'Pugno diretto', Punch_Cross: 'Pugno incrociato', Melee_Hook: 'Gancio', Sword_Attack: 'Fendente', Sword_Regular_A: 'Spada, primo colpo', Sword_Regular_B: 'Spada, secondo colpo', Sword_Block: 'Parata',
  Spell_Simple_Enter: 'Potere, preparazione', Spell_Simple_Shoot: 'Potere, lancio', OverhandThrow: 'Lancio', Chest_Open: 'Mossa finale', NinjaJump_Land: 'Salto, atterraggio', Hit_Chest: 'Colpito', Hit_Knockback: 'Stordito', Death01: 'Caduta', LayToIdle: 'Si rialza', Dance_Loop: 'Ballo',
};
const MOOD_NAMES: Record<string, string> = { '': 'Sua, con le palpebre che battono', neutro: 'Neutra', determinazione: 'Determinazione', rabbia: 'Rabbia', dolore: 'Dolore', sorriso: 'Sorriso', sorpresa: 'Sorpresa', occhiChiusi: 'Occhi chiusi' };
const STORE = 'perfect-alliance:character-lab';
const MB = (bytes: number) => `${(bytes / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;
const count = (n: number) => n.toLocaleString('it-IT');
const readLocal = (): Record<string, Spec> => { try { const x = JSON.parse(browserStorage()?.getItem(STORE) ?? '{}') as Record<string, Spec>; return Object.fromEntries(Object.entries(x).filter(([, s]) => !wrongWith(s))); } catch { return {}; } };
const save = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); Object.assign(document.createElement('a'), { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
type Who = { id: string; name: string; variant: string; role?: Role; group: 'eroe' | 'nemico' | 'boss'; twins: boolean; portrait?: string; character: string };

export default function CharacterLab({ onPlaces }: { onPlaces: () => void }) {
  const { data, dispatch } = useGame();
  const host = useRef<HTMLDivElement>(null);
  const studio = useRef<Studio | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [local, setLocal] = useState(readLocal);
  const [id, setId] = useState('voltaria-base');
  const [settings, setSettings] = useState<Settings>({ ...DEFAULTS, compare: true });
  const [facts, setFacts] = useState<(Facts & { fps: number }) | null>(null);
  const [view, setView] = useState<ViewName | ''>('quarter');
  const [filter, setFilter] = useState({ text: '', role: '', who: '', variant: '', body: '', state: '' });
  const [editing, setEditing] = useState(false);
  const [spec, setSpec] = useState<Spec>(() => local[id] ?? specOf(id));
  const past = useRef<Spec[]>([]), future = useRef<Spec[]>([]), lastKey = useRef({ key: '', at: 0 });

  const people = useMemo<Who[]>(() => {
    const twins = new Map<string, number>();
    for (const h of data.heroes) twins.set(h.characterId, (twins.get(h.characterId) ?? 0) + 1);
    const heroes = data.heroes.map<Who>((h) => ({
      id: h.id, name: h.name, variant: h.variantName, role: [...ROLES].sort((a, b) => h.roleAffinity[b] - h.roleAffinity[a])[0], group: 'eroe', twins: twins.get(h.characterId)! > 1, portrait: largePortraitUrl(h), character: h.characterId,
    }));
    const known = new Set(heroes.map((h) => h.id));
    const foes = CINEMA3_IDS.filter((x) => !known.has(x)).map<Who>((x) => ({ id: x, name: FOES[x] ?? x, variant: '', group: BOSSES.has(x) ? 'boss' : 'nemico', twins: false, character: x }));
    return [...heroes.sort((a, b) => a.name.localeCompare(b.name, 'it')), ...foes];
  }, [data]);
  const variants = useMemo(() => [...new Set(people.map((p) => p.variant).filter(Boolean))].sort(), [people]);
  const shown = useMemo(() => {
    const text = filter.text.trim().toLocaleLowerCase('it');
    return people.filter((p) => (!text || p.name.toLocaleLowerCase('it').includes(text) || p.id.includes(text)) && (!filter.role || p.role === filter.role) && (!filter.who || (filter.who === 'versioni' ? p.twins : p.group === filter.who))
      && (!filter.variant || p.variant === filter.variant) && (!filter.body || specOf(p.id).recipe?.body === filter.body) && (!filter.state || statoOf(p.id) === filter.state));
  }, [people, filter]);
  const who = people.find((p) => p.id === id)!;
  const flies = useMemo(() => { const h = data.heroes.find((x) => x.id === id); return h && flightOf(h); }, [data, id]);

  useEffect(() => {
    for (const [key, s] of Object.entries(local)) tryOn(key, s);
    let gone = false;
    try {
      const s = new Studio(host.current!);
      studio.current = s;
      s.onEye = () => setView('');
      s.onLost = () => setError('La scheda grafica si è fermata: riapri il Character Lab.');
      s.open().then(() => { if (!gone) setReady(true); }, () => gone || setError('Non riesco a caricare i personaggi.'));
      if (import.meta.env.DEV) (window as unknown as { studio?: Studio }).studio = s;
    } catch {
      setError('Questo dispositivo o browser non riesce a mostrare la grafica 3D (WebGL).');
    }
    return () => { gone = true; studio.current?.dispose(); studio.current = null; };
    // Le prove locali si leggono una volta sola, all'apertura.
  }, []);

  const shownId = useRef('');
  useEffect(() => {
    const s = studio.current;
    if (!ready || !s) return;
    const same = shownId.current === id;
    shownId.current = id;
    setBusy(same ? '' : 'Preparo il personaggio…');
    s.show(spec, flies, same).then(() => { setBusy(''); setError(''); if (!same) s.view('quarter'), setView('quarter'); setFacts(f(s)); }, (e: unknown) => { setBusy(''); setError(e instanceof Error ? e.message : 'Personaggio non riuscito.'); });
  }, [ready, id, spec, flies]);
  useEffect(() => { if (ready) void studio.current?.set(settings); }, [ready, settings]);
  useEffect(() => {
    const timer = setInterval(() => studio.current && setFacts(f(studio.current)), 700);
    return () => clearInterval(timer);
  }, []);

  const choose = (next: string) => {
    if (next === id) return;
    past.current = []; future.current = [];
    setId(next);
    setSpec(local[next] ?? specOf(next));
  };
  const original = useCallback(() => { const mine = local[id]; tryOn(id, null); const o = specOf(id); if (mine) tryOn(id, mine); return o; }, [id, local]);
  /** Una modifica: quelle ravvicinate sullo stesso comando contano come una sola per «Annulla». */
  const edit = useCallback((next: Spec, key = '') => {
    const now = performance.now();
    if (!key || key !== lastKey.current.key || now - lastKey.current.at > 700) { past.current = [...past.current.slice(-59), spec]; }
    lastKey.current = { key, at: now };
    future.current = [];
    setSpec(next);
  }, [spec]);
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(spec); lastKey.current.key = ''; setSpec(p); } };
  const redo = () => { const n = future.current.pop(); if (n) { past.current.push(spec); lastKey.current.key = ''; setSpec(n); } };
  const store = (next: Record<string, Spec>) => { setLocal(next); try { browserStorage()?.setItem(STORE, JSON.stringify(next)); } catch { setError('Il browser non ha più spazio per salvare le prove.'); } };
  const keep = () => { tryOn(id, spec); store({ ...local, [id]: spec }); };
  const forget = () => { tryOn(id, null); const { [id]: _, ...rest } = local; store(rest); edit(specOf(id)); };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try { const x = JSON.parse(await file.text()) as Spec; const bad = wrongWith(x); if (bad) setError(bad); else { setError(''); edit({ ...x, id }); } } catch { setError('Il file non è un JSON leggibile.'); }
  };
  const shoot = async () => {
    const image = await studio.current?.capture();
    if (!image) return setError('Non riesco a salvare l’immagine.');
    if (!settings.compare) return save(image, `${id}.png`);
    // Nel confronto si salva tutto insieme: ritratto, Cinema 2.0 e Cinema 3.0.
    const bitmap = await createImageBitmap(image);
    const h = bitmap.height, side = Math.round(bitmap.width / 2);
    const canvas = Object.assign(document.createElement('canvas'), { width: side + bitmap.width, height: h });
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#14151c'; g.fillRect(0, 0, canvas.width, h);
    if (who.portrait) { const img = new Image(); img.src = who.portrait; await img.decode().then(() => g.drawImage(img, 0, (h - side) / 2, side, side), () => undefined); }
    g.drawImage(bitmap, side, 0);
    canvas.toBlob((b) => b && save(b, `${id}-confronto.png`), 'image/png');
  };
  const exportGlb = async () => { setBusy('Preparo il modello…'); try { save(await studio.current!.glb(), `${id}.glb`); } catch { setError('Non riesco a esportare il modello.'); } setBusy(''); };
  const set = <K extends keyof Settings>(key: K, v: Settings[K]) => setSettings((s) => ({ ...s, [key]: v }));
  const look = (v: ViewName) => { studio.current?.view(v); setView(v); };
  const row = useMemo(() => rowOf(id), [id, local]);
  const clips = ready ? studio.current!.clips : [];
  const changed = JSON.stringify(spec) !== JSON.stringify(local[id] ?? original());

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target instanceof HTMLElement && e.target.closest('input[type=text], input[type=search]'))) return;
      if (e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (e.code === 'KeyY') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <main className={`chlab${settings.compare ? ' is-compare' : ''}`} id="main">
      <h1 className="sr-only">Character Lab</h1>
      <section className="chlab-who" aria-label="Personaggi">
        <div className="lab-row">
          <button type="button" className="btn btn-small" aria-pressed="false" onClick={onPlaces}>Luoghi</button>
          <button type="button" className="btn btn-small" aria-pressed="true">Personaggi</button>
        </div>
        <input type="search" placeholder="Cerca per nome" aria-label="Cerca per nome" value={filter.text} onInput={(e) => setFilter({ ...filter, text: e.currentTarget.value })} />
        <details className="chlab-filters">
          <summary>Filtri</summary>
          <Pick label="Ruolo" value={filter.role} onChange={(role) => setFilter({ ...filter, role })} options={{ '': 'Tutti', ...Object.fromEntries(ROLES.map((r) => [r, roleName(data, r)])) }} />
          <Pick label="Identità" value={filter.who} onChange={(w) => setFilter({ ...filter, who: w })} options={{ '': 'Tutte', eroe: 'Eroi', versioni: 'Eroi con più versioni', nemico: 'Nemici e alleati di missione', boss: 'Boss' }} />
          <Pick label="Variante" value={filter.variant} onChange={(variant) => setFilter({ ...filter, variant })} options={{ '': 'Tutte', ...Object.fromEntries(variants.map((v) => [v, v])) }} />
          <Pick label="Corporatura" value={filter.body} onChange={(body) => setFilter({ ...filter, body })} options={{ '': 'Tutte', ...Object.fromEntries(Object.entries(BODIES).map(([k, b]) => [k, b.name])) }} />
          <Pick label="Stato" value={filter.state} onChange={(state) => setFilter({ ...filter, state })} options={{ '': 'Tutti', ...Object.fromEntries(Object.entries(STATI).map(([k, v]) => [k, v])) }} />
        </details>
        <p className="small muted">{count(shown.length)} di {count(people.length)}</p>
        <ul className="chlab-list">
          {shown.map((p) => (
            <li key={p.id}>
              <button type="button" aria-current={p.id === id} onClick={() => choose(p.id)}>
                <i className={`chlab-dot is-${statoOf(p.id).replace(/ /g, '-')}`} title={STATI[statoOf(p.id)]} />
                {p.name}{p.twins ? <small> {p.variant}</small> : null}{local[p.id] ? <small> · prova</small> : null}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="chlab-stage" aria-label="Anteprima">
        {settings.compare && (
          <figure className="chlab-portrait">
            {who.portrait ? <img src={who.portrait} alt={`Ritratto di ${who.name}`} /> : <p className="muted">Senza ritratto</p>}
            <figcaption>Ritratto</figcaption>
          </figure>
        )}
        <div className="chlab-view" ref={host}>
          {settings.compare && <span className="lab-tag is-left">Cinema 2.0</span>}
          {settings.compare && <span className="lab-tag is-right">Cinema 3.0</span>}
        </div>
        {(busy || error || !ready) && <p className="chlab-status" role="status">{error || busy || 'Apro lo studio…'}</p>}
        <div className="chlab-views">
          {(Object.keys(VIEWS) as ViewName[]).map((v) => <button key={v} type="button" className="btn btn-small" aria-pressed={view === v} onClick={() => look(v)}>{VIEWS[v]}</button>)}
        </div>
      </section>

      <section className="chlab-side lab-body" aria-label="Comandi">
        <h2>{who.name} {who.twins && <small className="muted">{who.variant}</small>}</h2>
        <p className="small muted">{STATI[row.stato]}{row.note ? `. ${row.note}` : ''}</p>
        <div className="lab-row">
          <Check on={settings.compare} onChange={(v) => set('compare', v)} name="Confronto con ritratto e 2.0" />
          <Check on={settings.spin} onChange={(v) => set('spin', v)} name="Gira da solo" />
        </div>
        <p className="small muted">Trascina per girare intorno, con Maiusc o il tasto destro per salire e scendere; rotella o due dita per lo zoom.</p>
        <Pick label="Luce" value={settings.light} onChange={(v) => set('light', v as Settings['light'])} options={LIGHTS} />
        <Pick label="Sfondo" value={settings.back} onChange={(v) => set('back', v as Settings['back'])} options={BACKS} />
        <Pick label="Materiali" value={settings.surface} onChange={(v) => set('surface', v as Settings['surface'])} options={SURFACES} />
        <div className="lab-row">
          <Check on={settings.wire} onChange={(v) => set('wire', v)} name="Reticolo" />
          <Check on={settings.bones} onChange={(v) => set('bones', v)} name="Scheletro" />
        </div>
        <Pick label="Dettaglio" value={String(settings.level)} onChange={(v) => set('level', v === 'auto' ? 'auto' : (Number(v) as 0 | 1 | 2 | 3))} options={{ auto: 'Automatico, secondo la distanza', 0: '0, primi piani', 1: '1, eroe in gioco', 2: '2, compagni e nemici', 3: '3, lontano' }} />
        <Pick label="Animazione" value={settings.clip} onChange={(v) => set('clip', v)} options={{ '': CLIPS[''], ...Object.fromEntries(clips.map((c) => [c, CLIPS[c] ?? c])) }} />
        <label><span>Velocità <output>{Math.round(settings.speed * 100)}%</output></span><input type="range" min="0.1" max="2" step="0.1" value={settings.speed} onInput={(e) => set('speed', Number(e.currentTarget.value))} /></label>
        <div className="lab-row">
          <Check on={settings.paused} onChange={(v) => set('paused', v)} name="Pausa" />
          {flies && <Check on={settings.fly} onChange={(v) => set('fly', v)} name="In volo" />}
        </div>
        <Pick label="Espressione" value={settings.mood} onChange={(v) => set('mood', v)} options={MOOD_NAMES} />

        {facts && (
          <dl className="lab-measures">
            <dt>Triangoli (dettaglio {facts.level})</dt><dd>{count(facts.triangles)}</dd>
            <dt>Vertici</dt><dd>{count(facts.vertices)}</dd>
            <dt>Ossa</dt><dd>{facts.bones}</dd>
            <dt>Materiali</dt><dd>{facts.materials}</dd>
            <dt>Chiamate di disegno, ombra compresa</dt><dd>{facts.calls}</dd>
            <dt>File scaricati</dt><dd>{MB(facts.files)}</dd>
            <dt>Memoria grafica stimata</dt><dd>{MB(facts.memory)}</dd>
            <dt>Montaggio</dt><dd>{facts.built} ms</dd>
            <dt>Fotogrammi al secondo</dt><dd>{facts.fps}</dd>
          </dl>
        )}
        <dl className="lab-measures chlab-row">
          <dt>Corpo</dt><dd>{row.body in BODIES ? BODIES[row.body as keyof typeof BODIES].name : row.body}</dd>
          <dt>Volto</dt><dd>{row.face}</dd>
          <dt>Costume</dt><dd>{row.costume.join(', ') || '—'}</dd>
          <dt>Accessori</dt><dd>{row.extras.join(', ') || '—'}</dd>
          <dt>Materiali usati</dt><dd>{row.matters.join(', ')}</dd>
        </dl>
        <div className="lab-row">
          <button type="button" className="btn btn-small" disabled={!ready} onClick={() => void shoot()}>Salva immagine</button>
          <button type="button" className="btn btn-small" disabled={!ready} onClick={() => void exportGlb()}>Esporta GLB</button>
          <button type="button" className="btn btn-small" aria-pressed={editing} onClick={() => setEditing((e) => !e)}>Modifica aspetto</button>
          <button type="button" className="btn btn-small" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>Torna alla home</button>
        </div>
        {editing && (
          <>
            <div className="lab-row">
              <button type="button" className="btn btn-small" disabled={!past.current.length} onClick={undo}>Annulla</button>
              <button type="button" className="btn btn-small" disabled={!future.current.length} onClick={redo}>Ripristina</button>
              <button type="button" className="btn btn-small" onClick={() => edit(original())}>Torna all’originale</button>
              <button type="button" className="btn btn-small" disabled={!changed} onClick={keep}>Salva su questo dispositivo</button>
              {local[id] && <button type="button" className="btn btn-small" onClick={forget}>Togli la prova salvata</button>}
              <button type="button" className="btn btn-small" onClick={() => save(new Blob([JSON.stringify(spec, null, 1)], { type: 'application/json' }), `${id}.json`)}>Esporta JSON</button>
              <label className="btn btn-small chlab-file">Importa JSON<input type="file" accept="application/json,.json" onChange={(e) => { void importFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label>
            </div>
            <p className="small muted">Solo aspetto: statistiche e poteri non cambiano. Per tenerlo nel gioco, metti il JSON in <code>src/arena/cinema3/schede/</code>.</p>
            <CharacterEditor spec={spec} morphs={studio.current?.morphs ?? []} onChange={edit} />
          </>
        )}
      </section>
    </main>
  );
}

const f = (s: Studio) => { const x = s.facts(); return x && { ...x, fps: s.fps }; };

export function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Record<string, string> }) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
}
function Check({ on, onChange, name }: { on: boolean; onChange: (on: boolean) => void; name: string }) {
  return <label className="lab-toggle"><input type="checkbox" checked={on} onChange={(e) => onChange(e.currentTarget.checked)} /> {name}</label>;
}
