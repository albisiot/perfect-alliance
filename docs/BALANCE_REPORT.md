# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-14.

- Ruleset `0.3.0-s99`, motore `1.0.0`, dati `0.6.0`.
- Catalogo: 203 varianti, 200 identità, 506 poteri, 100 missioni.
- Probabilità: logistic((score − difficoltà + 17) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 1741.4 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 82.45 | 82.47 | 5.38 | 73 | 79 | 83 | 86 | 91 | 8.82% | 0.69% | 0.00% | 0.00% | 9.71e-6 |
| Overall greedy | 100.00% | 88.85 | 88.82 | 4.23 | 82 | 86 | 89 | 92 | 95 | 46.16% | 8.45% | 0.32% | 0.08% | 5.00e-4 |
| Role greedy | 100.00% | 85.35 | 85.37 | 5.27 | 76 | 82 | 86 | 89 | 94 | 21.77% | 3.19% | 0.14% | 0.00% | 2.19e-4 |
| Balanced | 100.00% | 91.49 | 91.47 | 3.77 | 85 | 89 | 92 | 94 | 97 | 71.96% | 22.19% | 1.37% | 0.30% | 0.202% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 82.45 | raggiunto |
| Balanced vs random | ≥ +3 | +9.03 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +2.64 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 0.30% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 0.30% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 9.53 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 86/100 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 88.46 | 9.53 |
| Overall greedy | 92.16 | 9.70 |
| Role greedy | 151.80 | 15.72 |
| Balanced | 237.51 | 9.40 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 87.3% / 87.3% | 93.1% / 93.1% | 89.2% / 89.1% | 94.3% / 94.3% |
| rescue (15) | 93.3% / 93.2% | 96.0% / 96.0% | 94.2% / 94.2% | 96.3% / 96.4% |
| infiltration (10) | 88.4% / 88.4% | 92.8% / 92.7% | 92.2% / 92.1% | 93.9% / 93.8% |
| investigation (10) | 91.8% / 91.8% | 95.0% / 94.9% | 94.4% / 94.4% | 97.2% / 97.2% |
| magic (10) | 75.1% / 75.1% | 82.7% / 82.7% | 78.9% / 79.1% | 89.7% / 89.7% |
| cosmic (10) | 81.0% / 81.1% | 93.0% / 93.1% | 84.1% / 84.2% | 92.2% / 92.2% |
| mental (10) | 79.9% / 80.0% | 84.8% / 84.8% | 84.4% / 84.4% | 93.3% / 93.4% |
| catastrophe (5) | 79.5% / 79.4% | 87.1% / 87.0% | 84.2% / 84.1% | 90.1% / 89.9% |
| superboss (5) | 20.9% / 20.9% | 39.3% / 39.4% | 26.4% / 26.5% | 46.6% / 46.5% |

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
| Ingegno | 4.8% | 17.1% | 6.0% | 13.5% | tank |
| Abissa | 3.9% | 15.6% | 2.5% | 13.3% | tank |
| Regina Nox | 4.5% | 23.2% | 4.0% | 13.0% | specialist |
| Tor-Velun | 3.0% | 13.2% | 1.7% | 11.5% | tank |
| Ysel | 2.3% | 11.8% | 1.9% | 9.9% | support |
| Glossa | 2.9% | 0.0% | 0.9% | 9.3% | specialist |
| Cifra | 2.5% | 0.4% | 1.7% | 9.1% | specialist |
| Meridiana | 3.3% | 16.2% | 8.6% | 9.0% | strategist |
| Zolfo | 3.2% | 10.0% | 1.3% | 8.7% | assault |
| Fucina | 3.7% | 15.8% | 0.9% | 7.5% | support |
| Kor-Vath | 2.8% | 3.6% | 8.0% | 7.2% | tank |
| Lega | 3.4% | 6.7% | 2.6% | 7.1% | tank |
| Ammiraglio Sereno | 2.6% | 4.6% | 4.7% | 7.1% | strategist |
| Morva | 4.5% | 14.7% | 8.7% | 7.0% | assault |
| Orizzonte | 3.6% | 6.5% | 1.7% | 6.9% | assault |
| Astra Nova | 3.6% | 9.7% | 7.3% | 6.8% | assault |
| Vecchia Salmastra | 3.0% | 0.0% | 4.0% | 6.8% | strategist |
| Segugio | 2.6% | 2.2% | 0.6% | 6.7% | assault |
| Sinapsi | 2.2% | 4.9% | 3.9% | 6.5% | strategist |
| Arcanista Veyra | 2.0% | 3.9% | 2.8% | 6.4% | support |
| Pilastro | 2.5% | 3.0% | 4.0% | 6.3% | tank |
| Faro | 2.4% | 9.8% | 1.9% | 6.3% | tank |
| Plotone | 4.0% | 1.0% | 0.2% | 5.8% | tank |
| Divoratrice | 3.7% | 8.9% | 6.4% | 5.7% | assault |
| Rumore Bianco | 3.6% | 2.1% | 3.0% | 5.6% | specialist |
| Re Frattura | 2.1% | 7.2% | 2.0% | 5.5% | strategist |
| Traghettatore | 3.1% | 6.7% | 0.6% | 5.5% | assault |
| Becchino | 5.1% | 1.9% | 1.6% | 5.3% | strategist |
| Zavorra | 2.6% | 6.3% | 1.6% | 5.3% | tank |
| Comare Malocchio | 2.7% | 1.0% | 2.1% | 5.3% | strategist |
| Pendolo | 2.3% | 1.7% | 3.2% | 5.3% | tank |
| Balestriera Ilse | 3.0% | 6.9% | 2.1% | 5.2% | specialist |
| Madama Cromo | 3.1% | 8.8% | 9.5% | 5.1% | strategist |
| Cardo | 2.3% | 0.0% | 1.2% | 5.1% | specialist |
| Nonno Tuono | 3.5% | 7.7% | 2.0% | 5.1% | assault |
| Sussurro | 2.5% | 7.6% | 1.0% | 5.0% | specialist |
| Ul-Mar | 2.4% | 5.6% | 2.9% | 4.7% | strategist |
| Idrante | 2.8% | 1.8% | 0.2% | 4.7% | tank |
| Velo | 2.2% | 8.8% | 5.1% | 4.3% | specialist |
| Madre Aurel | 1.9% | 0.2% | 6.4% | 4.2% | support |
| Cantore Profondo | 1.8% | 0.9% | 0.5% | 4.0% | support |
| Messaggera Tal | 2.5% | 0.1% | 0.8% | 4.0% | support |
| Usbergo | 3.2% | 0.0% | 2.5% | 3.9% | tank |
| Tregua | 1.4% | 0.6% | 1.6% | 3.9% | support |
| Mira-Esh | 1.9% | 5.8% | 6.7% | 3.8% | specialist |
| Vincola | 1.7% | 0.0% | 1.4% | 3.7% | strategist |
| Sonnambula | 2.2% | 1.8% | 1.0% | 3.7% | support |
| Polarità | 4.0% | 1.8% | 4.2% | 3.5% | assault |
| Stormo | 2.9% | 4.8% | 1.5% | 3.5% | specialist |
| Colosso d'Acciaio | 3.0% | 1.5% | 8.3% | 3.5% | tank |
| Fratello Sale | 4.7% | 0.4% | 1.7% | 3.4% | support |
| Conchiglia | 2.0% | 0.7% | 2.9% | 3.2% | support |
| Calice | 2.2% | 4.8% | 0.7% | 3.1% | specialist |
| Babau | 2.6% | 8.7% | 0.5% | 3.1% | specialist |
| Risacca | 2.2% | 7.1% | 1.3% | 3.1% | assault |
| Babele | 1.9% | 0.0% | 0.5% | 3.0% | strategist |
| Vecchio Faggio | 3.4% | 1.2% | 2.7% | 3.0% | tank |
| Portinaia | 1.9% | 1.2% | 1.6% | 3.0% | support |
| Re Basalto | 2.4% | 2.0% | 4.9% | 2.9% | tank |
| Entropia | 4.2% | 6.4% | 2.2% | 2.9% | assault |
| Cervo Bianco | 4.2% | 14.7% | 1.7% | 2.9% | support |
| Contrafforte | 3.1% | 2.6% | 3.8% | 2.9% | tank |
| Ruggine | 3.4% | 4.6% | 0.7% | 2.9% | tank |
| Lama Neon | 2.4% | 7.3% | 5.3% | 2.9% | assault |
| Antenna | 2.6% | 0.3% | 1.5% | 2.9% | strategist |
| Capitana Ventura | 2.4% | 7.7% | 3.8% | 2.9% | strategist |
| Menhir | 2.6% | 0.0% | 3.1% | 2.8% | tank |
| Eone | 2.6% | 2.4% | 2.6% | 2.8% | specialist |
| Isotopo | 2.5% | 2.4% | 4.2% | 2.6% | assault |
| Narvalo | 2.4% | 1.8% | 0.4% | 2.5% | tank |
| Nebbia | 1.8% | 1.3% | 2.0% | 2.4% | specialist |
| Inchiostra | 1.5% | 2.8% | 1.1% | 2.4% | support |
| Edera | 3.3% | 3.5% | 0.5% | 2.4% | tank |
| Cavaliere Runico | 1.8% | 0.0% | 3.0% | 2.3% | tank |
| Maschera | 1.7% | 0.6% | 1.4% | 2.3% | specialist |
| Agente Zero | 1.5% | 5.2% | 3.1% | 2.3% | specialist |
| Egida | 3.3% | 0.9% | 2.2% | 2.2% | tank |
| Voltaria | 2.3% | 6.0% | 7.6% | 2.2% | assault |
| Soglia | 2.4% | 0.3% | 2.4% | 2.2% | support |
| Seppia | 1.8% | 0.5% | 0.1% | 2.2% | specialist |
| Ottavia | 2.4% | 1.3% | 3.0% | 2.1% | specialist |
| Pulviscolo | 2.2% | 2.3% | 0.9% | 2.0% | support |
| Silenzio | 2.7% | 0.0% | 7.1% | 2.0% | support |
| Mirino | 2.8% | 0.9% | 2.2% | 1.9% | specialist |
| Calamita | 3.2% | 6.6% | 1.1% | 1.9% | assault |
| Banchisa | 2.9% | 0.3% | 4.0% | 1.9% | tank |
| Cerotto | 2.1% | 0.0% | 3.4% | 1.9% | support |
| Gorgo | 2.2% | 0.0% | 0.7% | 1.8% | tank |
| Linfa | 2.7% | 0.0% | 10.1% | 1.8% | support |
| Sorella Lumen | 1.3% | 0.3% | 5.3% | 1.8% | support |
| Elementa | 1.6% | 0.8% | 0.8% | 1.8% | assault |
| Zenit | 1.9% | 3.4% | 1.1% | 1.8% | assault |
| Airone Bianco | 2.4% | 0.0% | 8.2% | 1.7% | support |
| Riverbero | 2.4% | 0.0% | 0.8% | 1.7% | tank |
| Ghiandaia | 3.1% | 3.9% | 0.4% | 1.6% | specialist |
| Scarica | 1.9% | 3.7% | 4.6% | 1.6% | assault |
| Brakk | 2.9% | 0.3% | 3.6% | 1.6% | tank |
| Disturbo | 2.4% | 0.0% | 0.4% | 1.6% | specialist |
| Riflessa | 3.5% | 8.5% | 2.2% | 1.6% | specialist |
| Alchimista Tessa | 2.4% | 3.0% | 1.5% | 1.6% | specialist |
| Muta | 4.7% | 0.9% | 1.0% | 1.6% | assault |
| Solstizio | 2.1% | 0.0% | 2.1% | 1.5% | support |
| Gabbiano | 2.0% | 0.9% | 0.2% | 1.5% | support |
| Prisma | 2.0% | 4.2% | 0.2% | 1.5% | specialist |
| Inquilino | 2.1% | 2.1% | 0.7% | 1.4% | specialist |
| Professor Oblio | 1.3% | 0.0% | 2.8% | 1.4% | strategist |
| Lupo d'Argento | 3.7% | 0.0% | 2.5% | 1.4% | assault |
| Nulla | 3.5% | 3.1% | 0.5% | 1.4% | support |
| Mozzo | 2.3% | 1.5% | 0.3% | 1.4% | specialist |
| Quiete | 3.3% | 0.0% | 1.0% | 1.4% | tank |
| Perla | 2.5% | 0.0% | 2.4% | 1.4% | support |
| Grimaldello | 1.9% | 0.4% | 0.6% | 1.4% | specialist |
| Mastino | 3.0% | 0.0% | 4.0% | 1.3% | assault |
| Coro | 1.9% | 0.0% | 1.9% | 1.3% | strategist |
| Lanterna | 1.8% | 0.9% | 4.2% | 1.3% | specialist |
| Inquisitrice Saal | 1.8% | 0.2% | 0.6% | 1.2% | specialist |
| Nadir | 1.8% | 0.0% | 1.3% | 1.2% | support |
| Bombo | 1.8% | 0.1% | 1.9% | 1.2% | tank |
| Memento | 2.1% | 1.1% | 0.2% | 1.1% | strategist |
| Vela Solare | 3.7% | 1.9% | 1.0% | 1.1% | support |
| Malasorte | 2.0% | 1.9% | 0.6% | 1.1% | specialist |
| Ancora | 2.6% | 0.0% | 7.1% | 1.0% | tank |
| Banchiera | 2.9% | 0.0% | 3.1% | 1.0% | strategist |
| Turbina | 2.5% | 11.6% | 2.2% | 1.0% | assault |
| Bullone | 2.0% | 0.0% | 1.3% | 1.0% | specialist |
| Dravh | 2.9% | 2.9% | 0.7% | 1.0% | tank |
| Talpa | 2.6% | 1.3% | 1.7% | 1.0% | specialist |
| Zecca | 2.3% | 0.0% | 1.3% | 1.0% | specialist |
| Circuito | 1.7% | 0.0% | 5.3% | 1.0% | specialist |
| Spettro Lieve | 2.1% | 0.0% | 7.4% | 0.9% | specialist |
| Bordata | 1.8% | 0.2% | 0.7% | 0.9% | assault |
| Neutrino | 3.2% | 0.4% | 1.6% | 0.9% | specialist |
| Ninnananna | 2.7% | 1.1% | 2.6% | 0.9% | specialist |
| Doc Sutura | 2.7% | 0.0% | 8.8% | 0.9% | support |
| Sciame | 2.9% | 1.6% | 2.9% | 0.9% | specialist |
| Maestrale | 1.9% | 0.6% | 1.1% | 0.9% | assault |
| Vipera | 2.2% | 0.4% | 3.9% | 0.8% | specialist |
| Gemma | 2.9% | 0.0% | 2.1% | 0.8% | support |
| Varco | 1.7% | 1.4% | 0.6% | 0.7% | specialist |
| Ambra | 1.6% | 0.2% | 2.8% | 0.7% | support |
| Lusinga | 2.1% | 0.7% | 1.0% | 0.7% | strategist |
| Specchio | 2.4% | 0.0% | 1.5% | 0.7% | specialist |
| Siero | 2.8% | 0.0% | 1.1% | 0.7% | specialist |
| Miraggio | 1.6% | 3.1% | 3.9% | 0.7% | specialist |
| Fiocina | 1.8% | 1.8% | 3.1% | 0.7% | assault |
| Oracolo Sefira | 1.6% | 0.0% | 5.3% | 0.6% | strategist |
| Fuliggine | 2.2% | 1.9% | 0.1% | 0.6% | assault |
| Raxa | 1.9% | 0.0% | 0.3% | 0.6% | specialist |
| Vespa | 2.3% | 0.4% | 1.2% | 0.6% | specialist |
| Ritornello | 3.4% | 0.4% | 1.5% | 0.6% | support |
| Scalpello | 3.3% | 3.1% | 0.4% | 0.6% | assault |
| Duna | 1.5% | 2.3% | 1.7% | 0.6% | specialist |
| Cometa | 1.8% | 0.1% | 2.9% | 0.5% | assault |
| Martello | 3.9% | 0.0% | 1.8% | 0.5% | tank |
| Murena | 2.0% | 0.0% | 1.0% | 0.5% | assault |
| Brina | 1.7% | 0.0% | 0.4% | 0.5% | support |
| Tessitrice | 2.9% | 0.2% | 0.2% | 0.5% | specialist |
| Clessidra | 1.9% | 0.0% | 2.5% | 0.5% | support |
| Cronista | 1.5% | 0.1% | 1.4% | 0.5% | strategist |
| Lancetta | 1.5% | 0.8% | 1.1% | 0.5% | specialist |
| Funambola | 1.8% | 0.0% | 0.4% | 0.5% | specialist |
| Sirena | 2.2% | 1.0% | 1.8% | 0.4% | support |
| Inerzia | 3.4% | 1.5% | 4.2% | 0.4% | tank |
| Scafandro | 2.5% | 0.0% | 0.6% | 0.4% | tank |
| Lince Grigia | 2.1% | 0.0% | 7.5% | 0.4% | assault |
| Spora | 3.0% | 0.1% | 0.3% | 0.4% | assault |
| Zephyra | 1.8% | 0.3% | 1.2% | 0.4% | specialist |
| Corallina | 3.2% | 0.0% | 5.5% | 0.4% | tank |
| Scheggia | 1.9% | 0.3% | 0.6% | 0.4% | assault |
| Imbonitore | 2.2% | 0.4% | 1.5% | 0.4% | support |
| Isobara | 2.3% | 0.4% | 0.4% | 0.4% | strategist |
| Libeccio | 1.4% | 0.1% | 0.7% | 0.3% | assault |
| Vibrato | 1.6% | 1.1% | 0.3% | 0.3% | assault |
| Strega di Cenere | 1.5% | 0.0% | 5.7% | 0.3% | assault |
| Ala Cremisi | 1.7% | 2.0% | 3.2% | 0.3% | specialist |
| Dottor Morfeo | 1.9% | 0.0% | 1.3% | 0.3% | support |
| Vesk | 2.3% | 0.3% | 5.3% | 0.3% | assault |
| Mina | 2.0% | 2.4% | 2.1% | 0.3% | assault |
| Viandante | 1.7% | 0.3% | 3.5% | 0.3% | specialist |
| Leva | 1.7% | 0.0% | 1.4% | 0.3% | assault |
| Tecnoprete Ixil | 2.3% | 0.0% | 6.7% | 0.3% | strategist |
| Vetraia | 2.3% | 0.0% | 0.3% | 0.2% | support |
| Quell | 2.0% | 0.0% | 1.0% | 0.2% | strategist |
| Mano Lunga | 3.0% | 4.2% | 0.1% | 0.2% | assault |
| Scia | 1.5% | 0.0% | 5.1% | 0.2% | specialist |
| Argano | 3.0% | 0.0% | 0.3% | 0.2% | assault |
| Carezza | 1.9% | 0.0% | 5.4% | 0.2% | support |
| Golem di Fonte | 2.1% | 0.0% | 7.0% | 0.2% | assault |
| Scriba Oren | 1.5% | 0.0% | 0.7% | 0.2% | specialist |
| Rovo | 3.3% | 0.2% | 0.4% | 0.2% | support |
| Rintocco | 1.5% | 0.8% | 1.2% | 0.2% | specialist |
| Gravis | 3.1% | 0.0% | 0.4% | 0.1% | support |
| Molla | 2.7% | 0.0% | 0.0% | 0.1% | tank |
| Bastione | 1.8% | 0.0% | 4.8% | 0.1% | tank |
| Brace | 1.1% | 0.0% | 3.2% | 0.1% | assault |
| Titanella | 2.3% | 0.0% | 4.3% | 0.1% | tank |
| Panico | 1.9% | 0.3% | 0.5% | 0.0% | assault |
| Krill | 1.8% | 0.1% | 0.7% | 0.0% | assault |
| Tramontana | 2.4% | 1.1% | 0.9% | 0.0% | support |
| Gelo | 2.6% | 0.0% | 0.2% | 0.0% | tank |

## Oracle (ricerca offline, intero catalogo)

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Ammiraglio Sereno (strategist), Kor-Vath (tank), Astra Nova (assault), Madre Aurel (support), Regina Nox (specialist) | Ammiraglio Sereno | 99.65 | 69.987% |
| 2 | Astra Nova (assault), Regina Nox (specialist), Kor-Vath (tank), Ammiraglio Sereno (support), Traghettatore (strategist) | Ammiraglio Sereno | 99.54 | 62.529% |
| 3 | Ammiraglio Sereno (strategist), Kor-Vath (tank), Astra Nova (support), Regina Nox (specialist), Traghettatore (assault) | Ammiraglio Sereno | 99.52 | 61.092% |
| 4 | Kor-Vath (tank), Meridiana (strategist), Portinaia (support), Velo (specialist), Astra Nova (assault) | Kor-Vath | 99.50 | 60.033% |
| 5 | Tor-Velun (assault), Meridiana (strategist), Brakk (tank), Mira-Esh (specialist), Portinaia (support) | Tor-Velun | 99.48 | 58.786% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 51. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **86/100**.
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **39/100**.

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
| Fusione del reattore | catastrophe | Neutrino (50) | +81.1% | Regina Nox (64) | +2.7% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voce D-022.
