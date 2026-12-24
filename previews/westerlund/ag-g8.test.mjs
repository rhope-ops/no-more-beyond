// Tests for AG-G8: The other weapons (ROUND-3.md section 6 & westerlund-mines-and-minds.md section 3).
// Run: node --test previews/westerlund/ag-g8.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, plan, auto, look } from './battle.js';
import { FieldBattle, after } from './field-battle.js';
import { makeField } from './field-make.js';
import { Melee, shipOrders } from './melee.js';
import { sight } from './sight.js';
import { SHIPS } from './battle-ships.js';
import { PARTS } from './parts.js';
import { GRAVITY, MINES, TETHERS, JAMMING, FIGHTERS, PLASMA, ROCKS, nevenOf, holdNevenOf, makeMine, extractHexMines, hasMineSign, grantMineSign, fighterPilotNeeded, plasmaFlux, rockEnergy, rockRecoil } from './weapons.js';
import { ready } from './play-world.js';
import { Game } from './game-core.js';
import { field as hexField } from './game-sight.js';
import map from './game-map.js';
import { hexAt } from './game-hex.js';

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

test('AG-G8.2 Mines (Law 2): owner & 30-day sign, wakes on heat/burn/dist, 3 acts (pull/fly/tendrils), shield stops fly, persists on hex & save, 3v3 Melee <=60%', () => {
  assert.equal(MINES.signDays, 30);
  assert.throws(() => makeMine({ c: [0, 0, 0], act: 'fly' }), /owner/i, 'Mine without owner must be refused');

  // 1. Owner and 30-day sign check
  const ownerShip = clone(R, { own: 'exu', fleet: 'exu' });
  const foeShip = clone(R, { own: 'gfd', fleet: 'gfd' });
  assert.equal(hasMineSign(ownerShip, 'exu', 10), true, 'Owner ship always sends sign');
  assert.equal(hasMineSign(foeShip, 'exu', 10), false, 'Enemy ship without sign wakes mine');
  grantMineSign(foeShip, 'exu', 10);
  assert.equal(hasMineSign(foeShip, 'exu', 40), true, 'Bought/stolen sign works on day + 30');
  assert.equal(hasMineSign(foeShip, 'exu', 41), false, 'Bought/stolen sign expires after 30 days');

  // 2. Wake triggers (distance, burn, heat) & owner immunity & sign immunity
  const mkField = (mines, shipA = ownerShip, shipB = clone(R, { own: 'gfd', fleet: 'gfd' }), extra = {}) =>
    new FieldBattle([shipA, shipB], { seed: 3, at: [[0, 0], [12000, 0]], mines, sims: false, record: true, ...extra });

  // Owner burning right beside own mine -> does NOT wake
  const bOwn = mkField([makeMine({ c: [1500, 0, 0], own: 'exu', act: 'fly' })]);
  bOwn.turn([[{ t: 0, do: 'burn', way: 1 }], []]);
  assert.equal(bOwn.mines[0].live, true, 'Owner ship must not wake its own mine');

  // Enemy with valid 30-day sign -> does NOT wake; expired sign -> WAKES on distance
  const signedFoe = clone(R, { own: 'gfd', fleet: 'gfd' });
  grantMineSign(signedFoe, 'exu', 10);
  const bSignOk = mkField([makeMine({ c: [11000, 0, 0], own: 'exu', act: 'fly' })], ownerShip, signedFoe, { day: 40 });
  bSignOk.turn([[], []]);
  assert.equal(bSignOk.mines[0].live, true, 'Valid 30-day sign keeps mine asleep');

  const bSignExp = mkField([makeMine({ c: [11000, 0, 0], own: 'exu', act: 'fly' })], ownerShip, signedFoe, { day: 41 });
  bSignExp.turn([[], []]);
  assert.equal(bSignExp.mines[0].live, false, 'Expired sign wakes mine on distance');

  // Wakes on heat (hot ship within wakeHeat, not burning, beyond wakeDist)
  const bHeat = mkField([makeMine({ c: [9000, 0, 0], own: 'exu', act: 'fly' })]);
  bHeat.sides[1].T = bHeat.sides[1].T0 + MINES.heatDelta + 50;
  bHeat.turn([[], []]);
  assert.equal(bHeat.mines[0].live, false, 'Mine must wake on heat');

  // 3. Three acts: fly (stopped by live shield), pull (gravity well), tendrils (Perdition's Reach, cut by flak/laser)
  const bFlyShield = mkField([makeMine({ c: [11000, 0, 0], own: 'exu', act: 'fly' })]);
  const bFlyBare = mkField([makeMine({ c: [11000, 0, 0], own: 'exu', act: 'fly' })]);
  bFlyBare.sides[1].on = false; bFlyBare.sides[1].why = 'order';
  bFlyShield.turn([[], []]);
  bFlyBare.turn([[], []]);
  const flyDmgShield = bFlyShield.sides[1].P.reduce((n, p) => n + (p.ok ? p.hurt : 1), 0);
  const flyDmgBare = bFlyBare.sides[1].P.reduce((n, p) => n + (p.ok ? p.hurt : 1), 0);
  assert.equal(flyDmgShield, 0, 'Live shield must stop flying mine');
  assert.ok(flyDmgBare > 0, 'Flying mine must damage unshielded ship');

  const bPull = mkField([makeMine({ c: [10500, 0, 0], own: 'exu', act: 'pull' })]);
  bPull.sides[1].on = false; bPull.sides[1].why = 'order';
  bPull.turn([[], []]);
  const pullFolder = bPull.sides[1].P.find((p) => p.kind === 'folder');
  assert.ok(bPull.log.some((e) => e.kind === 'gravity'), 'Pull mine must create a gravity well');
  assert.ok(pullFolder && pullFolder.hurt > 0, 'Pull mine gravity well must pull nevenite carrier');

  // Tendrils: bare ship takes burst; flak barrage cuts tendrils
  const bTenHit = mkField([makeMine({ c: [11200, 0, 0], own: 'mma', act: 'tendrils' })]);
  bTenHit.sides[1].on = false; bTenHit.sides[1].why = 'order';
  bTenHit.sides[1].flaks.forEach((p) => { p.ok = false; });
  bTenHit.turn([[], []]);
  const tenHitDmg = bTenHit.sides[1].P.reduce((n, p) => n + (p.ok ? p.hurt : 1), 0);
  assert.ok(tenHitDmg > 0 || bTenHit.log.some((e) => e.kind === 'tendril' && e.burst), 'Undefended tendrils mine must grip and burst');

  const bTenCut = mkField([makeMine({ c: [11200, 0, 0], own: 'mma', act: 'tendrils' })]);
  bTenCut.sides[1].on = false; bTenCut.sides[1].why = 'order';
  bTenCut.turn([[], [{ t: 0, do: 'barrage' }]]);
  const tenCut = bTenCut.log.some((e) => e.kind === 'stopped' && e.what === 'tendril');
  assert.ok(tenCut, 'Flak barrage must cut living mine tendrils');

  // 4. Persistence on hex and in save: unspent mine stays, spent mine is gone
  const bPersist = mkField([
    makeMine({ c: [4000, 0, 0], own: 'exu', act: 'pull' }),     // untouched -> must persist
    makeMine({ c: [11000, 0, 0], own: 'exu', act: 'fly' }),     // wakes -> must NOT persist
  ]);
  bPersist.turn([[], []]);
  const left = after(bPersist).left;
  const leftMines = left.filter((q) => q.kind === 'mine');
  assert.equal(leftMines.length, 1, 'Only unspent mines must persist in after().left');
  assert.equal(leftMines[0].own, 'exu');
  assert.equal(leftMines[0].act, 'pull');

  // Round-trip through Game.keep / save / Game.load / hexField / ready()
  const g = new Game({ seed: 1, systems: [map] });
  const hex = hexAt(g.w, Object.keys(g.w.places)[0]);
  g.keep(hex, left);
  const g2 = Game.load(g.save(), { systems: [map] });
  const fData = hexField(g2.w, hex);
  const { mines: extracted } = extractHexMines(fData.content?.left || fData.left || []);
  assert.ok(extracted.some((m) => m.own === 'exu' && m.act === 'pull'), 'Persisted mine must survive save/load in hex left data');
  const setup = { seed: 1, place: hex, field: { ...(fData.content || fData), left: fData.content?.left || fData.left || [] }, sides: [[{ id: 's0', ship: ownerShip }], [{ id: 's1', ship: foeShip }]] };
  const rebuilt = ready(setup).place;
  assert.ok(rebuilt.mines?.some((m) => m.own === 'exu' && m.act === 'pull'), 'Persisted mine must appear in next fight via ready()');

  // 5. Melee 3v3 balance check: 200 fights with fixed seeds, mine side <= 60% against equal countering side
  let mWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'M1', own: 'exu', fleet: 'exu', mines: 2, mineAct: 'fly' }),
      clone(R, { name: 'M2', own: 'exu', fleet: 'exu', mines: 2, mineAct: 'pull' }),
      clone(R, { name: 'M3', own: 'exu', fleet: 'exu', mines: 2, mineAct: 'tendrils' }),
      clone(R, { name: 'C1', own: 'gfd', fleet: 'gfd' }),
      clone(R, { name: 'C2', own: 'gfd', fleet: 'gfd' }),
      clone(R, { name: 'C3', own: 'gfd', fleet: 'gfd' }),
    ];
    const m = new Melee(ships, {
      seed: 2000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-9000, -1500, 0], [-9000, 0, 0], [-9000, 1500, 0], [9000, -1500, 0], [9000, 0, 0], [9000, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) mWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const mRate = mWins / 200;
  assert.ok(mRate <= 0.60, `Mines 3v3 win rate against countering equal side must be <= 60%, got ${(mRate * 100).toFixed(1)}% (${mWins}-${cWins})`);
});

