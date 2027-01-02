# Cinema 3.0: a che punto siamo

Documento per riprendere il lavoro da qualunque punto. Branch `cinematic-characters-3`, un commit per fase. **Pubblicata su `main` il 2027-01-02, al sì dell'autore**, visibile solo con `?dev` come il resto dell'arena. Restano da provare iPhone, iPad e Android veri.

| Fase | Stato |
|---|---|
| A. Analisi e misure | fatta |
| B. Catena di modellazione | fatta: corpo, trame, montaggio, pittura, materiale, molle |
| C. Anatomia e corpi base | fatta: 14 corporature, pose provate (fermo, corsa, affondo di spada) |
| D. Volti, capelli | fatta: 22 volti, 50 acconciature, 11 barbe; guardati uno per uno in fotografia |
| E. Costumi e accessori | fatta: 45 indumenti (`vestiti.py`), armature, cappelli e maschere (`armature.py`), 45 teste non umane (`teste.py`), corpi di pietra, metallo, legno e rivestimenti (`natura.py`), ornamenti di testa (`ornamenti.py`), armi, ali, code e oggetti orbitanti (`oggetti.py`) |
| F. Materiali | fatta: 45 materiali in `matter.ts` su 20 trame (`trame.py`), provati sui pezzi in fotografia |
| G. Character Lab | fatta: laboratorio, confronto, editor, esportazioni, registro (`CharacterLab.tsx`, `CharacterEditor.tsx`, `studio.ts`); tutti i 364 personaggi si montano in automatico dalle parole di `looks.ts` |
| G bis. Personaggi in partita | fatta con la fase M: `cast.ts`, `stage.ts`, `sideshow.ts`, e nella scheda dell'eroe `viewer.ts` con `cinema3/card.ts` |
| H. Cinque piloti | fatta: Voltaria (due varianti), Golem di Fonte, Lama Neon, Barbagianni e Lucerna hanno una riga su misura in `ritratti.ts`; guardati accanto al ritratto da sei vedute e ai quattro livelli di dettaglio. Confronto in `docs/cinema-3/piloti.jpg` |
| I. Verifica e miglioramento | fatta sui piloti: testa scolpita del golem, colletti, mantelline, zampe d'uccello, cicatrici a fulmine, rughe solo agli adulti, semplificazione un colore per volta, orli cuciti dritti, cappotti in un pezzo solo, barbe piene, corpi trasparenti senza interni a vista |
| J. Tutto il catalogo | fatta: i 340 eroi (varianti comprese) hanno una riga su misura in `ritratti.ts`, scritta guardando il ritratto. Tutti fotografati davanti, dietro, di lato e in primo piano; 3 con un difetto segnato in `registro.ts`. Corpi a palla con gambe e braccia, pance (`forma:pancione`), teste e corpi dati per intero (`+testa-…`, `+corpo-…`), camicie tagliate sotto gilet e giacche, fasce che stringono i capelli |
| K. Nemici e boss | fatta: `scripts/personaggi/boss.py` (39 pezzi), righe in fondo a `ritratti.ts`. Dieci superboss con testa, corpo e sagoma propri, dieci servi parenti del loro capo, sgherro, caposquadra, Zik, Martello corrotto. Da lontano ogni parte ha la sua quota di triangoli, così occhi e teste non spariscono più |
| L. Movimenti secondari | fatta: `springs.ts` riscritto (aria, freno, corpo che non si attraversa, passo stabile anche a 10 fotogrammi al secondo), oggetti appesi che dondolano, prove in `tests/arena-molle.test.ts`. Corretti i livelli di dettaglio: a media distanza sparivano parti intere (braccia del Tiranno) |
| M. Ottimizzazione | fatta: scaricamento su richiesta, personaggi pronti fra una partita e l'altra, livelli di dettaglio automatici, programmi preparati in parallelo, nessuna perdita di memoria. Provata nei sei luoghi, contro i dieci superboss, con squadre che volano e a misura di telefono (emulata). Classica e Cinema 1.0 identiche al pixel. Misure in `CINEMA_3.md` |
| N. Prove e documenti | fatta: `tests/arena-personaggi3.test.ts` monta tutto il catalogo e le animazioni; ripasso di tutti i 340 eroi accanto ai ritratti, con correzioni (berretti da divisa e coppole, capelli raccolti, taglio alto, giacca di Airone Bianco, turbine, coralli, golem più grosso); montaggio dimezzato, identico bit per bit; fogli prima e dopo in `docs/cinema-3/`. Resta la prova dell'autore su iPhone, iPad e Android veri, poi la pubblicazione |

## Regole da non perdere

- Classica, Cinema 1.0, regole, hitbox, velocità e salvataggi non cambiano. Ogni figura nasce in `create()` di `src/arena/stage.ts` e in `src/arena/viewer.ts`: lì si sceglie fra `Figure3` e la `Figure` di prima.
- Solo strumenti e risorse gratuiti; licenza verificata per ogni risorsa (`RISORSE_GRAFICHE.md`).
- I ritratti originali a 1024 sono in `ritratti/` (solo in locale), quelli del gioco in `src/ui/portraits-grandi/`.
- Un personaggio è «verificato» solo se è stato guardato accanto al suo ritratto.

## Strumenti

- Blender 5.3.1 in `C:\Program Files\Blender Foundation\Blender 5.3`. Gli script girano con `blender --background --factory-startup --python scripts/personaggi/<nome>.py`.
- Rifare i pezzi: `npm run personaggi:genera` (vedi `CINEMA_3.md`).
- MCP ufficiale di Blender Lab, controllato prima di installarlo: apre solo una porta locale, non manda dati fuori. L'avvio automatico è spento. Per usarlo da Claude Code basta avviare Blender con `--online-mode --command blender_mcp`.
- Sorgenti del corpo umano in `modelli-3d/makehuman/` (fuori dal repository): cartella `src/mpfb/data` di `github.com/makehumancommunity/mpfb2`, commit `3527e72`, licenza CC0.
