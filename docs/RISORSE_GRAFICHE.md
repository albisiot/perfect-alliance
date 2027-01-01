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
| muschio | Ground037 | <https://ambientcg.com/view?id=Ground037> | isole lontane, rocce |
| terra | Ground103 | <https://ambientcg.com/view?id=Ground103> | sentieri, sabbia |
| ghiaia | Ground110 | <https://ambientcg.com/view?id=Ground110> | detriti, bordi di strada |
| roccia | Rock051 | <https://ambientcg.com/view?id=Rock051> | fianchi delle isole, massi |
| basalto | Rock035 | <https://ambientcg.com/view?id=Rock035> | vulcano |
| lava-fredda | Rock030 | <https://ambientcg.com/view?id=Rock030> | crosta della lava |
| lastre | PavingStones138 | <https://ambientcg.com/view?id=PavingStones138> | tempio, luna park |
| assi | Planks023A | <https://ambientcg.com/view?id=Planks023A> | ponti di legno, casse |
| tavolato | Planks037A | <https://ambientcg.com/view?id=Planks037A> | molo del luna park |
| corteccia | Bark014 | <https://ambientcg.com/view?id=Bark014> | alberi, radici |
| asfalto | Road012B | <https://ambientcg.com/view?id=Road012B> | ponte ghiacciato |
| rattoppi | Road015C | <https://ambientcg.com/view?id=Road015C> | tetti di Eclipse, strade rovinate |
| neve | Snow010A | <https://ambientcg.com/view?id=Snow010A> | ponte ghiacciato, montagne |
| ghiaccio | Ice003 | <https://ambientcg.com/view?id=Ice003> | lastre di ghiaccio |
| cemento | Concrete031 | <https://ambientcg.com/view?id=Concrete031> | tetti, pilastri |
| intonaco | Concrete036 | <https://ambientcg.com/view?id=Concrete036> | pareti, pietra lavorata |
| acciaio | Metal055A | <https://ambientcg.com/view?id=Metal055A> | metallo spazzolato |
| ferro | Metal046B | <https://ambientcg.com/view?id=Metal046B> | metallo usato |
| ruggine | Metal041B | <https://ambientcg.com/view?id=Metal041B> | metallo arrugginito |
| lamiera | MetalPlates013 | <https://ambientcg.com/view?id=MetalPlates013> | pannelli, paratie |
| ondulata | CorrugatedSteel009 | <https://ambientcg.com/view?id=CorrugatedSteel009> | capanni, container |
| mandorlata | DiamondPlate009 | <https://ambientcg.com/view?id=DiamondPlate009> | passerelle |

## Calcolati dal progetto

`vernice`, `pannelli`, `griglia` e `telo` non hanno una fonte: li calcola `scripts/arena-textures.py`. Sono calcolati dal gioco stesso, mentre si prepara il luogo, anche rumore, nuvole, insegne, facciate dei palazzi, foglie, segni a terra, lava e acqua. Nomi e disegni delle insegne sono inventati.

## Come sono fatte

- Ogni materiale è di due immagini: il colore, con l'ombra delle fessure già dentro, e la superficie (rosso e verde la normale, blu la ruvidità). Metallo, tinta e scala li decide `src/arena/cinema2/materials.ts`.
- Due misure: 1024 pixel per Cinema alta e ultra, 512 per media e bassa. Si scaricano solo quelle del luogo in cui si gioca, e poi restano nella memoria del dispositivo per giocare senza rete.
- **Perché WebP e non KTX2.** KTX2/Basis occupa meno memoria sulla scheda grafica, ma nel browser ha bisogno di un decodificatore WebAssembly di circa 250 KB, pesa di più da scaricare a parità di resa e sulle mappe normali lascia quadrettature. Con al massimo una dozzina di materiali per luogo, messi in un'unica pila di immagini (texture array), la memoria resta contenuta: conviene WebP.
- **Perché non 2048.** I pavimenti grandi mescolano due materiali da 1024 con una tela dipinta apposta che arriva a 2048 pixel: il dettaglio vicino è quello di una texture da 2048 senza il suo peso.
- Poly Haven e Kenney non sono serviti: ambientCG copriva già tutto con uno stile uniforme. Nel progetto non c'è nessun file di questi siti.

Per rifarle: scaricare i materiali della tabella nel formato 1K-JPG, una cartella per materiale, e lanciare `python scripts/arena-textures.py <cartella>`.
