/** Editor dell'aspetto nel Character Lab (D-110). Ogni comando restituisce una scheda nuova: annullare è tenere la vecchia. */
import { useState } from 'preact/hooks';
import { BODIES, type BodyName } from './cinema3/corpi';
import { MATTER3, type MatterName } from './cinema3/matter';
import { pieceNames } from './cinema3/library';
import type { EyePaint, FacePaint } from './cinema3/paint';
import { DISEGNI, shade, Tailor } from './cinema3/parole';
import { bodyFrom, type Recipe } from './cinema3/ricetta';
import { SLOTS, type Slot, type Spec, type Tone, type Use } from './cinema3/spec';
import { FACES, type FaceName } from './cinema3/volti';

type Change = (next: Spec, key?: string) => void;
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const num = (s: string) => parseInt(s.slice(1), 16);
const FAMILIES: Record<string, string> = {
  capelli: 'Capelli', barba: 'Barba', veste: 'Abiti, mantelli e borse', arma: 'Armatura e protezioni', copri: 'Cappelli, elmi e corone', volto: 'Maschere, occhiali e visori', testa: 'Testa intera', corpo: 'Corpo intero', orna: 'Ornamenti della testa', sparsi: 'Sul corpo', mano: 'In mano', mani: 'Mani speciali', ali: 'Ali', coda: 'Coda', orbita: 'Intorno al corpo',
};
const SLOT_NAMES: Record<Slot, string> = { a: 'Principale', b: 'Secondario', c: 'Terzo', pelle: 'Pelle', metallo: 'Fibbie e borchie', scuro: 'Parti scure', luce: 'Luci', occhi: 'Occhi', osso: 'Denti e osso', pupilla: 'Pupille' };
const BODY_SLIDERS: [string, string][] = [
  ['spalle', 'Spalle'], ['torace', 'Torace'], ['busto', 'Busto'], ['v', 'Busto a V'], ['pettorali', 'Pettorali'], ['dorsali', 'Dorsali'], ['vita', 'Vita'], ['addome', 'Addominali'], ['pancia', 'Pancia'], ['bacino', 'Bacino'], ['glutei', 'Glutei'], ['deltoidi', 'Deltoidi'], ['braccia', 'Braccia'], ['lungoBraccio', 'Lunghezza braccia'], ['avambracci', 'Avambracci'],
  ['mani', 'Mani'], ['cosce', 'Cosce'], ['polpacci', 'Polpacci'], ['piedi', 'Piedi'], ['collo', 'Collo'], ['testaLarga', 'Testa larga'], ['testaAlta', 'Testa alta'],
];
const FACE_SLIDERS: [string, string][] = [
  ['fronteAlta', 'Fronte alta'], ['bozza', 'Arcata sopraccigliare'], ['mascella', 'Mascella'], ['mentoLargo', 'Mento largo'], ['mentoPunta', 'Mento a punta'], ['mentoAvanti', 'Mento in avanti'], ['zigomi', 'Zigomi'], ['zigomiAlti', 'Zigomi alti'], ['guance', 'Guance piene'], ['guanceCave', 'Guance scavate'], ['nasoLungo', 'Naso lungo'], ['nasoLargo', 'Naso largo'], ['nasoGobba', 'Gobba del naso'], ['nasoPunta', 'Punta all’insù'],
  ['boccaLarga', 'Bocca larga'], ['labbraAlte', 'Labbra piene'], ['orecchie', 'Orecchie grandi'], ['orecchiePunta', 'Orecchie a punta'], ['occhiGrandi', 'Occhi grandi'], ['occhiAperti', 'Occhi aperti'], ['occhiFuoriSu', 'Occhi all’insù'], ['occhiInfossati', 'Occhi infossati'], ['epicanto', 'Palpebra liscia'], ['rughe', 'Rughe'],
];
const title = (piece: string) => { const x = piece.slice(piece.indexOf('-') + 1).replace(/-/g, ' '); return x[0].toUpperCase() + x.slice(1); };

