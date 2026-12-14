/**
 * Catalogo incluso nel bundle. Per sostituire il catalogo basta fornire altri file
 * con la stessa struttura: il motore non dipende dai contenuti.
 */
import type { RawCatalog } from '../domain/catalog';
import type { HeroesFile, MissionsFile, PowerTagConfig, PowersFile, SynergiesFile, Taxonomy } from '../domain/types';
import taxonomy from './taxonomy.json';
import powers from './powers.json';
import powerTags from './power-tags.json';
import heroes from './heroes.json';
import missions from './missions.json';
import synergies from './synergies.json';

export const RAW_CATALOG: RawCatalog = {
  taxonomy: taxonomy as Taxonomy,
  powers: powers as PowersFile,
  powerTags: powerTags as PowerTagConfig,
  heroes: heroes as HeroesFile,
  missions: missions as MissionsFile,
  synergies: synergies as unknown as SynergiesFile,
};
