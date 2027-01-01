/**
 * Obiettivi delle missioni nella scena 3D (D-094): portale e cristalli, oppure quadri da riparare e segno su chi va
 * protetto, più la freccia ai piedi dell'eroe, che serve a tutti. Gli altri obiettivi (D-106) sono in `goal-views.ts`. Tutto
 * nasce prima di cominciare; durante il combattimento si sposta e basta.
 */
import * as THREE from 'three';
import type { Props } from './cinema2/props';
import { ARROW, beam, cover, DANGER, Dial, flat, GOAL_PARTS, SAFE, type Flat, type Frame, type GoalPart } from './goal-views';
import { GATE_RADIUS, MISSIONS } from './missions';
import { goalTarget, hunting, threatened } from './objectives';
import { canvasTexture, fuse, type Cover } from './scene-kit';
import { pathsOf } from './terrain';
import { carried, CROWD, wardOf, type Vec, type World } from './world';

export const CRYSTAL = 0x5ff2e0;

type Crystal = { group: THREE.Group; gem: THREE.Object3D; signal: THREE.Group };

export class GoalView {
  readonly root = new THREE.Group();
  private readonly crystals: Crystal[] = [];
  private readonly gate?: { swirl: THREE.Object3D; ring: Flat };
  private readonly posts: { screen: { material: { color: THREE.Color } }; at: Vec }[] = [];
  private readonly dial?: Dial;
  private readonly mark?: { ring: Flat; gem: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> };
  private readonly arrow = new THREE.Group();
  /** Segno sopra chi sta andando da chi va protetto. */
  private readonly hunters: THREE.Sprite[] = [];
  private readonly part?: GoalPart;
  /** Ciò che può coprire qualcuno quando la telecamera è bassa (D-107). */
  readonly covers: Cover[] = [];