test('AG-G8.3 Tethers (Law 4): anchored state removes 3 km floor, blocks dodge/jump, shield stops anchors, >8x mass full thrust breaks in 1 phase, cut_cables & burn+roll answers, 3v3 Melee <=60%', () => {
  assert.equal(TETHERS.massRatio, 8);
  assert.equal(TETHERS.breakSecs, 10);

  // 1. Live shield stops anchors
  const A1 = clone(R, { tethers: 2 }), B1 = clone(R);
  const bShield = new Battle([A1, B1], { seed: 5, d: 4000, sims: false, record: true });
  bShield.sides[1].flaks.forEach((p) => { p.ok = false; });
  bShield.turn([[{ t: 0, do: 'tether', on: 1 }], []]);
  assert.equal(bShield.sides[1].anchored, null, 'Live shield must stop anchors');
  assert.ok(bShield.log.some((e) => e.kind === 'stopped' && e.by === 'shield' && e.what === 'anchor'), 'Stopped-by-shield event must be logged for anchor');

  // 2. Without shield: anchors set state `anchored` on both ships, 3 km floor goes away, neither ship dodges or jumps
  const A2 = clone(R, { tethers: 2 }), B2 = clone(R);
  const bAnc = new Battle([A2, B2], { seed: 6, d: 3500, sims: false, record: true });
  bAnc.sides[1].on = false; bAnc.sides[1].why = 'order'; bAnc.sides[1].flaks.forEach((p) => { p.ok = false; });
  bAnc.turn([[{ t: 0, do: 'tether', on: 1 }, { t: 0, do: 'burn', way: -1 }], []]);
  assert.ok(bAnc.sides[0].anchored && bAnc.sides[1].anchored, 'Both ships must enter anchored state');
  assert.equal(bAnc.sides[0].anchored.with, 1);
  assert.equal(bAnc.sides[1].anchored.with, 0);
  // 3 km floor goes away for the anchored pair
  bAnc.turn([[{ t: 0, do: 'burn', way: -1 }], []]);
  assert.ok(bAnc.d < 3000, `3 km floor must go away for anchored pair, got d=${bAnc.d}`);
  // Neither ship dodges or jumps while anchored
  assert.ok(bAnc.stuck(bAnc.sides[0]), 'Anchored shooter cannot jump');
  assert.ok(bAnc.stuck(bAnc.sides[1]), 'Anchored target cannot jump');
  bAnc.turn([[{ t: 0, do: 'dodge' }, { t: 0, do: 'flee' }], [{ t: 0, do: 'dodge' }, { t: 0, do: 'flee' }]]);
  assert.equal(bAnc.sides[0].flee, 0, 'Anchored shooter cannot start flee');
  assert.equal(bAnc.sides[1].flee, 0, 'Anchored target cannot start flee');
  assert.ok(bAnc.log.some((e) => e.kind === 'order' && e.do === 'dodge' && e.failed), 'Dodge must fail while anchored');

  // Also check 3 km floor removal in FieldBattle (3D)
  const b3d = new FieldBattle([clone(R, { tethers: 2 }), clone(R)], { seed: 7, at: [[0, 0], [3200, 0]], sims: false, record: true });
  b3d.sides[1].on = false; b3d.sides[1].why = 'order'; b3d.sides[1].flaks.forEach((p) => { p.ok = false; });
  b3d.turn([[{ t: 0, do: 'tether', on: 1 }, { t: 0, do: 'burn', way: -1 }], []]);
  b3d.turn([[{ t: 0, do: 'burn', way: -1 }], []]);
  assert.ok(b3d.d < 3000, `FieldBattle 3 km floor must go away for anchored pair, got d=${b3d.d}`);

  // 3. >8x mass with full thrust breaks cables in one phase (10 s)
  const smallA = clone(R, { tonnes: 4000, tethers: 2 });
  const hugeB = clone(R, { tonnes: 40000 }); // 10x mass (> 8x)
  const bMass = new Battle([smallA, hugeB], { seed: 8, d: 3200, sims: false, record: true });
  bMass.sides[1].on = false; bMass.sides[1].why = 'order'; bMass.sides[1].flaks.forEach((p) => { p.ok = false; });
  bMass.turn([[{ t: 0, do: 'tether', on: 1 }], []]);
  assert.ok(bMass.sides[1].anchored, 'Huge ship anchored before thrusting');
  bMass.turn([[], [{ t: 0, do: 'burn', way: 1 }]]);
  assert.equal(bMass.sides[1].anchored, null, 'Ship > 8x mass with full thrust must break cables in one phase (10 s)');
  assert.equal(bMass.sides[0].anchored, null, 'Both ships must be unanchored when cables break');

  // 4. Answers: cut_cables AND burn + roll both break anchors
  const bCut = new Battle([clone(R, { tethers: 2 }), clone(R)], { seed: 9, d: 3200, sims: false, record: true });
  bCut.sides[1].on = false; bCut.sides[1].why = 'order'; bCut.sides[1].flaks.forEach((p) => { p.ok = false; });
  bCut.turn([[{ t: 0, do: 'tether', on: 1 }], []]);
  assert.ok(bCut.sides[1].anchored);
  bCut.turn([[], [{ t: 0, do: 'cut_cables' }]]);
  assert.equal(bCut.sides[1].anchored, null, 'cut_cables must cut anchor cables');

  const bRoll = new Battle([clone(R, { tethers: 2 }), clone(R)], { seed: 10, d: 3200, sims: false, record: true });
  bRoll.sides[1].on = false; bRoll.sides[1].why = 'order'; bRoll.sides[1].flaks.forEach((p) => { p.ok = false; });
  bRoll.turn([[{ t: 0, do: 'tether', on: 1 }], []]);
  assert.ok(bRoll.sides[1].anchored);
  bRoll.turn([[], [{ t: 0, do: 'burn', way: 1 }, { t: 0, do: 'roll', dur: 10 }]]);
  assert.equal(bRoll.sides[1].anchored, null, 'Burn and roll must break anchor cables');

  // 5. Melee 3v3 balance check: 200 fights with fixed seeds, tether side <= 60% against equal countering side
  let tWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'T1', tethers: 2 }), clone(R, { name: 'T2', tethers: 2 }), clone(R, { name: 'T3', tethers: 2 }),
      clone(R, { name: 'C1' }), clone(R, { name: 'C2' }), clone(R, { name: 'C3' }),
    ];
    const m = new Melee(ships, {
      seed: 3000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-8000, -1500, 0], [-8000, 0, 0], [-8000, 1500, 0], [8000, -1500, 0], [8000, 0, 0], [8000, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) tWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const tRate = tWins / 200;
  assert.ok(tRate <= 0.60, `Tethers 3v3 win rate against countering equal side must be <= 60%, got ${(tRate * 100).toFixed(1)}% (${tWins}-${cWins})`);
});