export function CharacterEditor({ spec, morphs, onChange }: { spec: Spec; morphs: string[]; onChange: Change }) {
  const { recipe, paint } = spec;
  const reshape = (change: Partial<Recipe>, key?: string) => { if (!recipe) return; const next = { ...recipe, ...change }; onChange({ ...spec, recipe: next, body: bodyFrom(next) }, key); };
  const face = (change: Partial<FacePaint>, key?: string) => onChange({ ...spec, paint: { ...paint, face: { ...paint.face, ...change } } }, key);
  const eyes = (i: 0 | 1 | 2, change: Partial<EyePaint>, key?: string) => onChange({ ...spec, paint: { ...paint, eyes: paint.eyes.map((e, n) => (i === 2 || n === i ? { ...e, ...change } : e)) as [EyePaint, EyePaint] } }, key);
  const use = (i: number, change: Partial<Use>, key?: string) => onChange({ ...spec, uses: spec.uses.map((u, n) => (n === i ? { ...u, ...change } : u)) }, key);
  const tint = (i: number, slot: Slot, t: Tone, key?: string) => use(i, { tones: { ...spec.uses[i].tones, [slot]: t } }, key);
  const scalp = (color: number) => ({ scalpColor: shade(color, 0.62), brow: shade(color, 0.7), stubbleColor: color });
  const style = (kind: 'capelli' | 'barba', piece: string) => {
    const old = spec.uses.find((u) => u.piece.startsWith(`${kind}-`)), color = old?.tones.a?.color ?? paint.face.stubbleColor;
    const rest = spec.uses.filter((u) => u !== old);
    onChange({ ...spec, uses: piece ? [{ ...old, piece, tones: old?.tones ?? { a: { color, matter: 'capelli' }, b: { color: 0x2a1d15, matter: 'cuoio' } } }, ...rest] : rest, paint: { ...paint, face: { ...paint.face, ...(kind === 'capelli' ? { scalp: piece ? 1.15 : 0 } : {}) } } });
  };
  const byFamily = (f: string) => pieceNames().filter((p) => p.startsWith(`${f}-`));
  const [adding, setAdding] = useState('veste');
  const hair = spec.uses.findIndex((u) => u.piece.startsWith('capelli-'));
  const power = Math.max(...paint.layers.map((l) => l.glow ?? 0), ...spec.uses.flatMap((u) => Object.values(u.tones).map((t) => t!.glow ?? 0)), 0);

  return (
    <div className="chlab-editor">
      {recipe && (
        <details open>
          <summary>Corpo</summary>
          <label><span>Corporatura</span><select value={recipe.body} onChange={(e) => reshape({ body: e.currentTarget.value as BodyName })}>{Object.entries(BODIES).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select></label>
          <label><span>Figura</span><select value={recipe.sex} onChange={(e) => reshape({ sex: e.currentTarget.value as Recipe['sex'] })}><option value="m">Maschile</option><option value="f">Femminile</option><option value="x">Neutra</option></select></label>
          <Slide name="Altezza visiva" min={1.5} max={2.05} step={0.01} value={spec.body.height} show={(v) => `${v.toFixed(2)} m`} onChange={(height) => reshape({ height }, 'height')} />
          <Slide name="Definizione muscolare" min={0} max={1} value={spec.body.muscle} onChange={(muscle) => onChange({ ...spec, body: { ...spec.body, muscle } }, 'muscle')} />
          <Slide name="Peso" min={0} max={1} value={spec.body.weight} onChange={(weight) => onChange({ ...spec, body: { ...spec.body, weight } }, 'weight')} />
          <Slide name="Grandezza della testa" min={0.8} max={1.3} value={spec.bones?.Head ?? 1} onChange={(Head) => onChange({ ...spec, bones: { ...spec.bones, Head } }, 'head')} />
          {BODY_SLIDERS.filter(([k]) => !morphs.length || morphs.includes(k)).map(([k, name]) => <Slide key={k} name={name} min={-1} max={1} value={recipe.shape[k] ?? 0} onChange={(v) => reshape({ shape: { ...recipe.shape, [k]: v } }, k)} />)}
        </details>
      )}
      {recipe && (
        <details>
          <summary>Volto</summary>
          <label><span>Fisionomia</span><select value={recipe.face} onChange={(e) => { const name = e.currentTarget.value as FaceName; const next = { ...recipe, face: name }, [t, l, a] = FACES[name].brow; onChange({ ...spec, recipe: next, body: bodyFrom(next), paint: { ...paint, face: { ...paint.face, browThick: t * 1.2, browLift: l, browTilt: a } } }); }}>{Object.entries(FACES).map(([k, x]) => <option key={k} value={k}>{x.name}</option>)}</select></label>
          <Color name="Carnagione" value={paint.face.skin} onChange={(skin) => face({ skin }, 'skin')} />
          <label><span>Pelle fatta di</span><Matter value={paint.face.matter ?? 'pelle'} onChange={(m) => face({ matter: m === 'pelle' ? undefined : m })} /></label>
          <Slide name="Età" min={0} max={1} value={recipe.age} onChange={(age) => { const next = { ...recipe, age }; onChange({ ...spec, recipe: next, body: bodyFrom(next), paint: { ...paint, face: { ...paint.face, age: age * 0.9 } } }, 'age'); }} />
          <Color name="Occhio sinistro" value={paint.eyes[0].iris} onChange={(iris) => eyes(0, { iris }, 'iris0')} />
          <Color name="Occhio destro" value={paint.eyes[1].iris} onChange={(iris) => eyes(1, { iris }, 'iris1')} />
          <Slide name="Luce degli occhi" min={0} max={2.5} value={Math.max(paint.eyes[0].glow, paint.eyes[1].glow)} onChange={(glow) => eyes(2, { glow }, 'eyeglow')} />
          <label><span>Pupilla</span><select value={paint.eyes[0].kind} onChange={(e) => eyes(2, { kind: Number(e.currentTarget.value) })}>{['Tonda', 'Verticale', 'Orizzontale', 'Occhio pieno', 'Lente', 'Stella'].map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
          <Color name="Sopracciglia" value={paint.face.brow} onChange={(brow) => face({ brow }, 'brow')} />
          <Slide name="Sopracciglia folte" min={0} max={2.2} value={paint.face.browThick} onChange={(browThick) => face({ browThick }, 'browThick')} />
          <Slide name="Lentiggini" min={0} max={1} value={paint.face.freckles} onChange={(freckles) => face({ freckles }, 'freckles')} />
          {FACE_SLIDERS.filter(([k]) => !morphs.length || morphs.includes(k)).map(([k, name]) => <Slide key={k} name={name} min={-1} max={1} value={recipe.shape[k] ?? 0} onChange={(v) => reshape({ shape: { ...recipe.shape, [k]: v } }, k)} />)}
        </details>
      )}
      <details>
        <summary>Capelli e barba</summary>
        <label><span>Acconciatura</span><select value={spec.uses[hair]?.piece ?? ''} onChange={(e) => style('capelli', e.currentTarget.value)}><option value="">Nessuna</option>{byFamily('capelli').map((p) => <option key={p} value={p}>{title(p)}</option>)}</select></label>
        {hair >= 0 && <Color name="Colore dei capelli" value={spec.uses[hair].tones.a!.color} onChange={(color) => onChange({ ...spec, uses: spec.uses.map((u, n) => (n === hair ? { ...u, tones: { ...u.tones, a: { ...u.tones.a!, color } } } : u)), paint: { ...paint, face: { ...paint.face, ...scalp(color) } } }, 'hair')} />}
        {hair >= 0 && spec.uses[hair].tones.b && <Color name="Ciocche o lacci" value={spec.uses[hair].tones.b!.color} onChange={(color) => tint(hair, 'b', { ...spec.uses[hair].tones.b!, color }, 'hairb')} />}
        <label><span>Barba</span><select value={spec.uses.find((u) => u.piece.startsWith('barba-'))?.piece ?? ''} onChange={(e) => style('barba', e.currentTarget.value)}><option value="">Nessuna</option>{byFamily('barba').map((p) => <option key={p} value={p}>{title(p)}</option>)}</select></label>
        <Slide name="Barba di un giorno" min={0} max={1} value={paint.face.stubble} onChange={(stubble) => face({ stubble }, 'stubble')} />
      </details>
      <details>
        <summary>Costume, armatura e accessori ({spec.uses.filter((u) => !/^(capelli|barba)-/.test(u.piece)).length})</summary>
        {spec.uses.map((u, i) => /^(capelli|barba)-/.test(u.piece) ? null : (
          <details key={u.piece} className="chlab-piece">
            <summary>{title(u.piece)} <small className="muted">{FAMILIES[u.piece.split('-')[0]]}</small></summary>
            {SLOTS.filter((s) => u.tones[s]).map((s) => (
              <div key={s} className="chlab-tone">
                <Color name={SLOT_NAMES[s]} value={u.tones[s]!.color} onChange={(color) => tint(i, s, { ...u.tones[s]!, color }, `${i}${s}`)} />
                <Matter value={u.tones[s]!.matter} onChange={(matter) => tint(i, s, { ...u.tones[s]!, matter })} />
                <input type="range" min="0" max="2.5" step="0.1" aria-label={`Luce propria: ${SLOT_NAMES[s]}`} value={u.tones[s]!.glow ?? 0} onInput={(e) => tint(i, s, { ...u.tones[s]!, glow: Number(e.currentTarget.value) || undefined }, `${i}${s}g`)} />
              </div>
            ))}
            <Slide name="Distanza dal corpo" min={0} max={0.05} step={0.001} value={u.push ?? 0} show={(v) => `${(v * 1000).toFixed(0)} mm`} onChange={(push) => use(i, { push: push || undefined }, `${i}push`)} />
            {/^(mano|mani|orbita|ali|coda)-/.test(u.piece) && <Slide name="Grandezza" min={0.5} max={2} value={u.size ?? 1} onChange={(size) => use(i, { size }, `${i}size`)} />}
            <button type="button" className="btn btn-small" onClick={() => onChange({ ...spec, uses: spec.uses.filter((_, n) => n !== i) })}>Togli</button>
          </details>
        ))}
        <label><span>Aggiungi da</span><select value={adding} onChange={(e) => setAdding(e.currentTarget.value)}>{Object.entries(FAMILIES).filter(([k]) => k !== 'capelli' && k !== 'barba').map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label><span>Pezzo da aggiungere</span><select value="" onChange={(e) => {
          const piece = e.currentTarget.value;
          if (!piece || spec.uses.some((u) => u.piece === piece)) return;
          const t = new Tailor(spec.id);
          t.rim = spec.rim;
          t.wear(piece, { color: 0x4a5160, matter: piece.startsWith('arma') ? 'acciaio' : 'tessuto' });
          const bare = new Set(spec.bare);
          if (piece.startsWith('testa-')) bare.add('testa');
          if (piece.startsWith('corpo-') && piece !== 'corpo-braccia') for (const b of ['corpo', 'mani', 'piedi'] as const) bare.add(b);
          onChange({ ...spec, bare: [...bare], uses: [...spec.uses, ...t.uses] });
        }}><option value="">Scegli…</option>{byFamily(adding).map((p) => <option key={p} value={p}>{title(p)}</option>)}</select></label>
      </details>
      <details>
        <summary>Tuta e disegni ({paint.layers.length})</summary>
        {paint.layers.map((l, i) => (
          <div key={i} className="chlab-tone">
            <Color name={`${i + 1}. ${l.pattern ?? l.shape ?? 'tutto'}`} value={l.color} onChange={(color) => onChange({ ...spec, paint: { ...paint, layers: paint.layers.map((x, n) => (n === i ? { ...x, color } : x)) } }, `layer${i}`)} />
            <Matter value={l.matter ?? 'pelle'} onChange={(matter) => onChange({ ...spec, paint: { ...paint, layers: paint.layers.map((x, n) => (n === i ? { ...x, matter } : x)) } })} />
            <button type="button" className="btn btn-small" aria-label={`Togli il disegno ${i + 1}`} onClick={() => onChange({ ...spec, paint: { ...paint, layers: paint.layers.filter((_, n) => n !== i) } })}>✕</button>
          </div>
        ))}
        <label><span>Aggiungi un disegno</span><select value="" onChange={(e) => { const d = DISEGNI[e.currentTarget.value]; if (d) onChange({ ...spec, paint: { ...paint, layers: [...paint.layers, ...d(new Tailor(spec.id), spec.rim, spec.rim)] } }); }}><option value="">Scegli…</option>{Object.keys(DISEGNI).map((k) => <option key={k} value={k}>{k.replace(/-/g, ' ')}</option>)}</select></label>
      </details>
      <details>
        <summary>Luce</summary>
        <Color name="Bordo luminoso" value={spec.rim} onChange={(rim) => onChange({ ...spec, rim }, 'rim')} />
        <Slide name="Intensità di tutte le luci" min={0} max={2.5} value={power} onChange={(v) => { const k = power > 0 ? v / power : 0; const g = <T extends { glow?: number }>(t: T): T => (t.glow ? { ...t, glow: Math.max(0.01, t.glow * k) } : t); onChange({ ...spec, paint: { ...paint, layers: paint.layers.map(g) }, uses: spec.uses.map((u) => ({ ...u, tones: Object.fromEntries(Object.entries(u.tones).map(([s, t]) => [s, g(t!)])) })) }, 'power'); }} />
        <Slide name="Trasparenza" min={0.25} max={1} value={spec.alpha} onChange={(alpha) => onChange({ ...spec, alpha }, 'alpha')} />
      </details>
    </div>
  );
}

function Slide({ name, min, max, step = 0.05, value, onChange, show = (v) => v.toFixed(2) }: { name: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void; show?: (v: number) => string }) {
  return <label><span>{name} <output>{show(value)}</output></span><input type="range" min={min} max={max} step={step} value={value} onInput={(e) => onChange(Number(e.currentTarget.value))} /></label>;
}
function Color({ name, value, onChange }: { name: string; value: number; onChange: (v: number) => void }) {
  return <label className="chlab-color"><input type="color" value={css(value)} onInput={(e) => onChange(num(e.currentTarget.value))} /> <span>{name}</span></label>;
}
function Matter({ value, onChange }: { value: MatterName; onChange: (m: MatterName) => void }) {
  return <select aria-label="Materiale" value={value} onChange={(e) => onChange(e.currentTarget.value as MatterName)}>{Object.keys(MATTER3).map((m) => <option key={m} value={m}>{m}</option>)}</select>;
}
