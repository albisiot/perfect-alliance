/**
 * Volti di Cinema 3.0 (D-110): venti fisionomie di partenza. Ognuna muove le ossa e i tratti del viso (nomi dei parametri
 * in `scripts/personaggi/corpo.py`) e dice quanto sono folte le sopracciglia e com'è la bocca a riposo; il personaggio
 * ne sceglie una e ne corregge i particolari. Carnagione, occhi, età e capelli sono voci a parte.
 */
type Face = { name: string; shape: Record<string, number>; /** Sopracciglia: spessore, altezza, inclinazione. */ brow: [number, number, number]; /** Espressione a riposo. */ rest?: Record<string, number> };
const faces = <T extends Record<string, Face>>(x: T): Record<keyof T, Face> => x;

export const FACES = faces({
  classico: { name: 'Classico, regolare', shape: { zigomi: 0.25, mascella: 0.1, occhiAperti: 0.35, labbroSotto: 0.15 }, brow: [1, 0, 0] },
  eroe: { name: 'Eroe, mascella quadrata', shape: { quadrato: 0.55, mascella: 0.5, mentoLargo: 0.45, mentoAvanti: 0.25, fossetta: 0.6, bozza: 0.3, zigomi: 0.35, guanceCave: 0.25, nasoLungo: 0.15, dorso: 0.15, occhiAperti: 0.2 }, brow: [1.25, -0.001, 0.25] },
  duro: { name: 'Duro, vissuto', shape: { quadrato: 0.7, mascella: 0.75, bozza: 0.75, nasoGobba: 0.5, nasoLargo: 0.35, dorso: 0.4, occhiInfossati: 0.45, guanceCave: 0.3, mentoLargo: 0.5, labbraAlte: -0.45, occhiAperti: 0.1 }, brow: [1.45, -0.002, 0.45], rest: { boccaGiu: 0.15 } },
  spigoloso: { name: 'Magro e spigoloso', shape: { rettangolo: 0.4, testaGrassa: -0.6, guanceCave: 0.7, zigomi: 0.75, zigomiAlti: 0.5, mentoPunta: 0.3, mentoAlto: 0.25, nasoLungo: 0.4, nasoLargo: -0.4, labbraAlte: -0.3, occhiInfossati: 0.3, occhiAperti: 0.25 }, brow: [0.95, 0, 0.35] },
  tondo: { name: 'Rotondo, gioviale', shape: { tondo: 0.7, guance: 0.65, testaGrassa: 0.45, nasoVolume: 0.35, nasoPunta: 0.3, mascella: -0.25, mentoAlto: -0.25, occhiAperti: 0.35, labbraAlte: 0.15 }, brow: [1.05, 0.0015, -0.2], rest: { sorriso: 0.15 } },
  delicato: { name: 'Delicato, ovale', shape: { ovale: 0.6, mascella: -0.35, mentoLargo: -0.35, zigomi: 0.3, nasoLargo: -0.4, nasoPunta: 0.25, nasoVolume: -0.25, occhiGrandi: 0.4, occhiAperti: 0.45, labbraAlte: 0.35, bozza: -0.5 }, brow: [0.75, 0.001, 0] },
  regale: { name: 'Regale, lineamenti lunghi', shape: { rettangolo: 0.35, fronteAlta: 0.3, zigomi: 0.55, zigomiAlti: 0.45, nasoLungo: 0.35, nasoGreco: 0.6, nasoLargo: -0.3, mentoAvanti: 0.2, guanceCave: 0.25, palpebra: 0.3, occhiAperti: 0.25, arco: 0.4 }, brow: [0.85, 0.002, 0.15] },
  cuore: { name: 'A cuore, zigomi larghi', shape: { cuore: 0.65, mentoPunta: 0.5, zigomi: 0.5, mascella: -0.4, occhiGrandi: 0.45, occhiAperti: 0.5, occhiFuoriSu: 0.35, nasoPunta: 0.4, nasoLargo: -0.3, labbraAlte: 0.35, arco: 0.5 }, brow: [0.8, 0.0015, 0.1] },
  felino: { name: 'Felino, occhi allungati', shape: { diamante: 0.5, zigomiAlti: 0.7, zigomi: 0.55, occhiFuoriSu: 0.85, occhiLontani: 0.25, occhiAperti: 0.15, nasoLargo: -0.2, guanceCave: 0.35, labbraAlte: 0.4, mentoPunta: 0.35 }, brow: [0.85, 0.002, 0.5] },
  aquilino: { name: 'Aquilino', shape: { nasoGobba: 0.85, nasoLungo: 0.5, nasoSporge: 0.4, nasoPunta: -0.35, rettangolo: 0.3, zigomi: 0.4, guanceCave: 0.35, mentoAvanti: 0.3, occhiInfossati: 0.25, labbraAlte: -0.25, occhiAperti: 0.3 }, brow: [1.2, -0.0005, 0.25] },
  largo: { name: 'Largo, imponente', shape: { testaLarga: 0.5, mascella: 0.8, guance: 0.25, nuca: 0.5, nasoLargo: 0.7, narici: 0.4, nasoVolume: 0.3, bozza: 0.5, boccaLarga: 0.45, mentoLargo: 0.6, occhiAperti: 0.1 }, brow: [1.35, -0.001, 0.2] },
  pieno: { name: 'Labbra piene, naso largo', shape: { labbraAlte: 0.85, labbroSotto: 0.5, labbroSopra: 0.4, nasoLargo: 0.65, narici: 0.4, nasoCurva: -0.2, zigomi: 0.45, occhiAperti: 0.45, occhiGrandi: 0.2, ovale: 0.3 }, brow: [0.95, 0.001, 0] },
  orientale: { name: 'Palpebre lisce, naso basso', shape: { epicanto: 0.9, palpebra: -0.4, occhiFuoriSu: 0.3, dorso: -0.35, nasoSporge: -0.3, zigomi: 0.5, zigomiAlti: 0.2, diamante: 0.3, occhiInfossati: -0.4, occhiAperti: 0.3 }, brow: [0.9, 0.001, 0.05] },
  fanciullo: { name: 'Giovanissimo', shape: { tondo: 0.35, guance: 0.35, occhiGrandi: 0.75, occhiAperti: 0.6, nasoVolume: -0.5, nasoPunta: 0.45, nasoLungo: -0.35, mascella: -0.4, mentoAlto: -0.3, bozza: -0.6, fronteAlta: 0.2 }, brow: [0.8, 0.0015, -0.15] },
  saggio: { name: 'Anziano, scavato', shape: { etaVolto: 0.7, guanciaCade: 0.55, guanceCave: 0.5, rughe: 0.7, occhiaie: 0.6, nasoVolume: 0.35, nasoPunta: -0.3, lobi: 0.5, orecchie: 0.35, labbraAlte: -0.5, occhiInfossati: 0.45, occhiAperti: 0.1 }, brow: [1.25, 0.0005, -0.2] },
  matrona: { name: 'Maturo, morbido', shape: { etaVolto: 0.35, guanciaCade: 0.4, doppioMento: 0.3, tondo: 0.35, guance: 0.3, rughe: 0.3, palpebra: 0.35, labbraAlte: 0.1, nasoVolume: 0.2, occhiAperti: 0.2 }, brow: [0.9, 0.001, -0.1] },
  malinconico: { name: 'Malinconico', shape: { rettangolo: 0.3, occhiFuoriSu: -0.65, occhiGrandi: 0.3, occhiaie: 0.5, palpebra: 0.5, nasoLungo: 0.3, guanceCave: 0.35, boccaAngoli: -0.4, sopraccigliaAngolo: -0.5, occhiAperti: 0.15 }, brow: [0.9, 0.001, -0.6], rest: { cigliaDentroSu: 0.3 } },
  maligno: { name: 'Affilato, sinistro', shape: { triangolo: 0.45, mentoPunta: 0.75, mentoAvanti: 0.35, zigomiAlti: 0.65, zigomi: 0.65, guanceCave: 0.75, nasoLungo: 0.35, nasoPunta: -0.35, nasoLargo: -0.35, occhiFuoriSu: 0.5, occhiInfossati: 0.55, labbraAlte: -0.55, boccaLarga: 0.35, orecchiePunta: 0.2, occhiAperti: 0.15 }, brow: [0.9, 0.001, 0.9], rest: { cigliaGiu: 0.3 } },
  atletica: { name: 'Solare, fresco', shape: { ovale: 0.35, zigomi: 0.45, mascella: 0.15, boccaLarga: 0.5, labbraAlte: 0.3, nasoPunta: 0.25, occhiAperti: 0.45, occhiGrandi: 0.25, mentoAlto: 0.1, bozza: -0.25 }, brow: [0.95, 0.001, 0], rest: { sorriso: 0.25 } },
  androide: { name: 'Perfetto, levigato', shape: { ovale: 0.45, zigomi: 0.55, zigomiAlti: 0.4, guanceCave: 0.4, nasoLargo: -0.5, nasoVolume: -0.3, mascella: 0.2, labbraAlte: 0.15, occhiGrandi: 0.35, occhiAperti: 0.35, orecchie: -0.4, bozza: -0.4 }, brow: [0.6, 0.002, 0.15] },
  rozzo: { name: 'Rozzo, mandibola sporgente', shape: { prognato: 0.75, mentoAvanti: 0.55, mascella: 0.9, bozza: 1, fronteAlta: -0.45, nasoLargo: 0.75, nasoCurva: 0.35, occhiInfossati: 0.7, occhiGrandi: -0.45, orecchieFuori: 0.5, labbroSotto: 0.5, quadrato: 0.5 }, brow: [1.6, -0.0025, 0.5] },
  elfico: { name: 'Elfico', shape: { triangolo: 0.35, orecchiePunta: 1, orecchie: 0.35, zigomiAlti: 0.65, zigomi: 0.45, mentoPunta: 0.5, occhiGrandi: 0.45, occhiFuoriSu: 0.6, occhiAperti: 0.3, nasoLargo: -0.5, nasoVolume: -0.3, labbraAlte: 0.1, fronteAlta: 0.25 }, brow: [0.7, 0.0025, 0.45] },
});
export type FaceName = keyof typeof FACES;
