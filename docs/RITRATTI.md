# Ritratti degli eroi (D-049)

I ritratti illustrati sostituiscono, eroe per eroe, l'avatar con le iniziali. Sono **personaggi originali**: le
descrizioni non citano mai personaggi esistenti ed evitano i loro tratti riconoscibili (costumi, armi, simboli).

## Dove stanno e come si usano

- File: `src/ui/portraits/<characterId>.webp`, uno per identità; una variante può averne uno suo
  (`<id della variante>.webp`), che ha la precedenza. Gli eroi senza file usano le iniziali.
- Formato: WebP 128×128, qualità 80 (circa 4 kB l'uno). Nel gioco si vedono a 32 pixel (squadra e conferma), 40 (carte del draft, D-050) e 64 (dettagli dell'eroe).
- Vite li pubblica in `assets/` con l'impronta nel nome; il service worker li salva per l'uso offline.
- `tests/portraits.test.tsx` controlla che ogni file corrisponda a un eroe e sia un WebP 128×128 sotto i 10 kB.

## Come si generano

1. Generazione con Higgsfield, modello scelto automaticamente (Seedream 5.5), quadrato 1:1, risoluzione 1k,
   tipo «characters». Prompt = stile comune + luce dell'universo + `Character:` e la descrizione dell'eroe.
2. Riduzione a 128×128 con Pillow: `Image.open(src).convert('RGB').resize((128, 128), Image.LANCZOS)`,
   poi `save(dst, 'WEBP', quality=80, method=6)`.
3. Prima di inserirlo, controllare il ritratto anche a 32 pixel e che non ricordi un personaggio esistente.

## Stile comune

> Square character portrait for a card game, of an ORIGINAL character not based on any existing comic, film, TV or game character. Head and shoulders, three-quarter view, face large, centered and clearly visible, eyes at about 40% from the top. Modern comic-book illustration: clean bold ink outlines, cel shading with soft painted gradients, simple strong silhouette that stays readable when shown at 48 pixels. Plain dark gradient background with a soft glow behind the head, no scenery. Lighting: soft key light on the face plus one strong neon rim light from behind. No text, no letters, no numbers, no logos, no chest emblems or symbols, no watermark, no frame or border.

Luce e sfondo per universo (così l'universo si riconosce a colpo d'occhio):

- **prime**: Background deep navy blue; rim light warm gold.
- **rift**: Background deep violet; rim light emerald green.
- **eclipse**: Background almost black with a hint of purple; rim light hot magenta pink.
- **astral**: Background very dark teal with a few faint stars; rim light icy cyan.

## Prova con 10 eroi (21 dicembre 2026)

| File | Universo | Descrizione usata |
|---|---|---|
| `abissa.webp` | prime | A regal undersea sovereign: a woman in her forties with dark brown skin and faint blue-green iridescent scales at her temples and along her neck, a crown of black coral branches, long dark hair drifting as if underwater, armour of pale mother-of-pearl plates, a few small bubbles rising. Stern, proud, distrustful gaze. She holds no weapon. |
| `ingegno.webp` | prime | A brilliant inventor: a clean-shaven man in his forties with short greying hair and thin rectangular glasses, focused thoughtful eyes, a sleek charcoal work jacket with a high collar traced by faint glowing hexagonal nanite patterns, a small translucent holographic blueprint floating beside his shoulder. No armour. |
| `gabbiano.webp` | prime | A cheerful young lifeguard: a sun-tanned man in his twenties with curly salt-bleached hair and a wide grin, a red lifeguard tank top, a whistle on a cord around his neck, large white-and-grey seagull wings rising from behind his shoulders. |
| `nox.webp` | eclipse | A crime queen of a night-bound future city: a woman in her thirties with pale skin, a sharp black bob haircut, a high-collared black coat, eyes faintly glowing violet, living shadows curling around her shoulders like smoke. Cold, confident half smile. |
| `martello.webp` | eclipse | A former foundry worker rebuilt as a cyborg: a broad, heavy man in his fifties with a buzz cut and old scars, half of his jaw and one shoulder replaced by riveted dark iron plates with orange furnace glow in the seams, a worn work-overall strap on the other shoulder. Grim, stubborn expression. |
| `veyra.webp` | rift | The grand master of an order of mages: a woman in her sixties with olive skin and long silver hair in a thick braid, deep indigo robes with geometric gold embroidery, a glowing green runic circle hovering behind her head. Calm, wise, watchful eyes. |
| `golem-di-fonte.webp` | rift | An ancient guardian made entirely of grey stone covered in patches of moss, with a carved, weathered face, deep-set softly glowing green eyes, runes carved into its forehead and a thin trickle of spring water running from a crack in its shoulder. Calm and patient. Not human, no clothes. |
| `strega-di-cenere.webp` | rift | A renegade witch who burned her own academy: a woman in her thirties with ash-grey skin crossed by thin cracks of glowing ember light, wild charcoal hair with smouldering tips, a torn black academic robe with burnt edges, a small cursed green-and-orange flame hovering above one hand. Menacing grin. |
| `tor-velun.webp` | astral | An alien warlord emperor: a massive humanoid with deep red-bronze skin, a ridge of short horns running back over his bald skull, piercing amber eyes, heavy ornate battle armour whose dark crystal plates glow where they have absorbed blows. Imperious, contemptuous expression. |
| `meridiana.webp` | astral | The first keeper of cosmic time: a serene woman of uncertain age with dark skin and short white hair, a midnight-blue robe traced with thin golden clockwork lines, a translucent ring of glowing clock hands slowly orbiting her head, a faint golden dial reflected in her eyes. Calm, all-knowing gaze. |

