/**
 * Registro dei personaggi di Cinema 3.0 (D-110): a che punto è ognuno. Un personaggio è «verificato» solo se è stato
 * fotografato e confrontato con il suo ritratto; `npm run personaggi:registro` ne scrive la tabella in `docs/`.
 */
import { isHandMade, specOf } from './scheda';
import type { Spec } from './spec';

export type Stato = 'verificato' | 'da rivedere' | 'su misura' | 'assemblato';
export const STATI: Record<Stato, string> = {
  verificato: 'Modellato su misura e controllato a vista (gli eroi con il ritratto, nemici e boss con la figura di prima)',
  'da rivedere': 'Controllato, ma con un difetto da correggere',
  'su misura': 'Modellato su misura, non ancora controllato',
  assemblato: 'Assemblato in automatico dalla sua descrizione',
};

const good = (ids: string) => Object.fromEntries(ids.split(/\s+/).filter(Boolean).map((id) => [id, '']));
/** Controllati a vista uno per uno; il testo è il problema rimasto, vuoto se non ce ne sono. */
const CHECKED: Record<string, string> = {
  ...good(`
    voltaria-base voltaria-overload bastione lince-grigia ingegno-base ingegno-armor sorella-lumen silenzio ala-cremisi titanella scia rovo agente-zero mastino gelo veyra cavaliere-runico viandante
    strega-di-cenere golem-di-fonte sefira lupo-d-argento spettro-lieve re-frattura regina-nox nox-redenta circuito lama-neon colosso-d-acciaio dottor-morfeo vipera doc-sutura polarita specchio astra-nova
    kor-vath zephyra divoratrice ixil gravis cronista krill madre-aurel argano rintocco airone-bianco abissa corallina murena cantore-profondo brace velo ilse fratello-sale muta tessa vecchio-faggio spora
    cardo linfa oren traghettatore rumore-bianco sussurro stormo scheggia madama-cromo martello mirino varco isobara fuliggine tor-velun mira-esh vesk quell ysel riverbero nulla coro vela-solare ruggine
    risacca brina salmastra gorgo re-basalto duna scalpello gemma vincola lanterna sciame quiete leva babele sonnambula disturbo lusinga lega isotopo ambra nebbia meridiana clessidra pendolo eone ventura
    ancora fiocina zecca zenit ul-mar pulviscolo pilastro maestrale talpa idrante ottavia panico molla malasorte sirena scafandro narvalo perla prisma glossa grimaldello maschera nonno-tuono vespa
    libeccio banchisa mina fucina nadir morva edera cervo-bianco elementa calice miraggio antenna inerzia siero turbina bullone usbergo carezza vibrato oblio dravh raxa orizzonte soglia lancetta memento
    bordata cerotto egida ammiraglio-sereno funambola bombo inchiostra imbonitore contrafforte ghiandaia babau seppia tregua gabbiano zolfo becchino comare-malocchio tramontana menhir portinaia tessitrice
    segugio conchiglia inquilino cifra mano-lunga sinapsi calamita scarica neutrino ninnananna plotone vetraia banchiera zavorra messaggera-tal cometa ritornello inquisitrice-saal brakk riflessa solstizio
    entropia mozzo chiromante trapezista cartapesta pantomima diga pettegola paravento spiffero cercapersone megafono ferro-freddo santona galaverna risorgiva labirinto ossaia micelia chiodo cartografa
    fosforo lucerna stoppino barelliera pila diapason censore cursore blindato fessura deltaplano oen-sa astrolabio asteroide domatrice-xel veth-kar asceta-ilun contrattempo scialuppa protocollo
    gigante-rossa bruma slavina morena cordata parelio buriana grandine firn letargo disgelo crepaccio gelicidio salvavita contatore barlume falena interruttore mangiaspade giostraia suggeritore lampara
    fondale dormiveglia bidello cambiale necrologio esattore caveau gargolla cerino sfratto penombra prestanome ceralacca insonnia riscatto bisestile fuso almanacco polena vedetta marconista faglia
    cavallone bonaccia vischio barbagianni capolinea voce-guida coincidenza obliteratrice ultima-corsa galleria catenaria locomotiva respingente passeggero pantegana sala-d-attesa bordone eclittica
    viatico umrith othul thessik tagliola esca relitto caravella cimice doppiofondo quadrante scettro trefauci chiglia trebbiatrice chiocciola refuso solitario scaleno soriana salterio lampadina abat-jour
    semaforo giocoliera tendone anatema sonda bussola ruspa emicrania fossile sargasso gramigna
    sgherro caposquadra zik boss tiranno regina-incubi sovrano idra eclissi matrona re-spettrale colosso mente tessitore automa ombra demone rettile frammento larva spettro maceria servo ingranaggio`),
  faro: 'Il collare luminoso è più basso che nel ritratto',
  mongolfiera: 'Il pallone esce dal quadro nel primo piano del volto',
  stalattite: 'Nel ritratto porta una veste di cera, qui la cera scende solo dal capo',
};

export const noteOf = (id: string) => CHECKED[id] ?? '';
export const statoOf = (id: string): Stato => (id in CHECKED ? (CHECKED[id] ? 'da rivedere' : 'verificato') : isHandMade(id) ? 'su misura' : 'assemblato');

const family = (spec: Spec, ...starts: string[]) => spec.uses.map((u) => u.piece).filter((p) => starts.some((s) => p.startsWith(`${s}-`))).map((p) => p.replace(/^(veste|arma)-/, ''));
/** Una riga del registro. */
export function rowOf(id: string) {
  const spec = specOf(id);
  const matters = new Map<string, number>();
  for (const u of spec.uses) if (u.tones.a) matters.set(u.tones.a.matter, (matters.get(u.tones.a.matter) ?? 0) + 1);
  return {
    id, body: spec.recipe?.body ?? '—', face: spec.bare.includes('testa') ? family(spec, 'testa').join(', ') || 'nessuno' : (spec.recipe?.face ?? '—'), costume: family(spec, 'veste', 'arma', 'corpo'),
    extras: spec.uses.map((u) => u.piece).filter((p) => !/^(veste|arma|corpo|testa)-/.test(p)), matters: [...matters.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m), stato: statoOf(id), note: noteOf(id),
  };
}
