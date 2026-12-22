# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-22.

- Ruleset `0.4.0-s99`, motore `1.1.0`, dati `0.10.0`.
- Catalogo: 267 varianti, 264 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.7 + 0.3 × affinità/100, ruolo non chiave ×0.8.
- Probabilità: logistic((score − difficoltà + 8.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 985.8 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 80.20 | 80.20 | 7.32 | 68 | 76 | 81 | 85 | 92 | 9.87% | 1.38% | 0.14% | 0.02% | 9.82e-5 |
| Overall greedy | 100.00% | 88.29 | 88.28 | 5.90 | 78 | 85 | 89 | 93 | 97 | 45.36% | 15.18% | 1.40% | 0.36% | 0.366% |
| Role greedy | 100.00% | 87.08 | 87.06 | 6.17 | 76 | 83 | 88 | 92 | 96 | 37.64% | 11.37% | 1.10% | 0.30% | 0.286% |
| Balanced | 100.00% | 92.26 | 92.26 | 4.52 | 84 | 89 | 93 | 96 | 98 | 74.21% | 35.96% | 4.97% | 1.46% | 1.374% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 80.20 | raggiunto |
| Balanced vs random | ≥ +3 | +12.07 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +3.97 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.46% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.02% < 1.46% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 10.37 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 193/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 28.74 | 10.37 |
| Overall greedy | 28.05 | 9.40 |
| Role greedy | 28.43 | 9.44 |
| Balanced | 310.66 | 15.88 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 83.2% / 83.2% | 91.7% / 91.7% | 91.3% / 91.3% | 95.2% / 95.2% |
| rescue (15) | 95.8% / 95.8% | 98.5% / 98.4% | 97.6% / 97.6% | 98.8% / 98.7% |
| infiltration (10) | 86.0% / 86.0% | 93.1% / 93.1% | 94.3% / 94.2% | 92.7% / 92.7% |
| investigation (10) | 90.6% / 90.5% | 94.4% / 94.4% | 95.3% / 95.3% | 96.9% / 96.9% |
| magic (10) | 58.9% / 58.9% | 68.8% / 68.8% | 65.3% / 65.3% | 80.4% / 80.4% |
| cosmic (10) | 78.0% / 78.0% | 92.2% / 92.3% | 84.1% / 83.9% | 92.6% / 92.6% |
| mental (10) | 76.6% / 76.6% | 83.3% / 83.2% | 86.6% / 86.5% | 94.1% / 94.1% |
| catastrophe (5) | 77.5% / 77.4% | 87.5% / 87.4% | 86.3% / 86.3% | 89.2% / 89.2% |
| superboss (5) | 43.1% / 43.0% | 61.2% / 61.1% | 55.0% / 55.0% | 70.4% / 70.6% |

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
| Regina Nox | 3.4% | 19.3% | 2.6% | 13.5% | specialist |
| Meridiana | 2.4% | 14.1% | 7.0% | 10.7% | strategist |
| Ingegno | 3.8% | 13.8% | 4.5% | 10.1% | tank |
| Abissa | 3.0% | 13.5% | 0.9% | 9.4% | tank |
| Ysel | 2.0% | 10.2% | 1.5% | 8.0% | support |
| Tor-Velun | 2.5% | 11.3% | 1.2% | 8.0% | tank |
| Morva | 3.4% | 9.8% | 6.6% | 7.1% | assault |
| Zolfo | 2.0% | 7.9% | 1.4% | 6.0% | assault |
| Diga | 2.5% | 4.7% | 4.7% | 5.6% | tank |
| Fucina | 2.9% | 13.7% | 0.6% | 5.5% | support |
| Orizzonte | 3.2% | 4.1% | 1.3% | 5.5% | assault |
| Ammiraglio Sereno | 2.4% | 2.8% | 5.1% | 5.3% | strategist |
| Kor-Vath | 1.9% | 0.5% | 5.8% | 5.2% | tank |
| Astra Nova | 3.1% | 7.1% | 6.8% | 5.0% | assault |
| Re Frattura | 1.6% | 6.5% | 1.1% | 4.8% | strategist |
| Glossa | 2.1% | 0.0% | 0.8% | 4.7% | strategist |
| Gigante Rossa | 3.1% | 6.8% | 3.7% | 4.6% | assault |
| Cifra | 1.7% | 0.0% | 1.2% | 4.5% | strategist |
| Ul-Mar | 2.5% | 2.2% | 1.3% | 4.3% | strategist |
| Divoratrice | 3.1% | 8.3% | 5.7% | 4.3% | assault |
| Lega | 2.3% | 4.1% | 2.3% | 4.3% | tank |
| Ferro Freddo | 1.7% | 2.8% | 0.9% | 4.3% | tank |
| Micelia | 1.5% | 1.6% | 1.2% | 4.2% | strategist |
| Zavorra | 2.1% | 4.2% | 0.2% | 4.1% | tank |
| Vecchio Faggio | 2.3% | 0.6% | 2.2% | 4.1% | tank |
| Bidello | 3.0% | 0.3% | 2.3% | 4.1% | tank |
| Faro | 2.3% | 8.2% | 1.8% | 3.9% | strategist |
| Interruttore | 1.9% | 7.2% | 4.2% | 3.6% | specialist |
| Sussurro | 2.1% | 3.3% | 0.9% | 3.5% | strategist |
| Suggeritore | 1.6% | 3.1% | 4.3% | 3.4% | strategist |
| Cervo Bianco | 3.3% | 11.7% | 1.0% | 3.4% | support |
| Megafono | 2.2% | 6.8% | 0.4% | 3.4% | assault |
| Carezza | 1.4% | 8.6% | 4.5% | 3.4% | support |
| Vibrato | 1.1% | 5.1% | 0.3% | 3.4% | assault |
| Plotone | 3.2% | 0.0% | 0.1% | 3.3% | tank |
| Firn | 2.2% | 0.0% | 2.4% | 3.3% | strategist |
| Pila | 1.9% | 1.8% | 0.1% | 3.3% | tank |
| Fratello Sale | 3.3% | 0.3% | 0.8% | 3.3% | support |
| Madre Aurel | 1.3% | 0.1% | 5.2% | 3.3% | support |
| Labirinto | 1.8% | 2.9% | 1.0% | 3.3% | strategist |
| Vecchia Salmastra | 2.4% | 0.0% | 2.4% | 3.3% | strategist |
| Inchiostra | 1.5% | 1.2% | 0.6% | 3.2% | support |
| Risorgiva | 1.9% | 0.8% | 0.9% | 3.2% | support |
| Pilastro | 1.9% | 0.0% | 2.4% | 3.1% | tank |
| Becchino | 3.7% | 0.6% | 1.5% | 3.1% | strategist |
| Madama Cromo | 2.3% | 3.8% | 7.2% | 3.1% | strategist |
| Barlume | 1.7% | 4.7% | 3.1% | 3.1% | support |
| Pendolo | 2.1% | 0.4% | 2.3% | 3.0% | tank |
| Bruma | 2.0% | 1.6% | 3.2% | 3.0% | strategist |
| Entropia | 3.5% | 3.2% | 0.8% | 3.0% | assault |
| Grandine | 1.8% | 3.9% | 2.7% | 3.0% | assault |
| Censore | 1.5% | 0.6% | 0.2% | 3.0% | strategist |
| Segugio | 2.0% | 0.7% | 0.5% | 3.0% | assault |
| Martello | 3.3% | 3.1% | 1.5% | 3.0% | tank |
| Re Basalto | 2.3% | 1.8% | 4.5% | 2.9% | tank |
| Giostraia | 1.5% | 6.1% | 1.5% | 2.9% | assault |
| Lampara | 2.2% | 5.0% | 1.7% | 2.9% | assault |
| Traghettatore | 2.2% | 5.9% | 0.4% | 2.9% | strategist |
| Mangiaspade | 2.0% | 0.1% | 1.6% | 2.8% | tank |
| Ambra | 1.0% | 3.4% | 2.4% | 2.8% | support |
| Quiete | 2.2% | 0.1% | 0.2% | 2.8% | support |
| Santona | 1.8% | 1.6% | 1.0% | 2.7% | support |
| Colosso d'Acciaio | 2.2% | 0.9% | 6.3% | 2.7% | tank |
| Cartografa | 1.3% | 0.5% | 1.9% | 2.7% | strategist |
| Capitana Ventura | 1.8% | 6.0% | 3.2% | 2.6% | strategist |
| Argano | 2.0% | 3.5% | 0.3% | 2.6% | tank |
| Falena | 1.5% | 1.6% | 1.6% | 2.6% | assault |
| Mira-Esh | 1.3% | 2.4% | 4.0% | 2.6% | specialist |
| Paravento | 1.6% | 1.6% | 1.7% | 2.5% | tank |
| Contatore | 2.0% | 1.1% | 1.9% | 2.5% | strategist |
| Nonno Tuono | 2.5% | 0.1% | 0.9% | 2.5% | assault |
| Gelicidio | 1.9% | 8.0% | 7.6% | 2.5% | specialist |
| Parelio | 2.1% | 3.0% | 1.2% | 2.5% | assault |
| Balestriera Ilse | 2.1% | 5.1% | 1.4% | 2.4% | specialist |
| Gorgo | 1.9% | 0.5% | 0.5% | 2.4% | tank |
| Ruggine | 2.0% | 1.1% | 0.4% | 2.4% | tank |
| Vesk | 2.0% | 3.7% | 6.9% | 2.4% | assault |
| Cercapersone | 2.1% | 0.0% | 0.9% | 2.3% | support |
| Agente Zero | 1.2% | 2.9% | 2.4% | 2.2% | strategist |
| Oen-Sa | 1.7% | 0.1% | 2.0% | 2.2% | support |
| Astrolabio | 1.5% | 2.6% | 1.8% | 2.2% | strategist |
| Stormo | 2.0% | 1.1% | 0.7% | 2.2% | specialist |
| Mastino | 2.4% | 0.1% | 3.3% | 2.2% | tank |
| Tramontana | 1.7% | 5.0% | 0.3% | 2.1% | support |
| Galaverna | 2.5% | 1.1% | 0.5% | 2.1% | support |
| Veth-Kar | 2.0% | 4.7% | 2.8% | 2.1% | assault |
| Corallina | 2.1% | 1.8% | 4.8% | 2.1% | tank |
| Cordata | 2.6% | 0.4% | 0.4% | 2.1% | tank |
| Calice | 1.7% | 2.9% | 0.7% | 2.1% | specialist |
| Scriba Oren | 1.1% | 4.2% | 0.7% | 2.1% | strategist |
| Menhir | 2.1% | 0.0% | 2.9% | 2.0% | tank |
| Arcanista Veyra | 1.5% | 0.2% | 2.0% | 2.0% | support |
| Velo | 1.4% | 4.6% | 3.0% | 1.9% | specialist |
| Turbina | 1.8% | 8.3% | 2.0% | 1.9% | assault |
| Portinaia | 1.8% | 0.0% | 0.7% | 1.9% | support |
| Cursore | 1.3% | 2.6% | 1.6% | 1.9% | specialist |
| Chiromante | 1.9% | 0.0% | 0.3% | 1.8% | strategist |
| Molla | 2.3% | 2.6% | 0.0% | 1.8% | tank |
| Scialuppa | 2.9% | 2.6% | 1.2% | 1.8% | support |
| Lama Neon | 1.6% | 3.3% | 3.8% | 1.8% | specialist |
| Rovo | 2.5% | 4.6% | 0.6% | 1.8% | support |
| Krill | 1.5% | 5.9% | 0.7% | 1.8% | tank |
| Eone | 1.8% | 1.5% | 1.5% | 1.8% | specialist |
| Cavaliere Runico | 1.3% | 0.0% | 2.1% | 1.8% | tank |
| Comare Malocchio | 1.7% | 0.0% | 0.5% | 1.7% | strategist |
| Edera | 2.6% | 0.9% | 0.4% | 1.7% | tank |
| Soglia | 1.7% | 0.1% | 0.3% | 1.7% | support |
| Letargo | 1.8% | 0.0% | 4.2% | 1.7% | support |
| Fondale | 2.5% | 0.0% | 3.3% | 1.7% | support |
| Fosforo | 1.4% | 0.0% | 0.5% | 1.7% | specialist |
| Blindato | 2.4% | 5.8% | 5.7% | 1.7% | tank |
| Salvavita | 2.0% | 0.0% | 3.0% | 1.7% | tank |
| Pantomima | 1.8% | 0.9% | 1.2% | 1.6% | specialist |
| Inquilino | 1.5% | 4.7% | 0.9% | 1.6% | specialist |
| Buriana | 1.6% | 1.2% | 2.4% | 1.6% | assault |
| Panico | 1.5% | 6.3% | 0.4% | 1.5% | specialist |
| Pulviscolo | 1.9% | 0.8% | 0.6% | 1.5% | support |
| Nadir | 1.5% | 0.2% | 1.1% | 1.5% | support |
| Egida | 3.1% | 0.0% | 1.3% | 1.5% | tank |
| Leva | 1.6% | 5.1% | 1.7% | 1.5% | specialist |
| Riflessa | 2.6% | 4.8% | 1.5% | 1.4% | specialist |
| Gravis | 2.1% | 1.3% | 0.4% | 1.4% | tank |
| Sonnambula | 1.8% | 0.0% | 0.8% | 1.4% | specialist |
| Crepaccio | 1.9% | 3.5% | 2.4% | 1.4% | specialist |
| Ottavia | 2.1% | 0.4% | 2.7% | 1.4% | specialist |
| Narvalo | 1.8% | 0.0% | 0.2% | 1.4% | tank |
| Calamita | 2.1% | 1.1% | 0.9% | 1.4% | assault |
| Dormiveglia | 1.1% | 1.4% | 0.6% | 1.4% | support |
| Contrafforte | 2.0% | 0.1% | 1.2% | 1.4% | tank |
| Tregua | 1.1% | 0.0% | 1.1% | 1.4% | support |
| Slavina | 1.9% | 0.0% | 1.0% | 1.4% | tank |
| Cometa | 1.2% | 0.7% | 2.5% | 1.4% | assault |
| Asceta Ilun | 1.4% | 0.7% | 3.3% | 1.4% | support |
| Doc Sutura | 2.0% | 0.0% | 7.0% | 1.3% | support |
| Tecnoprete Ixil | 1.5% | 5.3% | 5.5% | 1.3% | strategist |
| Banchiera | 2.3% | 0.0% | 2.7% | 1.3% | strategist |
| Cartapesta | 2.0% | 2.0% | 0.4% | 1.3% | specialist |
| Mano Lunga | 1.9% | 7.5% | 0.0% | 1.3% | tank |
| Scarica | 1.4% | 0.5% | 3.2% | 1.3% | assault |
| Deltaplano | 2.5% | 0.0% | 0.2% | 1.3% | specialist |
| Rumore Bianco | 2.6% | 0.1% | 1.0% | 1.3% | specialist |
| Nulla | 2.5% | 2.0% | 0.3% | 1.3% | specialist |
| Spettro Lieve | 1.6% | 4.7% | 5.9% | 1.3% | specialist |
| Cardo | 1.6% | 0.0% | 0.9% | 1.3% | specialist |
| Zenit | 1.4% | 2.1% | 0.6% | 1.2% | assault |
| Bordata | 1.3% | 0.0% | 0.3% | 1.2% | assault |
| Isobara | 1.7% | 2.0% | 0.4% | 1.2% | strategist |
| Zecca | 1.8% | 0.0% | 1.2% | 1.2% | specialist |
| Vetraia | 1.9% | 0.2% | 0.1% | 1.2% | tank |
| Coro | 1.4% | 0.0% | 1.1% | 1.1% | strategist |
| Ghiandaia | 2.2% | 1.7% | 0.2% | 1.1% | specialist |
| Cantore Profondo | 1.4% | 0.1% | 0.4% | 1.1% | support |
| Voltaria | 2.2% | 2.5% | 7.3% | 1.1% | assault |
| Libeccio | 1.4% | 3.7% | 0.9% | 1.1% | assault |
| Mina | 1.2% | 0.9% | 1.3% | 1.1% | assault |
| Maschera | 1.4% | 0.6% | 0.3% | 1.1% | specialist |
| Contrattempo | 1.7% | 2.1% | 1.4% | 1.0% | specialist |
| Stoppino | 2.5% | 0.0% | 0.5% | 1.0% | tank |
| Talpa | 2.1% | 0.6% | 1.5% | 1.0% | specialist |
| Alchimista Tessa | 1.9% | 1.7% | 1.0% | 1.0% | specialist |
| Brace | 1.0% | 2.2% | 2.7% | 0.9% | assault |
| Risacca | 1.6% | 0.5% | 1.0% | 0.9% | assault |
| Linfa | 2.1% | 0.0% | 7.1% | 0.9% | support |
| Vela Solare | 2.7% | 0.7% | 0.9% | 0.9% | support |
| Dravh | 2.6% | 0.3% | 0.4% | 0.9% | tank |
| Professor Oblio | 1.0% | 0.4% | 3.4% | 0.9% | strategist |
| Sorella Lumen | 1.1% | 0.0% | 4.6% | 0.9% | support |
| Domatrice Xel | 2.1% | 3.3% | 2.5% | 0.9% | strategist |
| Morena | 2.6% | 0.0% | 4.9% | 0.9% | tank |
| Oracolo Sefira | 1.7% | 0.0% | 5.5% | 0.9% | strategist |
| Banchisa | 2.1% | 0.0% | 3.4% | 0.9% | tank |
| Prisma | 1.4% | 0.8% | 0.2% | 0.9% | specialist |
| Scia | 1.1% | 0.0% | 4.3% | 0.9% | specialist |
| Malasorte | 1.9% | 0.0% | 0.8% | 0.8% | specialist |
| Conchiglia | 1.6% | 0.1% | 2.6% | 0.8% | support |
| Chiodo | 1.8% | 0.0% | 1.0% | 0.8% | tank |
| Miraggio | 1.2% | 4.2% | 2.5% | 0.8% | specialist |
| Pettegola | 1.4% | 0.0% | 0.9% | 0.8% | strategist |
| Sinapsi | 1.4% | 0.0% | 1.8% | 0.8% | strategist |
| Mozzo | 1.8% | 0.0% | 0.3% | 0.8% | specialist |
| Circuito | 1.3% | 0.0% | 4.3% | 0.8% | strategist |
| Airone Bianco | 1.4% | 0.0% | 5.9% | 0.8% | support |
| Protocollo | 1.4% | 0.3% | 0.6% | 0.8% | specialist |
| Quell | 1.5% | 0.4% | 0.4% | 0.8% | support |
| Idrante | 2.2% | 0.0% | 0.4% | 0.8% | tank |
| Antenna | 2.1% | 0.0% | 1.0% | 0.8% | support |
| Tessitrice | 2.0% | 0.0% | 0.1% | 0.8% | specialist |
| Lupo d'Argento | 2.9% | 0.0% | 1.8% | 0.8% | assault |
| Disturbo | 1.7% | 0.0% | 0.4% | 0.8% | specialist |
| Babau | 1.8% | 0.8% | 0.3% | 0.8% | specialist |
| Mirino | 2.3% | 0.7% | 2.1% | 0.7% | specialist |
| Imbonitore | 2.4% | 0.0% | 1.0% | 0.7% | strategist |
| Sciame | 2.2% | 3.9% | 2.5% | 0.7% | specialist |
| Clessidra | 1.4% | 0.3% | 2.4% | 0.7% | support |
| Disgelo | 1.4% | 0.0% | 0.8% | 0.7% | support |
| Viandante | 1.5% | 2.4% | 2.6% | 0.7% | specialist |
| Isotopo | 1.8% | 0.5% | 2.3% | 0.7% | assault |
| Messaggera Tal | 1.8% | 0.0% | 0.3% | 0.7% | strategist |
| Scheggia | 1.3% | 1.0% | 1.4% | 0.7% | specialist |
| Fiocina | 1.3% | 0.9% | 2.2% | 0.7% | specialist |
| Asteroide | 2.5% | 0.0% | 2.1% | 0.7% | assault |
| Dottor Morfeo | 1.5% | 3.3% | 1.4% | 0.7% | support |
| Bombo | 1.5% | 0.0% | 2.3% | 0.7% | tank |
| Brakk | 2.0% | 0.0% | 2.4% | 0.7% | tank |
| Lince Grigia | 1.9% | 0.4% | 6.4% | 0.7% | specialist |
| Gelo | 1.7% | 4.0% | 0.2% | 0.7% | assault |
| Silenzio | 2.0% | 0.0% | 4.9% | 0.6% | strategist |
| Gemma | 2.1% | 0.0% | 2.3% | 0.6% | support |
| Nebbia | 1.0% | 0.1% | 1.3% | 0.6% | specialist |
| Golem di Fonte | 1.6% | 0.0% | 5.1% | 0.6% | tank |
| Muta | 3.4% | 0.1% | 0.8% | 0.6% | specialist |
| Spora | 2.2% | 0.1% | 0.2% | 0.6% | specialist |
| Riverbero | 1.7% | 0.0% | 0.6% | 0.6% | assault |
| Lanterna | 1.2% | 0.6% | 3.4% | 0.6% | specialist |
| Elementa | 1.3% | 0.4% | 0.7% | 0.6% | assault |
| Trapezista | 1.8% | 0.9% | 1.3% | 0.6% | support |
| Scalpello | 2.2% | 0.3% | 0.3% | 0.6% | assault |
| Ritornello | 2.5% | 0.1% | 1.5% | 0.6% | support |
| Vincola | 1.2% | 0.0% | 0.6% | 0.6% | strategist |
| Vespa | 1.4% | 1.2% | 0.8% | 0.5% | specialist |
| Cronista | 1.4% | 0.1% | 0.9% | 0.5% | strategist |
| Polarità | 2.9% | 0.0% | 2.2% | 0.5% | assault |
| Zephyra | 1.4% | 0.1% | 1.0% | 0.5% | specialist |
| Usbergo | 2.0% | 0.0% | 0.4% | 0.5% | tank |
| Lancetta | 1.0% | 0.1% | 1.3% | 0.5% | specialist |
| Ninnananna | 1.8% | 0.0% | 1.3% | 0.5% | specialist |
| Ala Cremisi | 1.2% | 0.7% | 2.8% | 0.5% | specialist |
| Scafandro | 1.7% | 0.0% | 0.2% | 0.5% | support |
| Fessura | 1.3% | 0.2% | 3.1% | 0.5% | specialist |
| Grimaldello | 1.4% | 0.0% | 0.9% | 0.5% | specialist |
| Bastione | 1.3% | 0.0% | 3.5% | 0.4% | tank |
| Solstizio | 1.9% | 0.0% | 0.6% | 0.4% | support |
| Cerotto | 2.1% | 0.0% | 2.9% | 0.4% | support |
| Inquisitrice Saal | 1.4% | 0.1% | 0.5% | 0.4% | specialist |
| Ossaia | 2.1% | 0.1% | 0.1% | 0.4% | assault |
| Varco | 1.2% | 0.0% | 0.5% | 0.4% | specialist |
| Barelliera | 1.5% | 0.0% | 4.0% | 0.4% | support |
| Strega di Cenere | 1.1% | 0.2% | 4.3% | 0.4% | assault |
| Sirena | 2.0% | 0.0% | 1.1% | 0.4% | support |
| Inerzia | 2.8% | 0.0% | 1.2% | 0.4% | tank |
| Lusinga | 1.6% | 0.0% | 0.2% | 0.4% | strategist |
| Rintocco | 1.6% | 0.6% | 1.2% | 0.4% | specialist |
| Ancora | 2.0% | 0.0% | 5.6% | 0.4% | tank |
| Titanella | 1.5% | 0.0% | 3.0% | 0.4% | tank |
| Neutrino | 2.2% | 0.3% | 1.5% | 0.4% | strategist |
| Bullone | 1.4% | 0.0% | 0.8% | 0.3% | support |
| Memento | 1.4% | 0.1% | 0.2% | 0.3% | strategist |
| Perla | 1.9% | 0.0% | 2.2% | 0.3% | support |
| Brina | 1.2% | 0.0% | 0.1% | 0.3% | support |
| Specchio | 2.3% | 0.0% | 1.6% | 0.3% | specialist |
| Murena | 1.4% | 0.0% | 0.4% | 0.3% | specialist |
| Duna | 1.0% | 1.2% | 1.1% | 0.3% | specialist |
| Spiffero | 1.1% | 0.0% | 0.9% | 0.3% | specialist |
| Seppia | 1.2% | 0.0% | 0.2% | 0.3% | specialist |
| Lucerna | 1.5% | 0.0% | 0.4% | 0.3% | support |
| Siero | 2.1% | 0.0% | 0.8% | 0.3% | specialist |
| Funambola | 1.9% | 0.0% | 0.7% | 0.2% | specialist |
| Babele | 1.2% | 0.0% | 0.3% | 0.2% | strategist |
| Fuliggine | 1.5% | 0.1% | 0.1% | 0.2% | specialist |
| Gabbiano | 1.6% | 0.0% | 0.1% | 0.2% | support |
| Raxa | 1.5% | 0.0% | 0.3% | 0.2% | specialist |
| Maestrale | 1.2% | 0.0% | 0.9% | 0.1% | assault |
| Vipera | 1.6% | 0.0% | 2.7% | 0.1% | specialist |
| Diapason | 1.0% | 0.1% | 2.4% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Regina Nox (specialist), Ul-Mar (support), Meridiana (strategist), Tor-Velun (tank), Veth-Kar (assault) | Tor-Velun | 99.86 | 86.659% |
| 2 | Madre Aurel (support), Kor-Vath (tank), Meridiana (strategist), Interruttore (specialist), Astra Nova (assault) | Kor-Vath | 99.85 | 85.855% |
| 3 | Meridiana (strategist), Tor-Velun (assault), Ul-Mar (support), Regina Nox (specialist), Brakk (tank) | Tor-Velun | 99.84 | 85.128% |
| 4 | Tor-Velun (tank), Meridiana (strategist), Zolfo (assault), Astrolabio (support), Regina Nox (specialist) | Tor-Velun | 99.83 | 83.726% |
| 5 | Ysel (support), Spettro Lieve (specialist), Meridiana (strategist), Kor-Vath (tank), Astra Nova (assault) | Kor-Vath | 99.82 | 83.309% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **193/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **99/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Golem di fango alla cava | combat | Menhir (49) | +97.1% | Regina Nox (64) | +0.1% |
| Il portale delle fate | magic | Arcanista Veyra (52) | +98.4% | Regina Nox (64) | +3.4% |
| La runa del gelo eterno | magic | Comare Malocchio (50) | +97.2% | Regina Nox (64) | +3.1% |
| Il sigillo spezzato | magic | Arcanista Veyra (52) | +94.2% | Regina Nox (64) | +0.2% |
| Il patto infernale | magic | Vincola (49) | +93.8% | Regina Nox (64) | +0.5% |
| Il titano di cemento | combat | Slavina (48) | +93.3% | Regina Nox (64) | +0.9% |
| Il gemello psichico | mental | Silenzio (48) | +95.3% | Regina Nox (64) | +2.9% |
| Il burattinaio | mental | Silenzio (48) | +93.9% | Regina Nox (64) | +2.1% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022 e D-077.
