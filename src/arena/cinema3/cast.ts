/**
 * I personaggi di Cinema 3.0 in partita (D-110). Si scaricano solo quelli che si vedranno, si montano prima di cominciare,
 * uno per volta perché la pagina non si fermi, e le superfici restano pronte per la partita dopo. In scena ognuno ha il
 * dettaglio che serve a quanto si vede grande.
 */
import * as THREE from 'three';
import type { Assets, BodyPatch, Person } from '../figures';
import type { Detail } from '../graphics';
import type { Flight } from '../kits';
import { assemble, disposeModel, type Model, type Shape } from './build';
import { Figure3 } from './figure3';
import { closeLibrary, openLibrary, type Library } from './library';
import { bodyMaterial3, type BodyUniforms } from './material';
import { Painter } from './paint';
import { specOf } from './scheda';
import { AIR } from './springs';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** Superfici che restano in memoria fra una partita e l'altra. */
const MOST = COARSE ? 9 : 16;
/** Da quanti punti dello schermo in su un personaggio, alto come una persona, merita ogni livello di dettaglio. */
const STEPS = [620, 165, 62];
/** Chi si guarda di più ne riceve un poco di più; chi sta intorno, fuori dalla qualità ultra, deve essere davvero vicino. */
const MAIN = 1.6, CROWD = 0.45;
/** Statura di riferimento, in metri. */
const TALL = 1.8;

/** Chi si vedrà nella partita: la squadra, chi è uno solo (boss, capi, chi si protegge) e chi viene a frotte. */
export type Roles = { heroes: readonly string[]; few: readonly string[]; many: readonly string[] };
type Role = { from: number; page: number };
export type People = { key: string; shapes: ReadonlyMap<string, { shape: Shape; page: number }>; lib: Library; Troupe: typeof Troupe };

/** I capi dei servitori sono gli stessi servitori, più grandi. */
const base = (id: string) => id.replace(/\+$/, '');
/** Livello più ricco e lato dei disegni, secondo la parte che ha e la qualità delle immagini. */
function planOf({ heroes, few, many }: Roles, detail: Detail): Map<string, Role> {
  const rich = detail.textures === 1024;
  const plan = new Map<string, Role>();
  for (const id of many) plan.set(base(id), { from: rich ? 1 : 2, page: rich ? 512 : 256 });
  for (const id of few) plan.set(base(id), { from: 1, page: rich ? 512 : 256 });
  for (const id of heroes) plan.set(base(id), { from: detail.lod >= 1 ? 0 : 1, page: rich && !COARSE ? 1024 : 512 });
  return plan;
}

const ready = new Map<string, Shape>();
let last: People | undefined;
const piecesOf = (ids: Iterable<string>) => [...ids].flatMap((id) => specOf(id).uses.map((u) => u.piece));
const breath = () => new Promise<void>((go) => { setTimeout(go); });

/** Comincia a scaricare i pezzi mentre si sceglie con chi giocare. */
export async function warmPeople(roles: Roles) {
  await (await openLibrary()).load(piecesOf([...roles.heroes, ...roles.few, ...roles.many].map(base)));
}

/** Scarica e monta chi serve; chi c'è già si riusa. */
export async function callUp(roles: Roles, detail: Detail): Promise<People> {
  const plan = planOf(roles, detail);
  const key = [...plan].map(([id, { from, page }]) => `${id}:${from}:${page}`).sort().join(' ');
  if (last?.key === key) return last;
  const lib = await openLibrary();
  const missing = [...plan].filter(([id, { from }]) => !ready.has(`${id}:${from}`));
  const pieces = await lib.load(piecesOf(missing.map(([id]) => id)));
  const shapes: Map<string, { shape: Shape; page: number }> = new Map();
  for (const [id, { from, page }] of plan) {
    const name = `${id}:${from}`;
    let shape = ready.get(name);
    if (!shape) {
      await breath();
      shape = assemble(lib, pieces, specOf(id), { from });
    }
    // In fondo alla fila chi serve adesso: quando sono troppi se ne va chi manca da più tempo.
    ready.delete(name);
    ready.set(name, shape);
    shapes.set(id, { shape, page });
  }
  lib.forget();
  for (const name of [...ready.keys()].slice(0, Math.max(0, ready.size - Math.max(MOST, plan.size)))) ready.delete(name);
  return (last = { key, shapes, lib, Troupe });
}

/** Uscendo dall'arena. */
export function dismiss() {
  last = undefined;
  ready.clear();
  closeLibrary();
}

