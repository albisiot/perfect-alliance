/**
 * Esportazione in GLB di un personaggio montato (D-110), per aprirlo in Blender o altrove: due materiali comuni, uno per la
 * pelle dipinta (con le sue immagini) e uno per abiti e accessori (colore nei punti), più scheletro e animazione di riposo.
 * I materiali del gioco non entrano in un GLB: qui se ne salvano colore, rilievo, ruvidità e metallo.
 */
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { Assets } from '../figures';
import type { Figure3 } from './figure3';

/** Legge una delle immagini dipinte e la trasforma, punto per punto. */
function picture(renderer: THREE.WebGLRenderer, source: THREE.Texture, change: (from: Uint8ClampedArray, i: number) => [number, number, number]): THREE.CanvasTexture {
  const scene = new THREE.Scene();
  const { width, height } = source.image as { width: number; height: number };
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uMap: { value: source } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D uMap; varying vec2 v; void main() { gl_FragColor = texture2D(uMap, v); }', depthTest: false, blending: THREE.NoBlending, toneMapped: false }));
  scene.add(quad);
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  const data = new Uint8ClampedArray(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, data);
  renderer.setRenderTarget(was);
  target.dispose();
  quad.geometry.dispose();
  quad.material.dispose();
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(width, height);
  for (let i = 0; i < data.length; i += 4) { const [r, gr, b] = change(data, i); image.data[i] = r; image.data[i + 1] = gr; image.data[i + 2] = b; image.data[i + 3] = 255; }
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}
/** Il gioco salva la radice quadrata della luce; le immagini comuni usano la curva sRGB. */
const toSrgb = (x: number) => { const l = (x / 255) ** 2; return 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055); };

export async function exportGlb(renderer: THREE.WebGLRenderer, figure: Figure3, assets: Assets): Promise<Blob> {
  const { model } = figure;
  const from = model.lods[figure.detail];
  const index = from.index!, surf = from.getAttribute('aSurf'), tint = from.getAttribute('aTint');
  const skin: number[] = [], cloth: number[] = [];
  for (let t = 0; t < index.count; t += 3) { const list = surf.getZ(index.getX(t)) * (surf.normalized ? 255 : 1) > 250 ? skin : cloth; list.push(index.getX(t), index.getX(t + 1), index.getX(t + 2)); }
  const k = tint.normalized ? 1 : 1 / 255;
  const colors = new Float32Array(tint.count * 3);
  for (let i = 0; i < tint.count; i++) for (const c of [0, 1, 2]) colors[i * 3 + c] = (tint.getComponent(i, c) * k) ** 2;
  const part = (list: number[]) => {
    const g = new THREE.BufferGeometry();
    const at = new Map<number, number>(), order: number[] = [];
    const idx = list.map((v) => { let n = at.get(v); if (n === undefined) { n = order.length; at.set(v, n); order.push(v); } return n; });
    const copy = (name: string, size: number, get: (v: number, c: number) => number, Type: Float32ArrayConstructor | Uint16ArrayConstructor = Float32Array) => { const out = new Type(order.length * size); order.forEach((v, n) => { for (let c = 0; c < size; c++) out[n * size + c] = get(v, c); }); g.setAttribute(name, new THREE.BufferAttribute(out, size)); };
    for (const [name, size] of [['position', 3], ['normal', 3]] as const) { const a = from.getAttribute(name); copy(name, size, (v, c) => a.getComponent(v, c)); }
    const uv = from.getAttribute('aUv'), si = from.getAttribute('skinIndex'), sw = from.getAttribute('skinWeight');
    copy('uv', 2, (v, c) => uv.getComponent(v, c));
    copy('skinIndex', 4, (v, c) => si.getComponent(v, c), Uint16Array);
    copy('skinWeight', 4, (v, c) => sw.getComponent(v, c));
    copy('color', 3, (v, c) => colors[v * 3 + c]);
    g.normalizeNormals();
    g.setIndex(idx);
    return g;
  };
  const map = picture(renderer, model.maps.color, (d, i) => [toSrgb(d[i]), toSrgb(d[i + 1]), toSrgb(d[i + 2])]);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = picture(renderer, model.maps.surf, (d, i) => [d[i], d[i + 1], 255]);
  const rough = picture(renderer, model.maps.surf, (d, i) => [255, d[i + 2], d[i + 3]]);
  const materials = [new THREE.MeshStandardMaterial({ name: 'pelle e tuta', map, normalMap: bump, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ name: 'abiti e accessori', vertexColors: true, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide })];
  const old = figure.mesh.parent!;
  const visible = [figure.mesh.visible, figure.glass?.visible];
  const meshes = [skin, cloth].map((list, i) => { const m = new THREE.SkinnedMesh(part(list), materials[i]); m.name = materials[i].name; m.bind(figure.rig.skeleton, new THREE.Matrix4()); return m; }).filter((m) => m.geometry.index!.count);
  old.remove(figure.mesh);
  if (figure.glass) old.remove(figure.glass);
  old.add(...meshes);
  try {
    const clip = assets.clips.get(model.spec.idle);
    const data = await new GLTFExporter().parseAsync(figure.group, { binary: true, animations: clip ? [clip] : [], onlyVisible: false });
    return new Blob([data as ArrayBuffer], { type: 'model/gltf-binary' });
  } finally {
    for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); }
    for (const m of materials) m.dispose();
    for (const t of [map, bump, rough]) t.dispose();
    old.add(figure.mesh);
    figure.mesh.visible = visible[0]!;
    if (figure.glass) { old.add(figure.glass); figure.glass.visible = visible[1]!; }
  }
}