## Seconda serie: supereroi classici (21 dicembre 2026)

Stessa guida di stile; per gli eroi in costume la descrizione comincia con:

> Classic superhero look: a form-fitting hero suit with bold two-colour blocking and clean panel lines, an entirely original costume design.

e per il cattivo con «Classic comic-book supervillain look, entirely original.». Ogni descrizione dice anche cosa
evitare (colori, simboli o accessori tipici di personaggi famosi con poteri simili).

| File | Universo | Descrizione usata (dopo la frase sul costume) |
|---|---|---|
| `voltaria.webp` | prime | An electric heroine: an East Asian woman in her thirties with a short asymmetric black haircut, small arcs of electricity crackling along her fingers and through her hair, a navy-blue insulated hero suit with a high collar and electric-yellow shoulder panels, tinted goggles pushed up on her forehead. Focused, determined look. No cape, no lightning-bolt symbol. | *(non inserito: vedi sotto)*
| `bastione.webp` | prime | A former bricklayer whose skin turned into mineral armour: a broad Latino man in his forties, his human face still recognisable but his cheeks, neck and huge shoulders covered in dark slate-grey stone plates with glinting quartz veins, short dark hair, a sleeveless dark-green and white team suit. Steady, immovable expression. Not orange, not a rock monster. |
| `scia.webp` | prime | The fastest boy in the world: a Black teenage boy with a short high-top haircut and an impatient half grin, a streamlined white and teal speed suit with aerodynamic ridges, an amber visor raised on his head, teal motion streaks of light trailing behind him. Not red, not yellow, no lightning. |
| `brace.webp` | prime | The youngest member of a hero team, a fire-controlling student: a South Asian teenage girl with a big curly ponytail whose tips flicker into small flames, a black and orange team jacket zipped over her hero suit, a cheeky loud grin, a small fireball bouncing above her palm. Her body is not on fire. |
| `ala-cremisi.webp` | prime | A test pilot turned rescue hero: a freckled woman in her thirties with dark-blonde hair tied back, aviator goggles around her neck, a crimson flight suit with silver reflective rescue stripes, the twin nozzles of a compact jetpack visible over her shoulders. Confident, daring smile. No helmet, no wings. |
| `faro.webp` | prime | The commander of a disaster-rescue brigade who projects solid light: a North African man in his fifties with a short grey beard and kind, tired eyes, a white and warm-amber hero suit with a glowing lamp-like collar, a translucent wall of golden hexagonal light shimmering behind him. No mask, no ring, nothing green. |
| `lega.webp` | eclipse | A metallurgist hero in living armour: a woman in her forties with tan skin and a silver-streaked undercut, sharp intelligent eyes, liquid silver metal flowing over her shoulders and collarbones and hardening into sleek armour plates, her face uncovered. Not red or gold. |
| `astra-nova.webp` | astral | The champion of an interstellar peace corps, fused with the heart of a dying star: a woman with short platinum hair, fine glowing white-gold cracks across her skin, softly glowing white eyes, a deep violet and silver space hero suit, flowing streams of stellar plasma behind her shoulders like a cape. No star symbol, not red-blue-gold. |
| `kor-vath.webp` | astral | A veteran alien soldier, last of his species: a massive humanoid with blue-grey craggy skin, a heavy brow and calm grey eyes, old battle scars, a dented midnight-blue and bronze legion uniform with shoulder guards, the edge of a huge hexagonal energy shield glowing on his forearm. Weary but unbreakable. |
| `re-frattura.webp` | rift | Classic comic-book supervillain look, entirely original. A self-proclaimed king of a shattered world: a gaunt man in his fifties with pale skin crossed by thin glowing cracks like broken porcelain, a jagged crown made of floating shards of broken mirror, a high-collared black and deep-violet royal cloak whose edges dissolve into floating fragments of other dimensions. Cold, arrogant smile. No mask, no metal face, nothing green. |

