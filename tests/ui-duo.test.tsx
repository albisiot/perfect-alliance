// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?dev"}
/** Duo dinamici nelle schermate (D-086): segno sulla carta e sul ruolo, mossa combinata fra le sinergie, scheda dell'eroe, Hero IQ. */
import { screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { heroBonds, teamMoves } from '../src/application/selectors.ts';
import { getDerived, getHero } from '../src/domain/catalog.ts';
import { commitPick, createRun, getValidRoles, type RunState } from '../src/domain/draft.ts';
import type { RosterSlot } from '../src/domain/types.ts';
import { realData } from './helpers.ts';
import { candidateCards, openGame, pickRoleInPanel, playButton, resetBrowser, rolePanel, skipRoll, type User } from './ui-helpers.tsx';

const data = realData();

beforeEach(resetBrowser);
afterEach(resetBrowser);

/** Prima partita in cui, mettendo la prima carta nel suo ruolo migliore, un round propone un duo che può funzionare. */
function findDuo(modeId: string): { seed: string; before: RunState; pick: RosterSlot; move: string } {
  for (let i = 0; i < 30; i++) {
    const seed = `DUO-UI-${i}`;
    let run = createRun({ runId: 'x', seed, modeId }, data);
    while (run.phase === 'draft') {
      for (const heroId of run.currentOffer!.candidates) {
        const role = getValidRoles(run, heroId, data).find((r) => getDerived(data, heroId).duoRoles.includes(r));
        const duo = heroBonds(getHero(data, heroId).characterId, data, run.picks).duos.find((d) => d.partnerSuited);
        if (role && duo) return { seed, before: run, pick: { heroId, role }, move: duo.move };
      }
      const [heroId] = run.currentOffer!.candidates;
      const role = getValidRoles(run, heroId, data).reduce((a, b) => (getHero(data, heroId).roleAffinity[b] > getHero(data, heroId).roleAffinity[a] ? b : a));
      run = commitPick(run, heroId, role, data);
    }
  }
  throw new Error('Nessun duo in 30 partite');
}

const cardOf = (run: RunState, heroId: string) => candidateCards()[run.currentOffer!.candidates.indexOf(heroId)];

/** Dalla home al round del duo, ripetendo le scelte di `before`. */
async function playUntil(user: User, seed: string, before: RunState, modeName: string) {
  await user.type(screen.getByLabelText('Seed personalizzato (facoltativo)'), seed);
  await user.click(playButton(modeName));
  let run = createRun({ runId: 'x', seed, modeId: before.modeId }, data);
  for (const { heroId, role } of before.picks) {
    await skipRoll(user);
    await user.click(cardOf(run, heroId));
    await pickRoleInPanel(user, data, role);
    run = commitPick(run, heroId, role, data);
  }
  await skipRoll(user);
}

describe('duo dinamici nelle schermate', () => {
  it('la carta dice con chi fa coppia, il ruolo giusto è segnato e la mossa entra fra le sinergie', async () => {
    const { seed, before, pick, move } = findDuo('classic');
    const user = openGame();
    await playUntil(user, seed, before, 'Classic Draft');

    const card = cardOf(before, pick.heroId);
    const sign = card.querySelector('.hero-bond.is-duo')!;
    const partner = heroBonds(getHero(data, pick.heroId).characterId, data, before.picks).duos.find((d) => d.move === move)!.partner;
    expect(sign.textContent).toContain(`Duo con ${partner.name}`);
    expect(sign.textContent).toContain(move);

    await user.click(card);
    const tagged = [...rolePanel()!.querySelectorAll('.role-chip')].filter((c) => c.querySelector('.role-chip-duo'));
    expect(tagged.length).toBeGreaterThan(0);
    await pickRoleInPanel(user, data, pick.role);

    const roster = [...before.picks, pick];
    expect(teamMoves(roster, data).some((m) => m.move === move && m.active)).toBe(true);
    expect(screen.getByText(move, { selector: '.modifier-list b' })).toBeTruthy();
  });

  it('la scheda dell’eroe elenca compagni, mosse e rivali', async () => {
    const run = createRun({ runId: 'x', seed: 'DUO-SCHEDA', modeId: 'classic' }, data);
    const heroId = run.currentOffer!.candidates.find((id) => data.bonds.duosOf.has(getHero(data, id).characterId))!;
    const user = openGame();
    await playUntil(user, 'DUO-SCHEDA', run, 'Classic Draft');
    await user.click(within(cardOf(run, heroId).closest('.hero-card') as HTMLElement).getByRole('button', { name: /^Dettagli/ }));
    const dialog = within(screen.getByRole('dialog'));
    const { duos, rivals } = heroBonds(getHero(data, heroId).characterId, data);
    for (const d of duos) {
      expect(dialog.getByText(d.partner.name, { selector: '.bond-list b' })).toBeTruthy();
      expect(dialog.getByText(d.move, { exact: false })).toBeTruthy();
    }
    if (rivals.length) expect(dialog.getByText(/^Rivale di/).textContent).toContain(rivals[0].name);
  });

  it('in Hero IQ i duo restano nascosti fino al risultato', async () => {
    const { seed, before, pick } = findDuo('hero-iq');
    const user = openGame();
    await playUntil(user, seed, before, 'Hero IQ');
    expect(document.querySelectorAll('.hero-bond')).toHaveLength(0);
    await user.click(cardOf(before, pick.heroId));
    expect(rolePanel()!.querySelectorAll('.role-chip-duo')).toHaveLength(0);
  });
});