test('AG-G8.4 Jamming (Law 6, noise only): passes shield, jams foe spread/missiles, blinds sender sensors & missiles, shows sender place, burn-through counter, 3v3 Melee <=60%', () => {
  assert.ok(JAMMING.burnThrough > 0 && JAMMING.range > JAMMING.burnThrough);

  // 1. Passes live shield, jams foe spread & lowers foe sensor q; blinds sender sensors & reveals sender (bright)
  const bPlain = new Battle([clone(R, { jammer: 2 }), clone(R)], { seed: 12, d: 18000, sims: false, record: true });
  const bJam = new Battle([clone(R, { jammer: 2 }), clone(R)], { seed: 12, d: 18000, sims: false, record: true });
  const gun1 = bPlain.sides[1].guns.find((p) => p.arm === 'rail');
  const spPlain = bPlain.spread(bPlain.sides[1], gun1);
  const q0Before = look(bJam, 0).q, q1Before = look(bJam, 1).q;

  bJam.turn([[{ t: 0, do: 'jam' }], []]); // runs 10s, jam lasts 10s; check at t=5 by stepping or 2nd jam
  // Start a fresh jam on turn 2 and inspect mid-jam via direct obey or short check
  const bMid = new Battle([clone(R, { jammer: 2 }), clone(R)], { seed: 12, d: 18000, sims: false, record: true });
  assert.equal(bMid.sides[1].on, true, 'Target shield is live');
  bMid.obey(bMid.sides[0], { t: 0, do: 'jam' });
  const gunMid1 = bMid.sides[1].guns.find((p) => p.arm === 'rail');
  const spJammed = bMid.spread(bMid.sides[1], gunMid1);
  assert.ok(spJammed > spPlain * 1.5, `Jamming must widen enemy spread even through live shield (${spJammed} vs ${spPlain})`);
  assert.ok(look(bMid, 0).q < q0Before * 0.5, 'Jamming must blind sender sensors');
  assert.ok(look(bMid, 1).q < q1Before, 'Jamming must degrade enemy sensors outside burn-through');
  assert.ok(bMid.sides[0].bright > bMid.t, 'Jamming must show the place of the sender (bright)');

  // 2. Blinds sender's own missile guidance AND disrupts enemy missiles outside burn-through
  const bMis = new Battle([clone(R, { jammer: 2 }), clone(R)], { seed: 13, d: 18000, sims: false, record: true });
  for (const S of bMis.sides) { S.flaks.forEach((p) => { p.ok = false; }); for (const p of S.P) if (p.kind === 'missiles') p.stock = 24; }
  bMis.turn([
    [{ t: 0, do: 'jam' }, { t: 0.2, do: 'missiles', n: 20, at: [0] }],
    [{ t: 0.2, do: 'missiles', n: 20, at: [0] }],
  ]);
  bMis.turn([[{ t: 0, do: 'jam' }], []]);
  const selfLost = bMis.log.filter((e) => e.kind === 'miss' && e.by === 'jam_self');
  const foeLost = bMis.log.filter((e) => e.kind === 'miss' && e.by === 'jam');
  assert.ok(selfLost.length > 0, 'Sender own missiles must suffer guidance blindness while jamming');
  assert.ok(foeLost.length > 0, 'Enemy missiles must suffer jamming outside burn-through');

  // 3. Shows place of hidden sender in FieldBattle behind a rock
  const rock = { id: 0, name: 'Boulder', balls: [[6000, 0, 0, 1200]] };
  const bHide = new FieldBattle([clone(R, { jammer: 2 }), clone(R)], { seed: 14, at: [[0, 0], [12000, 0]], rocks: [rock], sims: false, record: true });
  assert.equal(sight(bHide, 1).place, null, 'Hidden ship starts without a known place');
  bHide.obey(bHide.sides[0], { t: 0, do: 'jam' });
  const sAfter = sight(bHide, 1);
  assert.ok(Array.isArray(sAfter.place), 'Jamming must reveal sender place even behind cover');

  // 4. Burn-through counter: inside burnThrough range, enemy spread is not jammed
  const bClose = new Battle([clone(R, { jammer: 2 }), clone(R)], { seed: 15, d: JAMMING.burnThrough - 1000, sims: false, record: true });
  const gunClose = bClose.sides[1].guns.find((p) => p.arm === 'rail');
  const spCloseBefore = bClose.spread(bClose.sides[1], gunClose);
  bClose.obey(bClose.sides[0], { t: 0, do: 'jam' });
  const spCloseAfter = bClose.spread(bClose.sides[1], gunClose);
  assert.ok(Math.abs(spCloseAfter - spCloseBefore) < 1e-6, `Burn-through inside ${JAMMING.burnThrough} m must defeat jamming (${spCloseAfter} vs ${spCloseBefore})`);

  // 5. Melee 3v3 balance check: 200 fights with fixed seeds, jamming side <= 60% against equal countering side
  let jWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'J1', jammer: 3 }), clone(R, { name: 'J2', jammer: 3 }), clone(R, { name: 'J3', jammer: 3 }),
      clone(R, { name: 'C1' }), clone(R, { name: 'C2' }), clone(R, { name: 'C3' }),
    ];
    const m = new Melee(ships, {
      seed: 4000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-10000, -1500, 0], [-10000, 0, 0], [-10000, 1500, 0], [10000, -1500, 0], [10000, 0, 0], [10000, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) jWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const jRate = jWins / 200;
  assert.ok(jRate <= 0.60, `Jamming 3v3 win rate against countering equal side must be <= 60%, got ${(jRate * 100).toFixed(1)}% (${jWins}-${cWins})`);
});

