# Risorse grafiche dell'arena

Fonti, licenze e attribuzioni delle texture usate da Cinema 2.0 (D-108). Tutto sta dentro il progetto, in `src/arena/assets/tex`: mentre si gioca non si scarica nulla da altri siti. Non è stato comprato né attivato niente.

## Licenza

Le texture fotografiche vengono da [ambientCG](https://ambientcg.com/), che pubblica ogni materiale con licenza [Creative Commons CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/): si possono usare, modificare e distribuire anche a scopo commerciale e dentro un gioco, senza obbligo di citare la fonte. La pagina della licenza del sito è <https://docs.ambientcg.com/license/>; controllata il 2027-01-01.

L'attribuzione non è obbligatoria, ma ambientCG suggerisce questa forma, che vale per ogni riga della tabella:

> Created using *nome del materiale* from ambientCG.com, licensed under the Creative Commons CC0 1.0 Universal License.

## Materiali da ambientCG

| Nome nel gioco | Materiale | Pagina | Dove si vede |
|---|---|---|---|
| erba | Grass004 | <https://ambientcg.com/view?id=Grass004> | prati di Rift |
| muschio | Ground037 | <https://ambientcg.com/view?id=Ground037> | rocce e isole di Rift, riva del ponte |
| terra | Ground103 | <https://ambientcg.com/view?id=Ground103> | sentieri di Rift, vulcano, serra dell’astronave |
| roccia | Rock051 | <https://ambientcg.com/view?id=Rock051> | isole, massi, montagne, scogli del luna park |
| basalto | Rock035 | <https://ambientcg.com/view?id=Rock035> | vulcano, rocce alla deriva nello spazio |
| lava-fredda | Rock030 | <https://ambientcg.com/view?id=Rock030> | sentiero e crosta della lava |
| lastre | PavingStones138 | <https://ambientcg.com/view?id=PavingStones138> | tempio di Rift, mosaico del luna park |
| assi | Planks023A | <https://ambientcg.com/view?id=Planks023A> | ponti di legno, casse |
| tavolato | Planks037A | <https://ambientcg.com/view?id=Planks037A> | molo del luna park, serbatoi di Eclipse |
| corteccia | Bark014 | <https://ambientcg.com/view?id=Bark014> | alberi, radici, corde |
| asfalto | Road012B | <https://ambientcg.com/view?id=Road012B> | strade di Eclipse e oltre il ponte |
| rattoppi | Road015C | <https://ambientcg.com/view?id=Road015C> | strada del ponte, tetti di Eclipse |
| neve | Snow010A | <https://ambientcg.com/view?id=Snow010A> | ponte ghiacciato |
| ghiaccio | Ice003 | <https://ambientcg.com/view?id=Ice003> | lastre di ghiaccio, specchi del luna park |
| cemento | Concrete031 | <https://ambientcg.com/view?id=Concrete031> | tetti, cordoli, pilastri |
| intonaco | Concrete036 | <https://ambientcg.com/view?id=Concrete036> | pietra lavorata, pareti, osservatorio |
| acciaio | Metal055A | <https://ambientcg.com/view?id=Metal055A> | metallo spazzolato, in tutti i luoghi |
| ferro | Metal046B | <https://ambientcg.com/view?id=Metal046B> | metallo usato, in tutti i luoghi |
| ruggine | Metal041B | <https://ambientcg.com/view?id=Metal041B> | serbatoi e impianti di Eclipse, luna park, scuolabus |
| lamiera | MetalPlates013 | <https://ambientcg.com/view?id=MetalPlates013> | paratie dell’astronave, cassoni, autocarri |
| ondulata | CorrugatedSteel009 | <https://ambientcg.com/view?id=CorrugatedSteel009> | tetti e container |
| mandorlata | DiamondPlate009 | <https://ambientcg.com/view?id=DiamondPlate009> | passerelle di Eclipse, ponte |

## Il corpo umano di Cinema 3.0

| Che cosa | Da dove | Licenza | Dove si usa |
|---|---|---|---|
| Corpo base, deformazioni, pesi e ossa di MakeHuman | `src/mpfb/data` di <https://github.com/makehumancommunity/mpfb2>, commit `3527e72` | CC0 1.0 (`LICENSE.ASSETS.md` del progetto) | `src/arena/assets/p3/corpo.glb`, generato da `scripts/personaggi/corpo.py` |
| meshoptimizer 1.3 | <https://github.com/zeux/meshoptimizer> | MIT | solo per preparare i file; nel gioco c'è il decodificatore che fa parte di Three.js |

Tutti gli altri pezzi dei personaggi (capelli, abiti, armature, oggetti, teste di creature) e le trame dei materiali sono modellati dal progetto con `scripts/personaggi/`. Del programma MakeHuman (GPL) non si usa né si distribuisce nulla: solo i dati CC0.

## Calcolati dal progetto

`vernice`, `pannelli`, `griglia` e `telo` non hanno una fonte: li calcola `scripts/arena-textures.py`. Sono calcolati dal gioco stesso, mentre si prepara il luogo, anche rumore, nuvole, insegne, facciate dei palazzi, foglie, segni a terra, lava e acqua. Nomi e disegni delle insegne sono inventati.

## Come sono fatte

- Ogni materiale è di due immagini: il colore, con l'ombra delle fessure già dentro, e la superficie (rosso e verde la normale, blu la ruvidità). Metallo, tinta e scala li decide `src/arena/cinema2/materials.ts`.
- Due misure: 1024 pixel per Cinema alta e ultra, 512 per media e bassa. Si scaricano solo quelle del luogo in cui si gioca, e poi restano nella memoria del dispositivo per giocare senza rete.
- **Perché WebP e non KTX2.** KTX2/Basis occupa meno memoria sulla scheda grafica, ma nel browser ha bisogno di un decodificatore WebAssembly di circa 250 KB, pesa di più da scaricare a parità di resa e sulle mappe normali lascia quadrettature. Con meno di venti materiali per luogo, messi in un'unica pila di immagini (texture array), la memoria resta contenuta: conviene WebP.
- **Perché non 2048.** I pavimenti grandi mescolano due materiali da 1024 con una tela dipinta apposta che arriva a 2048 pixel: il dettaglio vicino è quello di una texture da 2048 senza il suo peso.
- Poly Haven e Kenney non sono serviti: ambientCG copriva già tutto con uno stile uniforme. Nel progetto non c'è nessun file di questi siti.

Per rifarle: scaricare i materiali della tabella nel formato 1K-JPG, una cartella per materiale, e lanciare `python scripts/arena-textures.py <cartella>`.