Voltaria non è stata inserita: tuta blu con pannelli gialli, capelli neri corti e occhiali sulla fronte la fanno
somigliare troppo a un'eroina famosa. È stata rifatta nella quinta serie con colori, capelli e accessori diversi.

## Terza serie (21 dicembre 2026)

Stessa guida di stile. Scelti tra gli eroi più usati nei draft (Ysel, Diga, Zolfo, Glossa, Cifra, Censore,
Morva) e altri Guardiani (Maestrale, Pilastro, Prisma). «costume classico» e «cattivo classico» indicano che la
descrizione comincia con la frase della seconda serie.

| File | Tipo · universo | Descrizione usata |
|---|---|---|
| `ysel.webp` | astral | The barefoot guide of a pilgrim order that walks through space: a serene humanoid woman with soft lavender-grey skin dotted with tiny silver freckles like stars, a shaved head with faint glowing constellation lines, closed peaceful eyes, a simple layered pilgrim robe in dusty white and indigo, a soft halo of drifting light motes. No crown, no armour. |
| `diga.webp` | costume classico · prime | A dam keeper who stopped a flood with her bare hands: a broad-shouldered Scandinavian woman in her forties with a thick blond braid and a calm, stubborn face, a navy and safety-orange rescue hero suit, a ribbon of clear water coiling around her raised forearm. No trident, no crown, no scales. |
| `zolfo.webp` | cattivo classico · rift | A minor demon who clawed his way up a crime syndicate: a lean, sharp-featured demon with charcoal-black cracked skin glowing sulphur-yellow in the cracks, small crooked horns, hair made of curling yellow smoke, sulphur-yellow eyes, a tailored dark suit with a high collar, a smug, hungry grin. Not red skin, no beard, no goatee. |
| `glossa.webp` | prime | A secret-agency interpreter who speaks every language: a Southeast Asian woman in her fifties with a sharp silver bob and knowing, amused eyes, a discreet earpiece, a tailored charcoal agency suit with a high collar, one half of her face faintly rippling as if about to change into someone else. Subtle, elegant, no mask. |
| `cifra.webp` | eclipse | A cryptographer of an underground hacker network: a skinny young man with pale skin, dark hair shaved on the sides, tired clever eyes, a glowing cyan monocle-like lens over one eye, thin cables running from a port behind his ear into the collar of a worn dark hoodie with a few neon trim lines. Half smile. No visible digits or code. |
| `censore.webp` | cattivo classico · eclipse | The mind-reading security chief of a corporate cartel: a thin, perfectly groomed man in his fifties with slicked silver hair, pale skin, blank silvery eyes, a small chrome implant at his temple, an immaculate high-collared dark-grey uniform coat. Cold, expressionless face. Not bald, not heavy, no white suit. |
| `maestrale.webp` | costume classico · prime | A young flying hero of a hero team, who learned to fly before he could walk: a cheerful East Asian young man around twenty with tousled black hair blown by the wind, a sky-blue and white flight suit with streamlined panels, ribbons of swirling wind and a few loose sheets of paper spinning around his shoulders. No cape, no goggles. |
| `pilastro.webp` | costume classico · prime | The biggest and calmest member of a hero team, who raises force-field domes: a huge Pacific Islander man in his forties with a gentle smile, short curly hair and a neat beard, a deep-blue and silver hero suit stretched over massive shoulders, the edge of a translucent blue-white bubble of force shimmering behind him. No shield in his hands. |
| `prisma.webp` | costume classico · prime | The youngest painter of a hero team, who bends light into seven colours: a young woman in her early twenties with freckles and a short bob dyed in a soft rainbow gradient, a white hero suit with splashes of paint on the sleeves, beams of light splitting into a rainbow around her raised fingers. Playful, curious grin. |
| `morva.webp` | rift | A half-vampire monster hunter: a pale woman in her thirties with dark auburn hair in a long loose braid, one eye amber and one blood-red, a hint of sharp canines in a wry smile, a long dark leather hunter's coat with silver buckles and a high collar, a silver crossbow bolt held between two fingers. Not a red swimsuit, no sunglasses. |