test('AG-G8.5 Fighters (from carrier): light craft record, 9g F/m law, Union pilot rule, flak & shield counter, 3v3 Melee <=60%', () => {
  // 1. Physics law check: F / m ~ 9 g (40 t, 3.5 MN -> 87.5 m/s^2) and 4,000 m/s propellant
  const accel = FIGHTERS.driveThrust / (FIGHTERS.tonnes * 1000);
  assert.ok(Math.abs(accel - 87.5) < 1, `Fighter acceleration must follow F/m ~ 87.5 m/s^2, got ${accel}`);
  assert.equal(FIGHTERS.dv, 4000);

  // 2. Pilot rule from STAFF: Union (exu) requires a live person; AI fleet (gfd) flies with 0 pilots
  assert.equal(fighterPilotNeeded('exu'), true, 'Union fighters must require a live pilot');
  assert.equal(fighterPilotNeeded('gfd'), false, 'Federation AI fleet may fly fighters with 0 pilots');
  const deadUnion = clone(R, { fleet: 'exu', fighters: 8 });
  const bNoPilot = new Battle([deadUnion, clone(R)], { seed: 21, d: 20000, sims: false, record: true });
  for (const m of bNoPilot.sides[0].crew) m.state = 'dead';
  bNoPilot.obey(bNoPilot.sides[0], { t: 0, do: 'fighters', on: 1 });
  assert.equal(bNoPilot.fighters.length, 0, 'Union carrier with no live crew must launch 0 fighters');

  const deadFed = clone(R, { fleet: 'gfd', fighters: 8 });
  const bDrone = new Battle([deadFed, clone(R)], { seed: 21, d: 20000, sims: false, record: true });
  for (const m of bDrone.sides[0].crew) m.state = 'dead';
  bDrone.obey(bDrone.sides[0], { t: 0, do: 'fighters', on: 1 });
  assert.equal(bDrone.fighters.length, 1, 'Federation AI carrier may launch drone fighters with 0 live crew');

  // 3. Sortie lifecycle: out -> fight -> return -> carrier bay (light craft record, not a 3rd ship)
  const bSortie = new Battle([clone(R, { fleet: 'exu', fighters: 8 }), clone(R)], { seed: 22, d: 25000, sims: false, record: true });
  assert.equal(bSortie.sides.length, 2, 'Fighters must stay a light craft record, not a 3rd ship');
  bSortie.sides[1].flaks.forEach((p) => { p.ok = false; });
  bSortie.sides[1].on = false; bSortie.sides[1].why = 'order';
  bSortie.turn([[{ t: 0, do: 'fighters', on: 1 }], []]);
  assert.equal(bSortie.fighters.length, 1, 'Fighter wing created');
  const wing = bSortie.fighters[0];
  assert.ok(['out', 'fight', 'return'].includes(wing.state), `Wing state must be active, got ${wing.state}`);
  assert.equal(wing.pilots.length, wing.n, 'Union wing must assign 1 live pilot per craft');
  for (let i = 0; i < 12 && !bSortie.over; i++) bSortie.turn([[], []]);
  const hits = bSortie.log.filter((e) => e.kind === 'fighter_hit');
  assert.ok(hits.length > 0, 'Unopposed fighters against shield-off target must score hits');
  assert.ok(bSortie.sides[0].fighters > 0, 'Surviving fighters must return to carrier bay');

  // 4. Flak barrage counter kills fighters
  const bFlak = new Battle([clone(R, { fleet: 'gfd', fighters: 8 }), clone(R)], { seed: 23, d: 12000, sims: false, record: true });
  bFlak.turn([[{ t: 0, do: 'fighters', on: 1 }], []]);
  bFlak.turn([[], [{ t: 1, do: 'barrage' }]]);
  for (let i = 0; i < 3 && !bFlak.over; i++) bFlak.turn([[], []]);
  const shotDown = bFlak.log.filter((e) => e.kind === 'flak' && e.what === 'fighter');
  assert.ok(shotDown.length > 0, 'Flak barrage must shoot down attacking fighters');

  // 5. Melee 3v3 balance check: 200 fights with fixed seeds, carrier side <= 60% against equal countering side
  let fWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'F1', fleet: 'gfd', fighters: 8 }), clone(R, { name: 'F2', fleet: 'gfd', fighters: 8 }), clone(R, { name: 'F3', fleet: 'gfd', fighters: 8 }),
      clone(R, { name: 'C1', fleet: 'gfd' }), clone(R, { name: 'C2', fleet: 'gfd' }), clone(R, { name: 'C3', fleet: 'gfd' }),
    ];
    const m = new Melee(ships, {
      seed: 5000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-12000, -1500, 0], [-12000, 0, 0], [-12000, 1500, 0], [12000, -1500, 0], [12000, 0, 0], [12000, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) fWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const fRate = fWins / 200;
  assert.ok(fRate <= 0.60, `Fighters 3v3 win rate against countering equal side must be <= 60%, got ${(fRate * 100).toFixed(1)}% (${fWins}-${cWins})`);
});

