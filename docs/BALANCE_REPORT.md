# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-14.

- Ruleset `0.3.0-s99`, motore `1.0.0`, dati `0.7.0`.
- Catalogo: 243 varianti, 240 identità, 506 poteri, 100 missioni.
- Probabilità: logistic((score − difficoltà + 17) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 3177.6 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 83.11 | 83.13 | 5.28 | 74 | 80 | 83 | 87 | 91 | 10.81% | 0.68% | 0.00% | 0.00% | 8.38e-6 |
| Overall greedy | 100.00% | 89.31 | 89.29 | 4.12 | 82 | 87 | 90 | 92 | 96 | 51.09% | 9.54% | 0.34% | 0.08% | 5.90e-4 |
| Role greedy | 100.00% | 85.88 | 85.85 | 5.13 | 77 | 83 | 86 | 90 | 94 | 25.21% | 3.62% | 0.15% | 0.02% | 2.76e-4 |
| Balanced | 100.00% | 91.85 | 91.86 | 3.54 | 86 | 90 | 92 | 94 | 97 | 76.26% | 23.75% | 1.34% | 0.26% | 0.220% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 83.11 | raggiunto |
| Balanced vs random | ≥ +3 | +8.74 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +2.54 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 0.26% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 0.26% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 14.92 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 87/100 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 145.12 | 14.92 |
| Overall greedy | 141.15 | 13.96 |
| Role greedy | 154.59 | 15.11 |
| Balanced | 299.18 | 11.23 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 87.5% / 87.5% | 93.5% / 93.5% | 89.7% / 89.6% | 94.5% / 94.4% |
| rescue (15) | 93.5% / 93.5% | 96.1% / 96.1% | 94.4% / 94.4% | 96.5% / 96.5% |
| infiltration (10) | 88.2% / 88.3% | 92.4% / 92.3% | 92.6% / 92.5% | 93.2% / 93.2% |
| investigation (10) | 92.3% / 92.2% | 95.2% / 95.2% | 95.0% / 94.9% | 97.5% / 97.5% |
| magic (10) | 76.0% / 76.0% | 83.2% / 83.2% | 78.2% / 78.3% | 89.6% / 89.7% |
| cosmic (10) | 82.5% / 82.5% | 93.6% / 93.6% | 84.9% / 84.9% | 93.2% / 93.3% |
| mental (10) | 82.2% / 82.3% | 86.7% / 86.7% | 86.6% / 86.6% | 95.4% / 95.4% |
| catastrophe (5) | 79.7% / 79.6% | 87.3% / 87.3% | 83.6% / 83.6% | 90.0% / 90.1% |
| superboss (5) | 22.2% / 22.3% | 40.8% / 40.7% | 27.6% / 27.6% | 47.2% / 47.0% |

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
| Abissa | 3.5% | 13.9% | 1.9% | 11.9% | tank |
| Ingegno | 4.0% | 15.0% | 4.7% | 11.8% | tank |
| Regina Nox | 3.8% | 21.0% | 3.4% | 11.7% | specialist |
| Tor-Velun | 2.4% | 11.8% | 1.3% | 10.5% | tank |
| Ysel | 2.1% | 10.8% | 1.4% | 8.5% | support |
| Diga | 2.6% | 7.9% | 4.5% | 8.1% | tank |
| Zolfo | 2.5% | 8.6% | 1.6% | 7.9% | assault |
| Glossa | 2.6% | 0.0% | 0.8% | 7.5% | specialist |
| Cifra | 2.3% | 0.5% | 1.5% | 7.3% | specialist |
| Meridiana | 2.6% | 14.8% | 7.8% | 7.1% | strategist |
| Risorgiva | 2.3% | 4.1% | 1.7% | 7.0% | support |
| Orizzonte | 3.1% | 4.1% | 1.5% | 6.3% | assault |
| Gigante Rossa | 3.3% | 7.6% | 3.9% | 6.3% | assault |
| Segugio | 2.2% | 1.9% | 0.5% | 6.2% | assault |
| Micelia | 1.8% | 3.6% | 2.0% | 6.2% | strategist |
| Oen-Sa | 1.6% | 2.1% | 2.3% | 6.0% | support |
| Santona | 2.2% | 1.7% | 1.0% | 5.9% | support |
| Lega | 2.7% | 5.7% | 2.0% | 5.9% | tank |
| Astra Nova | 3.1% | 7.9% | 7.0% | 5.8% | assault |
| Fucina | 3.2% | 15.2% | 0.5% | 5.8% | support |
| Censore | 1.6% | 2.2% | 0.2% | 5.7% | strategist |
| Morva | 3.7% | 12.6% | 8.6% | 5.6% | assault |
| Kor-Vath | 2.0% | 1.3% | 6.4% | 5.5% | tank |
| Ammiraglio Sereno | 2.5% | 4.1% | 5.4% | 5.2% | strategist |
| Pendolo | 2.4% | 0.9% | 2.6% | 5.1% | tank |
| Zavorra | 2.2% | 7.3% | 0.4% | 5.1% | tank |
| Traghettatore | 2.3% | 6.4% | 0.3% | 5.1% | assault |
| Faro | 2.2% | 9.0% | 1.8% | 4.9% | tank |
| Plotone | 3.4% | 0.9% | 0.1% | 4.8% | tank |
| Sinapsi | 1.7% | 0.7% | 2.9% | 4.8% | strategist |
| Re Frattura | 1.9% | 7.2% | 1.6% | 4.8% | strategist |
| Sussurro | 2.4% | 6.2% | 1.3% | 4.7% | specialist |
| Ferro Freddo | 2.0% | 3.1% | 1.5% | 4.7% | tank |
| Pilastro | 2.2% | 1.4% | 2.9% | 4.6% | tank |
| Cartografa | 1.5% | 1.7% | 2.7% | 4.4% | strategist |
| Divoratrice | 3.3% | 9.1% | 6.2% | 4.4% | assault |
| Becchino | 4.1% | 1.9% | 1.4% | 4.3% | strategist |
| Arcanista Veyra | 1.6% | 2.9% | 2.4% | 4.3% | support |
| Cercapersone | 2.2% | 0.3% | 0.8% | 4.1% | support |
| Balestriera Ilse | 2.6% | 6.0% | 1.7% | 4.1% | specialist |
| Fosforo | 1.5% | 1.1% | 0.5% | 4.1% | specialist |
| Rumore Bianco | 2.5% | 1.1% | 1.5% | 3.9% | specialist |
| Ul-Mar | 2.4% | 5.7% | 1.6% | 3.4% | strategist |
| Pila | 1.9% | 6.2% | 0.7% | 3.4% | tank |
| Velo | 1.8% | 7.1% | 4.1% | 3.4% | specialist |
| Cardo | 1.8% | 0.0% | 0.8% | 3.4% | specialist |
| Chiromante | 1.7% | 0.0% | 0.4% | 3.3% | strategist |
| Astrolabio | 1.7% | 2.7% | 1.9% | 3.3% | strategist |
| Nonno Tuono | 2.4% | 5.0% | 1.2% | 3.3% | assault |
| Tregua | 1.5% | 0.1% | 1.4% | 3.1% | support |
| Colosso d'Acciaio | 2.4% | 1.6% | 7.3% | 3.1% | tank |
| Madre Aurel | 1.6% | 0.2% | 5.1% | 2.9% | support |
| Capitana Ventura | 2.0% | 7.1% | 3.4% | 2.9% | strategist |
| Galaverna | 2.7% | 2.1% | 0.5% | 2.9% | support |
| Deltaplano | 2.9% | 0.0% | 0.2% | 2.9% | specialist |
| Inchiostra | 1.9% | 2.2% | 1.1% | 2.9% | support |
| Vecchio Faggio | 2.6% | 1.1% | 2.5% | 2.9% | tank |
| Usbergo | 2.8% | 0.0% | 1.6% | 2.9% | tank |
| Sonnambula | 2.0% | 0.9% | 1.0% | 2.8% | specialist |
| Stormo | 2.2% | 2.0% | 1.1% | 2.8% | specialist |
| Mira-Esh | 1.4% | 3.9% | 5.8% | 2.8% | specialist |
| Vincola | 1.7% | 0.0% | 1.2% | 2.8% | strategist |
| Vecchia Salmastra | 2.6% | 0.0% | 3.0% | 2.8% | strategist |
| Madama Cromo | 2.4% | 6.0% | 7.6% | 2.7% | strategist |
| Babele | 1.6% | 0.0% | 0.4% | 2.6% | strategist |
| Idrante | 2.4% | 0.6% | 0.4% | 2.6% | tank |
| Calice | 1.9% | 4.4% | 0.8% | 2.6% | specialist |
| Cavaliere Runico | 1.8% | 0.0% | 2.9% | 2.5% | tank |
| Pettegola | 1.6% | 1.1% | 1.7% | 2.5% | strategist |
| Risacca | 1.9% | 6.4% | 1.2% | 2.5% | assault |
| Scialuppa | 3.0% | 3.9% | 1.1% | 2.5% | support |
| Polarità | 3.2% | 1.0% | 3.4% | 2.5% | assault |
| Comare Malocchio | 1.9% | 0.2% | 0.7% | 2.4% | strategist |
| Isotopo | 1.9% | 1.3% | 3.5% | 2.4% | assault |
| Menhir | 2.3% | 0.0% | 2.9% | 2.4% | tank |
| Cantore Profondo | 1.4% | 0.6% | 0.4% | 2.4% | support |
| Fratello Sale | 3.8% | 0.4% | 0.9% | 2.3% | support |
| Pantomima | 2.2% | 2.8% | 1.8% | 2.3% | specialist |
| Paravento | 1.8% | 4.6% | 1.9% | 2.3% | tank |
| Lama Neon | 2.0% | 6.0% | 4.2% | 2.3% | assault |
| Labirinto | 1.8% | 3.4% | 1.3% | 2.3% | strategist |
| Portinaia | 1.7% | 0.9% | 1.5% | 2.1% | support |
| Antenna | 2.3% | 0.2% | 1.2% | 2.1% | strategist |
| Entropia | 3.9% | 3.7% | 1.0% | 2.1% | assault |
| Conchiglia | 1.7% | 0.6% | 2.8% | 2.0% | support |
| Re Basalto | 2.4% | 2.1% | 4.7% | 2.0% | tank |
| Contrafforte | 2.7% | 1.2% | 1.5% | 2.0% | tank |
| Eone | 2.0% | 1.6% | 1.6% | 1.9% | specialist |
| Chiodo | 2.0% | 0.2% | 1.2% | 1.9% | tank |
| Edera | 2.7% | 2.6% | 0.4% | 1.9% | tank |
| Protocollo | 1.6% | 0.7% | 0.6% | 1.9% | specialist |
| Egida | 3.1% | 0.2% | 1.8% | 1.8% | tank |
| Babau | 2.0% | 7.9% | 0.6% | 1.8% | specialist |
| Asceta Ilun | 1.7% | 1.1% | 4.7% | 1.8% | support |
| Cursore | 1.5% | 5.3% | 2.6% | 1.7% | specialist |
| Narvalo | 2.1% | 1.1% | 0.4% | 1.7% | tank |
| Cerotto | 1.9% | 0.0% | 3.1% | 1.7% | support |
| Voltaria | 2.3% | 5.0% | 8.3% | 1.7% | assault |
| Ottavia | 2.3% | 1.1% | 2.9% | 1.7% | specialist |
| Cartapesta | 2.0% | 5.6% | 0.3% | 1.7% | specialist |
| Soglia | 1.8% | 0.3% | 0.3% | 1.7% | support |
| Asteroide | 2.7% | 0.0% | 2.0% | 1.7% | tank |
| Fessura | 1.4% | 1.4% | 3.6% | 1.6% | specialist |
| Bombo | 2.1% | 0.1% | 2.6% | 1.6% | tank |
| Agente Zero | 1.3% | 4.1% | 2.8% | 1.6% | specialist |
| Pulviscolo | 1.8% | 1.8% | 0.6% | 1.6% | support |
| Blindato | 2.4% | 6.5% | 5.6% | 1.6% | tank |
| Riverbero | 1.9% | 0.0% | 0.6% | 1.5% | tank |
| Messaggera Tal | 1.8% | 0.0% | 0.3% | 1.5% | support |
| Nebbia | 1.5% | 0.9% | 2.1% | 1.5% | specialist |
| Gorgo | 1.9% | 0.0% | 0.7% | 1.5% | tank |
| Maschera | 1.4% | 0.4% | 0.7% | 1.5% | specialist |
| Ruggine | 2.5% | 3.2% | 0.4% | 1.5% | tank |
| Barelliera | 1.7% | 0.4% | 4.8% | 1.5% | support |
| Zenit | 1.8% | 2.3% | 0.8% | 1.5% | assault |
| Seppia | 1.6% | 0.5% | 0.2% | 1.5% | specialist |
| Veth-Kar | 2.1% | 5.3% | 3.1% | 1.5% | assault |
| Cervo Bianco | 3.6% | 13.2% | 1.0% | 1.5% | support |
| Mirino | 2.4% | 0.7% | 2.3% | 1.4% | specialist |
| Ghiandaia | 2.7% | 3.4% | 0.3% | 1.4% | specialist |
| Calamita | 2.4% | 3.0% | 1.1% | 1.4% | assault |
| Brakk | 2.4% | 0.4% | 3.3% | 1.4% | tank |
| Elementa | 1.2% | 0.8% | 0.8% | 1.4% | assault |
| Banchisa | 2.5% | 0.1% | 3.5% | 1.4% | tank |
| Disturbo | 1.7% | 0.0% | 0.3% | 1.4% | specialist |
| Stoppino | 2.7% | 0.0% | 1.5% | 1.4% | tank |
| Mozzo | 2.0% | 0.0% | 0.4% | 1.3% | specialist |
| Prisma | 1.5% | 2.4% | 0.2% | 1.3% | specialist |
| Quiete | 2.6% | 0.0% | 0.3% | 1.2% | tank |
| Solstizio | 2.0% | 0.0% | 1.0% | 1.2% | support |
| Silenzio | 2.2% | 0.0% | 6.1% | 1.1% | support |
| Professor Oblio | 1.3% | 0.0% | 2.7% | 1.1% | strategist |
| Alchimista Tessa | 2.1% | 2.4% | 1.5% | 1.1% | specialist |
| Spiffero | 1.2% | 0.6% | 1.0% | 1.1% | specialist |
| Coro | 1.4% | 0.0% | 1.2% | 1.0% | strategist |
| Scarica | 1.7% | 2.9% | 3.9% | 1.0% | assault |
| Domatrice Xel | 2.0% | 3.9% | 3.3% | 1.0% | strategist |
| Muta | 3.8% | 0.7% | 0.9% | 1.0% | assault |
| Sorella Lumen | 1.3% | 0.0% | 4.9% | 1.0% | support |
| Lanterna | 1.5% | 0.8% | 3.5% | 1.0% | specialist |
| Linfa | 2.3% | 0.0% | 8.1% | 1.0% | support |
| Vela Solare | 2.7% | 0.8% | 0.8% | 1.0% | support |
| Perla | 2.1% | 0.0% | 2.4% | 1.0% | support |
| Riflessa | 3.0% | 6.8% | 1.8% | 1.0% | specialist |
| Nulla | 2.6% | 2.6% | 0.4% | 0.9% | support |
| Dravh | 2.8% | 0.4% | 0.4% | 0.9% | tank |
| Airone Bianco | 1.7% | 0.0% | 6.7% | 0.9% | support |
| Bullone | 1.7% | 0.0% | 0.9% | 0.9% | specialist |
| Mastino | 2.7% | 0.0% | 3.4% | 0.9% | assault |
| Grimaldello | 1.7% | 0.4% | 0.9% | 0.9% | specialist |
| Turbina | 2.1% | 10.2% | 2.1% | 0.9% | assault |
| Lucerna | 1.9% | 0.9% | 0.9% | 0.9% | support |
| Lupo d'Argento | 3.1% | 0.0% | 2.4% | 0.9% | assault |
| Banchiera | 2.5% | 0.0% | 2.9% | 0.9% | strategist |
| Ossaia | 2.5% | 0.4% | 0.5% | 0.9% | assault |
| Bordata | 1.4% | 0.1% | 0.5% | 0.9% | assault |
| Inquilino | 1.8% | 0.6% | 1.2% | 0.8% | specialist |
| Gabbiano | 1.8% | 0.5% | 0.1% | 0.8% | specialist |
| Talpa | 2.4% | 1.2% | 1.7% | 0.8% | specialist |
| Nadir | 1.4% | 0.0% | 1.1% | 0.8% | support |
| Inquisitrice Saal | 1.5% | 0.1% | 0.5% | 0.8% | specialist |
| Maestrale | 1.4% | 0.5% | 1.1% | 0.8% | assault |
| Ancora | 2.4% | 0.0% | 6.7% | 0.7% | tank |
| Ninnananna | 2.1% | 0.2% | 2.2% | 0.7% | specialist |
| Neutrino | 2.7% | 0.3% | 1.6% | 0.7% | strategist |
| Megafono | 2.3% | 1.3% | 0.2% | 0.7% | assault |
| Raxa | 1.6% | 0.0% | 0.4% | 0.7% | specialist |
| Specchio | 2.3% | 0.0% | 1.7% | 0.6% | specialist |
| Malasorte | 2.2% | 0.4% | 1.2% | 0.6% | specialist |
| Fiocina | 1.3% | 1.8% | 2.5% | 0.6% | specialist |
| Memento | 1.4% | 0.6% | 0.2% | 0.6% | strategist |
| Circuito | 1.4% | 0.0% | 4.6% | 0.5% | specialist |
| Brina | 1.6% | 0.0% | 0.2% | 0.5% | support |
| Zecca | 1.9% | 0.0% | 1.5% | 0.5% | specialist |
| Cometa | 1.3% | 0.0% | 1.6% | 0.5% | assault |
| Sciame | 2.2% | 1.0% | 2.3% | 0.5% | specialist |
| Lusinga | 1.5% | 0.1% | 0.8% | 0.5% | strategist |
| Trapezista | 2.0% | 2.2% | 1.5% | 0.5% | specialist |
| Murena | 1.6% | 0.0% | 0.8% | 0.5% | assault |
| Siero | 2.2% | 0.0% | 1.0% | 0.5% | specialist |
| Doc Sutura | 1.9% | 0.0% | 7.0% | 0.5% | support |
| Varco | 1.4% | 0.8% | 0.6% | 0.5% | specialist |
| Contrattempo | 1.8% | 2.6% | 1.7% | 0.5% | specialist |
| Diapason | 1.4% | 5.7% | 4.7% | 0.5% | support |
| Miraggio | 1.4% | 1.5% | 2.3% | 0.4% | specialist |
| Vipera | 1.8% | 0.3% | 3.0% | 0.4% | specialist |
| Fuliggine | 1.6% | 1.3% | 0.1% | 0.4% | specialist |
| Vesk | 2.2% | 0.2% | 5.4% | 0.4% | assault |
| Corallina | 2.5% | 0.0% | 4.8% | 0.4% | support |
| Gemma | 2.5% | 0.0% | 2.8% | 0.4% | support |
| Inerzia | 3.1% | 0.4% | 1.8% | 0.4% | tank |
| Imbonitore | 1.8% | 0.0% | 2.6% | 0.4% | strategist |
| Ala Cremisi | 1.2% | 1.7% | 2.9% | 0.4% | specialist |
| Oracolo Sefira | 1.4% | 0.0% | 5.1% | 0.4% | strategist |
| Vespa | 1.9% | 0.4% | 1.0% | 0.4% | specialist |
| Cronista | 1.5% | 0.1% | 0.8% | 0.4% | strategist |
| Libeccio | 1.4% | 0.0% | 0.8% | 0.4% | assault |
| Ritornello | 2.4% | 0.2% | 1.4% | 0.4% | support |
| Martello | 3.4% | 0.0% | 1.4% | 0.3% | tank |
| Zephyra | 1.4% | 0.1% | 0.9% | 0.3% | specialist |
| Quell | 1.7% | 0.0% | 0.6% | 0.3% | support |
| Funambola | 1.8% | 0.0% | 1.3% | 0.3% | specialist |
| Clessidra | 1.6% | 0.0% | 1.7% | 0.3% | support |
| Spettro Lieve | 1.8% | 0.0% | 6.9% | 0.3% | specialist |
| Spora | 2.4% | 0.0% | 0.3% | 0.3% | assault |
| Duna | 1.0% | 2.4% | 1.5% | 0.3% | specialist |
| Argano | 2.1% | 0.0% | 0.2% | 0.3% | assault |
| Scalpello | 2.4% | 1.6% | 0.5% | 0.3% | assault |
| Vetraia | 1.8% | 0.0% | 0.1% | 0.3% | support |
| Isobara | 1.8% | 0.4% | 0.3% | 0.3% | strategist |
| Lince Grigia | 2.0% | 0.0% | 7.4% | 0.2% | specialist |
| Strega di Cenere | 1.0% | 0.0% | 5.1% | 0.2% | assault |
| Sirena | 2.3% | 0.4% | 1.3% | 0.2% | support |
| Mina | 1.6% | 1.7% | 1.5% | 0.2% | assault |
| Golem di Fonte | 2.0% | 0.0% | 6.0% | 0.2% | tank |
| Leva | 1.7% | 0.0% | 1.6% | 0.2% | assault |
| Lancetta | 1.3% | 0.3% | 1.4% | 0.2% | assault |
| Scia | 1.2% | 0.0% | 4.4% | 0.2% | specialist |
| Mano Lunga | 2.5% | 2.0% | 0.0% | 0.2% | assault |
| Scheggia | 1.5% | 0.4% | 0.9% | 0.2% | assault |
| Scafandro | 2.0% | 0.0% | 0.2% | 0.2% | tank |
| Carezza | 1.6% | 0.0% | 2.0% | 0.2% | support |
| Ambra | 1.3% | 0.0% | 1.9% | 0.2% | support |
| Vibrato | 1.1% | 0.5% | 0.3% | 0.2% | assault |
| Dottor Morfeo | 1.6% | 0.0% | 1.0% | 0.1% | support |
| Tecnoprete Ixil | 1.6% | 0.0% | 5.9% | 0.1% | strategist |
| Rintocco | 1.5% | 0.7% | 1.3% | 0.1% | specialist |
| Molla | 2.6% | 0.0% | 0.0% | 0.1% | tank |
| Tessitrice | 2.6% | 0.2% | 0.1% | 0.1% | assault |
| Rovo | 2.7% | 0.2% | 0.5% | 0.1% | support |
| Viandante | 1.5% | 0.1% | 3.1% | 0.1% | specialist |
| Brace | 1.0% | 0.1% | 2.7% | 0.1% | assault |
| Gravis | 2.4% | 0.0% | 0.5% | 0.1% | support |
| Panico | 1.5% | 0.2% | 0.5% | 0.0% | assault |
| Gelo | 2.0% | 0.0% | 0.2% | 0.0% | assault |
| Scriba Oren | 1.1% | 0.0% | 0.6% | 0.0% | strategist |
| Tramontana | 1.9% | 0.1% | 0.3% | 0.0% | specialist |
| Bastione | 1.5% | 0.0% | 4.0% | 0.0% | tank |
| Titanella | 2.0% | 0.0% | 3.8% | 0.0% | tank |
| Krill | 1.6% | 0.1% | 0.9% | 0.0% | assault |

## Oracle (ricerca offline, intero catalogo)

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Madre Aurel (support), Kor-Vath (tank), Astra Nova (assault), Ammiraglio Sereno (strategist), Regina Nox (specialist) | Ammiraglio Sereno | 99.65 | 69.987% |
| 2 | Regina Nox (specialist), Veth-Kar (assault), Tor-Velun (tank), Orizzonte (strategist), Ul-Mar (support) | Tor-Velun | 99.58 | 65.167% |
| 3 | Dravh (tank), Meridiana (support), Tor-Velun (assault), Astrolabio (specialist), Ul-Mar (strategist) | Tor-Velun | 99.55 | 63.378% |
| 4 | Regina Nox (specialist), Astra Nova (assault), Kor-Vath (tank), Ammiraglio Sereno (support), Traghettatore (strategist) | Ammiraglio Sereno | 99.54 | 62.529% |
| 5 | Astra Nova (support), Ammiraglio Sereno (strategist), Traghettatore (assault), Kor-Vath (tank), Regina Nox (specialist) | Ammiraglio Sereno | 99.52 | 61.092% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 52. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **87/100**.
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **38/100**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Il patto infernale | magic | Vincola (49) | +96.8% | Regina Nox (64) | +3.2% |
| Il sigillo spezzato | magic | Comare Malocchio (50) | +95.3% | Regina Nox (64) | +1.9% |
| Rituale dell'eclissi rossa | magic | Vincola (49) | +92.8% | Regina Nox (64) | +0.5% |
| La città senza memoria | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Guerra psichica | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Il burattinaio | mental | Silenzio (48) | +96.9% | Regina Nox (64) | +6.4% |
| Invasione demoniaca a Rift | combat | Cavaliere Runico (48) | +91.0% | Regina Nox (64) | +2.5% |
| Il ladro di ricordi | investigation | Chiromante (50) | +92.5% | Regina Nox (64) | +12.1% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voce D-022.
