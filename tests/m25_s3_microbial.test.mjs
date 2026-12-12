// M2.5 Stage 3 unit tests: one per microbial engine hook added to the engine step.
// Run: node tests/m25_s3_microbial.test.mjs
import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import {
  stepM25Microbial, m25OnProbeSpawn, m25OnTrophallaxis, m25MicrobialWindowEnd, m25TryMyceliaMigration,
  SPORE_DORMANT, SPORE_FREE
} from '../src/sim/m25_engines.js';
import { packPlasmid } from '../src/sim/m25_presence.js';

let passed = 0;
function test(name, fn) { fn(); console.log(`[PASS] ${name}`); passed++; }
function world(seed = 31337, cfg = {}) {
  const e = new NMBEngine(seed, { m25: true, ...cfg });
  e.step(0.05); e.phase = 'accumulation'; e.windowNum = 4;
  e.resources.common = 500; e.energy = e.energyCap;
  return e;
}

test('S3-U01 R50 leach: mat edge with a vein and trace takes mass, window cap holds', () => {
  const e = world(); const m = e.m25, en = m.engines, sw = e.m2.swarm;
  const k = 0; const mx = (sw.anX[sw.aeA[k]] + sw.anX[sw.aeB[k]]) / 2, my = (sw.anY[sw.aeA[k]] + sw.anY[sw.aeB[k]]) / 2;
  const bx = Math.max(0, Math.min(15, ((((mx + 1) * 0.5) % 1) * 16) | 0)), by = Math.max(0, Math.min(11, (((my + 0.85) / 1.7) * 12) | 0));
  for (let t = 0; t < 3; t++) { m.traceMu[(by * 16 + bx) * 3 + t] = 100000; m.trace0Mu[(by * 16 + bx) * 3 + t] = 100000; }
  en.aeMat[k] = 6; sw.aeD[k] = 1.0;
  const before = m.traceMu.reduce((a, b) => a + b, 0);
  m.tick = 4; // next _tickM25 tick is 5 (a leach pass)
  // matCount refresh happens on tick % 10; keep the planted mat by running the pass on tick 5 only
  stepM25Microbial(e); // tick unchanged: tick 4 -> no leach pass, no mat pass
  assert.equal(m.traceMu.reduce((a, b) => a + b, 0), before);
  m.tick = 5; stepM25Microbial(e);
  assert.ok(m.traceMu.reduce((a, b) => a + b, 0) < before, 'leach took mass');
  assert.ok(en.leachedMu > 0);
  for (let i = 0; i < 400; i++) { m.tick = 5 + 5 * (i + 1); stepM25Microbial(e); }
  assert.ok(en.leachWindowUsed[0] <= 1500 && en.leachWindowUsed[1] <= 600 && en.leachWindowUsed[2] <= 150, 'base window caps (x1.0 leachMult)');
});

test('S3-U02 R50 mid-era gate: nothing runs before W4 / Level 5', () => {
  const e = world(); e.windowNum = 1; e.hivemindLevel = 1;
  const en = e.m25.engines; en.aeMat[0] = 6;
  e.m25.tick = 5; stepM25Microbial(e);
  assert.equal(en.leachedMu || 0, 0);
});

test('S3-U03 R52 biofilm: window end decays contested plates 15 and clears the flag', () => {
  const e = world(); const pr = e.m25.presence, en = e.m25.engines;
  pr.anPlate[3] = 100; en.plateContested[3] = 1; pr.anPlate[4] = 100;
  m25MicrobialWindowEnd(e);
  assert.equal(pr.anPlate[3], 85); assert.equal(pr.anPlate[4], 100); assert.equal(en.plateContested[3], 0);
});

test('S3-U04 R53 plasmids: Insight births grant beneficial, Aberration births deleterious, caps hold', () => {
  const e = world();
  const pr = e.m25.presence;
  for (let i = 0; i < 40; i++) e.spawnProbe(-0.3, 0.07, 2, 1, 0);
  const a = e.spawnProbe(-0.3, 0.07, 2, 1, 0, 1);
  const b = e.spawnProbe(-0.3, 0.07, 0, 1, 0, 4);
  assert.ok(pr.plas[a] > 0 && (pr.plas[a] & 15) >= 1 && (pr.plas[a] & 15) <= 7);
  assert.ok((pr.plas[b] & 15) >= 8 && (pr.plas[b] & 15) <= 11);
  assert.ok(pr.plasTTL[a] > 0);
  const n = e.playerProbeCount; // <= 25% / 10% faction caps
  assert.ok(pr.plasCarrierCount[0] <= 0.25 * n + 1 && pr.plasDelCount[0] <= 0.10 * n + 1);
  const f = e.spawnProbe(-0.3, 0.07, 0, 1, 0); // normal birth in a reused slot is clean
  assert.equal(pr.plas[f], 0);
});

