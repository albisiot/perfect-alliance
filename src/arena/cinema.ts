/**
 * Grafica Cinema dell'arena (D-107): sole radente con ombre vere, luce fredda di riempimento, cielo sfumato, foschia e
 * pavimenti che riflettono, con una tavolozza per ogni luogo. Si accende e si spegne sulla stessa scena: spenta, tutto torna
 * com'era, cioè la grafica Classica. Telecamera e livelli di qualità li decide `stage.ts`.
 */
import * as THREE from 'three';
import type { Mission } from './missions';
import { merge, type Cover } from './scene-kit';

/** Colore del sole, della luce opposta e della foschia. */
type Palette = { warm: number; cool: number; haze: number; glow: number };
const PALETTES: Record<Mission['place'], Palette> = {
  eclipse: { warm: 0xffc28e, cool: 0x75bfff, haze: 0x604e83, glow: 0.48 },
  rift: { warm: 0xffda96, cool: 0x79ecd9, haze: 0x96a890, glow: 0.48 },
  astral: { warm: 0x93dfff, cool: 0xff81bc, haze: 0x354269, glow: 0.06 },
  volcano: { warm: 0xffa354, cool: 0xafd6ff, haze: 0xd27553, glow: 0.48 },
  bridge: { warm: 0xffdfad, cool: 0x76bfff, haze: 0xffdda8, glow: 0.48 },
  park: { warm: 0xffb779, cool: 0x90baff, haze: 0xbe7393, glow: 0.48 },
};
const EXPOSURE = 1.12;
const SUN = { from: new THREE.Vector3(-17, 15, -19), power: 4.1 };
/** Mezzo lato del quadrato intorno all'eroe in cui si vedono le ombre, in metri. */
const SHADE = 14;
const DRAW = { floors: 1, sky: 10 };

/**
 * Le missioni con un cielo tutto loro (notte della caccia, nave aliena, superboss) tengono quell'atmosfera: la foschia è
 * il loro cielo schiarito, non quella del luogo.
 */
function paletteOf({ place, sky }: Mission): Palette {
  const palette = PALETTES[place];
  if (sky === undefined) return palette;
  const haze = new THREE.Color(sky);
  const { h, s, l } = haze.getHSL({ h: 0, s: 0, l: 0 });
  haze.setHSL(h, s * 0.7, Math.min(0.5, l + 0.26));
  return { ...palette, haze: haze.getHex(), warm: new THREE.Color(palette.warm).lerp(haze, 0.22).getHex(), glow: palette.glow * 0.6 };
}

/**
 * Pavimento fisico (PBR) con la stessa immagine di prima e una grana fine. Le formule sono quelle di `MeshStandardMaterial`
 * per un materiale non metallico (GGX, e per la luce ambiente l'approssimazione di Karis), ma senza ciò che a un pavimento
 * non serve: a occhio è identico e costa meno, e il pavimento è mezzo schermo.
 */
