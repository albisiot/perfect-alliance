/**
 * Dalla scena allo schermo (D-108). La scena si disegna in una immagine a parte, con la luce vera (anche molto oltre il bianco);
 * qui diventa quella che si vede: bagliore, ombre negli angoli, raggi di sole, aria calda, curva cinematografica e colori del
 * luogo. Ogni effetto si accende da solo. I segnali di gioco si disegnano dopo, sopra a tutto: restano nitidi.
 */
import * as THREE from 'three';
import type { Grade, Shared } from './light';

export type Effects = { bloom: boolean; ao: boolean; rays: boolean; blur: boolean; heat: boolean; focus: boolean; mirror: boolean };
const LEVELS = 5;

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Un triangolo solo che copre lo schermo: niente diagonale in cui i pixel si calcolano due volte. */
const TRIANGLE = new THREE.BufferGeometry();
TRIANGLE.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
TRIANGLE.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more });
const tex = (t: THREE.Texture | null = null) => ({ value: t });

export class Post {
  readonly scene: THREE.WebGLRenderTarget;
  /** Il fotogramma a metà misura; nel quarto canale la distanza in metri. */
  private readonly small: THREE.WebGLRenderTarget;
  private readonly downs: THREE.WebGLRenderTarget[] = [];
  private readonly ups: THREE.WebGLRenderTarget[] = [];
  private readonly shade: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private readonly beams: THREE.WebGLRenderTarget;
  private readonly quad = new THREE.Mesh(TRIANGLE);
  private readonly stage = new THREE.Scene();
  private readonly eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly now = new THREE.Matrix4();
  private readonly lens = { value: new THREE.Vector4() };
  private readonly shrink;
  private readonly first;
  private readonly down;
  private readonly up;
  private readonly corners;
  private readonly soften;
  private readonly ray;
  private readonly final;
  private effects: Effects = { bloom: true, ao: false, rays: false, blur: false, heat: false, focus: false, mirror: false };

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly shared: Shared, samples: number) {
    const target = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
    this.scene = target({ depthBuffer: true, samples });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.small = target();
    for (let i = 0; i < LEVELS; i++) {
      this.downs.push(target());
      if (i < LEVELS - 1) this.ups.push(target());
    }
    this.shade = [target({ type: THREE.UnsignedByteType, format: THREE.RedFormat }), target({ type: THREE.UnsignedByteType, format: THREE.RedFormat })];
    this.beams = target();
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);

    const uPx = () => ({ value: new THREE.Vector2() });
    this.shrink = pass(/* glsl */ `
      uniform sampler2D uColor, uDepth;
      uniform vec2 uPx;
      uniform vec4 uLens;
      varying vec2 vUv;
      void main() {
        vec3 sum = vec3(0.);
        float weight = 0.;
        // Un puntino accecante non deve diventare una macchia che sfarfalla: chi è più chiaro pesa meno.
        for (int i = 0; i < 4; i++) {
          vec3 c = min(texture2D(uColor, vUv + (vec2(i & 1, i >> 1) - .5) * uPx).rgb, vec3(40.));
          float w = 1. / (1. + max(c.r, max(c.g, c.b)));
          sum += c * w; weight += w;
        }
        float z = texture2D(uDepth, vUv).r * 2. - 1.;
        gl_FragColor = vec4(sum / weight, uLens.x * uLens.y * 2. / (uLens.y + uLens.x - z * (uLens.y - uLens.x)));
      }`, { uColor: tex(this.scene.texture), uDepth: tex(this.scene.depthTexture), uPx: uPx(), uLens: this.lens });

    this.first = pass(/* glsl */ `
      uniform sampler2D uFrom;
      uniform vec2 uPx;
      varying vec2 vUv;
      vec3 lit(vec2 p) {
        vec3 c = texture2D(uFrom, p).rgb;
        float v = max(c.r, max(c.g, c.b));
        // Passa solo ciò che è più chiaro del bianco: insegne, lava, sole, poteri.
        return c * smoothstep(.95, 2.1, v) / (1. + v * .04);
      }
      void main() {
        vec3 c = lit(vUv) * .25;
        for (int i = 0; i < 4; i++) c += lit(vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx) * .1875;
        gl_FragColor = vec4(c, 1.);
      }`, { uFrom: tex(), uPx: uPx() });
    this.down = pass(/* glsl */ `
      uniform sampler2D uFrom;
      uniform vec2 uPx;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uFrom, vUv).rgb * .25;
        for (int i = 0; i < 4; i++) c += texture2D(uFrom, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx).rgb * .1875;
        gl_FragColor = vec4(c, 1.);
      }`, { uFrom: tex(), uPx: uPx() });
    this.up = pass(/* glsl */ `
      uniform sampler2D uFrom, uOver;
      uniform vec2 uPx;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uOver, vUv).rgb * .2;
        for (int i = 0; i < 4; i++) {
          c += texture2D(uOver, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx).rgb * .125;
          c += texture2D(uOver, vUv + (i < 2 ? vec2(float(i) * 2. - 1., 0.) : vec2(0., float(i) * 2. - 5.)) * uPx * 1.4).rgb * .075;
        }
        gl_FragColor = vec4(texture2D(uFrom, vUv).rgb + c * .92, 1.);
      }`, { uFrom: tex(), uOver: tex(), uPx: uPx() });

    this.corners = pass(/* glsl */ `
      uniform sampler2D uFrom;
      uniform vec2 uPx;
      uniform vec4 uLens;
      varying vec2 vUv;
      vec3 at(vec2 uv) { float z = texture2D(uFrom, uv).a; return vec3((uv * 2. - 1.) * uLens.zw * z, -z); }
      void main() {
        vec3 p = at(vUv);
        if (-p.z > 42.) { gl_FragColor = vec4(1.); return; }
        vec3 l = at(vUv - vec2(uPx.x, 0.)), r = at(vUv + vec2(uPx.x, 0.)), d = at(vUv - vec2(0., uPx.y)), u = at(vUv + vec2(0., uPx.y));
        vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p;
        vec3 n = normalize(cross(dx, dy));
        ivec2 c = ivec2(gl_FragCoord.xy) & 3;
        float turn = float((c.x * 5 + c.y * 11) & 15) / 16.;
        float radius = .85, sum = 0.;
        vec2 reach = radius / (uLens.zw * -p.z) * .5;
        for (int i = 0; i < 10; i++) {
          float k = (float(i) + turn) / 10., a = (float(i) * .381966 + turn) * 6.2831853;
          vec3 q = at(vUv + vec2(cos(a), sin(a)) * reach * (k * k * .9 + .04)) - p;
          float gap = length(q);
          sum += max(0., dot(q / max(gap, .001), n) - .08) * smoothstep(radius * 1.35, radius * .3, gap);
        }
        gl_FragColor = vec4(clamp(1. - sum * .25, 0., 1.));
      }`, { uFrom: tex(this.small.texture), uPx: uPx(), uLens: this.lens });
    this.soften = pass(/* glsl */ `
      uniform sampler2D uFrom, uSmall;
      uniform vec2 uPx;
      varying vec2 vUv;
      void main() {
        // Il punto stesso conta sempre un poco: un filo sottile non ha vicini alla sua distanza.
        float z = texture2D(uSmall, vUv).a, weight = .1, sum = texture2D(uFrom, vUv).r * weight;
        for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
          vec2 p = vUv + (vec2(x, y) - 1.5) * uPx;
          float w = max(0., 1. - abs(texture2D(uSmall, p).a - z) * 2.5 / (1. + z * .1));
          sum += texture2D(uFrom, p).r * w; weight += w;
        }
        gl_FragColor = vec4(sum / weight);
      }`, { uFrom: tex(this.shade[0].texture), uSmall: tex(this.small.texture), uPx: uPx() });
    this.ray = pass(/* glsl */ `
      uniform sampler2D uSmall;
      uniform vec3 uSun;
      varying vec2 vUv;
      void main() {
        vec2 go = (uSun.xy - vUv) / 26.;
        vec2 p = vUv + go * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        vec3 c = vec3(0.);
        float k = 1.;
        for (int i = 0; i < 26; i++) {
          vec4 s = texture2D(uSmall, clamp(p, .001, .999));
          // Solo il cielo intorno al sole manda raggi: ciò che sta davanti li taglia.
          float near = 1. - min(1., length((p - uSun.xy) * vec2(1.6, 1.)) * 1.5);
          c += min(s.rgb, vec3(6.)) * (step(95., s.a) * near * near * k);
          k *= .965; p += go;
        }
        gl_FragColor = vec4(c / 26. * uSun.z, 1.);
      }`, { uSmall: tex(this.small.texture), uSun: { value: new THREE.Vector3() } });

    this.final = pass(/* glsl */ `
      uniform sampler2D uColor, uDepth, uSmall, uBloom, uShade, uBeams, uNoise;
      uniform vec2 uPx, uStrong;
      uniform vec3 uGradeShadow, uGradeLight, uHeroAt;
      uniform vec4 uLook, uLens;
      uniform mat4 uBack;
      uniform float uTime, uHeat, uFocus;
      varying vec2 vUv;
      float tone(vec3 c) { float l = dot(c, vec3(.3, .59, .11)); return l / (1. + l); }
      vec3 film(vec3 c) {
        // ACES, nella versione di Stephen Hill che usa anche three.js.
        c *= uLook.x / .6;
        c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c;
        c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
        c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
        return c;
      }
      void main() {
        vec2 uv = vUv;
        float z = texture2D(uDepth, vUv).r;
        #ifdef HEAT
          {
            // Aria calda: trema ciò che è lontano, di più verso il basso.
            float far = smoothstep(7., 30., texture2D(uSmall, vUv).a);
            vec2 w = vec2(texture2D(uNoise, vec2(vUv.x * 2.2, vUv.y * 1.6 - uTime * .11)).g, texture2D(uNoise, vec2(vUv.x * 2.2 + .5, vUv.y * 1.6 - uTime * .13)).g) - .5;
            uv += w * vec2(.006, .009) * uHeat * far;
          }
        #endif
        vec3 c = texture2D(uColor, uv).rgb;
        #ifdef EDGE
          {
            // Senza campioni in più sui bordi, le scalette si sfumano qui: si cerca da che parte va il bordo e si media lungo quello (FXAA).
            float mid = tone(c), nw = tone(texture2D(uColor, uv + vec2(-uPx.x, uPx.y)).rgb), ne = tone(texture2D(uColor, uv + uPx).rgb), sw = tone(texture2D(uColor, uv - uPx).rgb), se = tone(texture2D(uColor, uv + vec2(uPx.x, -uPx.y)).rgb);
            float low = min(mid, min(min(nw, ne), min(sw, se))), high = max(mid, max(max(nw, ne), max(sw, se)));
            if (high - low > max(.02, high * .1)) {
              vec2 go = vec2(sw + se - nw - ne, nw + sw - ne - se);
              go = clamp(go / (min(abs(go.x), abs(go.y)) + max((nw + ne + sw + se) * .03, .008)), -6., 6.) * uPx;
              vec3 a = (texture2D(uColor, uv - go * .1667).rgb + texture2D(uColor, uv + go * .1667).rgb) * .5;
              vec3 b = a * .5 + (texture2D(uColor, uv - go * .5).rgb + texture2D(uColor, uv + go * .5).rgb) * .25;
              float t = tone(b);
              c = t < low || t > high ? a : b;
            }
          }
        #elif defined(SHARP)
          vec3 a = texture2D(uColor, uv + vec2(uPx.x, 0.)).rgb, b = texture2D(uColor, uv - vec2(uPx.x, 0.)).rgb, d = texture2D(uColor, uv + vec2(0., uPx.y)).rgb, e = texture2D(uColor, uv - vec2(0., uPx.y)).rgb;
          vec3 low = min(c, min(min(a, b), min(d, e))), high = max(c, max(max(a, b), max(d, e)));
          c = clamp(c + (c * 4. - a - b - d - e) * .16, low, high);
        #endif
        #ifdef BLUR
          {
            // Dov'era questo punto nel fotogramma di prima: si sfuma lungo quel tratto, tranne intorno all'eroe.
            vec4 was = uBack * vec4(vUv * 2. - 1., z * 2. - 1., 1.);
            vec2 go = (vUv - (was.xy / was.w * .5 + .5)) * .5;
            go *= min(1., .018 / max(length(go), .0001)) * smoothstep(.12, .42, length((vUv - uHeroAt.xy) * vec2(uHeroAt.z, 1.)));
            if (dot(go, go) > 1e-7) for (int i = 1; i < 5; i++) c += texture2D(uColor, uv - go * float(i) * .25).rgb;
            c = dot(go, go) > 1e-7 ? c / 5. : c;
          }
        #endif
        #ifdef FOCUS
          {
            float gap = texture2D(uSmall, uv).a, wide = clamp(abs(gap - uFocus) / uFocus - .22, 0., 1.) * uStrong.y;
            vec3 sum = c; float weight = 1.;
            for (int i = 0; i < 14; i++) {
              float a = float(i) * 2.39996, r = sqrt(float(i + 1) / 14.) * wide * .011;
              vec4 s = texture2D(uSmall, uv + vec2(cos(a) * uPx.y / uPx.x * 0. + cos(a) * uHeroAt.z, sin(a)) * r);
              float w = s.a > uFocus * .8 ? 1. : .15;
              sum += s.rgb * w; weight += w;
            }
            c = mix(c, sum / weight, smoothstep(0., .25, wide));
          }
        #endif
        #ifdef AO
          float ao = texture2D(uShade, uv).r;
          c *= mix(vec3(ao * ao * .35 + ao * .65), vec3(1.), smoothstep(1.2, 4., max(c.r, max(c.g, c.b))));
        #endif
        #ifdef RAYS
          {
            // I raggi si calcolano in piccolo e con un po' di caso: qui il caso si spiana.
            vec2 o = vec2(uHeroAt.z > 1. ? 1. / uHeroAt.z : 1., uHeroAt.z > 1. ? 1. : uHeroAt.z) * .0052;
            vec3 b = vec3(0.);
            for (int i = 0; i < 9; i++) b += texture2D(uBeams, uv + (vec2(i % 3, i / 3) - 1.) * o).rgb;
            c += b * .1111;
          }
        #endif
        #ifdef BLOOM
          c += texture2D(uBloom, uv).rgb * uStrong.x;
        #endif
        vec2 q = vUv - .5;
        c *= 1. - dot(q, q) * uLook.w;
        c = film(c * uGradeLight);
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, uLook.y);
        c = mix(c, c * c * (3. - 2. * c), uLook.z);
        c = clamp(c + uGradeShadow * pow(1. - l, 4.), 0., 1.);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(.41666)) - .055, step(.0031308, c));
        // Un filo di grana rompe le bande nei cieli scuri.
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTime) * 60., vec2(.06711056, .00583715)))) - .5) / 160.;
        gl_FragColor = vec4(c, 1.);
        gl_FragDepth = z;
      }`, {
      uColor: tex(this.scene.texture), uDepth: tex(this.scene.depthTexture), uSmall: tex(this.small.texture), uBloom: tex(this.ups[0].texture), uShade: tex(this.shade[1].texture), uBeams: tex(this.beams.texture), uNoise: shared.uNoise, uTime: shared.uTime,
      uPx: uPx(), uStrong: { value: new THREE.Vector2(0.11, 1) }, uGradeShadow: { value: new THREE.Vector3() }, uGradeLight: { value: new THREE.Vector3(1, 1, 1) }, uHeroAt: { value: new THREE.Vector3(0.5, 0.5, 1) }, uLook: { value: new THREE.Vector4(1, 1, 0, 0.35) }, uLens: this.lens, uBack: { value: new THREE.Matrix4() }, uHeat: { value: 0 }, uFocus: { value: 9 },
    }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
  }

  size(w: number, h: number) {
    const px = (t: THREE.WebGLRenderTarget, k: number) => t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)));
    px(this.scene, 1);
    px(this.small, 2);
    this.downs.forEach((t, i) => px(t, 4 * 2 ** i));
    this.ups.forEach((t, i) => px(t, 4 * 2 ** i));
    for (const t of this.shade) px(t, 2);
    px(this.beams, 4);
    this.shared.uTall.value = h;
  }

  /** `sharp`: si disegna a meno della misura dello schermo, quindi si ridà un po' di contrasto ai bordi. */
  set(e: Effects, sharp: boolean) {
    this.effects = e;
    const on: [string, boolean][] = [['BLOOM', e.bloom], ['AO', e.ao], ['RAYS', e.rays], ['BLUR', e.blur], ['HEAT', e.heat], ['FOCUS', e.focus], ['SHARP', sharp], ['EDGE', !this.scene.samples]];
    const defines = Object.fromEntries(on.filter(([, v]) => v).map(([k]) => [k, '']));
    if (Object.keys(defines).join() === Object.keys(this.final.defines ?? {}).join()) return;
    this.final.defines = defines;
    this.final.needsUpdate = true;
  }

  /** Fa partire la preparazione dei passaggi che servono, senza aspettarla. */
  warm() {
    const { renderer, effects: e } = this;
    const list = [this.shrink, ...(e.ao ? [this.corners, this.soften] : []), ...(e.rays ? [this.ray] : []), ...(e.bloom ? [this.first, this.down, this.up] : [])];
    const start = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
      this.quad.material = m;
      renderer.setRenderTarget(to);
      renderer.compile(this.stage, this.eye);
    };
    for (const m of list) start(m, this.small);
    start(this.final, null);
  }

  look({ shadow, light, saturation, contrast }: Grade, exposure: number, { bloom = 1, vignette = 0.42, heat = 0 } = {}) {
    const u = this.final.uniforms;
    u.uGradeShadow.value.set(...shadow);
    u.uGradeLight.value.set(...light);
    u.uLook.value.set(exposure, saturation, contrast, vignette);
    u.uStrong.value.x = 0.11 * bloom;
    u.uHeat.value = heat;
  }

  private run(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, px?: THREE.WebGLRenderTarget) {
    if (px) (material.uniforms.uPx.value as THREE.Vector2).set(1 / px.width, 1 / px.height);
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.stage, this.eye);
  }

  /** Dall'immagine della scena, già disegnata in `scene`, allo schermo. `hero`: dove sta l'eroe; `dof`: metri a fuoco. */
  finish(camera: THREE.PerspectiveCamera, hero: THREE.Vector3, dof: { at: number; much: number }) {
    const { renderer, effects: e, shared } = this;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    this.lens.value.set(camera.near, camera.far, tan * camera.aspect, tan);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    const need = e.bloom || e.ao || e.rays || e.heat || e.focus || e.mirror;
    if (need) this.run(this.shrink, this.small, this.scene);
    if (e.ao) {
      this.run(this.corners, this.shade[0], this.small);
      this.run(this.soften, this.shade[1], this.small);
    }
    if (e.rays) {
      const at = shared.uSunView.value.clone().multiplyScalar(90).add(camera.position).project(camera);
      const ahead = shared.uSunView.value.dot(camera.getWorldDirection(new THREE.Vector3()));
      const out = Math.max(Math.abs(at.x), Math.abs(at.y));
      this.ray.uniforms.uSun.value.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, ahead > 0 ? 0.3 * Math.max(0, Math.min(1, 1.9 - out)) : 0);
      this.run(this.ray, this.beams);
    }
    if (e.bloom) {
      this.first.uniforms.uFrom.value = this.small.texture;
      this.run(this.first, this.downs[0], this.small);
      for (let i = 1; i < LEVELS; i++) {
        this.down.uniforms.uFrom.value = this.downs[i - 1].texture;
        this.run(this.down, this.downs[i], this.downs[i - 1]);
      }
      for (let i = LEVELS - 2; i >= 0; i--) {
        const over = i === LEVELS - 2 ? this.downs[i + 1] : this.ups[i + 1];
        this.up.uniforms.uFrom.value = this.downs[i].texture;
        this.up.uniforms.uOver.value = over.texture;
        this.run(this.up, this.ups[i], over);
      }
    }
    const u = this.final.uniforms;
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uBack.value.copy(shared.uLastView.value).multiply(this.now.clone().invert());
    const at = hero.clone().project(camera);
    u.uHeroAt.value.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, camera.aspect);
    u.uFocus.value = dof.at;
    u.uStrong.value.y = dof.much;
    this.run(this.final, null, this.scene);
    shared.uLast.value = this.small.texture;
    shared.uLastView.value.copy(this.now);
    shared.uLastOn.value = e.mirror ? 1 : 0;
    renderer.autoClear = clear;
  }

  /** Byte occupati dalle immagini di lavoro. */
  get bytes() {
    const of = (t: THREE.WebGLRenderTarget, pixel: number) => t.width * t.height * pixel;
    return of(this.scene, 8 + 4 + (this.scene.samples ? this.scene.samples * 12 : 0)) + of(this.small, 8) + [...this.downs, ...this.ups, this.beams].reduce((n, t) => n + of(t, 8), 0) + this.shade.reduce((n, t) => n + of(t, 1), 0);
  }

  dispose() {
    this.scene.depthTexture?.dispose();
    for (const t of [this.scene, this.small, ...this.downs, ...this.ups, ...this.shade, this.beams]) t.dispose();
    for (const m of [this.shrink, this.first, this.down, this.up, this.corners, this.soften, this.ray, this.final]) m.dispose();
  }
}
