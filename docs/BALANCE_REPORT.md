# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-22.

- Ruleset `0.6.0-s99`, motore `1.2.0`, dati `0.12.0`.
- Catalogo: 267 varianti, 264 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà + 1.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 4969.2 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 26.11 | 26.15 | 11.05 | 10 | 18 | 25 | 33 | 46 | 0.00% | 0.00% | 0.00% | 0.00% | 1.91e-48 |
| Random | 100.00% | 60.00 | 60.02 | 14.10 | 36 | 51 | 60 | 70 | 83 | 1.38% | 0.37% | 0.01% | 0.00% | 8.04e-5 |
| Overall greedy | 100.00% | 75.47 | 75.46 | 11.81 | 54 | 68 | 76 | 84 | 94 | 11.57% | 3.67% | 0.58% | 0.21% | 0.190% |
| Role greedy | 100.00% | 78.72 | 78.73 | 10.42 | 60 | 72 | 79 | 86 | 95 | 15.43% | 5.38% | 1.09% | 0.46% | 0.430% |
| Balanced | 100.00% | 86.97 | 86.98 | 8.03 | 72 | 82 | 88 | 93 | 98 | 42.45% | 18.74% | 3.73% | 1.48% | 1.530% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 60.00 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +26.97 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 47 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 26 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +11.50 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.48% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 1.48% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 14.17 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 190/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 188.34 | 13.09 |
| Random | 35.62 | 14.17 |
| Overall greedy | 38.33 | 13.69 |
| Role greedy | 36.30 | 12.95 |
| Balanced | 260.10 | 13.39 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 16.5% / 16.5% | 59.2% / 59.3% | 77.0% / 77.1% | 80.6% / 80.6% | 90.1% / 90.1% |
| rescue (15) | 43.8% / 43.9% | 82.7% / 82.7% | 92.9% / 92.9% | 94.3% / 94.3% | 97.3% / 97.3% |
| infiltration (10) | 35.5% / 35.6% | 63.9% / 63.9% | 80.5% / 80.5% | 86.9% / 86.9% | 87.3% / 87.4% |
| investigation (10) | 39.5% / 39.9% | 72.5% / 72.5% | 83.6% / 83.6% | 89.0% / 89.1% | 92.9% / 93.0% |
| magic (10) | 23.2% / 23.0% | 48.0% / 48.1% | 62.8% / 62.8% | 65.5% / 65.6% | 78.6% / 78.6% |
| cosmic (10) | 25.5% / 25.5% | 55.0% / 54.9% | 80.6% / 80.6% | 71.8% / 71.8% | 83.2% / 83.1% |
| mental (10) | 20.7% / 20.7% | 51.3% / 51.4% | 60.7% / 60.7% | 72.2% / 72.1% | 87.5% / 87.4% |
| catastrophe (5) | 13.2% / 13.0% | 46.6% / 46.6% | 63.8% / 63.9% | 71.2% / 71.3% | 77.5% / 77.6% |
| superboss (5) | 6.4% / 6.3% | 27.8% / 27.7% | 45.1% / 45.2% | 46.7% / 46.7% | 60.9% / 61.0% |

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

