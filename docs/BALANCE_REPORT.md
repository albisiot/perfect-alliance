# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-22.

- Ruleset `0.4.0-s99`, motore `1.1.0`, dati `0.9.0`.
- Catalogo: 243 varianti, 240 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.7 + 0.3 × affinità/100, ruolo non chiave ×0.8.
- Probabilità: logistic((score − difficoltà + 8.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 1224.9 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 79.97 | 80.00 | 7.47 | 67 | 75 | 80 | 85 | 92 | 9.91% | 1.35% | 0.04% | 0.01% | 6.05e-5 |
| Overall greedy | 100.00% | 88.45 | 88.41 | 5.93 | 78 | 85 | 89 | 93 | 97 | 47.01% | 15.98% | 1.41% | 0.31% | 0.370% |
| Role greedy | 100.00% | 86.61 | 86.61 | 6.39 | 76 | 82 | 87 | 91 | 96 | 35.27% | 10.86% | 1.07% | 0.23% | 0.318% |
| Balanced | 100.00% | 92.17 | 92.16 | 4.64 | 84 | 89 | 93 | 96 | 99 | 74.33% | 35.46% | 5.21% | 1.46% | 1.382% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 79.97 | raggiunto |
| Balanced vs random | ≥ +3 | +12.19 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +3.72 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.46% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.01% < 1.46% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 10.42 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 192/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 26.04 | 10.42 |
| Overall greedy | 27.93 | 10.24 |
| Role greedy | 32.48 | 11.98 |
| Balanced | 184.31 | 9.63 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 82.4% / 82.5% | 91.4% / 91.3% | 90.1% / 90.1% | 95.0% / 95.0% |
| rescue (15) | 95.9% / 95.9% | 98.6% / 98.5% | 97.7% / 97.7% | 98.8% / 98.8% |
| infiltration (10) | 86.2% / 86.1% | 92.5% / 92.4% | 94.4% / 94.4% | 92.5% / 92.5% |
| investigation (10) | 90.8% / 90.9% | 94.7% / 94.7% | 95.4% / 95.5% | 96.9% / 96.9% |
| magic (10) | 58.6% / 58.7% | 70.2% / 70.2% | 64.8% / 64.9% | 79.9% / 79.9% |
| cosmic (10) | 77.3% / 77.2% | 92.0% / 91.9% | 82.7% / 82.6% | 92.2% / 92.2% |
| mental (10) | 76.2% / 76.2% | 83.4% / 83.4% | 86.4% / 86.4% | 93.9% / 93.9% |
| catastrophe (5) | 79.1% / 79.1% | 89.0% / 88.9% | 87.2% / 87.0% | 90.7% / 90.6% |
| superboss (5) | 42.5% / 42.5% | 61.9% / 61.8% | 54.4% / 54.4% | 70.4% / 70.4% |

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| faction + power | 6.95% |
| faction + universe | 6.87% |
| faction + origin | 6.86% |
| power + universe | 5.70% |
| origin + universe | 5.64% |
| faction + role | 5.60% |
| origin + power | 5.60% |
| faction + powerTier | 5.54% |
| origin + role | 4.86% |
| power + powerTier | 4.63% |
| powerTier + universe | 4.62% |
| power + role | 4.59% |
| role + universe | 4.50% |
| origin + powerTier | 4.45% |
| alignment + faction | 4.02% |
| powerTier + role | 3.64% |
| alignment + power | 3.58% |
| alignment + origin | 3.49% |
| alignment + universe | 3.36% |
| alignment + powerTier | 2.83% |
| alignment + role | 2.64% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|
| Regina Nox | 3.8% | 21.0% | 3.4% | 14.9% | specialist |
| Meridiana | 2.6% | 15.1% | 7.8% | 11.0% | strategist |
| Ingegno | 4.0% | 14.7% | 4.7% | 10.6% | tank |
| Abissa | 3.5% | 13.7% | 1.9% | 10.2% | strategist |
| Morva | 3.7% | 11.0% | 8.5% | 8.7% | assault |
| Ysel | 2.1% | 10.8% | 1.5% | 8.5% | support |
| Tor-Velun | 2.4% | 11.6% | 1.3% | 8.0% | tank |
| Zolfo | 2.5% | 8.1% | 1.6% | 7.2% | assault |
| Diga | 2.6% | 4.9% | 4.5% | 6.0% | tank |
| Glossa | 2.6% | 0.0% | 0.8% | 5.9% | strategist |
| Orizzonte | 3.1% | 4.0% | 1.5% | 5.8% | assault |
| Fucina | 3.2% | 15.3% | 0.5% | 5.7% | support |
| Ammiraglio Sereno | 2.5% | 3.1% | 5.4% | 5.7% | strategist |
| Re Frattura | 1.9% | 7.4% | 1.6% | 5.5% | strategist |
| Cifra | 2.3% | 0.4% | 1.5% | 5.4% | strategist |
| Astra Nova | 3.1% | 7.6% | 7.0% | 5.3% | assault |
| Kor-Vath | 2.0% | 0.4% | 6.4% | 5.3% | tank |
| Ul-Mar | 2.4% | 2.3% | 1.6% | 5.1% | strategist |
| Micelia | 1.8% | 1.5% | 1.4% | 4.9% | strategist |
| Gigante Rossa | 3.3% | 7.5% | 3.9% | 4.9% | assault |
| Divoratrice | 3.3% | 8.9% | 6.1% | 4.9% | assault |
| Lega | 2.7% | 3.9% | 2.0% | 4.9% | tank |
| Ferro Freddo | 2.0% | 2.8% | 1.5% | 4.7% | tank |
| Vecchio Faggio | 2.6% | 0.6% | 2.4% | 4.6% | tank |
| Zavorra | 2.2% | 4.9% | 0.4% | 4.6% | tank |
| Faro | 2.2% | 8.7% | 1.8% | 4.5% | strategist |
| Sussurro | 2.4% | 3.9% | 1.2% | 4.5% | strategist |
| Carezza | 1.6% | 9.4% | 5.0% | 4.2% | support |
| Inchiostra | 1.9% | 1.8% | 0.9% | 4.0% | support |
| Pila | 1.9% | 3.5% | 0.6% | 4.0% | tank |
| Risorgiva | 2.3% | 1.0% | 1.5% | 3.8% | support |
| Plotone | 3.4% | 0.0% | 0.1% | 3.8% | tank |
| Fratello Sale | 3.8% | 0.4% | 0.9% | 3.7% | support |
| Vecchia Salmastra | 2.6% | 0.0% | 3.0% | 3.7% | strategist |
| Vibrato | 1.1% | 5.6% | 0.3% | 3.7% | assault |
| Cervo Bianco | 3.6% | 13.3% | 0.9% | 3.7% | support |
| Megafono | 2.3% | 7.3% | 0.4% | 3.6% | assault |
| Segugio | 2.2% | 0.8% | 0.4% | 3.6% | assault |
| Becchino | 4.1% | 0.6% | 1.4% | 3.5% | strategist |
| Pendolo | 2.4% | 0.6% | 2.5% | 3.5% | tank |
| Re Basalto | 2.4% | 1.9% | 4.7% | 3.4% | tank |
| Pilastro | 2.2% | 0.1% | 2.9% | 3.4% | tank |
| Entropia | 3.9% | 3.6% | 1.0% | 3.4% | assault |
| Traghettatore | 2.3% | 6.4% | 0.3% | 3.4% | strategist |
| Quiete | 2.6% | 1.2% | 0.5% | 3.4% | support |
| Colosso d'Acciaio | 2.4% | 0.9% | 7.1% | 3.2% | tank |
| Balestriera Ilse | 2.6% | 5.5% | 1.7% | 3.2% | specialist |
| Paravento | 1.8% | 1.8% | 1.8% | 3.2% | tank |
| Martello | 3.4% | 3.6% | 1.8% | 3.1% | tank |
| Madre Aurel | 1.6% | 0.1% | 5.2% | 3.1% | support |
| Censore | 1.6% | 0.7% | 0.2% | 3.1% | strategist |
| Santona | 2.2% | 1.8% | 1.0% | 3.0% | support |
| Labirinto | 1.8% | 2.6% | 1.3% | 3.0% | strategist |
| Ambra | 1.3% | 3.1% | 2.7% | 3.0% | support |
| Argano | 2.1% | 4.0% | 0.3% | 3.0% | tank |
| Capitana Ventura | 2.0% | 6.7% | 3.4% | 3.0% | strategist |
| Madama Cromo | 2.4% | 4.1% | 7.5% | 2.9% | strategist |
| Nonno Tuono | 2.4% | 0.1% | 0.9% | 2.9% | assault |
| Mira-Esh | 1.4% | 2.9% | 5.1% | 2.9% | specialist |
| Gorgo | 1.9% | 1.0% | 1.0% | 2.9% | tank |
| Ruggine | 2.5% | 1.1% | 0.4% | 2.8% | tank |
| Cartografa | 1.5% | 0.6% | 2.7% | 2.8% | strategist |
| Vesk | 2.2% | 3.9% | 7.0% | 2.7% | assault |
| Corallina | 2.5% | 2.5% | 5.8% | 2.7% | tank |
| Velo | 1.8% | 5.1% | 3.9% | 2.6% | specialist |
| Turbina | 2.1% | 9.4% | 2.1% | 2.6% | assault |
| Agente Zero | 1.3% | 3.5% | 2.8% | 2.5% | strategist |
| Stormo | 2.2% | 1.4% | 1.1% | 2.5% | specialist |
| Cercapersone | 2.2% | 0.0% | 0.8% | 2.5% | strategist |
| Galaverna | 2.7% | 1.3% | 0.4% | 2.4% | support |
| Mastino | 2.7% | 0.1% | 3.5% | 2.4% | tank |
| Lama Neon | 2.0% | 4.4% | 4.1% | 2.4% | specialist |
| Tramontana | 1.9% | 5.0% | 0.4% | 2.4% | support |
| Chiromante | 1.7% | 0.0% | 0.5% | 2.3% | strategist |
| Leva | 1.7% | 5.6% | 1.9% | 2.2% | specialist |
| Oen-Sa | 1.6% | 0.3% | 2.3% | 2.2% | support |
| Krill | 1.6% | 6.0% | 0.9% | 2.2% | tank |
| Veth-Kar | 2.1% | 4.9% | 3.1% | 2.1% | assault |
| Cavaliere Runico | 1.8% | 0.0% | 2.8% | 2.1% | tank |
| Astrolabio | 1.7% | 2.7% | 1.9% | 2.1% | strategist |
| Mano Lunga | 2.5% | 7.3% | 0.0% | 2.1% | tank |
| Fosforo | 1.5% | 0.0% | 0.4% | 2.1% | specialist |
| Menhir | 2.3% | 0.0% | 2.9% | 2.1% | tank |
| Scriba Oren | 1.1% | 4.7% | 0.7% | 2.1% | strategist |
| Portinaia | 1.7% | 0.1% | 1.1% | 2.1% | support |
| Eone | 2.0% | 1.5% | 1.6% | 2.0% | specialist |
| Molla | 2.6% | 2.5% | 0.0% | 2.0% | tank |
| Rumore Bianco | 2.5% | 1.0% | 1.5% | 2.0% | specialist |
| Edera | 2.7% | 0.9% | 0.4% | 2.0% | tank |
| Calice | 1.9% | 3.5% | 0.7% | 2.0% | specialist |
| Cursore | 1.5% | 3.0% | 2.2% | 2.0% | specialist |
| Sonnambula | 2.0% | 0.0% | 0.9% | 1.9% | specialist |
| Comare Malocchio | 1.9% | 0.0% | 0.6% | 1.9% | strategist |
| Bombo | 2.1% | 0.0% | 2.6% | 1.9% | tank |
| Scarica | 1.7% | 1.3% | 3.4% | 1.8% | assault |
| Deltaplano | 2.9% | 0.0% | 0.1% | 1.8% | specialist |
| Rovo | 2.7% | 5.7% | 0.8% | 1.8% | support |
| Scialuppa | 3.0% | 2.5% | 1.1% | 1.8% | support |
| Pantomima | 2.2% | 1.2% | 1.7% | 1.8% | specialist |
| Voltaria | 2.3% | 4.0% | 8.2% | 1.8% | assault |
| Cartapesta | 2.0% | 4.6% | 0.3% | 1.7% | specialist |
| Calamita | 2.4% | 2.1% | 1.1% | 1.7% | assault |
| Arcanista Veyra | 1.6% | 0.2% | 2.3% | 1.7% | support |
| Pulviscolo | 1.8% | 1.0% | 0.6% | 1.7% | support |
| Blindato | 2.4% | 6.0% | 5.6% | 1.7% | tank |
| Panico | 1.5% | 6.7% | 0.6% | 1.6% | specialist |
| Soglia | 1.8% | 0.2% | 0.3% | 1.6% | support |
| Doc Sutura | 1.9% | 0.0% | 7.5% | 1.6% | support |
| Ottavia | 2.3% | 0.6% | 3.0% | 1.6% | specialist |
| Riflessa | 3.0% | 6.3% | 1.8% | 1.6% | specialist |
| Gravis | 2.4% | 1.4% | 0.6% | 1.5% | tank |
| Contrafforte | 2.7% | 0.1% | 1.4% | 1.5% | tank |
| Scia | 1.2% | 0.0% | 4.4% | 1.5% | specialist |
| Tecnoprete Ixil | 1.6% | 5.6% | 5.9% | 1.5% | strategist |
| Nadir | 1.4% | 0.1% | 1.2% | 1.5% | support |
| Nulla | 2.6% | 2.1% | 0.5% | 1.4% | specialist |
| Coro | 1.4% | 0.1% | 1.3% | 1.4% | strategist |
| Cantore Profondo | 1.4% | 0.0% | 0.4% | 1.4% | support |
| Bordata | 1.4% | 0.0% | 0.4% | 1.4% | assault |
| Egida | 3.1% | 0.0% | 1.6% | 1.4% | tank |
| Cometa | 1.3% | 0.7% | 2.7% | 1.4% | assault |
| Spettro Lieve | 1.8% | 5.9% | 6.9% | 1.4% | specialist |
| Libeccio | 1.4% | 4.7% | 1.0% | 1.3% | assault |
| Maschera | 1.4% | 0.3% | 0.7% | 1.3% | specialist |
| Tregua | 1.5% | 0.0% | 1.3% | 1.3% | support |
| Asceta Ilun | 1.7% | 0.8% | 3.6% | 1.3% | support |
| Narvalo | 2.1% | 0.0% | 0.3% | 1.3% | tank |
| Banchiera | 2.5% | 0.0% | 3.0% | 1.3% | strategist |
| Stoppino | 2.7% | 0.0% | 1.5% | 1.2% | tank |
| Cardo | 1.8% | 0.0% | 0.9% | 1.2% | specialist |
| Zenit | 1.8% | 2.2% | 0.7% | 1.2% | assault |
| Ghiandaia | 2.7% | 1.9% | 0.2% | 1.2% | specialist |
| Inquilino | 1.8% | 4.3% | 1.2% | 1.2% | specialist |
| Vetraia | 1.8% | 0.3% | 0.1% | 1.2% | tank |
| Brace | 1.0% | 2.7% | 2.8% | 1.2% | assault |
| Isobara | 1.8% | 2.3% | 0.6% | 1.2% | strategist |
| Vela Solare | 2.7% | 0.8% | 0.8% | 1.2% | support |
| Alchimista Tessa | 2.1% | 1.8% | 1.5% | 1.1% | support |
| Babau | 2.0% | 1.0% | 0.4% | 1.1% | specialist |
| Disturbo | 1.7% | 0.0% | 0.3% | 1.1% | specialist |
| Antenna | 2.3% | 0.0% | 1.2% | 1.1% | strategist |
| Usbergo | 2.8% | 0.0% | 1.4% | 1.1% | tank |
| Conchiglia | 1.7% | 0.1% | 2.7% | 1.1% | support |
| Pettegola | 1.6% | 0.4% | 1.7% | 1.1% | strategist |
| Prisma | 1.5% | 1.1% | 0.1% | 1.1% | specialist |
| Zecca | 1.9% | 0.0% | 1.4% | 1.1% | specialist |
| Banchisa | 2.5% | 0.0% | 3.5% | 1.1% | tank |
| Sinapsi | 1.7% | 0.0% | 2.3% | 1.1% | strategist |
| Golem di Fonte | 2.0% | 0.0% | 6.0% | 1.0% | tank |
| Talpa | 2.4% | 0.8% | 1.6% | 1.0% | specialist |
| Chiodo | 2.0% | 0.0% | 1.1% | 1.0% | tank |
| Contrattempo | 1.8% | 2.4% | 1.7% | 1.0% | specialist |
| Mirino | 2.4% | 0.6% | 2.3% | 1.0% | specialist |
| Protocollo | 1.6% | 0.2% | 0.6% | 1.0% | specialist |
| Lupo d'Argento | 3.1% | 0.0% | 2.3% | 1.0% | assault |
| Idrante | 2.4% | 0.0% | 0.4% | 1.0% | tank |
| Mina | 1.6% | 0.9% | 1.5% | 1.0% | assault |
| Dravh | 2.8% | 0.3% | 0.4% | 1.0% | tank |
| Viandante | 1.5% | 2.4% | 2.9% | 1.0% | specialist |
| Sorella Lumen | 1.3% | 0.0% | 4.9% | 1.0% | support |
| Domatrice Xel | 2.0% | 3.6% | 3.3% | 1.0% | strategist |
| Dottor Morfeo | 1.6% | 3.7% | 1.1% | 1.0% | support |
| Fiocina | 1.3% | 1.2% | 2.3% | 1.0% | assault |
| Professor Oblio | 1.3% | 0.5% | 3.8% | 0.9% | strategist |
| Linfa | 2.3% | 0.0% | 7.9% | 0.9% | support |
| Isotopo | 1.9% | 0.8% | 2.8% | 0.9% | assault |
| Clessidra | 1.6% | 0.2% | 2.5% | 0.9% | support |
| Miraggio | 1.4% | 4.4% | 3.2% | 0.9% | specialist |
| Airone Bianco | 1.7% | 0.0% | 6.0% | 0.9% | support |
| Asteroide | 2.7% | 0.1% | 2.0% | 0.9% | tank |
| Sciame | 2.2% | 4.8% | 2.9% | 0.9% | specialist |
| Oracolo Sefira | 1.4% | 0.0% | 5.0% | 0.8% | strategist |
| Riverbero | 1.9% | 0.0% | 0.6% | 0.8% | tank |
| Muta | 3.8% | 0.1% | 0.9% | 0.8% | assault |
| Nebbia | 1.5% | 0.2% | 2.0% | 0.8% | specialist |
| Tessitrice | 2.6% | 0.0% | 0.1% | 0.8% | specialist |
| Barelliera | 1.7% | 0.0% | 4.6% | 0.8% | support |
| Quell | 1.7% | 0.4% | 0.7% | 0.8% | support |
| Messaggera Tal | 1.8% | 0.0% | 0.3% | 0.8% | strategist |
| Mozzo | 2.0% | 0.0% | 0.3% | 0.8% | specialist |
| Lucerna | 1.9% | 0.7% | 0.8% | 0.8% | support |
| Risacca | 1.9% | 0.5% | 1.1% | 0.8% | assault |
| Silenzio | 2.2% | 0.0% | 6.1% | 0.8% | strategist |
| Ancora | 2.4% | 0.0% | 6.8% | 0.7% | tank |
| Malasorte | 2.2% | 0.0% | 1.1% | 0.7% | specialist |
| Trapezista | 2.0% | 1.2% | 1.5% | 0.7% | support |
| Lanterna | 1.5% | 0.5% | 3.5% | 0.7% | specialist |
| Gelo | 2.0% | 4.0% | 0.2% | 0.7% | assault |
| Vespa | 1.9% | 1.6% | 1.0% | 0.7% | specialist |
| Fessura | 1.4% | 0.2% | 3.6% | 0.6% | specialist |
| Lince Grigia | 2.0% | 0.3% | 7.4% | 0.6% | specialist |
| Circuito | 1.4% | 0.0% | 4.7% | 0.6% | strategist |
| Cronista | 1.5% | 0.1% | 0.8% | 0.6% | strategist |
| Scheggia | 1.5% | 1.0% | 1.7% | 0.6% | specialist |
| Bastione | 1.5% | 0.0% | 4.0% | 0.6% | tank |
| Spora | 2.4% | 0.1% | 0.3% | 0.6% | specialist |
| Vincola | 1.7% | 0.0% | 1.2% | 0.6% | strategist |
| Ninnananna | 2.1% | 0.0% | 2.1% | 0.6% | specialist |
| Ritornello | 2.4% | 0.2% | 1.4% | 0.6% | support |
| Varco | 1.4% | 0.1% | 0.6% | 0.6% | specialist |
| Gemma | 2.5% | 0.0% | 2.9% | 0.6% | support |
| Ala Cremisi | 1.2% | 0.8% | 2.9% | 0.6% | specialist |
| Imbonitore | 1.8% | 0.0% | 2.6% | 0.6% | strategist |
| Brakk | 2.4% | 0.0% | 2.4% | 0.6% | tank |
| Neutrino | 2.7% | 0.3% | 1.7% | 0.5% | strategist |
| Elementa | 1.2% | 0.4% | 0.8% | 0.5% | assault |
| Zephyra | 1.4% | 0.1% | 0.9% | 0.5% | specialist |
| Scafandro | 2.0% | 0.0% | 0.2% | 0.5% | support |
| Lancetta | 1.3% | 0.2% | 1.4% | 0.5% | specialist |
| Polarità | 3.2% | 0.0% | 2.9% | 0.5% | assault |
| Grimaldello | 1.7% | 0.1% | 0.8% | 0.5% | specialist |
| Ossaia | 2.5% | 0.0% | 0.2% | 0.5% | assault |
| Rintocco | 1.5% | 0.8% | 1.2% | 0.5% | specialist |
| Scalpello | 2.4% | 0.3% | 0.3% | 0.5% | assault |
| Perla | 2.1% | 0.0% | 2.4% | 0.5% | support |
| Siero | 2.2% | 0.0% | 1.0% | 0.5% | specialist |
| Funambola | 1.8% | 0.0% | 1.3% | 0.5% | specialist |
| Sirena | 2.3% | 0.0% | 1.4% | 0.5% | support |
| Solstizio | 2.0% | 0.0% | 0.7% | 0.5% | support |
| Strega di Cenere | 1.0% | 0.4% | 5.1% | 0.4% | assault |
| Titanella | 2.0% | 0.0% | 3.8% | 0.4% | tank |
| Duna | 1.0% | 1.5% | 1.4% | 0.4% | specialist |
| Seppia | 1.6% | 0.0% | 0.2% | 0.4% | specialist |
| Lusinga | 1.5% | 0.0% | 0.9% | 0.4% | strategist |
| Bullone | 1.7% | 0.0% | 0.9% | 0.4% | support |
| Inquisitrice Saal | 1.5% | 0.1% | 0.5% | 0.4% | specialist |
| Murena | 1.6% | 0.0% | 0.8% | 0.4% | assault |
| Fuliggine | 1.6% | 0.1% | 0.0% | 0.4% | specialist |
| Memento | 1.4% | 0.1% | 0.2% | 0.4% | strategist |
| Brina | 1.6% | 0.0% | 0.2% | 0.4% | support |
| Babele | 1.6% | 0.0% | 0.4% | 0.3% | strategist |
| Specchio | 2.3% | 0.0% | 1.7% | 0.3% | specialist |
| Cerotto | 1.9% | 0.0% | 3.2% | 0.3% | support |
| Gabbiano | 1.8% | 0.0% | 0.0% | 0.3% | support |
| Inerzia | 3.1% | 0.0% | 1.7% | 0.3% | tank |
| Spiffero | 1.2% | 0.0% | 1.0% | 0.3% | specialist |
| Maestrale | 1.4% | 0.0% | 1.1% | 0.3% | assault |
| Raxa | 1.6% | 0.0% | 0.4% | 0.2% | specialist |
| Vipera | 1.8% | 0.0% | 3.1% | 0.2% | specialist |
| Diapason | 1.4% | 0.1% | 2.2% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Meridiana (strategist), Tor-Velun (tank), Ul-Mar (support), Regina Nox (specialist), Veth-Kar (assault) | Tor-Velun | 99.86 | 86.659% |
| 2 | Astra Nova (assault), Inchiostra (support), Spettro Lieve (specialist), Kor-Vath (tank), Ammiraglio Sereno (strategist) | Ammiraglio Sereno | 99.84 | 85.758% |
| 3 | Tor-Velun (assault), Regina Nox (specialist), Meridiana (strategist), Ul-Mar (support), Brakk (tank) | Tor-Velun | 99.84 | 85.128% |
| 4 | Tor-Velun (tank), Meridiana (strategist), Regina Nox (specialist), Astrolabio (support), Zolfo (assault) | Tor-Velun | 99.83 | 83.726% |
| 5 | Madre Aurel (support), Astra Nova (assault), Kor-Vath (tank), Meridiana (strategist), Fessura (specialist) | Kor-Vath | 99.82 | 83.012% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **192/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **100/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Golem di fango alla cava | combat | Menhir (49) | +97.1% | Regina Nox (64) | +0.1% |
| Il portale delle fate | magic | Arcanista Veyra (52) | +98.4% | Regina Nox (64) | +3.4% |
| La runa del gelo eterno | magic | Comare Malocchio (50) | +97.2% | Regina Nox (64) | +3.1% |
| Il sigillo spezzato | magic | Arcanista Veyra (52) | +94.2% | Regina Nox (64) | +0.2% |
| Il patto infernale | magic | Vincola (49) | +93.8% | Regina Nox (64) | +0.5% |
| Il gemello psichico | mental | Silenzio (48) | +95.3% | Regina Nox (64) | +2.9% |
| Il burattinaio | mental | Silenzio (48) | +93.9% | Regina Nox (64) | +2.1% |
| Il titano di cemento | combat | Brakk (52) | +92.1% | Regina Nox (64) | +0.9% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022 e D-077.
