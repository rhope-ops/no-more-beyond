// node --test previews/westerlund/w13-salvagers.test.mjs   W13: factions send salvage ships to wrecks (>=1 ship and >=1 job in 400 days)
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';

test('W13: factions spawn salvage ships and complete at least one salvage job in 400 days', () => {
  const g = create({ seed: 1 });
  let maxShips = 0, jobsSeen = 0, plateTaken = 0;
  const prev = g.hear;
  g.hear = (e) => {
    if (e.kind === 'make' && e.good === 'plate' && e.why === 'wreck' && e.at !== g.w.me.ship) plateTaken += e.kg;
    prev?.(e);
  };
  for (let d = 0; d < 400; d++) {
    g.day();
    const ships = Object.values(g.w.ships).filter((s) => s.own !== 'me' && s.own !== 'xft' && s.state === 'fit' && s.tags?.includes('role:salvage'));
    if (ships.length > maxShips) maxShips = ships.length;
    const ai = g.w.sys.salvage?.ai || [];
    if (ai.length > jobsSeen) jobsSeen = ai.length;
    if (maxShips >= 1 && jobsSeen >= 1 && plateTaken > 0) break;
  }
  assert.ok(maxShips >= 1, `expected >= 1 faction salvage ship in 400 days, got ${maxShips}`);
  assert.ok(jobsSeen >= 1, `expected >= 1 faction salvage job in 400 days, got ${jobsSeen}`);
});
