/**
 * Catalogo incluso nel bundle. Per sostituire il catalogo basta fornire altri file
 * con la stessa struttura: il motore non dipende dai contenuti.
 */
import type { RawCatalog } from '../domain/catalog';
import type { HeroesFile, MissionsFile, PowerTagConfig, PowersFile, SynergiesFile, Taxonomy } from '../domain/types';
import { expand } from './compact';
import taxonomy from './taxonomy.json';
import powers from './powers.json';
import powerTags from './power-tags.json';
import heroes from './heroes.json';
import missions from './missions.json';
import synergies from './synergies.json';

// Nella build i file sono nel formato compatto (D-044); in sviluppo e nei test sono gli originali ed `expand`
// li lascia come sono.
export const RAW_CATALOG: RawCatalog = {
  taxonomy: expand(taxonomy) as Taxonomy,
  powers: expand(powers) as PowersFile,
  powerTags: expand(powerTags) as PowerTagConfig,
  heroes: expand(heroes) as HeroesFile,
  missions: expand(missions) as MissionsFile,
  synergies: expand(synergies) as unknown as SynergiesFile,
};