  /** `skin`: gli oggetti di Cinema 2.0 al posto di quelli a campiture (D-108). */
  constructor(scene: THREE.Scene, w: World, private readonly skin?: Props) {
    scene.add(this.root);
    const { map, waves } = MISSIONS[w.mission];
    if (map.gate) {
      this.gate = this.buildGate(map.gate);
      const count = Math.max(...waves.map((v) => v.items ?? 0));
      for (let i = 0; i < count; i++) this.crystals.push(this.buildCrystal());
    }
    if (map.posts) {
      for (const p of map.posts) this.posts.push({ at: p, screen: this.buildPost(p) });
      this.dial = new Dial(1.35, 1.65);
      this.mark = {
        ring: flat(new THREE.RingGeometry(0.72, 0.86, 40), SAFE, 0.8, 0.06),
        gem: new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: SAFE })),
      };
      this.root.add(this.dial.group, this.mark.ring, this.mark.gem);
    }
    this.part = GOAL_PARTS[w.goal.kind]?.(this.root, w, skin);
    this.covers.push(...(this.part?.covers ?? []));
    if (skin) this.covers.splice(0, Infinity, ...skin.covers);
    if (wardOf(w)) {
      const alarm = new THREE.SpriteMaterial({
        depthTest: false,
        map: canvasTexture(64, (g) => {
          g.translate(32, 32);
          g.rotate(Math.PI / 4);
          g.fillStyle = '#ff3048';
          g.strokeStyle = '#fff';
          g.lineWidth = 4;
          g.fillRect(-19, -19, 38, 38);
          g.strokeRect(-19, -19, 38, 38);
          g.rotate(-Math.PI / 4);
          g.fillStyle = '#fff';
          g.font = '900 34px sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('!', 0, 2);
        }),
      });
      for (let i = 0; i < CROWD; i++) this.hunters.push(new THREE.Sprite(alarm));
      this.root.add(...this.hunters);
    }
    if (w.goal.kind !== 'boss') {
      const chevron = new THREE.Shape([[0, 0.55], [0.5, -0.2], [0.28, -0.32], [0, 0.1], [-0.28, -0.32], [-0.5, -0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
      for (const d of [1.55, 2.05]) {
        const part = flat(new THREE.ShapeGeometry(chevron), ARROW, d < 2 ? 0.55 : 0.9, 0.09);
        // Disteso, il verso «avanti» della figura è −z: si gira perché punti a +z come i personaggi.
        part.rotation.z = Math.PI;
        part.position.z = d;
        this.arrow.add(part);
      }
      this.root.add(this.arrow);
    }
  }

  /** Arco di pietra con un vortice di luce, e a terra il cerchio in cui consegnare. */
  private buildGate(at: Vec) {
    const ring = flat(new THREE.RingGeometry(GATE_RADIUS - 0.18, GATE_RADIUS, 56), CRYSTAL, 0.8, 0.1);
    ring.position.x = at.x;
    ring.position.z = at.z;
    this.root.add(ring);
    if (this.skin) {
      const swirl = this.skin.gate(at);
      this.root.add(swirl);
      return { swirl, ring };
    }
    const stone = new THREE.MeshToonMaterial({ color: 0x8a9488 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.32, 7, 22), stone);
    arch.position.set(at.x, 2.1, at.z - 1.2);
    const step = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3, 0.18, 18), stone);
    step.position.set(at.x, 0, at.z - 1.2);
    const swirl: Flat = new THREE.Mesh(
      new THREE.CircleGeometry(1.95, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false,
        map: canvasTexture(256, (g, n) => {
          const c = n / 2;
          const bg = g.createRadialGradient(c, c, 0, c, c, c);
          bg.addColorStop(0, '#eafffb');
          bg.addColorStop(0.35, '#4fd9c8');
          bg.addColorStop(1, '#0d4a52');
          g.fillStyle = bg;
          g.fillRect(0, 0, n, n);
          g.strokeStyle = 'rgba(235,255,250,.65)';
          for (let arm = 0; arm < 4; arm++) {
            g.lineWidth = 5;
            g.beginPath();
            for (let t = 0; t < 40; t++) {
              const a = (arm / 4) * Math.PI * 2 + t * 0.11;
              g.lineTo(c + Math.cos(a) * t * 3.1, c + Math.sin(a) * t * 3.1);
            }
            g.stroke();
          }
        }),
      }),
    );
    swirl.position.set(at.x, 2.1, at.z - 1.2);
    this.root.add(arch, step, swirl);
    const light = new THREE.MeshBasicMaterial({ color: CRYSTAL });
    const runes = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * Math.PI * 1.3;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.1), light);
      rune.position.set(at.x + Math.sin(a) * 2.1, 2.1 + Math.cos(a) * 2.1, at.z - 0.88);
      rune.rotation.z = -a;
      runes.add(rune);
    }
    this.root.add(fuse(runes));
    const behind = { x: at.x, z: at.z - 1.2 };
    this.covers.push(cover(behind, 2.3, 4.5, stone, light), { ...cover(behind, 2.3, 4.5, swirl.material), solid: undefined });
    return { swirl, ring };
  }

  /** Cristallo con la colonna di luce che lo fa trovare da lontano. */
  private buildCrystal(): Crystal {
    const gem = this.skin?.crystal() ?? new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0).scale(0.75, 1.35, 0.75), new THREE.MeshToonMaterial({ color: CRYSTAL, emissive: 0x1f9c90 }));
    const signal = new THREE.Group();
    signal.add(beam(CRYSTAL, 0.42, 7), flat(new THREE.RingGeometry(1.1, 1.25, 40), CRYSTAL, 0.8, 0.06));
    const group = new THREE.Group();
    group.add(gem.parent ?? gem, signal);
    this.root.add(group);
    return { group, gem, signal };
  }

  /** Quadro di comando con lo schermo inclinato. */
  private buildPost(at: Vec): { material: { color: THREE.Color } } {
    if (this.skin) return this.skin.post(at);
    const post = new THREE.Group();
    const steel = new THREE.MeshToonMaterial({ color: 0x4a586c });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.66, 1.1, 8), steel);
    base.position.y = 0.55;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.16), steel);
    head.position.set(0, 1.45, 0);
    head.rotation.x = -0.45;
    const screen = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.PlaneGeometry(1.08, 0.68), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    screen.position.set(0, 1.49, 0.092);
    screen.rotation.x = -0.45;
    post.add(base, head, screen);
    post.position.set(at.x, 0, at.z);
    this.root.add(post);
    this.covers.push(cover(post.position, 0.6, 1.9, steel, screen.material));
    return screen;
  }

  /** Mostra tutto accanto a `p`: la scheda grafica prepara qui i materiali, non a metà del combattimento. */
  showAll(p: Vec) {
    this.part?.showAll(p);
    for (const c of this.crystals) {
      c.group.visible = c.signal.visible = true;
      c.group.position.set(p.x, 0, p.z);
    }
    this.arrow.visible = true;
    this.arrow.position.set(p.x, 0, p.z);
  }

  /** Mette il segno rosso sopra ogni nemico che insegue chi va protetto. `at` dice dove si disegna un nemico. */
  markHunters(w: World, at: (f: World['enemies'][number]) => Vec, clock: number) {
    const list = w.phase === 'fight' ? w.enemies.filter(hunting) : [];
    this.hunters.forEach((s, i) => {
      const f = list[i];
      s.visible = !!f;
      if (!f) return;
      const p = at(f);
      s.position.set(p.x, (f.kind === 'chief' ? 2.85 : 2.4) + Math.sin(clock * 6 + i) * 0.06, p.z);
      s.scale.setScalar(0.62);
    });
  }

  /** `at` e `height`: dove si disegna l'eroe in campo e quanto è alto; `look`: dove si disegnano gli altri. */
  sync(w: World, at: Vec, height: number, clock: number, look: Frame['look'], eye?: Frame['eye']) {
    const { goal } = w;
    const pulse = 0.5 + 0.5 * Math.sin(clock * 5);
    this.part?.sync(w, { clock, pulse, look, eye });
    if (goal.kind === 'deliver') {
      const hand = carried(w);
      const gate = w.map.gate!;
      let done = 0;
      this.crystals.forEach((c, i) => {
        const item = goal.items[i];
        c.group.visible = !!item;
        if (!item) return;
        c.signal.visible = item.state === 'ground';
        c.gem.rotation.y = clock * 1.6 + i;
        // A terra galleggia, in mano sta sopra la testa, consegnato resta sull'arco.
        if (item.state === 'done') c.group.position.set(gate.x + (done++ - (goal.items.length - 1) / 2) * 1.1, 4.85, gate.z - 1.2);
        else if (item === hand) c.group.position.set(at.x, height + 0.55, at.z);
        else c.group.position.set(item.pos.x, 0, item.pos.z);
        c.gem.position.y = item.state === 'ground' ? 1 + Math.sin(clock * 2.4 + i) * 0.12 : 0;
        c.gem.scale.setScalar(item.state === 'ground' ? 1 : 0.7);
      });
      this.gate!.swirl.rotation.z = -clock * (hand ? 2.6 : 0.8);
      this.gate!.ring.material.opacity = hand ? 0.45 + pulse * 0.55 : 0.35;
    } else if (goal.kind === 'protect') {
      const { ward } = goal;
      const now = Math.min(w.wave, this.posts.length - 1);
      const share = w.phase === 'won' ? 1 : goal.work / MISSIONS[w.mission].waves[w.wave].work!;
      const alarm = ward.dead || (threatened(w) && w.phase === 'fight');
      this.posts.forEach(({ screen }, i) => screen.material.color.setHex(i < now || w.phase === 'won' ? SAFE : i > now ? 0x3a6a8c : alarm ? DANGER : pulse > 0.4 ? ARROW : 0x8a6a1c));
      this.dial!.group.position.set(this.posts[now].at.x, 0, this.posts[now].at.z);
      this.dial!.set(share, alarm ? DANGER : SAFE);
      const { ring, gem } = this.mark!;
      ring.position.x = gem.position.x = ward.pos.x;
      ring.position.z = gem.position.z = ward.pos.z;
      gem.position.y = 2.75 + Math.sin(clock * 3) * 0.1;
      gem.rotation.y = clock * 2;
      for (const m of [ring.material, gem.material]) m.color.setHex(alarm ? DANGER : SAFE);
    }
    const target = goalTarget(w, at);
    const paths = pathsOf(w.map);
    this.arrow.visible = !!target && paths.length(at, target) > 5 && w.phase === 'fight';
    if (!target) return;
    // Indica la prossima svolta, non la linea d'aria: passa da porte e ponti.
    const next = paths.toward(at, target);
    const wanted = Math.atan2(next.x - at.x, next.z - at.z);
    const gap = Math.atan2(Math.sin(wanted - this.arrow.rotation.y), Math.cos(wanted - this.arrow.rotation.y));
    this.arrow.position.set(at.x, 0, at.z);
    this.arrow.rotation.y += gap * 0.2;
    this.arrow.scale.setScalar(1 + pulse * 0.08);
  }
}
