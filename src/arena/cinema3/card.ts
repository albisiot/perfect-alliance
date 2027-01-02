/** Il personaggio di Cinema 3.0 nella scheda dell'eroe (D-110): uno per volta, montato e dipinto quando la scheda si apre. */
import type * as THREE from 'three';
import type { Assets } from '../figures';
import type { Flight } from '../kits';
import { assemble, disposeModel, paintModel } from './build';
import { Figure3 } from './figure3';
import { openLibrary, type Library } from './library';
import { Painter } from './paint';
import { specOf } from './scheda';
import { studioLights, studioSheen } from './studio-light';

/** Lato dei disegni: basta per una scheda, anche su uno schermo fitto. */
const PAGE = 1024;

export class Card {
  private readonly lamps: THREE.Light[];
  private readonly sheen: THREE.Texture;
  private painter?: Painter;
  private lib?: Library;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.lamps = studioLights(renderer);
    this.sheen = studioSheen(renderer).texture;
  }

  /** `done` libera la memoria della scheda grafica. */
  async make(id: string, assets: Assets, flies?: Flight): Promise<{ figure: Figure3; lamps: THREE.Light[]; done: () => void }> {
    const spec = specOf(id);
    const lib = await openLibrary();
    const pieces = await lib.load(spec.uses.map((u) => u.piece));
    if (lib !== this.lib) {
      this.painter?.dispose();
      this.painter = new Painter(this.renderer, lib.body);
      this.lib = lib;
    }
    const model = paintModel(assemble(lib, pieces, spec, { from: 1 }), this.painter!, PAGE);
    lib.forget();
    const figure = new Figure3(id, model, assets, lib.weave, flies);
    figure.setCinema(this.sheen, false);
    return { figure, lamps: this.lamps, done: () => { figure.dispose(); disposeModel(model); } };
  }
}