## Quarta serie (21 dicembre 2026)

Stessa guida di stile. Scelti tra gli eroi più usati nei draft (Risorgiva, Micelia, Fucina, Orizzonte, Gigante
Rossa, Ammiraglio Sereno, Sinapsi, Plotone) e due Guardiani in costume classico (Paravento, Tregua).

| File | Tipo · universo | Descrizione usata |
|---|---|---|
| `risorgiva.webp` | rift | A shaman of a seafaring clan who speaks with springs and heals with sacred well water: a woman in her fifties with weathered bronze skin and kind but stern eyes, long grey-green hair braided with small shells and river reeds, a woven blue-green shawl, a few glowing water droplets floating above her cupped hands. No crown, no scales, no armour. |
| `micelia.webp` | rift | A forest druid linked to the fungal network under the woods: a humanoid woman with pale birch-bark textured skin, small glowing mushroom caps and moss growing in her dark hair, fine bioluminescent threads of mycelium running across her cheeks and neck, a hooded robe of earthy brown and moss green, a calm, distant, listening gaze. |
| `fucina.webp` | rift | The blacksmith of a mountain kingdom who works metal bare-handed inside lava: a stocky, broad man in his sixties with soot-darkened skin, a thick braided grey beard with small iron rings, eyes reflecting orange light, a heavy scorched leather apron over bare muscular shoulders, a glob of glowing molten metal held in his bare palm. No helmet, no hammer raised. |
| `orizzonte.webp` | astral | A space pilgrim who stared into a black hole for too long: a gaunt man in his forties with hollow cheeks and long dark hair, eyes entirely black with a thin bright ring around the edge, a layered dark grey pilgrim robe, a tiny black hole with a glowing orange accretion disk floating just above his open palm, light bending around it. Quiet, haunted expression. |
| `gigante-rossa.webp` | astral | A dying star that took human form: a woman whose skin glows like embers in deep red and orange with darker cooling patches, hair rising in slow arcs like solar prominences, bright white-gold eyes, a simple dark close-fitting suit shimmering with heat haze, a melancholic, determined smile. No bird shapes, no wings. |
| `ammiraglio-sereno.webp` | astral | The commander of an interstellar peace fleet for forty years: a man in his sixties with dark brown skin, close-cropped white hair and a short white beard, small silver markings at his temples glowing faintly, calm half-closed eyes, a navy and gold admiral's uniform with a high collar and simple epaulettes. Quiet authority. No medals with symbols. |
| `sinapsi.webp` | eclipse | The headmistress of a school for young psychics in a night-bound future city: a Middle Eastern woman in her forties with dark hair in an elegant updo, thin rectangular glasses, a composed, attentive look, a high-collared plum-coloured academic coat, fine glowing violet threads streaming from her temples into the dark like neural links. Not white clothes, not blonde, no wheelchair. |
| `plotone.webp` | cattivo classico · eclipse | A mercenary soldier cloned thirty-two times: a young man with a buzz cut and a cocky smirk, grey tactical body armour with chrome plates and no insignia, two faint translucent copies of himself standing just behind his shoulders with the same smirk. |
| `paravento.webp` | costume classico · prime | The mild-mannered member of a hero team who steps between people and danger: a slim South American man in his thirties with round glasses, soft features and a shy smile, a lilac and slate-grey hero suit, a translucent violet psychic exoskeleton forming around his shoulders and arms like layered armour plates. |
| `tregua.webp` | costume classico · prime | The negotiator of a hero team, who has ended more battles with a cup of tea than with fists: a woman in her sixties with warm brown skin, curly grey hair and kind, perceptive eyes, a sage-green and cream hero suit with a soft high collar, a steaming cup of tea held in one hand, a gentle knowing smile. |

## Quinta serie (21 dicembre 2026)

Stessa guida di stile. I dieci eroi più usati nei draft tra quelli ancora senza ritratto, compresa Voltaria, rifatta
con un aspetto nuovo: capelli ricci ramati, cicatrice ramificata da fulmine, tuta verde acqua e bianca, niente occhiali.

