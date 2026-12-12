// M2.5 Stage 3 live-run test: builds the engine as the game does (new NMBEngine(seed, { m25: true })),
// steps it with a fixed seed and asserts that every microbial engine changed state through the engine step
// (no direct calls to the engine functions). Setup only places the conditions the spec asks for
// (collectors on a healthy conduit, a rival relay, a Solar Storm) because natural growth needs hours.
// Run: node tests/m25_s3_live.test.mjs
import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import { GAME } from '../src/catalog.js';

let passed = 0;
function test(name, fn) { const t0 = performance.now(); fn(); console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(0)}ms)`); passed++; }

function makeWorld(seed, extra = {}) {
  const e = new NMBEngine(seed, { m25: true, ...extra });
  e.step(0.05);
  e.phase = 'accumulation';
  e.windowNum = 4; // Mid Era gate (W4+)
  e.directiveLocked = true; e.directivePrompt = false;
  e.resources.common = 500; e.energy = e.energyCap;
  return e;
}
const sum = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };

const E = makeWorld(20261209);
const sw = E.m2.swarm, en = E.m25.engines, pr = E.m25.presence, m = E.m25;

// ---- conditions ----
// hub node 0 (Core) and its edges: healthy conduit
const hubEdges = [];
for (let k = 0; k < sw.aeCount; k++) if (sw.aeA[k] === 0 || sw.aeB[k] === 0) hubEdges.push(k);
const matEdge = hubEdges[0];
const mx = (sw.anX[sw.aeA[matEdge]] + sw.anX[sw.aeB[matEdge]]) / 2, my = (sw.anY[sw.aeA[matEdge]] + sw.anY[sw.aeB[matEdge]]) / 2;
E.nodes.push({ id: E.nodes.length, x: mx, y: my, tier: 2, amount: 50, maxAmount: 50 });
{ // trace reservoir for that block (carved from a vein at world gen; here from the planted vein)
  const bx = Math.max(0, Math.min(15, ((((mx + 1) * 0.5) % 1) * 16) | 0)), by = Math.max(0, Math.min(11, (((my + 0.85) / 1.7) * 12) | 0));
  for (let t = 0; t < 3; t++) { m.traceMu[(by * 16 + bx) * 3 + t] = 20000; m.trace0Mu[(by * 16 + bx) * 3 + t] = 20000; }
}
const collectors = [];
for (let i = 0; i < 160; i++) collectors.push(E.spawnProbe(-0.32, 0.08, 0, 1, 0));
// plasmid carriers born from Insights and Aberrations, then logistic partners (higher slots) for Trophallaxis
const carriers = [], partners = [];
for (let i = 0; i < 12; i++) carriers.push(E.spawnProbe(-0.30, 0.07, 2, 1, 0, 1));
for (let i = 0; i < 12; i++) E.spawnProbe(-0.30, 0.07, 0, 1, 0, 4);
for (let i = 0; i < 12; i++) partners.push(E.spawnProbe(-0.30, 0.07, 2, 1, 0));
// rival relay + victims + a player carrier on it (Phage)
const rv = E.rivals.find(r => r.alive && r.id <= 15);
const RLX = 0.55, RLY = -0.40;
rv.relays = [{ x: RLX, y: RLY }]; const planted = rv.relays[0]; rv.probes = 120;
m.mods.unlocksPhage = true; // card S7
const victims = []; for (let i = 0; i < 20; i++) victims.push(E.spawnProbe(RLX, RLY, 3, 1, rv.id));
let carrier = E.spawnProbe(RLX, RLY, 1, 1, 0);
E.windowDirective = 'collection';

function pin() {
  for (const e of hubEdges) { sw.aeD[e] = 0.9; if (sw.aeState[e] === 2) sw.aeState[e] = 0; }
  for (let i = 0; i < 100; i++) { const c = collectors[i]; if (E.alive[c]) sw.routeEdge[c] = matEdge; }
  for (let q = 0; q < victims.length; q++) if (!E.alive[victims[q]] || E.faction[victims[q]] !== rv.id) victims[q] = E.spawnProbe(RLX, RLY, 3, 1, rv.id);
  for (const v of victims) if (E.alive[v] && E.faction[v] === rv.id) { E.px[v] = RLX; E.py[v] = RLY; }
  if (!E.alive[carrier] || E.faction[carrier] !== 0) carrier = E.spawnProbe(RLX, RLY, 1, 1, 0);
  if (E.alive[carrier]) { E.px[carrier] = RLX; E.py[carrier] = RLY; E.hp[carrier] = 1e6; } // carrier survives the 4 s dwell
  rv.alive = true; rv.hp = rv.maxHp;
  if (rv.relays[0] !== planted) rv.relays.unshift(planted);
  for (const o of E.rivals) if (o !== rv) o.relays = []; // only the planted relay can be a phage target in this run
  rv.probes = Math.max(rv.probes, 120);
  for (const c of carriers) if (E.alive[c]) { E.px[c] = -0.30; E.py[c] = 0.07; E.cargo[c] = 2.0; }
  for (const q of partners) if (E.alive[q]) { E.px[q] = -0.3005; E.py[q] = 0.07; E.cargo[q] = 0; }
  if (E.miraclePrompt) E.resolveMiracleChoice('self');
  E.phaseTime = 0; // hold the window open (no Recession) for this run
}

let infectedSeen = 0;
const rare0 = E.resources.rare + E.resources.exotic + E.resources.nevenite;
for (let s = 0; s < 1200; s++) {
  pin();
  if (s === 400) E.windowDirective = 'expansion';
  if (s === 500) { E.lowOrbitUnlocked = true; }
  if (s >= 600 && s < 900) E.weather.solarStormTimer = 18; // Solar Storm wakes dormant spores
  E.coreHp = Math.max(E.coreHp, 50); E.energy = E.energyCap; E.resources.common = Math.max(E.resources.common, 200);
  E.step(0.1);
  for (const v of victims) if (E.alive[v] && (pr.plas[v] & 15) >= 12 && pr.plasTTL[v] > 0) infectedSeen++;
}

test('S3-L00 world builds flag-on and stepped 1200 times with a fixed seed', () => {
  assert.equal(E.m25.enabled, true);
  assert.ok(E.m25.tick >= 1200, 'tick ' + E.m25.tick + ' phase ' + E.phase);
});
test('S3-L01 R50 mats: aeMat written by the step from attached collectors on a healthy conduit near a vein', () => {
  assert.ok(sum(en.aeMat) > 0, 'aeMat must have been written');
  assert.ok(sum(en.aeMat) <= 48 && en.aeMat[matEdge] <= 6);
});
test('S3-L02 R50 leach: traceMu fell, resources rose by the same mass (no minted mass)', () => {
  assert.ok(en.leachedMu > 0, 'leach must have taken mass');
  const gained = E.resources.rare + E.resources.exotic + E.resources.nevenite - rare0;
  assert.ok(gained >= en.leachedMu / 1000 - 1e-6, `resources rose by >= leached mass (gained ${gained}, leached ${en.leachedMu / 1000})`);
  assert.ok(sum(m.trace0Mu) - sum(m.traceMu) >= en.leachedMu, 'every leached milli-unit left traceMu (contact mining also draws from it)');
});
test('S3-L03 R52 biofilm: anPlate written on covered hubs with >= 3 healthy conduits', () => {
  assert.ok(sum(pr.anPlate) > 0, 'a plate must have formed');
  let plates = 0; for (let u = 0; u < 256; u++) if (pr.anPlate[u] > 0) plates++;
  assert.ok(plates >= 1 && plates <= 6);
});
test('S3-L04 R53 plasmids: Insight and Aberration births carry plasmids, Trophallaxis transfers them', () => {
  assert.ok(sum(pr.plas) > 0, 'carriers exist');
  assert.ok(en.plasmidTransfers > 0, 'at least one Trophallaxis transfer (tryTransferPlasmid) happened in the live step');
});
test('S3-L05 R53 phage: phage injected at a rival relay after the 4 s dwell (attemptPhageInjection via the step)', () => {
  assert.ok(en.phageInjections >= 1, 'phage injected');
  assert.ok(m.coop.crisprUntil[rv.id] > 0, 'CRISPR window set on the victim');
  assert.ok(infectedSeen > 0, 'victim probes carried phage plasmids (ids 12-15)');
});
test('S3-L06 R51 spores: endospores launched, landed and woke into probes', () => {
  assert.ok(en.sporesLaunched >= 1, 'launched');
  assert.ok(en.sporesWoken >= 1, 'woke into a real probe in the Solar Storm');
});
test('S3-L07 R51 orbital rocks: a rock claim was recorded through the step', () => {
  assert.ok(en.rocksClaimed >= 1);
  let owned = 0; for (let r = 0; r < 8; r++) if (en.rockOwner[r] === 0) owned++;
  assert.ok(owned >= 1 && owned <= 3);
});

// R54 Mycelia migration through the Core-overrun path of engine.step
const M = makeWorld(777, { playerSpecies: 'mycelia' });
M.bivouacs.push({ x: -0.2, y: 0.2, hp: 100, kind: 'relay' });
M.bivouacs.push({ x: -0.1, y: 0.1, hp: 100, kind: 'relay' });
const sM = M.m2.swarm;
sM.anX[sM.anCount] = -0.2; sM.anY[sM.anCount] = 0.2; sM.anAdjHead[sM.anCount] = 0; sM.anCount++;
sM.anX[sM.anCount] = -0.1; sM.anY[sM.anCount] = 0.1; sM.anAdjHead[sM.anCount] = 0; sM.anCount++;
const coreBefore = { x: M.bivouacs[0].x, y: M.bivouacs[0].y };
M.coreHp = 0;
M.step(0.1);
test('S3-L08 R54 Mycelia: Core overrun migrates the Core instead of resetting (attemptMyceliaMigration via engine.step)', () => {
  assert.equal(M.phase, 'accumulation', 'no core_reset');
  assert.equal(M.m25.engines.myceliaMigrations[0], 1);
  assert.notDeepEqual({ x: M.bivouacs[0].x, y: M.bivouacs[0].y }, coreBefore);
  assert.ok(Math.abs(M.coreHp - 56) < 1e-6, 'Core HP 0.56x');
});

test('S3-L09 determinism: the same seed gives the same engine state', () => {
  const a = makeWorld(5150), b = makeWorld(5150);
  for (const w of [a, b]) {
    for (let i = 0; i < 40; i++) w.spawnProbe(-0.3, 0.07, 2, 1, 0, 1);
    for (let s = 0; s < 400; s++) { w.m25.engines.lastSporeLaunchTick = -1e5 + 0; w.step(0.1); }
  }
  assert.equal(a.m25.engines.sporesLaunched, b.m25.engines.sporesLaunched);
  assert.equal(sum(a.m25.presence.plas), sum(b.m25.presence.plas));
  assert.equal(a.m25.engines.spX[0], b.m25.engines.spX[0]);
});

test('S3-L10 flag-off: no microbial state touched, rng streams not drawn', () => {
  const o = new NMBEngine(20261209, { m25: false });
  const s0 = [o.rng.myco.getState(), o.rng.spore.getState(), o.rng.plasmid.getState()];
  o.step(0.05); o.phase = 'accumulation'; o.windowNum = 6;
  for (let i = 0; i < 300; i++) o.step(0.1);
  assert.deepEqual([o.rng.myco.getState(), o.rng.spore.getState(), o.rng.plasmid.getState()], s0);
  assert.equal(o.m25.engines, null);
});

console.log(`ALL_M25_S3_LIVE_TESTS_PASS (${passed}/${passed})`);