/** I personaggi di una scena: se ne possono chiedere quante copie si vuole, superfici e disegni sono comuni. */
export class Troupe {
  private readonly painter: Painter;
  private readonly models = new Map<string, Model>();
  /** Chi ha i disegni ancora da fare. */
  private blank: Model[] = [];

  constructor(renderer: THREE.WebGLRenderer, private readonly people: People, private detail: Detail) {
    this.painter = new Painter(renderer, people.lib.body);
    this.painter.start([...people.shapes.values()].map(({ shape }) => shape.spec.paint));
  }

  /** Una figura in più; `null` se il personaggio non è fra quelli chiamati. */
  make(id: string, assets: Assets, flies?: Flight): Figure3 | null {
    const role = this.people.shapes.get(base(id));
    if (!role) return null;
    let model = this.models.get(base(id));
    if (!model) {
      const maps = this.painter.reserve(role.page);
      model = { ...role.shape, maps, bytes: role.shape.bytes + maps.bytes };
      this.models.set(base(id), model);
      this.blank.push(model);
    }
    const figure = new Figure3(id, id === base(id) ? model : { ...model, spec: specOf(id) }, assets, this.people.lib.weave, flies);
    figure.liveliness = this.detail.cloth;
    return figure;
  }

  /**
   * Controfigure mai disegnate: un esemplare di ogni materiale che servirà, perché la scheda grafica li prepari tutti
   * insieme mentre si costruisce il luogo.
   */
  doubles(sheen: THREE.Texture, patch: BodyPatch): THREE.Object3D[] {
    const shapes = [...this.people.shapes.values()].map(({ shape }) => shape);
    const near = shapes.find((s) => s.lods[1].morphAttributes.position), glass = shapes.find((s) => s.glass.length);
    const uniforms: BodyUniforms = { uHit: { value: new THREE.Color() }, uHitAmount: { value: 0 }, uRim: { value: new THREE.Color() }, uPower: { value: 1 } };
    const one = (geometry: THREE.BufferGeometry, clear: boolean, veil = false) => {
      const material = bodyMaterial3(uniforms, { body: null, weave: this.people.lib.weave }, sheen, patch, veil);
      if (clear) Object.assign(material, { transparent: true, opacity: 0.28 });
      this.spare.push(material);
      return new THREE.SkinnedMesh(geometry, material);
    };
    return [shapes[0].lods[2], ...(near ? [near.lods[1]] : [])].flatMap((g) => [one(g, false), one(g, true)]).concat(glass ? [one(glass.glass[2], false, true)] : []);
  }
  private readonly spare: THREE.Material[] = [];

  /** Fa i disegni di chi è appena arrivato: dopo aver chiesto alla scheda grafica di preparare i materiali, così lavora intanto. */
  paint() {
    for (const m of this.blank.splice(0).sort((a, b) => a.maps.size - b.maps.size)) this.painter.fill(m.maps, m.spec.paint);
  }

  /** La qualità è cambiata durante la partita: le superfici restano quelle. */
  quality(detail: Detail, figures: Iterable<Person>) {
    this.detail = detail;
    for (const f of figures) if (f instanceof Figure3) f.liveliness = detail.cloth;
  }

  /** Il dettaglio giusto per una figura: `points` sono i punti dello schermo per ogni metro, alla sua distanza. */
  fit(figure: Person, points: number, main = false) {
    if (!(figure instanceof Figure3)) return;
    const { lod } = this.detail;
    const size = points * TALL * figure.group.scale.x * Math.min(1, lod);
    const now = figure.detail;
    // Venti persone a trentamila triangoli fanno rallentare tutto e, così piccole, non si distinguono.
    const near = size * (main ? MAIN : lod >= 1 ? 1 : CROWD);
    const want = STEPS.findIndex((s, i) => (i < 2 ? near : size) > s);
    const level = want < 0 ? 3 : want;
    // Un margine, perché sul confine non vada avanti e indietro.
    if (level < now || (level > now && (now < 2 ? near : size) < STEPS[now] * 0.85)) figure.setLevel(level);
  }

  /** Il vento del luogo, che muove mantelli e capelli. */
  static wind(x: number, z: number, strong: number) {
    const l = Math.hypot(x, z) || 1;
    Object.assign(AIR, { x: (x / l) * 0.4, z: (z / l) * 0.4, gust: 0.5 * strong });
  }

  /** Memoria della scheda grafica, in byte. */
  get bytes() {
    let sum = 0;
    for (const m of this.models.values()) sum += m.bytes;
    return sum;
  }

  dispose() {
    for (const m of this.spare) m.dispose();
    for (const m of this.models.values()) disposeModel(m);
    this.models.clear();
    this.people.lib.weave.dispose();
    this.painter.dispose();
  }
}
