Schede estetiche esportate dall'editor del Character Lab (`?dev` → Graphics Lab → Personaggi → Modifica aspetto → Esporta JSON).

Un file `<id>.json` messo qui sostituisce l'aspetto che il gioco ricava da `looks.ts` e `ritratti.ts` per quel personaggio. Il nome deve essere l'ID del database (per esempio `voltaria-base.json`). Il file contiene solo l'aspetto: statistiche e poteri restano in `src/data/heroes.json`.

Dopo averlo aggiunto: `npx vitest run tests/arena-cinema3.test.ts` controlla pezzi, colori e materiali.
