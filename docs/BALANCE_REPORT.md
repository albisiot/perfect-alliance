# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-21.

- Ruleset `0.4.0-s99`, motore `1.1.0`, dati `0.8.0`.
- Catalogo: 243 varianti, 240 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.7 + 0.3 × affinità/100, ruolo non chiave ×0.8.
- Probabilità: logistic((score − difficoltà + 8.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 1637.0 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 76.88 | 76.87 | 8.69 | 62 | 71 | 77 | 83 | 90 | 6.53% | 0.93% | 0.03% | 0.01% | 3.90e-5 |
| Overall greedy | 100.00% | 88.44 | 88.42 | 6.16 | 77 | 85 | 89 | 93 | 97 | 47.71% | 17.20% | 1.84% | 0.51% | 0.444% |
| Role greedy | 100.00% | 83.62 | 83.63 | 7.87 | 70 | 79 | 84 | 89 | 96 | 24.50% | 7.41% | 0.59% | 0.15% | 0.175% |
| Balanced | 100.00% | 91.74 | 91.75 | 4.93 | 83 | 89 | 92 | 96 | 98 | 70.72% | 33.35% | 4.82% | 1.38% | 1.314% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 76.88 | raggiunto |
| Balanced vs random | ≥ +3 | +14.87 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +3.30 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.38% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.01% < 1.38% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 12.08 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 193/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 31.63 | 12.08 |
| Overall greedy | 52.15 | 18.59 |
| Role greedy | 60.53 | 23.34 |
| Balanced | 414.16 | 21.39 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 78.7% / 78.7% | 91.8% / 91.8% | 86.4% / 86.4% | 94.7% / 94.7% |
| rescue (15) | 94.1% / 94.1% | 98.2% / 98.2% | 96.0% / 96.1% | 98.5% / 98.5% |
| infiltration (10) | 83.1% / 83.0% | 90.9% / 90.8% | 92.2% / 92.1% | 91.7% / 91.8% |
| investigation (10) | 88.9% / 89.0% | 94.3% / 94.2% | 94.1% / 94.1% | 96.6% / 96.7% |
| magic (10) | 55.8% / 55.8% | 70.5% / 70.5% | 61.9% / 61.9% | 79.2% / 79.2% |
| cosmic (10) | 74.1% / 74.0% | 93.5% / 93.5% | 79.6% / 79.6% | 92.3% / 92.3% |
| mental (10) | 73.8% / 73.7% | 82.9% / 82.9% | 83.9% / 83.9% | 93.7% / 93.6% |
| catastrophe (5) | 72.9% / 72.9% | 87.7% / 87.5% | 80.7% / 80.7% | 88.9% / 89.0% |
| superboss (5) | 37.6% / 37.7% | 63.4% / 63.4% | 48.2% / 48.2% | 69.8% / 69.9% |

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
| Regina Nox | 3.8% | 21.0% | 3.4% | 15.2% | specialist |
| Ingegno | 4.0% | 15.0% | 4.7% | 11.1% | tank |
| Meridiana | 2.6% | 14.8% | 7.8% | 11.0% | strategist |
| Abissa | 3.5% | 13.9% | 1.9% | 11.0% | tank |
| Morva | 3.7% | 12.6% | 8.6% | 9.4% | assault |
| Ysel | 2.1% | 10.8% | 1.4% | 8.4% | support |
| Tor-Velun | 2.4% | 11.8% | 1.3% | 8.1% | tank |
| Zolfo | 2.5% | 8.6% | 1.6% | 7.5% | assault |
| Diga | 2.6% | 7.9% | 4.5% | 6.9% | tank |
| Glossa | 2.6% | 0.0% | 0.8% | 6.3% | strategist |
| Fucina | 3.2% | 15.2% | 0.5% | 6.2% | support |
| Plotone | 3.4% | 0.9% | 0.1% | 6.0% | tank |
| Cifra | 2.3% | 0.5% | 1.5% | 6.0% | strategist |
| Ammiraglio Sereno | 2.5% | 4.1% | 5.4% | 5.9% | strategist |
| Orizzonte | 3.1% | 4.1% | 1.5% | 5.9% | assault |
| Astra Nova | 3.1% | 7.9% | 7.0% | 5.7% | assault |
| Kor-Vath | 2.0% | 1.3% | 6.4% | 5.7% | tank |
| Lega | 2.7% | 5.7% | 2.0% | 5.5% | tank |
| Re Frattura | 1.9% | 7.2% | 1.6% | 5.4% | strategist |
| Zavorra | 2.2% | 7.3% | 0.4% | 5.4% | tank |
| Ul-Mar | 2.4% | 5.7% | 1.6% | 5.4% | strategist |
| Micelia | 1.8% | 3.6% | 2.0% | 5.3% | strategist |
| Gigante Rossa | 3.3% | 7.6% | 3.9% | 5.2% | assault |
| Sussurro | 2.4% | 6.2% | 1.3% | 5.2% | strategist |
| Divoratrice | 3.3% | 9.1% | 6.2% | 5.0% | assault |
| Vecchio Faggio | 2.6% | 1.1% | 2.5% | 4.9% | tank |
| Ferro Freddo | 2.0% | 3.1% | 1.5% | 4.9% | tank |
| Nonno Tuono | 2.4% | 5.0% | 1.2% | 4.8% | assault |
| Risorgiva | 2.3% | 4.1% | 1.7% | 4.8% | support |
| Faro | 2.2% | 9.0% | 1.8% | 4.7% | tank |
| Pila | 1.9% | 6.2% | 0.7% | 4.6% | tank |
| Fratello Sale | 3.8% | 0.4% | 0.9% | 4.4% | support |
| Pilastro | 2.2% | 1.4% | 2.9% | 4.4% | tank |
| Inchiostra | 1.9% | 2.2% | 1.1% | 4.3% | support |
| Sinapsi | 1.7% | 0.7% | 2.9% | 4.3% | strategist |
| Censore | 1.6% | 2.2% | 0.2% | 4.2% | strategist |
| Vecchia Salmastra | 2.6% | 0.0% | 3.0% | 4.2% | strategist |
| Cervo Bianco | 3.6% | 13.2% | 1.0% | 4.0% | support |
| Segugio | 2.2% | 1.9% | 0.5% | 3.8% | assault |
| Pendolo | 2.4% | 0.9% | 2.6% | 3.8% | tank |
| Becchino | 4.1% | 1.9% | 1.4% | 3.7% | strategist |
| Re Basalto | 2.4% | 2.1% | 4.7% | 3.6% | tank |
| Colosso d'Acciaio | 2.4% | 1.6% | 7.3% | 3.6% | tank |
| Ruggine | 2.5% | 3.2% | 0.4% | 3.6% | tank |
| Entropia | 3.9% | 3.7% | 1.0% | 3.6% | assault |
| Paravento | 1.8% | 4.6% | 1.9% | 3.5% | tank |
| Santona | 2.2% | 1.7% | 1.0% | 3.4% | support |
| Traghettatore | 2.3% | 6.4% | 0.3% | 3.4% | assault |
| Cartografa | 1.5% | 1.7% | 2.7% | 3.4% | strategist |
| Capitana Ventura | 2.0% | 7.1% | 3.4% | 3.3% | strategist |
| Madama Cromo | 2.4% | 6.0% | 7.6% | 3.3% | strategist |
| Balestriera Ilse | 2.6% | 6.0% | 1.7% | 3.3% | specialist |
| Madre Aurel | 1.6% | 0.2% | 5.1% | 3.2% | support |
| Labirinto | 1.8% | 3.4% | 1.3% | 3.2% | strategist |
| Turbina | 2.1% | 10.2% | 2.1% | 3.1% | assault |
| Velo | 1.8% | 7.1% | 4.1% | 3.1% | specialist |
| Mira-Esh | 1.4% | 3.9% | 5.8% | 3.1% | specialist |
| Pantomima | 2.2% | 2.8% | 1.8% | 3.0% | specialist |
| Cercapersone | 2.2% | 0.3% | 0.8% | 2.9% | strategist |
| Usbergo | 2.8% | 0.0% | 1.6% | 2.9% | tank |
| Lama Neon | 2.0% | 6.0% | 4.2% | 2.8% | specialist |
| Sonnambula | 2.0% | 0.9% | 1.0% | 2.8% | specialist |
| Stormo | 2.2% | 2.0% | 1.1% | 2.8% | specialist |
| Contrafforte | 2.7% | 1.2% | 1.5% | 2.8% | tank |
| Oen-Sa | 1.6% | 2.1% | 2.3% | 2.7% | support |
| Cavaliere Runico | 1.8% | 0.0% | 2.9% | 2.7% | tank |
| Galaverna | 2.7% | 2.1% | 0.5% | 2.7% | support |
| Agente Zero | 1.3% | 4.1% | 2.8% | 2.7% | specialist |
| Deltaplano | 2.9% | 0.0% | 0.2% | 2.6% | specialist |
| Babau | 2.0% | 7.9% | 0.6% | 2.5% | specialist |
| Scarica | 1.7% | 2.9% | 3.9% | 2.5% | assault |
| Fosforo | 1.5% | 1.1% | 0.5% | 2.5% | specialist |
| Voltaria | 2.3% | 5.0% | 8.3% | 2.4% | assault |
| Chiromante | 1.7% | 0.0% | 0.4% | 2.4% | strategist |
| Veth-Kar | 2.1% | 5.3% | 3.1% | 2.4% | assault |
| Edera | 2.7% | 2.6% | 0.4% | 2.3% | tank |
| Menhir | 2.3% | 0.0% | 2.9% | 2.3% | tank |
| Blindato | 2.4% | 6.5% | 5.6% | 2.3% | tank |
| Comare Malocchio | 1.9% | 0.2% | 0.7% | 2.3% | strategist |
| Astrolabio | 1.7% | 2.7% | 1.9% | 2.3% | strategist |
| Scialuppa | 3.0% | 3.9% | 1.1% | 2.2% | support |
| Rumore Bianco | 2.5% | 1.1% | 1.5% | 2.2% | specialist |
| Portinaia | 1.7% | 0.9% | 1.5% | 2.2% | support |
| Narvalo | 2.1% | 1.1% | 0.4% | 2.1% | tank |
| Calice | 1.9% | 4.4% | 0.8% | 2.1% | specialist |
| Arcanista Veyra | 1.6% | 2.9% | 2.4% | 2.1% | support |
| Bombo | 2.1% | 0.1% | 2.6% | 2.1% | tank |
| Eone | 2.0% | 1.6% | 1.6% | 2.1% | specialist |
| Maschera | 1.4% | 0.4% | 0.7% | 2.1% | specialist |
| Cursore | 1.5% | 5.3% | 2.6% | 2.0% | specialist |
| Calamita | 2.4% | 3.0% | 1.1% | 1.9% | assault |
| Stoppino | 2.7% | 0.0% | 1.5% | 1.9% | tank |
| Conchiglia | 1.7% | 0.6% | 2.8% | 1.9% | support |
| Cartapesta | 2.0% | 5.6% | 0.3% | 1.8% | specialist |
| Ottavia | 2.3% | 1.1% | 2.9% | 1.8% | specialist |
| Tregua | 1.5% | 0.1% | 1.4% | 1.8% | support |
| Cantore Profondo | 1.4% | 0.6% | 0.4% | 1.8% | support |
| Egida | 3.1% | 0.2% | 1.8% | 1.8% | tank |
| Pulviscolo | 1.8% | 1.8% | 0.6% | 1.7% | support |
| Risacca | 1.9% | 6.4% | 1.2% | 1.7% | assault |
| Riflessa | 3.0% | 6.8% | 1.8% | 1.7% | specialist |
| Bordata | 1.4% | 0.1% | 0.5% | 1.7% | assault |
| Antenna | 2.3% | 0.2% | 1.2% | 1.6% | strategist |
| Nulla | 2.6% | 2.6% | 0.4% | 1.6% | specialist |
| Soglia | 1.8% | 0.3% | 0.3% | 1.6% | support |
| Zenit | 1.8% | 2.3% | 0.8% | 1.6% | assault |
| Pettegola | 1.6% | 1.1% | 1.7% | 1.6% | strategist |
| Banchisa | 2.5% | 0.1% | 3.5% | 1.5% | tank |
| Protocollo | 1.6% | 0.7% | 0.6% | 1.5% | specialist |
| Polarità | 3.2% | 1.0% | 3.4% | 1.4% | assault |
| Idrante | 2.4% | 0.6% | 0.4% | 1.4% | tank |
| Ghiandaia | 2.7% | 3.4% | 0.3% | 1.4% | specialist |
| Airone Bianco | 1.7% | 0.0% | 6.7% | 1.4% | support |
| Disturbo | 1.7% | 0.0% | 0.3% | 1.4% | specialist |
| Asceta Ilun | 1.7% | 1.1% | 4.7% | 1.4% | support |
| Banchiera | 2.5% | 0.0% | 2.9% | 1.4% | strategist |
| Vela Solare | 2.7% | 0.8% | 0.8% | 1.4% | support |
| Alchimista Tessa | 2.1% | 2.4% | 1.5% | 1.3% | support |
| Cardo | 1.8% | 0.0% | 0.8% | 1.3% | specialist |
| Barelliera | 1.7% | 0.4% | 4.8% | 1.3% | support |
| Talpa | 2.4% | 1.2% | 1.7% | 1.3% | specialist |
| Prisma | 1.5% | 2.4% | 0.2% | 1.3% | specialist |
| Mozzo | 2.0% | 0.0% | 0.4% | 1.3% | specialist |
| Fiocina | 1.3% | 1.8% | 2.5% | 1.2% | assault |
| Chiodo | 2.0% | 0.2% | 1.2% | 1.2% | tank |
| Lupo d'Argento | 3.1% | 0.0% | 2.4% | 1.2% | assault |
| Mina | 1.6% | 1.7% | 1.5% | 1.2% | assault |
| Sorella Lumen | 1.3% | 0.0% | 4.9% | 1.1% | support |
| Isotopo | 1.9% | 1.3% | 3.5% | 1.1% | assault |
| Mirino | 2.4% | 0.7% | 2.3% | 1.1% | specialist |
| Nebbia | 1.5% | 0.9% | 2.1% | 1.1% | specialist |
| Contrattempo | 1.8% | 2.6% | 1.7% | 1.1% | specialist |
| Brakk | 2.4% | 0.4% | 3.3% | 1.1% | tank |
| Asteroide | 2.7% | 0.0% | 2.0% | 1.1% | tank |
| Domatrice Xel | 2.0% | 3.9% | 3.3% | 1.1% | strategist |
| Mastino | 2.7% | 0.0% | 3.4% | 1.0% | assault |
| Fessura | 1.4% | 1.4% | 3.6% | 1.0% | specialist |
| Inerzia | 3.1% | 0.4% | 1.8% | 1.0% | tank |
| Trapezista | 2.0% | 2.2% | 1.5% | 1.0% | support |
| Oracolo Sefira | 1.4% | 0.0% | 5.1% | 1.0% | strategist |
| Dravh | 2.8% | 0.4% | 0.4% | 1.0% | tank |
| Messaggera Tal | 1.8% | 0.0% | 0.3% | 1.0% | strategist |
| Linfa | 2.3% | 0.0% | 8.1% | 1.0% | support |
| Silenzio | 2.2% | 0.0% | 6.1% | 0.9% | strategist |
| Muta | 3.8% | 0.7% | 0.9% | 0.9% | assault |
| Malasorte | 2.2% | 0.4% | 1.2% | 0.9% | specialist |
| Riverbero | 1.9% | 0.0% | 0.6% | 0.9% | tank |
| Megafono | 2.3% | 1.3% | 0.2% | 0.9% | assault |
| Maestrale | 1.4% | 0.5% | 1.1% | 0.9% | assault |
| Lucerna | 1.9% | 0.9% | 0.9% | 0.9% | support |
| Bullone | 1.7% | 0.0% | 0.9% | 0.9% | support |
| Gorgo | 1.9% | 0.0% | 0.7% | 0.9% | tank |
| Perla | 2.1% | 0.0% | 2.4% | 0.9% | support |
| Ancora | 2.4% | 0.0% | 6.7% | 0.9% | tank |
| Lanterna | 1.5% | 0.8% | 3.5% | 0.8% | specialist |
| Vincola | 1.7% | 0.0% | 1.2% | 0.8% | strategist |
| Grimaldello | 1.7% | 0.4% | 0.9% | 0.8% | specialist |
| Ninnananna | 2.1% | 0.2% | 2.2% | 0.7% | specialist |
| Gabbiano | 1.8% | 0.5% | 0.1% | 0.7% | support |
| Spiffero | 1.2% | 0.6% | 1.0% | 0.7% | specialist |
| Vesk | 2.2% | 0.2% | 5.4% | 0.7% | assault |
| Imbonitore | 1.8% | 0.0% | 2.6% | 0.7% | strategist |
| Seppia | 1.6% | 0.5% | 0.2% | 0.7% | specialist |
| Lusinga | 1.5% | 0.1% | 0.8% | 0.7% | strategist |
| Varco | 1.4% | 0.8% | 0.6% | 0.7% | specialist |
| Memento | 1.4% | 0.6% | 0.2% | 0.7% | support |
| Neutrino | 2.7% | 0.3% | 1.6% | 0.7% | strategist |
| Scalpello | 2.4% | 1.6% | 0.5% | 0.6% | assault |
| Babele | 1.6% | 0.0% | 0.4% | 0.6% | strategist |
| Raxa | 1.6% | 0.0% | 0.4% | 0.6% | specialist |
| Lancetta | 1.3% | 0.3% | 1.4% | 0.6% | specialist |
| Funambola | 1.8% | 0.0% | 1.3% | 0.6% | specialist |
| Solstizio | 2.0% | 0.0% | 1.0% | 0.6% | support |
| Gemma | 2.5% | 0.0% | 2.8% | 0.6% | support |
| Ala Cremisi | 1.2% | 1.7% | 2.9% | 0.6% | specialist |
| Cronista | 1.5% | 0.1% | 0.8% | 0.6% | strategist |
| Cerotto | 1.9% | 0.0% | 3.1% | 0.6% | support |
| Ossaia | 2.5% | 0.4% | 0.5% | 0.6% | assault |
| Specchio | 2.3% | 0.0% | 1.7% | 0.6% | specialist |
| Elementa | 1.2% | 0.8% | 0.8% | 0.6% | assault |
| Ritornello | 2.4% | 0.2% | 1.4% | 0.6% | support |
| Brina | 1.6% | 0.0% | 0.2% | 0.6% | support |
| Sirena | 2.3% | 0.4% | 1.3% | 0.6% | support |
| Vipera | 1.8% | 0.3% | 3.0% | 0.5% | specialist |
| Siero | 2.2% | 0.0% | 1.0% | 0.5% | specialist |
| Diapason | 1.4% | 5.7% | 4.7% | 0.5% | support |
| Scafandro | 2.0% | 0.0% | 0.2% | 0.5% | support |
| Murena | 1.6% | 0.0% | 0.8% | 0.5% | assault |
| Inquisitrice Saal | 1.5% | 0.1% | 0.5% | 0.5% | specialist |
| Rintocco | 1.5% | 0.7% | 1.3% | 0.5% | specialist |
| Doc Sutura | 1.9% | 0.0% | 7.0% | 0.5% | support |
| Duna | 1.0% | 2.4% | 1.5% | 0.5% | specialist |
| Fuliggine | 1.6% | 1.3% | 0.1% | 0.5% | specialist |
| Inquilino | 1.8% | 0.6% | 1.2% | 0.4% | specialist |
| Vetraia | 1.8% | 0.0% | 0.1% | 0.4% | support |
| Cometa | 1.3% | 0.0% | 1.6% | 0.4% | assault |
| Zecca | 1.9% | 0.0% | 1.5% | 0.4% | specialist |
| Vespa | 1.9% | 0.4% | 1.0% | 0.4% | specialist |
| Professor Oblio | 1.3% | 0.0% | 2.7% | 0.4% | strategist |
| Circuito | 1.4% | 0.0% | 4.6% | 0.4% | specialist |
| Tessitrice | 2.6% | 0.2% | 0.1% | 0.4% | specialist |
| Isobara | 1.8% | 0.4% | 0.3% | 0.4% | strategist |
| Coro | 1.4% | 0.0% | 1.2% | 0.4% | strategist |
| Martello | 3.4% | 0.0% | 1.4% | 0.4% | tank |
| Sciame | 2.2% | 1.0% | 2.3% | 0.4% | specialist |
| Libeccio | 1.4% | 0.0% | 0.8% | 0.4% | assault |
| Viandante | 1.5% | 0.1% | 3.1% | 0.3% | specialist |
| Tecnoprete Ixil | 1.6% | 0.0% | 5.9% | 0.3% | strategist |
| Miraggio | 1.4% | 1.5% | 2.3% | 0.3% | specialist |
| Tramontana | 1.9% | 0.1% | 0.3% | 0.3% | support |
| Mano Lunga | 2.5% | 2.0% | 0.0% | 0.3% | assault |
| Lince Grigia | 2.0% | 0.0% | 7.4% | 0.3% | specialist |
| Zephyra | 1.4% | 0.1% | 0.9% | 0.3% | specialist |
| Nadir | 1.4% | 0.0% | 1.1% | 0.3% | support |
| Scheggia | 1.5% | 0.4% | 0.9% | 0.3% | specialist |
| Quell | 1.7% | 0.0% | 0.6% | 0.3% | support |
| Quiete | 2.6% | 0.0% | 0.3% | 0.3% | support |
| Ambra | 1.3% | 0.0% | 1.9% | 0.2% | support |
| Vibrato | 1.1% | 0.5% | 0.3% | 0.2% | assault |
| Clessidra | 1.6% | 0.0% | 1.7% | 0.2% | support |
| Dottor Morfeo | 1.6% | 0.0% | 1.0% | 0.2% | support |
| Argano | 2.1% | 0.0% | 0.2% | 0.2% | assault |
| Corallina | 2.5% | 0.0% | 4.8% | 0.2% | tank |
| Krill | 1.6% | 0.1% | 0.9% | 0.2% | tank |
| Scia | 1.2% | 0.0% | 4.4% | 0.1% | specialist |
| Spettro Lieve | 1.8% | 0.0% | 6.9% | 0.1% | specialist |
| Molla | 2.6% | 0.0% | 0.0% | 0.1% | tank |
| Brace | 1.0% | 0.1% | 2.7% | 0.1% | assault |
| Rovo | 2.7% | 0.2% | 0.5% | 0.1% | support |
| Strega di Cenere | 1.0% | 0.0% | 5.1% | 0.1% | assault |
| Gravis | 2.4% | 0.0% | 0.5% | 0.1% | assault |
| Golem di Fonte | 2.0% | 0.0% | 6.0% | 0.1% | tank |
| Spora | 2.4% | 0.0% | 0.3% | 0.1% | assault |
| Panico | 1.5% | 0.2% | 0.5% | 0.1% | specialist |
| Bastione | 1.5% | 0.0% | 4.0% | 0.1% | tank |
| Carezza | 1.6% | 0.0% | 2.0% | 0.0% | support |
| Leva | 1.7% | 0.0% | 1.6% | 0.0% | specialist |
| Titanella | 2.0% | 0.0% | 3.8% | 0.0% | tank |
| Scriba Oren | 1.1% | 0.0% | 0.6% | 0.0% | strategist |
| Gelo | 2.0% | 0.0% | 0.2% | 0.0% | — |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Ul-Mar (support), Meridiana (strategist), Tor-Velun (tank), Veth-Kar (assault), Regina Nox (specialist) | Tor-Velun | 99.86 | 86.659% |
| 2 | Meridiana (strategist), Tor-Velun (assault), Ul-Mar (support), Regina Nox (specialist), Brakk (tank) | Tor-Velun | 99.84 | 85.128% |
| 3 | Regina Nox (specialist), Meridiana (strategist), Astrolabio (support), Tor-Velun (tank), Zolfo (assault) | Tor-Velun | 99.83 | 83.726% |
| 4 | Madre Aurel (support), Astra Nova (assault), Kor-Vath (tank), Meridiana (strategist), Fessura (specialist) | Kor-Vath | 99.82 | 83.012% |
| 5 | Astra Nova (assault), Inchiostra (support), Fosforo (specialist), Kor-Vath (tank), Ammiraglio Sereno (strategist) | Ammiraglio Sereno | 99.76 | 78.565% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 52. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **193/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **86/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Golem di fango alla cava | combat | Menhir (49) | +97.1% | Regina Nox (64) | +0.1% |
| La runa del gelo eterno | magic | Comare Malocchio (50) | +97.2% | Regina Nox (64) | +3.1% |
| Il portale delle fate | magic | Comare Malocchio (50) | +97.2% | Regina Nox (64) | +3.4% |
| Il patto infernale | magic | Vincola (49) | +93.8% | Regina Nox (64) | +0.5% |
| Il gemello psichico | mental | Silenzio (48) | +95.3% | Regina Nox (64) | +2.9% |
| Il burattinaio | mental | Silenzio (48) | +93.9% | Regina Nox (64) | +2.1% |
| Il titano di cemento | combat | Menhir (49) | +91.8% | Regina Nox (64) | +0.9% |
| Il labirinto dei ricordi | mental | Silenzio (48) | +97.7% | Regina Nox (64) | +7.2% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022 e D-077.