| File | Tipo · universo | Descrizione usata |
|---|---|---|
| `divoratrice.webp` | cattivo classico · astral | A cosmic entity that feeds on suns, in the shape of a tall woman: skin like the night sky, black and deep blue with swirls of swallowed starlight moving inside it, long hair that dissolves into a dark nebula, eyes like eclipsed suns (black discs ringed with a burning golden corona), a faint stream of light being pulled into her parted lips. Calm, hungry expression. No helmet, no crown, no armour, no purple. |
| `madama-cromo.webp` | cattivo classico · eclipse | The chief executive of a mercenary cartel, who has never fired a shot herself: a sharp-featured South Asian woman in her fifties with silver-streaked black hair in a sleek low bun, chrome-plated fingernails, a thin chrome implant line along one cheekbone, a perfectly tailored dark emerald business suit with a high collar, a cold calculating half-smile. Not white clothes, not blonde, no cape. |
| `cervo-bianco.webp` | rift | The lord of the forest animals, who can also appear as a white stag: a calm middle-aged man with deep brown skin, long white hair in loose locks, glowing amber animal eyes, short pale velvet-covered antlers growing naturally from his temples, a cloak of white fur and moss over his shoulders, a small bird perched on his shoulder. No crown, no elf ears, no helmet. |
| `voltaria.webp` | costume classico · prime | A former lab researcher struck by an experimental discharge: a woman in her forties with freckled pale skin and thick curly copper-red hair standing up with static, a branching fern-like scar pattern (a lightning burn) across her neck and one cheek, a teal and white hero suit with thin copper wire piping, small arcs of electricity jumping between her fingers. Wry, focused look. No goggles, no mask, no lightning-bolt symbol, not navy and yellow, not white hair. |
| `velo.webp` | prime | A secret-agency spy whose face nobody can remember: a man in his thirties with an ordinary, forgettable face whose edges softly dissolve into grey mist, short neat brown hair, a plain grey overcoat over a dark suit and tie, a single thin silver line painted vertically through one eyebrow. Quiet, unreadable expression. No mask, no hood, no hat. |
| `blindato.webp` | cattivo classico · eclipse | A former armoured-truck guard turned walking vault for a crime cartel: a heavy-set man in his fifties whose skin is dull gunmetal plating with rivets and seams like a bank vault door, a thick grey moustache, tired heavy-lidded eyes, an old navy security guard shirt and peaked cap stretched over his huge metal frame. Not shiny chrome, no red, no yellow, no symbols on the cap. |
| `ventura.webp` | astral | The captain of a space corsair fleet who robs an alien empire's warships and returns the cargo to plundered planets: a Latina woman in her forties with dark wavy hair tied back, a scar through one eyebrow, a gold hoop earring, a weathered deep-teal long captain's coat with brass fittings over a flight vest, a confident crooked grin. No hat, no eyepatch, no star emblem, not red and blue. |
| `turbina.webp` | costume classico · eclipse | The test pilot of a technology consortium who has wrecked eleven jetpacks and built the twelfth herself: a young South Asian woman in her twenties with a short undercut and a soot smudge on one cheek, a radio headset with a small microphone, a graphite and bright orange flight suit, the twin exhaust nozzles of a jetpack glowing blue just above her shoulders. Cheeky grin. No helmet, no goggles. |
| `zavorra.webp` | astral | The bosun of a space corsair crew, as heavy as an anchor: a squat, barrel-chested man in his fifties with a weathered face, a shaved head, a thick grey beard and heavy brows, a deadpan look, a patched rust-red and dark grey spacer's jacket, a heavy iron chain slung over one shoulder, the air around him faintly bending and rippling with gravity. No hat, no eyepatch. |
| `mira-esh.webp` | cattivo classico · astral | The emperor's favourite spy, a shapeshifter of a warrior alien race: a slender alien woman with smooth copper-bronze skin and a ridge of small swept-back horns along her skull, golden slit-pupil eyes, one half of her face caught mid-transformation into an ordinary human face, edges rippling like liquid, a dark high-collared imperial coat. Sly, knowing smile. Not blue skin, not red hair, not green skin, no pointed ears. |

## Sesta serie (21 dicembre 2026)

Stessa guida di stile. I dieci eroi più usati nei draft tra quelli ancora senza ritratto, nell'ordine del report di
bilanciamento. Ul-Mar ha la stessa pelle color bronzo e le stesse piccole corna di Mira-Esh, perché vengono dallo
stesso impero alieno.

