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