test('S3-U05 R53 plasmids: Trophallaxis hook transfers, grants 0.2 Applied XP, skips CHAIN carriers', () => {
  const e = world(); const pr = e.m25.presence;
  const s = e.spawnProbe(-0.3, 0.07, 2, 1, 0), d = e.spawnProbe(-0.3, 0.07, 2, 1, 0);
  pr.plas[s] = packPlasmid(3, 0, 0); pr.plasTTL[s] = 90;
  let hit = false; const xp0 = e.appliedXp;
  for (let i = 0; i < 60 && !hit; i++) { pr.plas[d] = 0; pr.plasTTL[d] = 0; pr.plas[s] = packPlasmid(3, 0, 0); hit = m25OnTrophallaxis(e, s, d); }
  assert.ok(hit, 'a transfer happens within 60 contacts at p = 0.35');
  assert.equal(pr.plas[d] & 15, 3); assert.ok(e.appliedXp > xp0);
  e.chainPrev[s] = 5; pr.plas[s] = packPlasmid(3, 0, 0); pr.plas[d] = 0;
  for (let i = 0; i < 60; i++) assert.equal(m25OnTrophallaxis(e, s, d), false, 'E40: CHAIN carriers do not transfer');
});

test('S3-U06 R53 phage: no unlock, no injection (unit gate)', () => {
  const e = world(); const en = e.m25.engines;
  e.m25.tick = 5; stepM25Microbial(e);
  assert.equal(en.phageInjections || 0, 0);
});

test('S3-U07 R51 spores: step launches within range and cost, window end burns old dormant spores', () => {
  const e = world(); const en = e.m25.engines; const c0 = e.resources.common;
  let launched = 0;
  for (let t = 1; t <= 600 && !launched; t++) { e.m25.tick = t; stepM25Microbial(e); launched = en.sporesLaunched || 0; }
  assert.ok(launched >= 1); assert.ok(e.resources.common < c0, 'full MK-I cost paid');
  let slot = -1; for (let i = 0; i < 256; i++) if (en.spState[i] !== SPORE_FREE) slot = i;
  assert.ok(Math.hypot(en.spTx[slot] - en.spX[slot], en.spTy[slot] - en.spY[slot]) <= 0.45 + 1e-6 || en.spState[slot] === SPORE_DORMANT);
  en.spState[slot] = SPORE_DORMANT; en.spWin[slot] = 1; e.windowNum = 4;
  m25MicrobialWindowEnd(e);
  assert.equal(en.spState[slot], SPORE_FREE, 'TTL 3 windows');
});

test('S3-U08 R51 rocks: the claim channel needs low orbit and a live spore burst', () => {
  const e = world(); const en = e.m25.engines;
  en.spState[0] = 1; en.spOwner[0] = 0; en.spT[0] = 60000;
  for (let i = 0; i < 300; i++) { e.m25.tick = 1000 + i; en.lastSporeLaunchTick = 1e9; stepM25Microbial(e); }
  assert.equal(en.rocksClaimed || 0, 0, 'low orbit locked: no claim');
  e.lowOrbitUnlocked = true;
  for (let i = 0; i < 600; i++) { e.m25.tick = 2000 + i; en.lastSporeLaunchTick = 1e9; stepM25Microbial(e); }
  assert.ok(en.rocksClaimed >= 1);
  let owned = 0; for (let r = 0; r < 8; r++) if (en.rockOwner[r] === 0) owned++;
  assert.ok(owned >= 1 && owned <= 3);
});

test('S3-U09 R54 Mycelia migration: only Mycelia, needs an eligible relay, max 2', () => {
  const e = world(); e.bivouacs.push({ x: 0, y: 0, hp: 100, kind: 'relay' });
  assert.equal(m25TryMyceliaMigration(e), false, 'insect species never migrates');
  const m = world(1, { playerSpecies: 'mycelia' });
  assert.equal(m25TryMyceliaMigration(m), false, 'no relay: no migration');
  for (let k = 0; k < 3; k++) m.bivouacs.push({ x: 0.1 * k, y: 0.1, hp: 100, kind: 'relay' });
  const sw = m.m2.swarm; for (let k = 0; k < 3; k++) { sw.anX[sw.anCount] = 0.1 * k; sw.anY[sw.anCount] = 0.1; sw.anAdjHead[sw.anCount] = 0; sw.anCount++; }
  assert.equal(m25TryMyceliaMigration(m), true);
  assert.equal(m25TryMyceliaMigration(m), true);
  assert.equal(m25TryMyceliaMigration(m), false, 'third migration refused');
  assert.equal(m.m25.engines.myceliaMigrations[0], 2);
  assert.ok(m.m25.engines.myceliaFrag[0] <= 0.24 + 1e-6);
});

console.log(`ALL_M25_S3_MICROBIAL_TESTS_PASS (${passed}/${passed})`);