| Identità | Worst | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|---|
| Regina Nox | 0.7% | 3.4% | 19.3% | 2.6% | 10.7% | specialist |
| Meridiana | 0.0% | 2.4% | 14.1% | 7.0% | 8.7% | strategist |
| Ingegno | 2.1% | 3.8% | 13.8% | 4.5% | 8.2% | tank |
| Ysel | 0.1% | 2.0% | 10.2% | 1.5% | 7.5% | support |
| Morva | 0.3% | 3.4% | 9.8% | 6.6% | 6.6% | assault |
| Tor-Velun | 0.3% | 2.5% | 11.3% | 1.2% | 6.5% | tank |
| Abissa | 0.7% | 3.0% | 13.5% | 0.9% | 6.4% | strategist |
| Ammiraglio Sereno | 0.5% | 2.4% | 2.8% | 5.1% | 5.8% | strategist |
| Gigante Rossa | 1.8% | 3.1% | 6.8% | 3.7% | 5.8% | assault |
| Diga | 0.3% | 2.5% | 4.7% | 4.7% | 5.5% | tank |
| Zolfo | 0.8% | 2.0% | 7.9% | 1.4% | 5.4% | assault |
| Kor-Vath | 0.2% | 1.9% | 0.5% | 5.8% | 5.3% | tank |
| Glossa | 0.4% | 2.1% | 0.0% | 0.8% | 4.8% | strategist |
| Orizzonte | 0.8% | 3.2% | 4.1% | 1.3% | 4.7% | assault |
| Astra Nova | 1.5% | 3.1% | 7.1% | 6.8% | 4.5% | assault |
| Micelia | 0.3% | 1.5% | 1.6% | 1.2% | 4.5% | strategist |
| Cifra | 0.4% | 1.7% | 0.0% | 1.2% | 4.5% | strategist |
| Zavorra | 0.4% | 2.1% | 4.2% | 0.2% | 4.1% | tank |
| Suggeritore | 0.1% | 1.6% | 3.1% | 4.3% | 4.1% | strategist |
| Ferro Freddo | 0.0% | 1.7% | 2.8% | 0.9% | 4.0% | tank |
| Martello | 0.4% | 3.3% | 3.1% | 1.5% | 4.0% | tank |
| Interruttore | 0.4% | 1.9% | 7.2% | 4.2% | 3.9% | specialist |
| Bidello | 1.4% | 3.0% | 0.3% | 2.3% | 3.9% | tank |
| Fucina | 0.8% | 2.9% | 13.7% | 0.6% | 3.8% | support |
| Carezza | 0.8% | 1.4% | 8.6% | 4.5% | 3.8% | support |
| Vecchia Salmastra | 0.9% | 2.4% | 0.0% | 2.4% | 3.7% | strategist |
| Lega | 1.8% | 2.3% | 4.1% | 2.3% | 3.7% | tank |
| Madama Cromo | 1.6% | 2.3% | 3.8% | 7.2% | 3.6% | strategist |
| Firn | 0.7% | 2.2% | 0.0% | 2.4% | 3.6% | strategist |
| Ul-Mar | 2.1% | 2.5% | 2.2% | 1.3% | 3.6% | strategist |
| Sussurro | 1.1% | 2.1% | 3.3% | 0.9% | 3.5% | strategist |
| Grandine | 0.1% | 1.8% | 3.9% | 2.7% | 3.4% | assault |
| Vecchio Faggio | 0.8% | 2.3% | 0.6% | 2.2% | 3.4% | tank |
| Re Frattura | 1.4% | 1.6% | 6.5% | 1.1% | 3.4% | strategist |
| Divoratrice | 3.6% | 3.1% | 8.3% | 5.7% | 3.3% | assault |
| Colosso d'Acciaio | 0.2% | 2.2% | 0.9% | 6.3% | 3.3% | tank |
| Risorgiva | 1.8% | 1.9% | 0.8% | 0.9% | 3.3% | support |
| Mangiaspade | 0.1% | 2.0% | 0.1% | 1.6% | 3.3% | tank |
| Madre Aurel | 0.8% | 1.3% | 0.1% | 5.2% | 3.2% | support |
| Segugio | 0.7% | 2.0% | 0.7% | 0.5% | 3.2% | assault |
| Pilastro | 0.6% | 1.9% | 0.0% | 2.4% | 3.1% | tank |
| Re Basalto | 0.9% | 2.3% | 1.8% | 4.5% | 3.0% | tank |
| Fratello Sale | 0.8% | 3.3% | 0.3% | 0.8% | 2.9% | support |
| Lampara | 2.6% | 2.2% | 5.0% | 1.7% | 2.9% | assault |
| Balestriera Ilse | 1.1% | 2.1% | 5.1% | 1.4% | 2.9% | specialist |
| Mastino | 1.8% | 2.4% | 0.1% | 3.3% | 2.8% | assault |
| Gorgo | 2.4% | 1.9% | 0.5% | 0.5% | 2.8% | tank |
| Oen-Sa | 0.3% | 1.7% | 0.1% | 2.0% | 2.8% | support |
| Pendolo | 2.5% | 2.1% | 0.4% | 2.3% | 2.8% | tank |
| Pila | 1.1% | 1.9% | 1.8% | 0.1% | 2.8% | tank |
| Faro | 1.1% | 2.3% | 8.2% | 1.8% | 2.8% | strategist |
| Falena | 0.0% | 1.5% | 1.6% | 1.6% | 2.7% | assault |
| Mira-Esh | 0.2% | 1.3% | 2.4% | 4.0% | 2.7% | specialist |
| Eone | 1.0% | 1.8% | 1.5% | 1.5% | 2.7% | strategist |
| Becchino | 5.8% | 3.7% | 0.6% | 1.5% | 2.7% | strategist |
| Censore | 1.1% | 1.5% | 0.6% | 0.2% | 2.6% | strategist |
| Cercapersone | 2.1% | 2.1% | 0.0% | 0.9% | 2.6% | support |
| Ambra | 0.1% | 1.0% | 3.4% | 2.4% | 2.6% | support |
| Capitana Ventura | 0.5% | 1.8% | 6.0% | 3.2% | 2.6% | strategist |
| Menhir | 0.4% | 2.1% | 0.0% | 2.9% | 2.6% | tank |
| Astrolabio | 0.3% | 1.5% | 2.6% | 1.8% | 2.6% | strategist |
| Bruma | 2.4% | 2.0% | 1.6% | 3.2% | 2.6% | strategist |
| Gelicidio | 0.9% | 1.9% | 8.0% | 7.6% | 2.6% | specialist |
| Lama Neon | 0.3% | 1.6% | 3.3% | 3.8% | 2.6% | specialist |
| Corallina | 0.8% | 2.1% | 1.8% | 4.8% | 2.6% | tank |
| Plotone | 3.8% | 3.2% | 0.0% | 0.1% | 2.5% | tank |
| Vibrato | 0.5% | 1.1% | 5.1% | 0.3% | 2.5% | assault |
| Santona | 1.8% | 1.8% | 1.6% | 1.0% | 2.5% | support |
| Contatore | 0.5% | 2.0% | 1.1% | 1.9% | 2.5% | strategist |
| Barlume | 1.9% | 1.7% | 4.7% | 3.1% | 2.5% | support |
| Nonno Tuono | 1.3% | 2.5% | 0.1% | 0.9% | 2.5% | assault |
| Vesk | 2.6% | 2.0% | 3.7% | 6.9% | 2.4% | assault |
| Cervo Bianco | 4.5% | 3.3% | 11.7% | 1.0% | 2.4% | support |
| Inchiostra | 0.8% | 1.5% | 1.2% | 0.6% | 2.3% | support |
| Sonnambula | 1.1% | 1.8% | 0.0% | 0.8% | 2.3% | specialist |
| Argano | 0.4% | 2.0% | 3.5% | 0.3% | 2.3% | tank |
| Quiete | 2.3% | 2.2% | 0.1% | 0.2% | 2.3% | support |
| Veth-Kar | 1.4% | 2.0% | 4.7% | 2.8% | 2.2% | assault |
| Ottavia | 1.6% | 2.1% | 0.4% | 2.7% | 2.2% | specialist |
| Cursore | 1.1% | 1.3% | 2.6% | 1.6% | 2.2% | specialist |
| Pantomima | 2.5% | 1.8% | 0.9% | 1.2% | 2.1% | specialist |
| Narvalo | 0.2% | 1.8% | 0.0% | 0.2% | 2.1% | tank |
| Giostraia | 1.3% | 1.5% | 6.1% | 1.5% | 2.1% | assault |
| Megafono | 1.3% | 2.2% | 6.8% | 0.4% | 2.1% | assault |
| Ruggine | 2.1% | 2.0% | 1.1% | 0.4% | 2.1% | tank |
| Deltaplano | 1.6% | 2.5% | 0.0% | 0.2% | 2.1% | specialist |
| Fosforo | 0.1% | 1.4% | 0.0% | 0.5% | 2.1% | specialist |
| Buriana | 1.2% | 1.6% | 1.2% | 2.4% | 2.1% | assault |
| Scialuppa | 5.3% | 2.9% | 2.6% | 1.2% | 2.0% | support |
| Slavina | 0.2% | 1.9% | 0.0% | 1.0% | 2.0% | tank |
| Velo | 0.3% | 1.4% | 4.6% | 3.0% | 2.0% | specialist |
| Blindato | 1.3% | 2.4% | 5.8% | 5.7% | 2.0% | tank |
| Letargo | 2.5% | 1.8% | 0.0% | 4.2% | 2.0% | support |
| Cartografa | 0.4% | 1.3% | 0.5% | 1.9% | 1.9% | strategist |
| Stormo | 1.7% | 2.0% | 1.1% | 0.7% | 1.9% | specialist |
| Agente Zero | 0.1% | 1.2% | 2.9% | 2.4% | 1.9% | strategist |
| Turbina | 0.4% | 1.8% | 8.3% | 2.0% | 1.9% | assault |
| Cordata | 3.0% | 2.6% | 0.4% | 0.4% | 1.9% | tank |
| Doc Sutura | 0.3% | 2.0% | 0.0% | 7.0% | 1.8% | support |
| Salvavita | 1.3% | 2.0% | 0.0% | 3.0% | 1.8% | tank |
| Labirinto | 1.5% | 1.8% | 2.9% | 1.0% | 1.8% | strategist |
| Arcanista Veyra | 0.3% | 1.5% | 0.2% | 2.0% | 1.8% | support |
| Cavaliere Runico | 0.5% | 1.3% | 0.0% | 2.1% | 1.8% | tank |
| Contrafforte | 2.5% | 2.0% | 0.1% | 1.2% | 1.8% | tank |
| Chiromante | 0.4% | 1.9% | 0.0% | 0.3% | 1.7% | strategist |
| Rumore Bianco | 2.5% | 2.6% | 0.1% | 1.0% | 1.7% | specialist |
| Talpa | 2.9% | 2.1% | 0.6% | 1.5% | 1.7% | specialist |
| Bordata | 2.5% | 1.3% | 0.0% | 0.3% | 1.7% | assault |
| Portinaia | 0.7% | 1.8% | 0.0% | 0.7% | 1.7% | support |
| Paravento | 1.1% | 1.6% | 1.6% | 1.7% | 1.7% | tank |
| Parelio | 2.3% | 2.1% | 3.0% | 1.2% | 1.7% | assault |
| Cardo | 0.4% | 1.6% | 0.0% | 0.9% | 1.6% | specialist |
| Entropia | 6.3% | 3.5% | 3.2% | 0.8% | 1.6% | assault |
| Traghettatore | 2.5% | 2.2% | 5.9% | 0.4% | 1.6% | strategist |
| Egida | 3.0% | 3.1% | 0.0% | 1.3% | 1.6% | tank |
| Edera | 2.1% | 2.6% | 0.9% | 0.4% | 1.6% | tank |
| Airone Bianco | 0.1% | 1.4% | 0.0% | 5.9% | 1.6% | support |
| Panico | 1.0% | 1.5% | 6.3% | 0.4% | 1.6% | specialist |
| Calice | 0.7% | 1.7% | 2.9% | 0.7% | 1.6% | specialist |
| Tregua | 0.4% | 1.1% | 0.0% | 1.1% | 1.6% | support |
| Gravis | 1.5% | 2.1% | 1.3% | 0.4% | 1.5% | tank |
| Mirino | 1.3% | 2.3% | 0.7% | 2.1% | 1.5% | specialist |
| Riflessa | 5.0% | 2.6% | 4.8% | 1.5% | 1.5% | specialist |
| Rovo | 5.9% | 2.5% | 4.6% | 0.6% | 1.5% | support |
| Pulviscolo | 4.3% | 1.9% | 0.8% | 0.6% | 1.5% | support |
| Fondale | 2.1% | 2.5% | 0.0% | 3.3% | 1.5% | strategist |
| Lupo d'Argento | 0.9% | 2.9% | 0.0% | 1.8% | 1.5% | assault |
| Tramontana | 1.3% | 1.7% | 5.0% | 0.3% | 1.5% | support |
| Cometa | 0.1% | 1.2% | 0.7% | 2.5% | 1.5% | assault |
| Galaverna | 2.3% | 2.5% | 1.1% | 0.5% | 1.5% | support |
| Krill | 1.7% | 1.5% | 5.9% | 0.7% | 1.5% | tank |
| Banchiera | 1.3% | 2.3% | 0.0% | 2.7% | 1.5% | strategist |
| Leva | 0.4% | 1.6% | 5.1% | 1.7% | 1.4% | assault |
| Cantore Profondo | 0.3% | 1.4% | 0.1% | 0.4% | 1.4% | support |
| Zenit | 0.1% | 1.4% | 2.1% | 0.6% | 1.4% | assault |
| Morena | 4.6% | 2.6% | 0.0% | 4.9% | 1.4% | tank |
| Tecnoprete Ixil | 0.8% | 1.5% | 5.3% | 5.5% | 1.4% | strategist |
| Scriba Oren | 0.1% | 1.1% | 4.2% | 0.7% | 1.4% | strategist |
| Zecca | 3.9% | 1.8% | 0.0% | 1.2% | 1.4% | specialist |
| Comare Malocchio | 0.4% | 1.7% | 0.0% | 0.5% | 1.4% | strategist |
| Asceta Ilun | 0.8% | 1.4% | 0.7% | 3.3% | 1.4% | support |
| Mina | 0.3% | 1.2% | 0.9% | 1.3% | 1.4% | assault |
| Contrattempo | 2.3% | 1.7% | 2.1% | 1.4% | 1.4% | specialist |
| Coro | 1.4% | 1.4% | 0.0% | 1.1% | 1.4% | strategist |
| Scia | 1.3% | 1.1% | 0.0% | 4.3% | 1.3% | specialist |
| Imbonitore | 3.6% | 2.4% | 0.0% | 1.0% | 1.3% | strategist |
| Stoppino | 3.5% | 2.5% | 0.0% | 0.5% | 1.3% | tank |
| Scheggia | 1.8% | 1.3% | 1.0% | 1.4% | 1.3% | specialist |
| Nulla | 7.5% | 2.5% | 2.0% | 0.3% | 1.3% | specialist |
| Linfa | 6.5% | 2.1% | 0.0% | 7.1% | 1.3% | support |
| Maschera | 1.2% | 1.4% | 0.6% | 0.3% | 1.3% | specialist |
| Soglia | 2.5% | 1.7% | 0.1% | 0.3% | 1.3% | support |
| Scarica | 2.1% | 1.4% | 0.5% | 3.2% | 1.3% | assault |
| Calamita | 5.3% | 2.1% | 1.1% | 0.9% | 1.2% | assault |
| Muta | 6.1% | 3.4% | 0.1% | 0.8% | 1.2% | specialist |
| Molla | 3.5% | 2.3% | 2.6% | 0.0% | 1.2% | tank |
| Banchisa | 3.9% | 2.1% | 0.0% | 3.4% | 1.2% | tank |
| Idrante | 1.3% | 2.2% | 0.0% | 0.4% | 1.2% | tank |
| Brace | 0.4% | 1.0% | 2.2% | 2.7% | 1.2% | assault |
| Brakk | 0.3% | 2.0% | 0.0% | 2.4% | 1.2% | tank |
| Circuito | 1.8% | 1.3% | 0.0% | 4.3% | 1.2% | strategist |
| Inquilino | 3.0% | 1.5% | 4.7% | 0.9% | 1.1% | specialist |
| Professor Oblio | 0.4% | 1.0% | 0.4% | 3.4% | 1.1% | strategist |
| Sinapsi | 0.6% | 1.4% | 0.0% | 1.8% | 1.1% | strategist |
| Mozzo | 4.8% | 1.8% | 0.0% | 0.3% | 1.1% | specialist |
| Golem di Fonte | 1.1% | 1.6% | 0.0% | 5.1% | 1.1% | tank |
| Ritornello | 2.3% | 2.5% | 0.1% | 1.5% | 1.1% | support |
| Pettegola | 0.3% | 1.4% | 0.0% | 0.9% | 1.1% | strategist |
| Isobara | 2.1% | 1.7% | 2.0% | 0.4% | 1.1% | strategist |
| Disturbo | 0.6% | 1.7% | 0.0% | 0.4% | 1.1% | specialist |
| Miraggio | 0.4% | 1.2% | 4.2% | 2.5% | 1.1% | specialist |
| Antenna | 1.2% | 2.1% | 0.0% | 1.0% | 1.1% | support |
| Conchiglia | 1.6% | 1.6% | 0.1% | 2.6% | 1.1% | support |
| Cartapesta | 1.5% | 2.0% | 2.0% | 0.4% | 1.1% | specialist |
| Disgelo | 3.4% | 1.4% | 0.0% | 0.8% | 1.1% | support |
| Voltaria | 3.6% | 2.2% | 2.5% | 7.3% | 1.1% | assault |
| Silenzio | 1.9% | 2.0% | 0.0% | 4.9% | 1.1% | support |
| Sciame | 2.6% | 2.2% | 3.9% | 2.5% | 1.1% | specialist |
| Clessidra | 1.1% | 1.4% | 0.3% | 2.4% | 1.1% | support |
| Prisma | 1.3% | 1.4% | 0.8% | 0.2% | 1.1% | specialist |
| Vela Solare | 3.5% | 2.7% | 0.7% | 0.9% | 1.1% | support |
| Crepaccio | 2.6% | 1.9% | 3.5% | 2.4% | 1.1% | specialist |
| Libeccio | 0.1% | 1.4% | 3.7% | 0.9% | 1.0% | assault |
| Ghiandaia | 3.1% | 2.2% | 1.7% | 0.2% | 1.0% | specialist |
| Nebbia | 1.5% | 1.0% | 0.1% | 1.3% | 1.0% | specialist |
| Nadir | 1.1% | 1.5% | 0.2% | 1.1% | 1.0% | support |
| Lince Grigia | 5.3% | 1.9% | 0.4% | 6.4% | 1.0% | specialist |
| Sorella Lumen | 1.5% | 1.1% | 0.0% | 4.6% | 1.0% | support |
| Varco | 2.1% | 1.2% | 0.0% | 0.5% | 1.0% | specialist |
| Quell | 1.5% | 1.5% | 0.4% | 0.4% | 1.0% | support |
| Oracolo Sefira | 4.0% | 1.7% | 0.0% | 5.5% | 0.9% | strategist |
| Dravh | 3.5% | 2.6% | 0.3% | 0.4% | 0.9% | tank |
| Asteroide | 0.6% | 2.5% | 0.0% | 2.1% | 0.9% | tank |
| Domatrice Xel | 3.3% | 2.1% | 3.3% | 2.5% | 0.9% | strategist |
| Riverbero | 1.4% | 1.7% | 0.0% | 0.6% | 0.9% | tank |
| Messaggera Tal | 2.3% | 1.8% | 0.0% | 0.3% | 0.9% | support |
| Gemma | 10.0% | 2.1% | 0.0% | 2.3% | 0.9% | support |
| Tessitrice | 5.3% | 2.0% | 0.0% | 0.1% | 0.9% | specialist |
| Grimaldello | 0.6% | 1.4% | 0.0% | 0.9% | 0.9% | specialist |
| Babau | 1.1% | 1.8% | 0.8% | 0.3% | 0.9% | specialist |
| Isotopo | 5.5% | 1.8% | 0.5% | 2.3% | 0.9% | assault |
| Spettro Lieve | 2.5% | 1.6% | 4.7% | 5.9% | 0.9% | specialist |
| Risacca | 3.4% | 1.6% | 0.5% | 1.0% | 0.8% | assault |
| Protocollo | 0.9% | 1.4% | 0.3% | 0.6% | 0.8% | specialist |
| Cerotto | 2.9% | 2.1% | 0.0% | 2.9% | 0.8% | support |
| Bombo | 3.3% | 1.5% | 0.0% | 2.3% | 0.8% | tank |
| Dormiveglia | 0.4% | 1.1% | 1.4% | 0.6% | 0.8% | support |
| Titanella | 0.2% | 1.5% | 0.0% | 3.0% | 0.8% | tank |
| Trapezista | 0.9% | 1.8% | 0.9% | 1.3% | 0.8% | support |
| Lanterna | 3.2% | 1.2% | 0.6% | 3.4% | 0.8% | specialist |
| Vetraia | 2.4% | 1.9% | 0.2% | 0.1% | 0.8% | support |
| Bastione | 0.4% | 1.3% | 0.0% | 3.5% | 0.8% | tank |
| Ala Cremisi | 2.5% | 1.2% | 0.7% | 2.8% | 0.8% | specialist |
| Fiocina | 0.4% | 1.3% | 0.9% | 2.2% | 0.8% | assault |
| Lancetta | 0.1% | 1.0% | 0.1% | 1.3% | 0.8% | assault |
| Perla | 6.6% | 1.9% | 0.0% | 2.2% | 0.8% | support |
| Vincola | 1.3% | 1.2% | 0.0% | 0.6% | 0.7% | strategist |
| Zephyra | 0.9% | 1.4% | 0.1% | 1.0% | 0.7% | specialist |
| Dottor Morfeo | 2.9% | 1.5% | 3.3% | 1.4% | 0.7% | support |
| Vespa | 0.1% | 1.4% | 1.2% | 0.8% | 0.7% | specialist |
| Viandante | 1.4% | 1.5% | 2.4% | 2.6% | 0.7% | specialist |
| Mano Lunga | 1.3% | 1.9% | 7.5% | 0.0% | 0.7% | tank |
| Fessura | 1.5% | 1.3% | 0.2% | 3.1% | 0.7% | specialist |
| Alchimista Tessa | 1.1% | 1.9% | 1.7% | 1.0% | 0.7% | support |
| Chiodo | 3.7% | 1.8% | 0.0% | 1.0% | 0.7% | tank |
| Funambola | 2.0% | 1.9% | 0.0% | 0.7% | 0.7% | specialist |
| Inquisitrice Saal | 0.8% | 1.4% | 0.1% | 0.5% | 0.6% | specialist |
| Lucerna | 2.2% | 1.5% | 0.0% | 0.4% | 0.6% | support |
| Lusinga | 2.1% | 1.6% | 0.0% | 0.2% | 0.6% | strategist |
| Gelo | 2.0% | 1.7% | 4.0% | 0.2% | 0.6% | assault |
| Usbergo | 4.0% | 2.0% | 0.0% | 0.4% | 0.6% | tank |
| Ninnananna | 5.3% | 1.8% | 0.0% | 1.3% | 0.6% | specialist |
| Specchio | 8.8% | 2.3% | 0.0% | 1.6% | 0.6% | specialist |
| Bullone | 1.5% | 1.4% | 0.0% | 0.8% | 0.6% | support |
| Solstizio | 4.9% | 1.9% | 0.0% | 0.6% | 0.6% | support |
| Inerzia | 2.2% | 2.8% | 0.0% | 1.2% | 0.6% | tank |
| Polarità | 8.3% | 2.9% | 0.0% | 2.2% | 0.6% | assault |
| Ancora | 1.1% | 2.0% | 0.0% | 5.6% | 0.6% | tank |
| Duna | 2.8% | 1.0% | 1.2% | 1.1% | 0.6% | specialist |
| Scalpello | 2.9% | 2.2% | 0.3% | 0.3% | 0.6% | assault |
| Seppia | 1.8% | 1.2% | 0.0% | 0.2% | 0.5% | specialist |
| Gabbiano | 0.8% | 1.6% | 0.0% | 0.1% | 0.5% | support |
| Ossaia | 5.3% | 2.1% | 0.1% | 0.1% | 0.5% | assault |
| Barelliera | 1.6% | 1.5% | 0.0% | 4.0% | 0.5% | support |
| Neutrino | 4.3% | 2.2% | 0.3% | 1.5% | 0.5% | strategist |
| Cronista | 1.2% | 1.4% | 0.1% | 0.9% | 0.5% | strategist |
| Sirena | 7.3% | 2.0% | 0.0% | 1.1% | 0.5% | support |
| Siero | 6.9% | 2.1% | 0.0% | 0.8% | 0.5% | specialist |
| Rintocco | 3.1% | 1.6% | 0.6% | 1.2% | 0.5% | specialist |
| Spora | 4.7% | 2.2% | 0.1% | 0.2% | 0.5% | specialist |
| Strega di Cenere | 0.9% | 1.1% | 0.2% | 4.3% | 0.4% | assault |
| Malasorte | 5.9% | 1.9% | 0.0% | 0.8% | 0.4% | specialist |
| Scafandro | 1.3% | 1.7% | 0.0% | 0.2% | 0.4% | support |
| Memento | 2.0% | 1.4% | 0.1% | 0.2% | 0.4% | strategist |
| Murena | 0.4% | 1.4% | 0.0% | 0.4% | 0.4% | assault |
| Elementa | 1.6% | 1.3% | 0.4% | 0.7% | 0.4% | assault |
| Vipera | 3.6% | 1.6% | 0.0% | 2.7% | 0.4% | specialist |
| Brina | 3.1% | 1.2% | 0.0% | 0.1% | 0.4% | support |
| Maestrale | 1.6% | 1.2% | 0.0% | 0.9% | 0.4% | assault |
| Babele | 0.9% | 1.2% | 0.0% | 0.3% | 0.4% | strategist |
| Raxa | 2.9% | 1.5% | 0.0% | 0.3% | 0.4% | specialist |
| Spiffero | 0.3% | 1.1% | 0.0% | 0.9% | 0.3% | specialist |
| Fuliggine | 2.5% | 1.5% | 0.1% | 0.1% | 0.3% | specialist |
| Diapason | 2.5% | 1.0% | 0.1% | 2.4% | 0.2% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Inchiostra (support), Astra Nova (assault), Kor-Vath (tank), Ammiraglio Sereno (strategist), Spettro Lieve (specialist) | Ammiraglio Sereno | 99.91 | 91.483% |
| 2 | Ul-Mar (strategist), Tor-Velun (assault), Brakk (tank), Inchiostra (support), Regina Nox (specialist) | Tor-Velun | 99.91 | 91.483% |
| 3 | Interruttore (specialist), Ysel (strategist), Astra Nova (assault), Kor-Vath (tank), Arcanista Veyra (support) | Kor-Vath | 99.91 | 91.483% |
| 4 | Ammiraglio Sereno (strategist), Madre Aurel (support), Kor-Vath (tank), Regina Nox (assault), Cifra (specialist) | Ammiraglio Sereno | 99.91 | 91.479% |
| 5 | Kor-Vath (tank), Astra Nova (assault), Meridiana (strategist), Pulviscolo (support), Spettro Lieve (specialist) | Kor-Vath | 99.91 | 91.478% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **190/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **116/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Il labirinto dei ricordi | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| La setta dello sguardo vuoto | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| Golem di fango alla cava | combat | Menhir (49) | +99.4% | Regina Nox (64) | +0.0% |
| Il sigillo spezzato | magic | Arcanista Veyra (52) | +99.4% | Regina Nox (64) | +0.0% |
| Il portale delle fate | magic | Arcanista Veyra (52) | +99.5% | Regina Nox (64) | +0.0% |
| Il gemello psichico | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |
| La runa del gelo eterno | magic | Santona (51) | +99.4% | Regina Nox (64) | +0.0% |
| Il burattinaio | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077, D-081 e D-082.
