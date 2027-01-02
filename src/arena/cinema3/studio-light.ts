/** Luci da studio per guardare un personaggio da solo: le usano il Character Lab e la scheda dell'eroe (D-110). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Mood } from '../cinema2/light';

export const STUDIO: Mood = {
  sun: { from: [2.2, 3.6, 3.4], color: 0xfff0dd, power: 2.9 }, fill: { from: [-3, 3, -3.5], color: 0x9fc0ff, power: 1.8 }, sky: 0xcfdcff, ground: 0x4a3a30, ambient: 0.36,
  haze: 0, hazeSun: 0, clear: 1, floor: 0, thick: 1, exposure: 0.95, grade: { shadow: [0, 0, 0], light: [1, 1, 1], saturation: 1, contrast: 1 },
};

/** I riflessi di una stanza chiara. */
export function studioSheen(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const sheen = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  return sheen;
}

/** Sole, controluce e luce diffusa, per uno sfondo scuro: più luce di lato, perché i costumi neri si stacchino. */
export function studioLights(renderer: THREE.WebGLRenderer): THREE.Light[] {
  const { sun, fill, sky, ground, ambient } = STUDIO;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const lamps = [sun, fill].map((lamp) => {
    const { from, color, power } = lamp;
    const l = new THREE.DirectionalLight(color, lamp === fill ? power * 2 : power);
    l.position.set(...from);
    return l;
  });
  return [...lamps, new THREE.HemisphereLight(sky, ground, ambient * Math.PI)];
}