function litFloor({ map }: THREE.MeshBasicMaterial, roughness: number) {
  const lit = new THREE.MeshLambertMaterial({ map, emissive: 0x565656 });
  const a2 = (roughness ** 4).toFixed(5);
  lit.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', `
        #include <lights_lambert_pars_fragment>
        void RE_Direct_Floor(const in IncidentLight light, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in LambertMaterial material, inout ReflectedLight reflected) {
          vec3 h = normalize(light.direction + v);
          float nl = saturate(dot(n, light.direction)), nv = saturate(dot(n, v)), nh = saturate(dot(n, h)), vh = saturate(dot(v, h));
          float f = .04 + .96 * exp2((-5.55473 * vh - 6.98316) * vh);
          float shine = f * ${a2} * RECIPROCAL_PI / pow2(nh * nh * (${a2} - 1.) + 1.)
            * .5 / max(nl * sqrt(${a2} + (1. - ${a2}) * nv * nv) + nv * sqrt(${a2} + (1. - ${a2}) * nl * nl), EPSILON);
          reflected.directDiffuse += nl * light.color * (BRDF_Lambert(material.diffuseColor) * (1. - f) + shine);
        }
        void RE_Ambient_Floor(const in vec3 irradiance, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in LambertMaterial material, inout ReflectedLight reflected) {
          vec4 r = float(${roughness}) * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
          float k = min(r.x * r.x, exp2(-9.28 * saturate(dot(n, v)))) * r.x + r.y;
          float shine = .04 * (r.z - 1.04 * k) + 1.04 * k + r.w;
          reflected.indirectDiffuse += irradiance * RECIPROCAL_PI * mix(material.diffuseColor, vec3(1.), shine);
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Floor
        #undef RE_IndirectDiffuse
        #define RE_IndirectDiffuse RE_Ambient_Floor`)
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 cell = floor(vMapUv * 4096.);
        float grain = fract(52.982 * fract(dot(cell, vec2(.06711056, .00583715))));
        diffuseColor.rgb *= 1. + (grain - .5) * .19 * (1. - smoothstep(.5, 2., length(fwidth(vMapUv) * 4096.)));`)
      // Un po' di luce propria, dalla stessa lettura dell'immagine.
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= sampledDiffuseColor.rgb;');
  };
  return lit;
}

/** Cielo sfumato con il sole basso. Si disegna dopo il resto, solo dove non c'è niente davanti. */
function skyline(zenith: THREE.Color, horizon: THREE.Color, { warm, glow }: Palette) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { zenith: { value: zenith }, horizon: { value: horizon }, glow: { value: new THREE.Color(warm) }, strength: { value: glow } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 zenith, horizon, glow;
      uniform float strength;
      void main() {
        vec3 d = normalize(ray);
        vec3 c = mix(horizon, zenith, smoothstep(-.04, .26, d.y));
        float a = max(0., dot(d, normalize(vec3(-.44, .09, -1.))));
        c += glow * strength * (pow(a, 9.) * .4 + pow(a, 120.) * .85 + 2. * smoothstep(.99945, .9996, a));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = DRAW.sky;
  return mesh;
}

/**
 * Tutti gli oggetti alti del campo in due sole superfici, una opaca e una accesa. Chi si sta facendo trasparente esce
 * dal mucchio e si disegna con i suoi pezzi, come nella grafica Classica.
 */
class Bundle {
  private readonly meshes: THREE.Mesh[] = [];
  private readonly parts: { cover: Cover; pieces: THREE.Mesh[] }[] = [];
  private readonly shown: { value: Float32Array };

  constructor(scene: THREE.Scene, covers: Cover[]) {
    this.shown = { value: new Float32Array(Math.max(1, covers.length)).fill(1) };
    const shapes = new Map<boolean, THREE.BufferGeometry[]>([[false, []], [true, []]]);
    for (const cover of covers) {
      const pieces: THREE.Mesh[] = [];
      cover.group?.updateMatrixWorld(true);
      for (const o of cover.group?.children ?? []) {
        if (!(o instanceof THREE.Mesh) || !cover.parts.has(o.material) || o.material.map) continue;
        const shape = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
        const count = shape.getAttribute('position').count;
        const { r, g, b } = o.material.color as THREE.Color;
        shape.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
        shape.setAttribute('aCover', new THREE.BufferAttribute(new Float32Array(count).fill(this.parts.length), 1));
        shapes.get(o.material instanceof THREE.MeshBasicMaterial)!.push(shape);
        pieces.push(o);
      }
      this.parts.push({ cover, pieces });
    }
    for (const [glow, list] of shapes) {
      if (!list.length) continue;
      const material = new (glow ? THREE.MeshBasicMaterial : THREE.MeshToonMaterial)({ vertexColors: true });
      const size = this.shown.value.length;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uShown = this.shown;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nattribute float aCover;\nuniform float uShown[${size}];`)
          .replace('#include <project_vertex>', '#include <project_vertex>\nif (uShown[int(aCover + .5)] < 1.) gl_Position = vec4(2., 2., 2., 1.);');
      };
      const mesh = new THREE.Mesh(merge(list, ['position', 'normal', 'color', 'aCover']), material);
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
      scene.add(mesh);
    }
  }

  sync(on: boolean) {
    for (const m of this.meshes) m.visible = on;
    this.parts.forEach(({ cover, pieces }, i) => {
      this.shown.value[i] = cover.shown;
      for (const p of pieces) p.visible = !on || cover.shown < 1;
    });
  }
}

/** Quanto lavoro dare alla scheda grafica. `beat`: ogni quanti fotogrammi si ricalcolano le ombre, 0 se non ci sono. */
export type Quality = { shadow: number; beat: number };

export class CinemaRig {
  /** Riflesso del cielo sui personaggi. */
  readonly sheen: THREE.Texture;
  private readonly sun: THREE.DirectionalLight;
  private readonly ambient: THREE.HemisphereLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly fog: THREE.Fog;
  private readonly classic: { fog: THREE.Fog; color: THREE.Color; from: THREE.Vector3; sun: number; ambient: number };
  private readonly palette: Palette;
  private readonly haze: THREE.Color;
  private readonly sky: THREE.Mesh;
  private readonly floors: { mesh: THREE.Mesh; classic: THREE.Material; lit?: THREE.Material }[] = [];
  private readonly bundle: Bundle;
  private readonly mirror: THREE.WebGLRenderTarget;
  /** Assi della luce: le ombre si spostano a passi interi dei loro pixel, altrimenti tremano mentre ci si muove. */
  private readonly axes: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  private on = false;
  private beat = 1;
  private frames = 0;

