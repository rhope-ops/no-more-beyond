// M2.5 S5 "World events" live test: builds the engine as the game does (new NMBEngine(seed, { m25: true })),
// advances the world with engine.step (the game loop) and checks that each event happens: R69 Orbital Bolides
// and the Precursor Spire, R71 Truce Frontier and Apex pivot, R90 Rift quakes and Storm steering, R89 Abyssal
// vents, R78 Rogue Visitor, the save round-trip and the flag-off contract. Setup only sets the window, places
// probes / bivouacs / storms and grants state; the S5 effects come from the step.
// Run: node tests/m25_s5_world_events.test.mjs
import assert from 'node:assert/strict';
import { NMBEngine, worldToFlowCell } from '../src/sim.js';
import { GAME } from '../src/catalog.js';

// Flag-off signature of flagOffRun() below, refreshed after M1 R6/R8 plasticity & 3-lane traffic updates + Phase 5 equal-parity 0.30 off-caste deployedAggro weighting (deterministic & zero M2.5 state).
const FLAG_OFF_SIG = 'accumulation|4|2|650|3.135998229|23080.426924047|29267.046831430|283.997699435|11.544000000|180.000000000|918|845876.670729|2419212|1617.896730|0.674386036|0.045619656|100.000000|false';

let passed = 0;
function test(name, fn) { const t0 = performance.now(); fn(); console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(0)}ms)`); passed++; }

function makeWorld(seed, extra = {}) {
  const e = new NMBEngine(seed, { m25: true, ...extra });
  e.step(0.05);
  e.phase = 'accumulation';
  e.directiveLocked = true; e.directivePrompt = false;
  return e;
}
function clearPrompts(e) {
  if (e.miraclePrompt) e.resolveMiracleChoice('self');
  if (e.collapsePrompt) e.collapsePrompt = null;
  e.coreHp = Math.max(e.coreHp, 50);
}
function hold(e) { e.phaseTime = 0; clearPrompts(e); }
// One window end through the loop (_enterIntrospection), then the next window opens (as the exit would).
function endWindow(e) {
  clearPrompts(e);
  e.phaseTime = e.getWindowDuration();
  e.step(0.1);
  assert.ok(e.phase === 'introspection' || (e.m4?.enabled && e.phase === 'orientation'), 'window ended in the loop');
  if (e.phase === 'orientation') {
    e.phase = 'accumulation'; e.phaseTime = 0;
  } else {
    e.phase = 'accumulation'; e.phaseTime = 0; e.windowNum++;
  }
  e.directiveLocked = true; e.directivePrompt = false;
}
function stepTo1Hz(e) { do { hold(e); e.step(0.1); } while ((e.m25.tick % GAME.m25Config.worldEveryTicks) !== 0); }
function cellXY(c) { return { x: (((c % 64) + 0.5) / 64) * 2 - 1, y: ((((c / 64) | 0) + 0.5) / 48) * 1.7 - 0.85 }; }
function reveal(e, x, y) {
  const gx = Math.max(0, Math.min(e.fogW - 1, ((x + 1.0) * 0.5 * e.fogW) | 0));
  const gy = Math.max(0, Math.min(e.fogH - 1, ((y + 0.85) / 1.70 * e.fogH) | 0));
  e.fog[gy * e.fogW + gx] = 1;
}
function geoAt(e, c) { return e._geoGrid[Math.min(191, ((c / 64) | 0) * 4 + 2) * 256 + Math.min(255, (c % 64) * 4 + 2)]; }
function rockSum(e) { let s = 0; for (const v of e.m25.rockMassMu) s += v; return s; }
function d2w(ax, ay, bx, by) { let dx = ax - bx; if (dx > 1) dx -= 2; else if (dx < -1) dx += 2; return dx * dx + (ay - by) ** 2; }
function hasEvent(e, re) { return e.events.some(ev => re.test(ev.msg)); }

// ---------- R69 Orbital Bolides ----------
test('S5-01 R69 bolide: seeded schedule W4-W8, 30 s telegraph, impact debits rockMassMu into a harvestable seam (0 minted)', () => {
  const e = makeWorld(20261209);
  stepTo1Hz(e);
  const w = e.m25.world;
  assert.equal(w.planned, 1);
  assert.ok(w.bolTotal >= 1 && w.bolTotal <= 2, 'bolides per run: ' + w.bolTotal);
  for (let i = 0; i < w.bolTotal; i++) assert.ok(w.bolWin[i] >= 4 && w.bolWin[i] <= 8, 'window W4-W8');
  // Before its window nothing happens
  for (let t = 0; t < 30; t++) { hold(e); e.step(0.1); }
  assert.equal(w.bolPhase, 0);
  e.windowNum = w.bolWin[0];
  e.phaseTime = w.bolAtSec[0] - 30 - 0.05;
  let teleTick = -1;
  for (let t = 0; t < 40 && w.bolPhase === 0; t++) { clearPrompts(e); e.step(0.1); if (w.bolPhase === 1) teleTick = e.m25.tick; }
  assert.equal(w.bolPhase, 1, 'telegraph started');
  assert.equal(w.bolEtaTick - teleTick, 300, 'telegraph 30 s ahead');
  assert.ok(w.bolCell >= 0 && Number.isFinite(w.bolX) && Number.isFinite(w.bolY));
  assert.ok(hasEvent(e, /BOLIDE INBOUND/));
  const cell = w.bolCell;
  const h0 = geoAt(e, cell);
  while (e.m25.tick < w.bolEtaTick - 1) { hold(e); e.step(0.1); }
  assert.equal(w.bolPhase, 1, 'still telegraphing one tick before the eta');
  const rock0 = rockSum(e);
  const n0 = e.nodes.length;
  let orbDebit = 0;
  const impact = e._m25BolideImpact;
  e._m25BolideImpact = function () { // observe the call without changing it
    const a0 = this.orbitalNodes.slice(0, 8).reduce((s, o) => s + o.amount, 0);
    const r = impact.call(this);
    orbDebit = a0 - this.orbitalNodes.slice(0, 8).reduce((s, o) => s + o.amount, 0);
    return r;
  };
  hold(e); e.step(0.1);
  const impactTick = w.bolPhase === 0 ? e.m25.tick : -1;
  assert.equal(w.bolPhase, 0, 'impact resolved');
  assert.equal(impactTick, teleTick + 300, 'impact on the eta tick');
  assert.equal(e.m25.coop.bolideCount, 1);
  assert.equal(e.m25.coop.lastBolideCell, cell, 'impact at the telegraphed cell');
  const debit = rock0 - rockSum(e);
  assert.ok(debit > 0, 'rockMassMu debited');
  const seams = e.nodes.slice(n0).filter(n => n.bolideSeam);
  assert.ok(seams.length >= 1);
  const seamMu = Math.round(seams.reduce((s, n) => s + n.amount, 0) * 1000);
  assert.equal(seamMu, debit, 'seam holds exactly the debited mass');
  assert.equal(w.rockInMu, debit, 'rockIn term of the mass identity');
  for (const s of seams) assert.ok(s.tier === 3 || s.tier === 4, 'Exotic/Nevenite seam');
  assert.ok(Math.abs(orbDebit * 1000 - debit) < 1e-3, 'the rock itself loses the same mass: ' + orbDebit * 1000 + ' vs ' + debit);
  const h1 = geoAt(e, cell);
  assert.ok(h0 - h1 > 0 && h0 - h1 <= 0.12 + 1e-6, 'crater depression <= 0.12: ' + (h0 - h1));
  assert.ok(h1 >= -0.015 - 1e-6, 'crater floor above the sea clamp');
  // The seam is an ordinary vein in the node grid
  const sid = seams[0].id;
  let found = false;
  for (let c = 0; c < e._nodeGridHead.length && !found; c++) for (let j = e._nodeGridHead[c]; j !== -1; j = e._nodeGridNext[j]) if (j === sid) found = true;
  assert.ok(found, 'seam registered in the vein grid');
});

test('S5-02 R69/E65 bolide: a Core under the target moves the impact to the next valid site; BOMB triples the count', () => {
  const e = makeWorld(20261209);
  stepTo1Hz(e);
  const w = e.m25.world;
  e.windowNum = w.bolWin[0];
  e.phaseTime = w.bolAtSec[0] - 30;
  for (let t = 0; t < 40 && w.bolPhase === 0; t++) { clearPrompts(e); e.step(0.1); }
  assert.equal(w.bolPhase, 1);
  const cell0 = w.bolCell;
  e.bivouacs.push({ x: w.bolX, y: w.bolY, hp: 100, kind: 'relay' }); // a bivouac lands on the target
  for (let t = 0; t < 340 && w.bolPhase === 1; t++) { hold(e); e.step(0.1); }
  assert.equal(w.bolPhase, 0);
  const hit = e.m25.coop.lastBolideCell;
  assert.notEqual(hit, cell0, 'retargeted');
  const p = cellXY(hit);
  for (const b of e.bivouacs) assert.ok(d2w(p.x, p.y, b.x, b.y) >= 0.14 * 0.14, 'no impact within 0.14 of a Core');
  for (const r of e.rivals) if (r.alive) assert.ok(d2w(p.x, p.y, r.x, r.y) >= 0.14 * 0.14, 'no impact within 0.14 of a rival Core');
  assert.ok(geoAt(e, hit) >= -0.015 - 1e-6, 'land crater');
  // Heavy Bombardment
  const B = makeWorld(20261209);
  B.m25.mutators = ['BOMB'];
  stepTo1Hz(B);
  assert.equal(B.m25.world.bolTotal, w.bolTotal * 3, 'BOMB: 3x bolides');
});

// ---------- R69 Precursor Spire ----------
test('S5-03 R69 Spire: hidden at a land cell; a linked relay decodes it in 2-3 windows and records the Relic', () => {
  const e = makeWorld(777);
  const w = e.m25.world;
  const co = e.m25.coop;
  assert.equal(worldToFlowCell(w.spireX, w.spireY), co.spireCell);
  assert.ok(e._isDryLandPos(w.spireX, w.spireY, 0.02, 0.44), 'land cell');
  stepTo1Hz(e);
  assert.equal(co.spireProgress, 0);
  e.bivouacs.push({ x: w.spireX + 0.04, y: w.spireY, hp: 100, kind: 'relay' });
  // Hidden in fog: no decode until explored
  for (let t = 0; t < 50; t++) { e.fog.fill(0); clearPrompts(e); e.step(0.1); }
  assert.equal(co.spireProgress, 0, 'fogged Spire does not decode');
  reveal(e, w.spireX, w.spireY);
  let windows = 0;
  for (; windows < 4 && !co.spireRelicGranted; windows++) {
    const dur = e.getWindowDuration();
    for (let t = 0; t < dur * 10 - 2 && !co.spireRelicGranted; t++) { clearPrompts(e); e.step(0.1); }
    if (!co.spireRelicGranted) endWindow(e);
  }
  assert.ok(co.spireRelicGranted, 'decoded');
  assert.ok(windows >= 2 && windows <= 3, 'decode took 2-3 windows: ' + windows);
  assert.equal(co.spireDecodedBy, 0);
  assert.equal(w.relicFac, 0);
  assert.ok(w.relicSeed > 0, 'seed-unique Relic record');
  assert.ok(hasEvent(e, /SPIRE DECODED/));
});

test('S5-04 R69/E66 Spire: a choir advances it, a contest holds it, abandonment decays <= 10% per window', () => {
  const e = makeWorld(777);
  const w = e.m25.world;
  const co = e.m25.coop;
  reveal(e, w.spireX, w.spireY);
  const rv = e.rivals.find(r => r.alive && r.id < 16);
  const mine = [], theirs = [];
  for (let i = 0; i < 8; i++) mine.push(e.spawnProbe(w.spireX, w.spireY, 0, 1, 0));
  const pin = (list, dx) => { for (const p of list) if (p >= 0 && e.alive[p]) { e.px[p] = w.spireX + dx; e.py[p] = w.spireY; e.vx && (e.vx[p] = 0); e.vy && (e.vy[p] = 0); } };
  for (let t = 0; t < 300; t++) { pin(mine, -0.045); hold(e); e.step(0.1); }
  const p1 = co.spireProgress;
  assert.ok(p1 > 0, 'choir advances decode: ' + p1);
  for (let i = 0; i < 8; i++) theirs.push(e.spawnProbe(w.spireX + 0.045, w.spireY, 0, 1, rv.id));
  for (let t = 0; t < 200; t++) { pin(mine, -0.045); pin(theirs, 0.045); hold(e); e.step(0.1); }
  assert.equal(w.spireContested, 1, 'contested');
  assert.equal(co.spireProgress, p1, 'contested: progress holds');
  for (const p of mine.concat(theirs)) if (p >= 0 && e.alive[p]) e.killProbe(p);
  for (let t = 0; t < 20; t++) { hold(e); e.step(0.1); }
  endWindow(e); // the window was held: no decay yet
  assert.equal(co.spireProgress, p1);
  endWindow(e); // abandoned for a whole window
  assert.equal(co.spireProgress, p1 - Math.floor(p1 * 0.10), 'abandoned: decays 10%, not to zero');
  assert.equal(co.spireRelicGranted, false);
});

// ---------- R71 Truce Frontier ----------
function peacefulRival(e) {
  const rA = e.rivals.find(r => r.alive && r.id < 16);
  rA.species = GAME.species.find(s => s.id === 'melipona'); // setup: a peaceful lineage
  rA.personality = 'ascetic';
  return rA;
}
test('S5-05 R71/E67 truce: forms after a peaceful window, breaks on a raid with a 2-window lock, only for peaceful lineages', () => {
  const e = makeWorld(4242);
  const co = e.m25.coop;
  const rA = peacefulRival(e);
  const other = e.rivals.find(r => r.alive && r.id < 16 && r !== rA && !['melipona', 'mycelia'].includes((r.species || {}).id));
  for (let t = 0; t < 30; t++) { hold(e); e.step(0.1); }
  endWindow(e);
  assert.equal(co.truceActive[rA.id], 1, 'truce after one peaceful window');
  assert.ok(hasEvent(e, /TRUCE FRONTIER/));
  if (other) assert.equal(co.truceActive[other.id], 0, 'no truce for a non-peaceful lineage');
  // A raid: the rival picks the player relay next to its Core on its raid timer
  e.windowNum = Math.max(e.windowNum, 2);
  rA.personality = 'hegemon';
  const relay = { x: rA.x + 0.02, y: rA.y, hp: 100, kind: 'relay' };
  e.bivouacs.push(relay);
  rA.raidTimer = 0;
  hold(e); e.step(0.1);
  assert.equal(rA.raidTarget && rA.raidTarget.rivalId, 0, 'raid on the player');
  assert.equal(co.truceActive[rA.id], 0, 'truce broke on the raid tick');
  assert.equal(co.truceHostileLock[rA.id], 2, '2-window hostility lock');
  e.bivouacs.splice(e.bivouacs.indexOf(relay), 1);
  rA.personality = 'ascetic'; rA.raidTarget = null; rA.raidTimer = 999;
  endWindow(e);
  assert.equal(co.truceActive[rA.id], 0, 'locked (1)');
  rA.raidTimer = 999; endWindow(e);
  assert.equal(co.truceActive[rA.id], 0, 'locked (2)');
  rA.raidTimer = 999; endWindow(e);
  assert.equal(co.truceActive[rA.id], 1, 'truce reforms after the lock');
});

// ---------- R71 Apex pivot ----------
test('S5-06 R71/E68 apex pivot: 40% dominance or a Living Chain activates it; a weaker rival re-aims its raid', () => {
  const e = makeWorld(4242);
  const co = e.m25.coop;
  const w = e.m25.world;
  stepTo1Hz(e);
  assert.equal(co.apexCoalitionActive, false);
  // Dominance: the window-end shares (R33.2) give the player 60%
  const c = e.m2.convergence;
  c.playerWindowMass = 600;
  c.rivalWindowMass = Object.create(null);
  const alive = e.rivals.filter(r => r.alive);
  for (const r of alive) c.rivalWindowMass[r.id] = 400 / alive.length;
  endWindow(e);
  assert.ok(w.domShare >= 0.40 && w.domFac === 0, 'player share ' + w.domShare);
  stepTo1Hz(e);
  assert.equal(co.apexCoalitionActive, true);
  assert.equal(w.apexFac, 0);
  // A weaker rival with a wreck in reach re-aims its raid at it; its budget is unchanged
  for (let i = 0; i < 40; i++) e.spawnProbe(e.bivouacs[0].x, e.bivouacs[0].y, 0, 1, 0);
  const rA = alive[0];
  rA.probes = 6;
  rA.personality = 'ascetic';
  const wreck = { id: 9999, x: rA.x + 0.03, y: rA.y, alloy: 4, tier: 1, cat: 0, corrupt: 0, ttl: 600 };
  e.wrecks.push(wreck);
  rA.raidTimer = 0;
  hold(e); e.step(0.1);
  assert.ok(rA.raidTarget && rA.raidTarget.apexKind === 'wreck', 'wreck-scavenging target');
  assert.ok(Math.abs(rA.raidTarget.x - wreck.x) < 1e-9);
  assert.ok(w.apexRetargets >= 1);
  assert.equal(Object.keys(rA.raidTarget).filter(k => !['x', 'y', 'apexKind', 'rivalId'].includes(k)).length, 0, 'no cheat fields');
  // Twin world without the pivot keeps the old choice
  const T = makeWorld(4242);
  const tA = T.rivals.find(r => r.id === rA.id);
  tA.probes = 6; tA.personality = 'ascetic';
  T.wrecks.push({ ...wreck });
  tA.raidTimer = 0;
  hold(T); T.step(0.1);
  assert.ok(!tA.raidTarget || tA.raidTarget.apexKind === undefined, 'no pivot without the apex threat');
  // A Living Chain alone also raises it
  const L = makeWorld(5150);
  L.lowOrbitUnlocked = true;
  const b = L.bivouacs[0];
  assert.ok(L.growLivingChain(b.x + 0.01, b.y) >= 0);
  stepTo1Hz(L);
  assert.equal(L.m25.coop.apexCoalitionActive, true, 'chain raises the apex threat');
  assert.equal(L.m25.world.apexFac, 0);
});

// ---------- R90 Rift quake ----------
test('S5-07 R90/E91 rift quake: a deep player quarry on a rift quakes once per window, taps thermal Energy, never near a Core', () => {
  const e = makeWorld(20261209);
  const w = e.m25.world;
  const co = e.m25.coop;
  const pr = e.m25.presence;
  assert.ok(w.riftCount > 0);
  const ri = 0;
  const c = w.riftCell[ri];
  const p = cellXY(c);
  const th0 = e.m25.thermalMu[ri];
  assert.ok(th0 > 0, 'finite thermalMu seeded');
  // Setup: a Rare vein at the rift cell, quarry already at depth 7, player collectors on it
  const nid = e.nodes.length;
  e.nodes.push({ id: nid, x: p.x, y: p.y, tier: 2, amount: 500, maxAmount: 500, size: 1.2, maxSlots: 10, chokepoint: true, owner: -1, contested: false, quakeSpawned: true });
  e._addNodeToGrid(nid);
  pr.quarryDepth[c] = 7;
  const mine = [];
  for (let i = 0; i < 10; i++) mine.push(e.spawnProbe(p.x, p.y, 0, 1, 0));
  const pinAll = () => { for (const q of mine) if (q >= 0 && e.alive[q]) { e.px[q] = p.x; e.py[q] = p.y; if (e.cargo) e.cargo[q] = 0; } };
  const ring = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const fy = ((c / 64) | 0) + dy;
    if (fy >= 0 && fy < 48) ring.push(fy * 64 + ((((c % 64) + dx) % 64) + 64) % 64);
  }
  const before = ring.map(cc => geoAt(e, cc));
  let t = 0;
  for (; t < 1200 && w.quakes === 0; t++) { pinAll(); hold(e); e.energy = 1; e.step(0.1); }
  assert.ok(pr.quarryDepth[c] >= 8, 'quarry dug by the loop: ' + pr.quarryDepth[c]);
  assert.equal(w.quakes, 1, 'quake fired');
  assert.equal(co.riftQuakeWindow[ri], e.windowNum);
  assert.equal(w.thermalTapMu, th0 - e.m25.thermalMu[ri], 'tapped Energy = thermalMu debit');
  assert.ok(hasEvent(e, /SEISMIC QUAKE/));
  let sub = 0;
  ring.forEach((cc, i) => {
    const h = geoAt(e, cc);
    if (before[i] > -0.042) assert.ok(h >= -0.042 - 1e-6, 'E91 clamp h >= -0.042');
    if (h < before[i] - 1e-9) sub++;
  });
  assert.ok(sub > 0, 'bounded subsidence around the rift');
  for (let k = 0; k < 300; k++) { pinAll(); hold(e); e.step(0.1); }
  assert.equal(w.quakes, 1, '<= 1 quake per rift per window');
  endWindow(e);
  for (let k = 0; k < 600 && w.quakes === 1; k++) { pinAll(); hold(e); e.step(0.1); }
  assert.equal(w.quakes, 2, 'next window: one more');
  // E91: a Core on the rift cell blocks the quake
  endWindow(e);
  e.bivouacs.push({ x: p.x, y: p.y, hp: 100, kind: 'relay' });
  for (let k = 0; k < 400; k++) { pinAll(); hold(e); e.step(0.1); }
  assert.equal(w.quakes, 2, 'no quake on a Core cell');
});

// ---------- R90 Storm steering ----------
test('S5-08 R90/E92 storm steering: a relay array deflects a storm heading to the nursery; 1-window refractory', () => {
  const e = makeWorld(20261209);
  const w = e.m25.world;
  const b = e.bivouacs[0];
  const y0 = b.y;
  e.weather.localStorm = { x: b.x - 0.12, y: y0 + 0.01, r: 0.18, kind: 'dust', active: true, timer: 200 };
  e.weather.nextLocalStorm = 999;
  e.bivouacs.push({ x: b.x - 0.10, y: y0 + 0.05, hp: 100, kind: 'relay' }); // relay array near the storm
  for (let t = 0; t < 20 && w.steers === 0; t++) { hold(e); e.step(0.1); }
  assert.equal(w.steers, 1, 'steered');
  const ls = e.weather.localStorm;
  assert.ok(ls.steerVy > 0, 'pushed away from the nursery');
  const ys = ls.y;
  for (let t = 0; t < 50; t++) { hold(e); e.step(0.1); }
  assert.ok(ls.y > ys + 0.04, 'track deflected: ' + (ls.y - ys));
  ls.x = b.x - 0.12; ls.y = y0 + 0.01; // still heading to the nursery: the refractory blocks a second steer
  for (let t = 0; t < 400; t++) { ls.x = b.x - 0.12; ls.y = y0 + 0.01; hold(e); e.step(0.1); }
  assert.equal(w.steers, 1, 'refractory');
  for (let t = 0; t < 600 && w.steers === 1; t++) { ls.x = b.x - 0.12; ls.y = y0 + 0.01; ls.timer = 200; ls.active = true; hold(e); e.step(0.1); }
  assert.equal(w.steers, 2, 'steerable again after one window (900 ticks)');
  // E92: no steering toward a rival Core the storm has been pinned on for > 30 s
  const P = makeWorld(20261209);
  const pb = P.bivouacs[0];
  const rv = P.rivals.find(r => r.alive);
  rv.x = pb.x + 0.02; rv.y = pb.y + 0.10;
  P.weather.localStorm = { x: rv.x, y: rv.y - 0.02, r: 0.18, kind: 'ion', active: true, timer: 200 };
  P.weather.nextLocalStorm = 999;
  for (let t = 0; t < 320; t++) { const s = P.weather.localStorm; s.x = rv.x; s.y = rv.y - 0.02; hold(P); P.step(0.1); }
  P.bivouacs.push({ x: rv.x - 0.02, y: rv.y - 0.06, hp: 100, kind: 'relay' });
  for (let t = 0; t < 100; t++) { const s = P.weather.localStorm; s.x = rv.x; s.y = rv.y - 0.02; hold(P); P.step(0.1); }
  assert.equal(P.m25.world.steers, 0, 'core pin blocked');
});

// ---------- R89 Abyssal vents ----------
test('S5-09 R89/E90 vents: player probes on a vent harvest its finite ventMu into Rare; dry seeds skip', () => {
  const e = makeWorld(20261209);
  const w = e.m25.world;
  const eng = e.m25.engines;
  assert.ok(eng.ventCount > 0);
  const v = 0;
  const p = cellXY(eng.ventCells[v]);
  const mu0 = e.m25.ventMu[v];
  const mine = [];
  for (let i = 0; i < 6; i++) mine.push(e.spawnProbe(p.x, p.y, 0, 1, 0));
  const rare0 = e.resources.rare;
  for (let t = 0; t < 100; t++) { for (const q of mine) if (q >= 0 && e.alive[q]) { e.px[q] = p.x; e.py[q] = p.y; } hold(e); e.step(0.1); }
  const debit = mu0 - e.m25.ventMu[v];
  assert.ok(debit > 0, 'vent debited');
  let all = 0; for (let k = 0; k < eng.ventCount; k++) all += 4000 - e.m25.ventMu[k];
  assert.equal(w.ventHarvestMu, all, 'harvested = total vent debit (0 minted)');
  assert.ok(e.resources.rare >= rare0, 'credited');
  // E90: a dry seed (no vents) skips cleanly
  const D = makeWorld(20261209);
  D.m25.engines.ventCount = 0;
  for (let t = 0; t < 30; t++) { hold(D); D.step(0.1); }
  assert.equal(D.m25.world.ventHarvestMu, 0);
});

// ---------- R78 Rogue Visitor ----------
test('S5-10 R78/E77 Rogue Visitor: spawns once per system in late 2a from the space tick, then exits', () => {
  const e = makeWorld(20261209);
  const w = e.m25.world;
  e.unlockSpaceSystem();
  assert.ok(e.space.unlocked);
  const rv = e.space.rogueVisitor;
  assert.equal(rv.state, 'dormant');
  assert.ok(w.visitorAtSec >= GAME.m25Config.visitorMinSec && w.visitorAtSec <= GAME.m25Config.visitorMaxSec);
  for (let t = 0; t < 20; t++) { hold(e); e.step(0.1); }
  assert.equal(rv.state, 'dormant', 'not yet');
  w.spaceSec = w.visitorAtSec - 1; // setup: late 2a
  for (let t = 0; t < 20; t++) { hold(e); e.step(0.1); }
  assert.equal(rv.state, 'transiting', 'spawned');
  assert.equal(w.visitorSpawned, 1);
  assert.ok(rv.elapsedSec > 0, 'sweeps on its path');
  rv.elapsedSec = rv.durationSec - 0.05;
  for (let t = 0; t < 5; t++) { hold(e); e.step(0.1); }
  assert.equal(rv.state, 'escaped');
  for (let t = 0; t < 50; t++) { hold(e); e.step(0.1); }
  assert.equal(rv.state, 'escaped', 'once per system');
  assert.equal(e.events.filter(ev => /ROGUE INTERSTELLAR VISITOR DETECTED/.test(ev.msg)).length, 1);
});

// ---------- Save ----------
test('S5-11 save round-trip keeps the S5 state', () => {
  const e = makeWorld(20261209);
  stepTo1Hz(e);
  const w = e.m25.world;
  const co = e.m25.coop;
  e.windowNum = w.bolWin[0];
  e.phaseTime = w.bolAtSec[0] - 30;
  for (let t = 0; t < 40 && w.bolPhase === 0; t++) { clearPrompts(e); e.step(0.1); }
  assert.equal(w.bolPhase, 1);
  co.truceActive[3] = 1; co.truceHostileLock[4] = 2; w.peaceWin[3] = 2; w.hostileWin[4] = 1;
  co.spireProgress = 420; w.spireRevealed = 1; w.spireAcc = 0.5;
  co.riftQuakeWindow[2] = e.windowNum; w.quakes = 3; w.thermalTapMu = 750;
  w.apexFac = 0; co.apexCoalitionActive = true; w.domFac = 0; w.domShare = 0.5;
  w.ventHarvestMu = 99; w.steers = 2; co.stormSteerRefractUntil[1] = e.m25.tick + 100;
  e.unlockSpaceSystem();
  w.spaceSec = 123.5; w.visitorSpawned = 1;
  e.space.rogueVisitor.state = 'transiting'; e.space.rogueVisitor.elapsedSec = 42;
  const raw = e.serialize();
  const L = NMBEngine.safeLoad(raw);
  assert.ok(L && L.m25 && L.m25.world);
  const lw = L.m25.world, lc = L.m25.coop;
  for (const k of ['planned', 'bolTotal', 'bolNext', 'bolPhase', 'bolCell', 'bolEtaTick', 'spireRevealed', 'quakes', 'thermalTapMu', 'apexFac', 'domFac', 'ventHarvestMu', 'steers', 'visitorSpawned', 'visitorAtSec']) {
    assert.equal(lw[k], w[k], k);
  }
  assert.deepEqual(Array.from(lw.bolWin), Array.from(w.bolWin));
  assert.deepEqual(Array.from(lw.riftCell), Array.from(w.riftCell));
  assert.ok(Math.abs(lw.spaceSec - 123.5) < 1e-9 && Math.abs(lw.spireAcc - 0.5) < 1e-9);
  assert.equal(lc.spireCell, co.spireCell);
  assert.equal(lc.spireProgress, 420);
  assert.equal(lc.truceActive[3], 1); assert.equal(lc.truceHostileLock[4], 2); assert.equal(lw.peaceWin[3], 2); assert.equal(lw.hostileWin[4], 1);
  assert.equal(lc.riftQuakeWindow[2], e.windowNum);
  assert.equal(lc.apexCoalitionActive, true);
  assert.equal(lc.stormSteerRefractUntil[1], co.stormSteerRefractUntil[1]);
  assert.deepEqual(Array.from(L.m25.thermalMu), Array.from(e.m25.thermalMu));
  assert.equal(L.space.rogueVisitor.state, 'transiting');
  assert.equal(L.space.rogueVisitor.elapsedSec, 42);
  // The loaded run lands the telegraphed bolide
  L.phase = 'accumulation';
  for (let t = 0; t < 340 && lw.bolPhase === 1; t++) { hold(L); L.step(0.1); }
  assert.equal(lw.bolPhase, 0);
  assert.equal(lc.bolideCount, 1);
  // Clamps: a hostile save cannot push values out of range
  const bad = JSON.parse(raw);
  bad.m25.world.bolNext = 99; bad.m25.world.truceHostileLock = new Array(16).fill(9); bad.m25.world.spireRelicGranted = 1;
  const B = NMBEngine.safeLoad(JSON.stringify(bad));
  assert.ok(B.m25.world.bolNext <= B.m25.world.bolTotal);
  assert.ok(Array.from(B.m25.coop.truceHostileLock).every(v => v <= 2));
  assert.equal(B.m25.coop.spireRelicGranted, false, 'no Relic without full progress');
});

// ---------- Flag-off ----------
function flagOffRun() {
  const f = new NMBEngine(20261209, { m25: false, m4: false });
  f.step(0.05); f.phase = 'accumulation'; f.directiveLocked = true; f.directivePrompt = false;
  f.windowNum = 4;
  let ends = 0;
  for (let t = 0; t < 4000; t++) {
    if (f.miraclePrompt) f.resolveMiracleChoice('self');
    if (f.collapsePrompt) f.collapsePrompt = null;
    if (f.phase !== 'accumulation') { f.phase = 'accumulation'; f.phaseTime = 0; f.directiveLocked = true; f.directivePrompt = false; ends++; }
    f.step(0.1);
  }
  let nodeSum = 0; for (const nd of f.nodes) nodeSum += nd.amount;
  let rv = 0, rvHp = 0; for (const r of f.rivals) { rv += r.probes; rvHp += r.hp; }
  const w = f.weather.localStorm;
  const sig = [f.phase, f.windowNum, ends, f.playerProbeCount, ...GAME.resources.map(r => f.resources[r.id].toFixed(9)), f.energy.toFixed(9),
    f.nodes.length, nodeSum.toFixed(6), rv, rvHp.toFixed(6), w.x.toFixed(9), w.y.toFixed(9), f.coreHp.toFixed(6), f.m25.enabled].join('|');
  return { f, sig };
}
test('S5-12 flag-off: no S5 state, hooks inert, numbers match the pre-S5 run of the same seed', () => {
  const { f, sig } = flagOffRun();
  assert.equal(f.m25.world, null, 'no S5 state flag-off');
  assert.equal(f.weather.localStorm.steerVy, undefined, 'no storm steering flag-off');
  assert.ok(!f.nodes.some(n => n.bolideSeam), 'no bolide seams flag-off');
  f._m25WorldHostile(1); f._m25WorldCrowd(1); f._m25WorldWindowEnd(); f._m25WorldQuarry(0, 0, 15); f._m25WorldSpaceTick(1);
  assert.equal(f._m25WorldApexTarget(f.rivals[0], null), null);
  assert.equal(sig, FLAG_OFF_SIG, 'flag-off signature');
});

console.log(`\nM25_S5_WORLD_EVENTS passed=${passed}`);