test('AG-G8.6 Plasma: 1/d^2 flux at 2/5/10 km, strips bare parts at short range, distance & sand counters, 3v3 Melee <=60%', () => {
  // 1. Exact 1/d^2 expansion law at 2 km, 5 km, and 10 km
  const f2 = plasmaFlux(2000, false), f5 = plasmaFlux(5000, false), f10 = plasmaFlux(10000, false);
  assert.ok(Math.abs(f2 / f5 - 6.25) < 1e-6, `Flux must fall as 1/d^2 between 2 and 5 km (${f2} vs ${f5})`);
  assert.ok(Math.abs(f2 / f10 - 25) < 1e-6, `Flux must fall as 1/d^2 between 2 and 10 km (${f2} vs ${f10})`);
  assert.ok(f2 > PLASMA.minFlux * 4, `Plasma must be strong at 2 km (${f2} J/m^2)`);
  assert.ok(f10 < PLASMA.minFlux, `Plasma must be useless at 10 km (${f10} < ${PLASMA.minFlux})`);

  // 2. Strips bare parts (radiator/sensor) at 3 km when shield is off; useless at 10 km; sand cuts damage sharply
  const runPlasma = (dist, sand = false) => {
    const b = new Battle([clone(R, { plasma: 4 }), clone(R)], { seed: 31, d: dist, sims: false, record: true });
    b.sides[1].on = false; b.sides[1].why = 'order';
    b.turn([[{ t: 0.5, do: 'plasma', on: 1 }], sand ? [{ t: 0, do: 'sand' }] : []]);
    const bare = b.sides[1].P.filter((p) => p.kind === 'radiator' || p.kind === 'sensor' || p.kind === 'relay');
    const hurt = bare.reduce((n, p) => n + (p.ok ? p.hurt : 1), 0);
    return { hurt, b };
  };
  const near = runPlasma(3200, false);
  const sandy = runPlasma(3200, true);
  const far = runPlasma(10000, false);
  assert.ok(near.hurt > 0.3, `Plasma at 3.2 km must strip bare parts, got hurt=${near.hurt}`);
  assert.ok(sandy.hurt < near.hurt * 0.3, `Sand cloud must cut plasma damage sharply (${sandy.hurt} vs ${near.hurt})`);
  assert.equal(far.hurt, 0, `Plasma at 10 km must do zero damage, got ${far.hurt}`);

  // 3. Melee 3v3 balance check: 200 fights starting inside plasma range (4.5 km), plasma side <= 60% against equal countering side
  let pWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'P1', plasma: 4 }), clone(R, { name: 'P2', plasma: 4 }), clone(R, { name: 'P3', plasma: 4 }),
      clone(R, { name: 'C1' }), clone(R, { name: 'C2' }), clone(R, { name: 'C3' }),
    ];
    const m = new Melee(ships, {
      seed: 6000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-2200, -1500, 0], [-2200, 0, 0], [-2200, 1500, 0], [2200, -1500, 0], [2200, 0, 0], [2200, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) pWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const pRate = pWins / 200;
  assert.ok(pRate <= 0.60, `Plasma 3v3 win rate against countering equal side must be <= 60%, got ${(pRate * 100).toFixed(1)}% (${pWins}-${cWins})`);
});