  constructor(scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer, mission: Mission, covers: Cover[]) {
    const find = <T,>(kind: abstract new (...a: never[]) => T) => scene.children.find((o) => o instanceof kind) as T;
    this.sun = find(THREE.DirectionalLight);
    this.ambient = find(THREE.HemisphereLight);
    this.fog = scene.fog as THREE.Fog;
    this.classic = { fog: this.fog.clone(), color: this.sun.color.clone(), from: this.sun.position.clone(), sun: this.sun.intensity, ambient: this.ambient.intensity };
    this.palette = paletteOf(mission);
    this.haze = this.fog.color.clone().lerp(new THREE.Color(this.palette.haze), 0.43);
    this.fill = new THREE.DirectionalLight(this.palette.cool, 1.15);
    this.fill.position.set(6, 4, 5);
    this.sky = skyline((scene.background as THREE.Color).clone(), this.haze, this.palette);
    this.bundle = new Bundle(scene, covers);

    const { shadow } = this.sun;
    Object.assign(shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 0.1, far: 68 });
    shadow.camera.updateProjectionMatrix();
    Object.assign(shadow, { normalBias: 0.022, bias: -0.0003, radius: 2 });
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const back = SUN.from.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    this.axes = [right, back.clone().cross(right), back];

    const roughness = mission.place === 'bridge' ? 0.48 : 0.76;
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.userData.walk) return;
      const painted = o.material instanceof THREE.MeshBasicMaterial && o.material.map ? o.material : undefined;
      this.floors.push({ mesh: o, classic: o.material, lit: painted && litFloor(painted, roughness) });
    });

    const generator = new THREE.PMREMGenerator(renderer);
    const around = new THREE.Scene();
    around.add(this.sky);
    this.mirror = generator.fromScene(around);
    this.sheen = this.mirror.texture;
    generator.dispose();
    scene.add(this.fill, this.sun.target, this.sky);
  }

  set(on: boolean) {
    this.on = on;
    const { sun, ambient, fog, classic, palette, renderer } = this;
    this.sky.visible = this.fill.visible = sun.castShadow = renderer.shadowMap.enabled = on;
    renderer.shadowMap.needsUpdate = on;
    renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = on ? EXPOSURE : 1;
    if (on) sun.color.setHex(palette.warm);
    else sun.color.copy(classic.color);
    sun.position.copy(on ? SUN.from : classic.from);
    sun.target.position.set(0, 0, 0);
    sun.intensity = on ? SUN.power : classic.sun;
    ambient.intensity = classic.ambient * (on ? 0.72 : 1);
    fog.color.copy(on ? this.haze : classic.fog.color);
    fog.near = on ? 9 : classic.fog.near;
    fog.far = on ? 49 : classic.fog.far;
    this.dress();
  }

  quality({ shadow, beat }: Quality) {
    this.beat = beat;
    const now = this.sun.shadow;
    if (now.mapSize.x !== shadow) {
      now.mapSize.set(shadow, shadow);
      now.map?.dispose();
      now.map = null;
    }
    this.renderer.shadowMap.needsUpdate = this.on;
    this.dress();
  }

  private dress() {
    for (const { mesh, classic, lit } of this.floors) {
      mesh.material = (this.on && lit) || classic;
      mesh.receiveShadow = this.on && this.beat > 0;
      mesh.renderOrder = this.on ? DRAW.floors : 0;
    }
    this.bundle.sync(this.on);
  }

  /** Porta il sole con sé: le ombre servono solo intorno a `p`. */
  follow(p: THREE.Vector3) {
    const step = (SHADE * 2) / this.sun.shadow.mapSize.x;
    const { target, position } = this.sun;
    target.position.set(0, 0, 0);
    this.axes.forEach((axis, i) => target.position.addScaledVector(axis, i < 2 ? Math.round(p.dot(axis) / step) * step : p.dot(axis)));
    position.copy(target.position).add(SUN.from);
  }

  /** Da chiamare prima di disegnare ogni fotogramma. */
  frame() {
    this.bundle.sync(this.on);
    if (this.on && this.beat && this.frames++ % this.beat === 0) this.renderer.shadowMap.needsUpdate = true;
  }

  dispose() {
    this.sun.shadow.dispose();
    this.mirror.dispose();
    for (const { classic, lit } of this.floors) for (const m of [classic, lit]) m?.dispose();
  }
}

/**
 * I segnali di gioco (zone rosse, frecce, colpi, cerchi) tengono i colori della grafica Classica: senza curva
 * cinematografica né foschia, che li sbiadirebbero proprio dove servono.
 */
export function crisp(root: THREE.Object3D, on: boolean) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!(m instanceof THREE.MeshBasicMaterial || m instanceof THREE.SpriteMaterial) || m.toneMapped === !on) return;
    m.toneMapped = m.fog = !on;
    m.needsUpdate = true;
  });
}
