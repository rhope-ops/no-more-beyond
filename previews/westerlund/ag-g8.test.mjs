// Tests for AG-G8: The other weapons (ROUND-3.md section 6 & westerlund-mines-and-minds.md section 3).
// Run: node --test previews/westerlund/ag-g8.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, plan, auto, look } from './battle.js';
import { Melee, shipOrders } from './melee.js';
import { SHIPS } from './battle-ships.js';
import { GRAVITY, nevenOf } from './weapons.js';

const R = SHIPS[2];
const clone = (s, extra = {}) => ({ ...s, parts: s.parts.map((p) => ({ ...p })), crew: s.crew.map((c) => ({ ...c })), ...extra });

test('AG-G8.1 Gravity (Law 1): pulls only nevenite carriers, spares shooter hull but bends its missiles (cap 40), shield & folder-off halve pull, 60s restart, 3v3 Melee <=60%', () => {
  assert.equal(GRAVITY.maxMissiles, 40);
  assert.equal(GRAVITY.folderRestart, 60);

  // 1. Plain ship with no nevenite carriers (no folder, no reactor, no xeno, no advanced, no hold nevenite) feels zero pull;
  //    ship with folder + working reactor feels pull tearing mounts; slugs/beams untouched; live shield halves pull.
  const plainParts = R.parts.map((p) => (p.kind === 'folder' || p.kind === 'reactor' ? { ...p, kind: 'none', arm: undefined, share: 0 } : { ...p, grade: 1, level: 1 }));
  const plainShip = clone(R, { parts: plainParts, nevenite: 0 });
  const carrierShip = clone(R, { nevenite: 200 });
  assert.equal(nevenOf(plainShip.parts[0], plainShip, {}), 0);

  // Compare mount damage with shield ON vs shield OFF vs Folder OFF
  const runPull = ({ shieldOn, folderOff, shooterSelf = false }) => {
    const A = clone(R, { gravity: 2, nevenite: 200 });
    const B = clone(R, { nevenite: 200 });
    const b = new Battle([A, B], { seed: 7, d: 10000, sims: false, record: true });
    if (!shieldOn) { b.sides[1].on = false; b.sides[1].why = 'order'; }
    const o1 = folderOff ? [{ t: 0, do: 'folder', on: false }] : [];
    b.turn([[{ t: 0, do: 'gravity', on: 1 }], o1]);
    const S = shooterSelf ? b.sides[0] : b.sides[1];
    const folder = S.P.find((p) => p.kind === 'folder');
    const reactor = S.P.find((p) => p.kind === 'reactor');
    const gun = S.P.find((p) => p.arm === 'rail');
    return { folderHurt: folder ? (folder.ok ? folder.hurt : 1) : 0, reactorHurt: reactor ? (reactor.ok ? reactor.hurt : 1) : 0, gunHurt: gun ? (gun.ok ? gun.hurt : 1) : 0, b };
  };

  const bare = runPull({ shieldOn: false, folderOff: false });
  const shielded = runPull({ shieldOn: true, folderOff: false });
  const shut = runPull({ shieldOn: false, folderOff: true });
  const self = runPull({ shieldOn: false, folderOff: false, shooterSelf: true });

  assert.ok(bare.folderHurt > 0, `Folder engine must take mount damage from gravity well, got ${bare.folderHurt}`);
  assert.ok(bare.reactorHurt > 0, `Working reactor must take mount damage from gravity well, got ${bare.reactorHurt}`);
  assert.equal(bare.gunHurt, 0, 'Plain non-nevenite railgun mount must take zero gravity damage');
  assert.equal(self.folderHurt, 0, 'Shooter ship must feel nothing from its own gravity well');
  assert.equal(self.reactorHurt, 0, 'Shooter reactor must feel nothing from its own gravity well');
  assert.ok(Math.abs(shielded.folderHurt / bare.folderHurt - 0.5) < 0.08, `Live shield must halve pull (${shielded.folderHurt} vs ${bare.folderHurt})`);
  assert.ok(Math.abs(shut.folderHurt / bare.folderHurt - 0.5) < 0.08, `Shut-down Folder must take half pull (${shut.folderHurt} vs ${bare.folderHurt})`);

  // Folder shut-down requires 60s to restart (cannot flee during restart)
  const bF = shut.b;
  bF.turn([[], [{ t: 0, do: 'folder', on: true }]]);
  assert.ok(bF.stuck(bF.sides[1]), 'Folder engine cannot jump immediately after restart order');
  for (let i = 0; i < 5; i++) bF.turn([[], []]); // 50 s elapsed -> still restarting (needs 60 s)
  assert.ok(bF.stuck(bF.sides[1]), 'Folder engine still restarting at 50 s');
  assert.ok(bare.b.sides[1].holdTear > 0, 'Nevenite in cargo hold must strain bulkheads');
  bF.turn([[], []]); // 60 s elapsed -> ready
  assert.equal(bF.stuck(bF.sides[1]), '', 'Folder engine ready again after 60 s');

  // 2. Missiles: bends shooter's OWN missiles too, and caps at 40 missiles in one phase; slugs untouched
  const A2 = clone(R, { gravity: 2 });
  const B2 = clone(R);
  const b2 = new Battle([A2, B2], { seed: 11, d: 15000, sims: false, record: true });
  // Give A2 and B2 big missile stocks to test the 40-missile cap and own-missile bending
  for (const p of b2.sides[0].P) if (p.kind === 'missiles') p.stock = 20;
  for (const p of b2.sides[1].P) if (p.kind === 'missiles') p.stock = 50;
  b2.sides[1].on = false; b2.sides[1].why = 'order';
  b2.turn([
    [{ t: 0, do: 'gravity', on: 1 }, { t: 0.2, do: 'missiles', n: 5, at: [0] }, { t: 0.5, do: 'fire', arm: 'rail', at: [0] }],
    [{ t: 2.0, do: 'missiles', n: 50, at: [0] }],
  ]);
  const bent = b2.log.filter((e) => e.kind === 'stopped' && e.by === 'gravity');
  const bentOwn = bent.filter((e) => e.side === 0);
  const bentSlug = bent.filter((e) => e.what === 'slug');
  assert.equal(bent.length, 40, `One gravity well must bend at most 40 missiles in a phase, bent ${bent.length}`);
  assert.ok(bentOwn.length > 0, 'Gravity well must bend shooter own missiles too');
  assert.equal(bentSlug.length, 0, 'Gravity well must never bend plain slugs');

  // 3. Melee 3v3 balance check: 200 fights with fixed seeds, gravity side <= 60% against equal side using counter
  let gWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'G1', gravity: 2 }), clone(R, { name: 'G2', gravity: 2 }), clone(R, { name: 'G3', gravity: 2 }),
      clone(R, { name: 'C1' }), clone(R, { name: 'C2' }), clone(R, { name: 'C3' }),
    ];
    const m = new Melee(ships, {
      seed: 1000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-10000, -1500, 0], [-10000, 0, 0], [-10000, 1500, 0], [10000, -1500, 0], [10000, 0, 0], [10000, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) gWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const rate = gWins / 200;
  assert.ok(rate <= 0.60, `Gravity 3v3 win rate against countering equal side must be <= 60%, got ${(rate * 100).toFixed(1)}% (${gWins}-${cWins})`);
});