test('AG-G8.7 Thrown rocks: 5e11 J momentum law, thrower recoil, drive steps aside vs drive-less hit, railgun breaks rock, 3v3 Melee <=60%', () => {
  // 1. Exact momentum & KE law: 1,000 t at 1 km/s = 5e11 J; recoil = (m_rock * v) / m_ship
  assert.equal(ROCKS.mass, 1000);
  assert.equal(ROCKS.speed, 1000);
  assert.equal(rockEnergy(), 5e11, '1,000 t at 1 km/s must equal 5e11 J');
  const expRecoil = (1000 * 1000 * 1000) / (R.tonnes * 1000);
  assert.ok(Math.abs(rockRecoil(R.tonnes) - expRecoil) < 1e-6, 'Thrower recoil must conserve momentum');

  // 2. Thrower takes momentum push back
  const bRec = new Battle([clone(R, { rocks: 2 }), clone(R)], { seed: 41, d: 8000, drift: 0, sims: false, record: true });
  bRec.obey(bRec.sides[0], { t: 0, do: 'rock', on: 1 });
  assert.ok(bRec.drift >= expRecoil - 1e-6, `Thrower must take recoil push back (${bRec.drift} vs ${expRecoil})`);

  // 3. Ship WITH working drive steps aside and is NOT hit; ship WITHOUT drive IS hit hard
  const bDrive = new Battle([clone(R, { rocks: 2 }), clone(R)], { seed: 42, d: 6000, drift: 0, sims: false, record: true });
  bDrive.sides[1].on = false; bDrive.sides[1].why = 'order';
  const dvBefore = bDrive.sides[1].dv;
  bDrive.turn([[{ t: 0, do: 'rock', on: 1 }], []]);
  assert.ok(bDrive.log.some((e) => e.kind === 'miss' && e.what === 'rock' && e.by === 'move'), 'Ship with working drive must step aside');
  assert.ok(!bDrive.log.some((e) => e.kind === 'rock_hit'), 'Ship with working drive must not be hit by thrown rock');
  assert.ok(bDrive.sides[1].dv < dvBefore, 'Stepping aside must spend propellant');

  const bDeadDrive = new Battle([clone(R, { rocks: 2 }), clone(R)], { seed: 42, d: 6000, drift: 0, sims: false, record: true });
  bDeadDrive.sides[1].on = false; bDeadDrive.sides[1].why = 'order';
  for (const p of bDeadDrive.sides[1].drives) p.ok = false;
  bDeadDrive.turn([[{ t: 0, do: 'rock', on: 1 }], []]);
  assert.ok(bDeadDrive.log.some((e) => e.kind === 'rock_hit'), 'Ship without working drive must be hit by thrown rock');
  assert.ok(bDeadDrive.sides[1].P.some((p) => p.kind !== 'none' && (!p.ok || p.hurt > 0.2)), 'Thrown rock hit must deal heavy damage');

  // 4. Counter: railguns break incoming rock even when target has no drive
  const bBreak = new Battle([clone(R, { rocks: 2 }), clone(R)], { seed: 43, d: 8000, drift: 0, sims: false, record: true });
  bBreak.sides[1].on = false; bBreak.sides[1].why = 'order';
  for (const p of bBreak.sides[1].drives) p.ok = false;
  bBreak.turn([[{ t: 0, do: 'rock', on: 1 }], [{ t: 1, do: 'break_rock' }]]);
  assert.ok(bBreak.log.some((e) => e.kind === 'stopped' && e.by === 'rail' && e.what === 'rock'), 'Railguns must shatter incoming rock');
  assert.ok(!bBreak.log.some((e) => e.kind === 'rock_hit'), 'Shattered rock must not hit ship');

  // 5. Melee 3v3 balance check: 200 fights with fixed seeds, rock-throwing side <= 60% against equal countering side
  let rWins = 0, cWins = 0;
  for (let i = 0; i < 200; i++) {
    const ships = [
      clone(R, { name: 'R1', rocks: 3 }), clone(R, { name: 'R2', rocks: 3 }), clone(R, { name: 'R3', rocks: 3 }),
      clone(R, { name: 'C1' }), clone(R, { name: 'C2' }), clone(R, { name: 'C3' }),
    ];
    const m = new Melee(ships, {
      seed: 7000 + i, teams: [0, 0, 0, 1, 1, 1], sims: false, record: false,
      at: [[-5500, -1500, 0], [-5500, 0, 0], [-5500, 1500, 0], [5500, -1500, 0], [5500, 0, 0], [5500, 1500, 0]],
    });
    while (!m.over && m.turns < 25) {
      const orders = m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders));
      m.turn(orders);
    }
    if (m.over?.winner === 0) rWins++;
    else if (m.over?.winner === 1) cWins++;
  }
  const rRate = rWins / 200;
  assert.ok(rRate <= 0.60, `Thrown rocks 3v3 win rate against countering equal side must be <= 60%, got ${(rRate * 100).toFixed(1)}% (${rWins}-${cWins})`);
});