| File | Tipo · universo | Descrizione usata |
|---|---|---|
| `lama-neon.webp` | eclipse | A cybernetic swordswoman for hire in a night-bound future city: a lean Black woman in her thirties with a shaved head, a thin chrome seam along her jaw, one glowing cyan cybernetic eye, the hilt of a long straight blade with a neon pink edge over her shoulder, a translucent shimmering optical-camouflage cloak that makes one shoulder fade into the background. Cool, amused look. No purple hair, no mask, no ninja hood. |
| `sussurro.webp` | eclipse | An information broker of an underground hacker network who reads the memories of objects by touch: a soft-spoken man in his forties with long dark hair tied back, sleepy knowing eyes, a short stubble beard, a layered dark scarf and a worn charcoal coat, one bare fingertip touching an old pocket watch that glows faintly while ghostly translucent afterimages drift up from it. No hood, no mask. |
| `colosso-d-acciaio.webp` | eclipse | A veteran pilot of a twelve-ton rescue mech: a woman in her fifties with short grey hair, a calm weathered face and laugh lines, a pilot headset with a small microphone, sitting in the open cockpit hatch of a huge industrial mech whose heavy olive-green and steel-grey shoulder plates and a round yellow work lamp frame her. Not red and gold, no armoured suit on her body, no helmet. |
| `traghettatore.webp` | cattivo classico · rift | A ferryman of souls who decided to keep them: an ancient gaunt man with ash-grey skin and sunken eyes glowing pale gold, a long grey beard with a few old gold coins tied into it, a ragged dark hooded cloak dripping with drifting mist, a small iron lantern with a trapped glowing soul held up near his face, a patient, creepy smile. No skull face, no scythe, no skeleton. |
| `ilse.webp` | rift | The chief of a brotherhood of monster hunters who close rifts between worlds: a tall Northern European woman in her forties with close-cropped ash-blond hair and a weathered freckled face, a brass telescopic lens over one eye, a hunter's leather hood pushed back, a bandolier full of carved crossbow bolts with faintly glowing engravings, the stock of a heavy crossbow over her shoulder. Steady, watchful look. No purple, no cross emblem, no hat. |
| `diapason.webp` | costume classico · eclipse | A young student telepath of a school for psychics, around nineteen, who makes nearby minds resonate like a choir: a young woman with dark curly hair in two puffs, closed eyes and a peaceful smile, headphones resting around her neck, glowing concentric rings like sound waves radiating softly from her temples, a plum and light grey student hero jacket with a high collar. No helmet, no visor. |
| `ul-mar.webp` | cattivo classico · astral | The high priestess of a warrior alien empire, whose prayers empty the minds of enemy soldiers: a tall alien woman with copper-bronze skin and a ridge of small swept-back horns along her skull, eyes entirely white and glowing, a veil of fine dark-gold chains over her nose and mouth, a high ornate ceremonial collar of dark gold and black, faint wisps of grey mist flowing toward her. Serene and terrifying. No crown, not blue skin, no pointed ears. |
| `oen-sa.webp` | astral | An ambassador of an interstellar peace corps who feels the emotions of any species and turns them into words: a serene alien woman with pearl-white skin with a faint iridescent sheen, large violet eyes, a crest of soft luminous translucent fins running over the top of her head like a sea creature's, a flowing midnight-blue and silver diplomat's robe, a gentle force-field shimmer around her raised open hand, a warm smile. No antennae, no green skin, no crown. |
| `pila.webp` | eclipse | A former power-plant worker who turns every blow he takes into electricity and keeps the lights on in dark neighbourhoods: a burly man in his forties with dark brown skin, a bushy black beard and a kind tired grin, a scuffed orange work jacket with reflective strips, heavy jumper cables slung over his shoulders, a soft crackle of electricity in his raised fist lighting up an old street-lamp bulb he holds. No goggles, no lightning-bolt symbol, no blue suit. |
| `babau.webp` | prime | The bogeyman that parents use to frighten children who won't sleep, and he is real: a hunched, shaggy creature of living shadow with long spindly arms and fingers, two small round glowing yellow eyes like night-lights, a wide, shy-but-creepy grin full of small teeth, a moth-eaten old child's blanket draped over its head like a hood, emerging from the dark gap of a half-open wardrobe door. No top hat, no suit, no striped sweater, no claw glove, not faceless. |
