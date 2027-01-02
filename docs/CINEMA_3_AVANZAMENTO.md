# Cinema 3.0: a che punto siamo

Documento per riprendere il lavoro da qualunque punto. Branch `cinematic-characters-3`. **Non si pubblica su `main` finché l'autore non ha verificato.** Un commit per fase.

| Fase | Stato |
|---|---|
| A. Analisi e misure | fatta |
| B. Catena di modellazione | fatta: corpo, trame, montaggio, pittura, materiale, molle |
| C. Anatomia e corpi base | fatta: 14 corporature, pose provate (fermo, corsa, affondo di spada) |
| D. Volti, capelli | fatta: 22 volti, 44 acconciature, 11 barbe; guardati uno per uno in fotografia |
| E. Costumi e accessori | in corso: guardaroba in `vestiti.py`, armature e cappelli in `armature.py` |
| F. Materiali | da fare |
| G. Character Lab | da fare |
| H. Cinque piloti | da fare |
| I. Verifica e miglioramento | da fare |
| J. Tutto il catalogo | da fare |
| K. Nemici e boss | da fare |
| L. Movimenti secondari | da fare |
| M. Ottimizzazione | da fare |
| N. Prove e documenti | da fare |

## Regole da non perdere

- Classica, Cinema 1.0, regole, hitbox, velocità e salvataggi non cambiano. Il punto in cui nasce ogni figura è `new Figure(…)` in `src/arena/stage.ts` e `src/arena/viewer.ts`.
- Solo strumenti e risorse gratuiti; licenza verificata per ogni risorsa (`RISORSE_GRAFICHE.md`).
- I ritratti originali a 1024 sono in `ritratti/` (solo in locale), quelli del gioco in `src/ui/portraits-grandi/`.
- Un personaggio è «verificato» solo se è stato guardato accanto al suo ritratto.

## Strumenti

- Blender 5.3.1 in `C:\Program Files\Blender Foundation\Blender 5.3`. Gli script girano con `blender --background --factory-startup --python scripts/personaggi/<nome>.py`.
- Rifare i pezzi: `npm run personaggi:genera` (vedi `CINEMA_3.md`).
- MCP ufficiale di Blender Lab, controllato prima di installarlo: apre solo una porta locale, non manda dati fuori. L'avvio automatico è spento. Per usarlo da Claude Code basta avviare Blender con `--online-mode --command blender_mcp`.
- Sorgenti del corpo umano in `modelli-3d/makehuman/` (fuori dal repository): cartella `src/mpfb/data` di `github.com/makehumancommunity/mpfb2`, commit `3527e72`, licenza CC0.