test('AG-G8.8 Review regressions: gravity spares allies, advanced/xeno/hold nevenite, anchor holds max distance, Melee unarrived guards', () => {
  // 1. Gravity well spawns at target F.at, not shooter S.at (allies 1.5 km from shooter take minimal/zero tear vs target)
  const mGrav = new Melee([clone(R, { gravity: 2 }), clone(R), clone(R)], {
    seed: 51, teams: [0, 0, 1], sims: false, record: true,
    at: [[-10000, 0, 0], [-10000, 1500, 0], [10000, 0, 0]],
  });
  mGrav.turn([[{ t: 0, do: 'gravity', on: 2 }], [], []]);
  const allyFolder = mGrav.sides[1].P.find((p) => p.kind === 'folder');
  const foeFolder = mGrav.sides[2].P.find((p) => p.kind === 'folder');
  assert.ok(allyFolder.ok && allyFolder.hurt < foeFolder.hurt * 0.2, `Gravity well must target foe, not shred nearby ally (ally=${allyFolder.hurt}, foe=${foeFolder.hurt})`);

  // 2. nevenOf detects real advanced parts (PARTS.laser3) & Xenoform parts (PARTS.scales), holdNevenOf reads ship.hold.nevenite
  assert.ok(nevenOf({ kind: 'gun', part: 'laser3', ok: true, T: PARTS.laser3 }) > 0, 'PARTS.laser3 (advanced) must carry nevenite');
  assert.ok(nevenOf({ kind: 'hull', part: 'scales', ok: true, T: PARTS.scales }) > 0, 'PARTS.scales (Xenoform) must carry nevenite');
  assert.ok(holdNevenOf({ hold: { nevenite: 500 } }) > 0, 'holdNevenOf must read ship.hold.nevenite');

  // 3. Tether anchors actually hold two equal-mass ships together when one burns away
  const bHold = new Battle([clone(R, { tethers: 2 }), clone(R)], { seed: 52, d: 5000, drift: 0, sims: false, record: true });
  bHold.sides[1].on = false; bHold.sides[1].why = 'order'; bHold.sides[1].flaks.forEach((p) => { p.ok = false; });
  bHold.turn([[{ t: 0, do: 'tether', on: 1 }], []]);
  assert.ok(bHold.sides[1].anchored, 'Target must be anchored');
  const capLen = bHold.sides[1].anchored.len;
  for (let i = 0; i < 4; i++) bHold.turn([[], [{ t: 0, do: 'burn', way: 1 }]]);
  assert.ok(bHold.d <= capLen + 1, `Anchored ships must be held together (d=${bHold.d} <= len=${capLen})`);

  // 4. Melee rejects fighters/plasma/rock against unarrived target without spending ammo/heat/recoil
  const mUn = new Melee([clone(R, { fleet: 'gfd', fighters: 4, plasma: 2, rocks: 2 }), clone(R), clone(R)], {
    seed: 53, teams: [0, 1, 1], sims: false, record: true,
    at: [[0, 0, 0], [10000, 0, 0], [10000, 1000, 0]],
    come: [null, null, { turn: 5 }],
  });
  mUn.turn([[{ t: 0, do: 'fighters', on: 2 }, { t: 0, do: 'plasma', on: 2 }, { t: 0, do: 'rock', on: 2 }], [], []]);
  assert.equal(mUn.fighters.length, 0, 'Must not launch fighters at unarrived ship');
  assert.equal(mUn.sides[0].fighters, 4, 'Fighters count must stay unspent');
  assert.equal(mUn.sides[0].plasma, 2, 'Plasma ammo must stay unspent');
  assert.equal(mUn.sides[0].rocks, 2, 'Rocks ammo must stay unspent');
});


