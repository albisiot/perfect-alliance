/**
 * Di che cosa sono fatti i personaggi con la grafica Cinema (D-107): quanto è ruvida e quanto è metallica ogni parola con cui
 * `looks.ts` descrive un aspetto. I colori non cambiano; con la grafica Classica non si vede niente di tutto questo.
 */
export type Surface = readonly [roughness: number, metalness: number];

const KINDS = {
  plain: [0.55, 0.08],
  skin: [0.56, 0],
  hair: [0.46, 0],
  cloth: [0.84, 0],
  leather: [0.44, 0.05],
  metal: [0.32, 0.5],
  glass: [0.14, 0.05],
  stone: [0.92, 0],
  wood: [0.7, 0],
  wet: [0.24, 0],
} as const satisfies Record<string, Surface>;
export type Kind = keyof typeof KINDS;

/** Le parole di ogni materiale. Quelle che mancano (facce, effetti, oggetti di più materiali) restano `plain`. */
const WORDS: Partial<Record<Kind, string>> = {
  hair: 'buzz short slick swept long bob fringe bun topknot tails pony braid braids curls curls2 flattop sidehair pins afro mohawk locs wild spikes tonsure blown streak beard longbeard stache goat',
  skin: 'bare nude ears arms4 tail',
  cloth: 'jacket coat robe dress overall fancy hood hooddown hat cap tophat peak beanie band scarf cape capemantle sash apron stripe collar fur fluff feather feathers wings sleeves bag wolf bear cat rat owl bird moth horse hounds balloon tent',
  leather: 'suit vest gilet strap gloves pack patch mask keys case book fan',
  metal: 'armor helmet hard dome lamp crown headset phones halo halos implant visor chain sword saber hammer wrench pick scythe shovel gun rifle xbow lantern mega bass girder slab shield claws fists drill cup anvil pads jet scanlines buffers bolts cables armr plates robot fusebox radio safe loco tunnel speakers trap hull harp bell miner plate3',
  glass: 'goggles glasses lens crystals orb orbs ice bowl jewel prism glass constellation arc',
  stone: 'golem gargoyle stones cairn skull room block horns hornlets antlers coral',
  wood: 'staff pole cane trunk tree twig bark weed thistle mushroom mushrooms leaves vines moss grass flowers',
  wet: 'blob jelly octopus eel fish angler frog snail walrus narwhal water drip drips tentacles fins crest scales dragon thorns',
};
const BY_WORD = new Map(Object.entries(WORDS).flatMap(([kind, words]) => words.split(' ').map((w) => [w, kind as Kind] as const)));

export const surface = (kind: Kind): Surface => KINDS[kind];
/** Il materiale di una parola di `looks.ts`; per le teste conta quale testa è. */
export const surfaceOf = (word: string, first?: string): Surface => KINDS[BY_WORD.get(word === 'head' && first ? first : word) ?? 'plain'];
