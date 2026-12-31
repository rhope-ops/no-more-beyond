import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  createRng,
  samplePlanetGeography,
  SIM_X_ASPECT,
  CAT_COLLECTOR,
  CAT_EXPLORER,
  CAT_LOGISTIC,
  CAT_SOLDIER,
  CAT_ARCHITECT,
  CAT_DIRECTOR,
  OUT_NORMAL,
  OUT_INSIGHT,
  OUT_REVELATION,
  OUT_ANOMALY,
  OUT_ABERRATION,
  ROLE_COLLECTION,
  ROLE_EXPANSION,
  ROLE_AGGRESSION,
  ROLE_CONSOLIDATION,
  ROLE_IMPROVISATION,
  ACT_IDLE,
  ACT_HARVEST,
  ACT_SIPHON,
  ACT_HAUL,
  ACT_EXPLORE,
  ACT_FIGHT,
  ACT_REPLICATE,
  CARGO_ENERGY,
  CARGO_SALVAGE
} from '../src/sim.js';

const GOLDEN_SEEDS = [20261209, 424242, 991133];
const GOLDEN_TICKS = 3000;
const SNAPSHOT_TICKS = new Set([1000, 2000, 3000]);

// Re-baselined Golden Hashes after PR #129 (M1 partials: R6 off-caste combat cap, R8 3-lane traffic &
// Trophallaxis XP relay, R22 fast-path cadence) + Phase 5 equal-parity 0.30 off-caste deployedAggro weighting.
const FROZEN_GOLDEN_HASHES = Object.freeze({
  20261209: '5805d56e2543866fea1d6fbcaf3c5bf4e31f6202c73b9aaff13cb1a4dcbed77a',
  424242: '6e45bb89161cc43e354c631a786b564a8b07c0c31e34c1a0c1c77c9fd44fdd1f',
  991133: 'f5ecccfa0318758b6b290fea96fc908bbfa1c65e369cdfaeb82fc7c23ed33ac1'
});

function createBinaryHasher() {
  const hash = crypto.createHash('sha256');
  const buf8 = new ArrayBuffer(8);
  const view = new DataView(buf8);
  const u8 = new Uint8Array(buf8);
  return {
    u32(v) {
      view.setUint32(0, (v >>> 0), true);
      hash.update(u8.subarray(0, 4));
    },
    i32(v) {
      view.setInt32(0, (v | 0), true);
      hash.update(u8.subarray(0, 4));
    },
    f64(v) {
      let val = Number.isFinite(v) ? v : -9.999999e99;
      if (Object.is(val, -0)) val = 0;
      view.setFloat64(0, val, true);
      hash.update(u8);
    },
    str(s) {
      const b = Buffer.from(String(s ?? ''), 'utf8');
      this.u32(b.length);
      hash.update(b);
    },
    bytes(arr) {
      this.u32(arr.length);
      hash.update(arr);
    },
    digest() {
      return hash.digest('hex');
    }
  };
}

function hashEngineSnapshot(h, e, tick) {
  h.u32(tick);
  // Scalars
  h.u32(e.seed);
  h.i32(e.windowNum);
  h.i32(e.scaleTier);
  h.str(e.phase);
  h.f64(e.totalTime);
  h.f64(e.phaseTime);
  h.f64(e.coreHp);
  h.f64(e.remainingPlanetMass);
  h.f64(e.logicalMultiplier);
  h.f64(e.energy);
  h.f64(e.energyCap);
  h.f64(e.schemaXp);
  h.f64(e.appliedXp);
  h.f64(e.capacityCards);
  h.f64(e.decayCut);
  h.i32(e.riskIdx);
  h.i32(e.priorityIdx);
  h.i32(e.bpSeq);
  h.i32(e.playerProbeCount);
  h.i32(e.activeCount);
  h.i32(e.bankedIntrospections);
  h.str(e.currentDraftEra);
  h.f64(e.integrationShock);
  h.u32(e.firstMiracleSeen ? 1 : 0);

  // Resources
  for (const r of GAME.resources) {
    h.f64(e.resources[r.id]);
  }

  // All 7 named RNG cursors
  for (const k of ['world', 'improv', 'combat', 'swarm', 'weather', 'draft', 'space']) {
    h.u32(e.rng[k].getState());
  }

  // Active probe SoA (0 .. _highWaterSlot - 1 where alive[i] === 1)
  const hw = e._highWaterSlot || 0;
  h.i32(hw);
  for (let i = 0; i < hw; i++) {
    if (e.alive[i] !== 1) continue;
    h.i32(i);
    h.u32(e.faction[i]);
    h.u32(e.cat[i]);
    h.u32(e.tier[i]);
    h.u32(e.role[i]);
    h.u32(e.action[i]);
    h.u32(e.outcome[i]);
    h.u32(e.gen[i]);
    h.u32(e.isAerial[i]);
    h.u32(e.isReplete[i]);
    h.u32(e._archiveRecall[i]);
    h.i32(e.targetNode[i]);
    h.i32(e.targetVent[i]);
    h.i32(e.chainPrev[i]);
    h.f64(e.px[i]);
    h.f64(e.py[i]);
    h.f64(e.vx[i]);
    h.f64(e.vy[i]);
    h.f64(e.hp[i]);
    h.f64(e.cargo[i]);
    h.f64(e.xpCarry[i]);
    h.f64(e.repTimer[i]);
    h.f64(e.repChannel[i]);
    h.f64(e.age[i]);
    h.f64(e.maxAge[i]);
    h.f64(e.statYield[i]);
    h.f64(e.statSpeed[i]);
    h.f64(e.statCap[i]);
    h.f64(e.statLife[i]);
    h.f64(e.statSensor[i]);
  }

  // World nodes
  h.u32(e.nodes.length);
  for (let n = 0; n < e.nodes.length; n++) {
    const nd = e.nodes[n];
    h.i32(nd.id);
    h.i32(nd.tier);
    h.f64(nd.amount);
    h.i32(nd.owner);
    h.u32(nd.contested ? 1 : 0);
    h.i32(nd.contestedWindows || 0);
  }

  // Rivals
  h.u32(e.rivals.length);
  for (let r = 0; r < e.rivals.length; r++) {
    const rv = e.rivals[r];
    h.i32(rv.id);
    h.u32(rv.alive ? 1 : 0);
    h.f64(rv.hp);
    h.f64(rv.probes);
    h.f64(rv.logicalMultiplier || 1);
    h.f64(rv.mass || 0);
    h.f64(rv.power || 1);
    h.str(rv.personality);
    h.str(rv.directive);
    h.i32(rv.assimilatedBy ?? -1);
    h.u32(rv.dismantled ? 1 : 0);
    h.u32(rv.relays ? rv.relays.length : 0);
    h.u32(rv.caches ? rv.caches.length : 0);
  }

  // Bivouacs & Caches
  h.u32(e.bivouacs.length);
  for (let b = 0; b < e.bivouacs.length; b++) {
    const bv = e.bivouacs[b];
    h.f64(bv.x);
    h.f64(bv.y);
    h.f64(bv.hp);
    h.str(bv.kind);
  }
  h.u32(e.caches.length);
  for (let c = 0; c < e.caches.length; c++) {
    const ca = e.caches[c];
    h.f64(ca.x);
    h.f64(ca.y);
    h.f64(ca.stored);
    h.f64(ca.cap);
    h.i32(ca.faction);
  }

  // Raw fog bytes & weather
  h.bytes(e.fog);
  h.f64(e.weather.solarStormTimer);
  h.f64(e.weather.nextSolarStorm);
  h.u32(e.weather.localStorm.active ? 1 : 0);
  h.f64(e.weather.localStorm.timer);
  h.f64(e.weather.nextQuake);

  // Collection counts
  h.u32(e.appliedCards.length);
  h.u32(e.archivedBlueprints.length);
  h.u32(e.volatileBuffer.length);
  h.u32(e.activeTrials.length);
  h.u32(e.blackBoxes.length);
  h.u32(e.wrecks.length);
}

// A20 Golden Hashes are the Phase A (flag-off) contract (spec: flag-off reproduces A20 bit-identically), so the
// harness keeps its worlds flag-off whatever GAME.m25 defaults to.
function runGoldenSeed(seed) {
  const e = new NMBEngine(seed, { ...GAME.presets.standard, m25: false, m4: false });
  e.skipIntro();
  e.chooseDirective('collection');
  e.phase = 'accumulation';
  e.phaseTime = 0;

  const h = createBinaryHasher();
  const t0 = performance.now();
  for (let tick = 1; tick <= GOLDEN_TICKS; tick++) {
    if (e.miraclePrompt) e.resolveMiracleChoice('autonomy');
    if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
    if (e.phase === 'introspection') {
      for (const pool of ['accumulation', 'hivemind', 'blueprint']) {
        e.pickPoolCard(pool, 0);
        e.pickPoolCard(pool, 1);
      }
      e.confirmIntrospectionPools();
    }
    if (e.phase === 'contemplation') {
      const nextDir = GAME.directives[e.windowNum % GAME.directives.length].id;
      e.chooseDirective(nextDir);
      e.phase = 'accumulation';
      e.phaseTime = 0;
    }
    if (tick === 100) e.placePriorityPing(e.bivouacs[0].x + 0.06, e.bivouacs[0].y + 0.04, 1, true);
    if (tick === 500) e.placePriorityPing(e.bivouacs[0].x - 0.08, e.bivouacs[0].y + 0.05, 2, true);
    if (tick === 1000) e.setDoctrine(2, 1);
    if (tick === 1500) e.placePriorityPing(e.bivouacs[0].x + 0.10, e.bivouacs[0].y - 0.06, 0, true);

    e.step(0.1);
    if (SNAPSHOT_TICKS.has(tick)) {
      hashEngineSnapshot(h, e, tick);
    }
  }
  const elapsedMs = performance.now() - t0;
  return { hash: h.digest(), msPerStep: +(elapsedMs / GOLDEN_TICKS).toFixed(3), elapsedMs: +elapsedMs.toFixed(1) };
}

function makeMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    keys() { return Array.from(map.keys()); }
  };
}

let passed = 0;
function check(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = +(performance.now() - t0).toFixed(1);
  passed++;
  console.log(`[PASS] ${name} (${ms}ms)`);
}

// 1. Public exports contract check
check('A20-01 src/sim.js exports all M1 public symbols', () => {
  assert.equal(typeof NMBEngine, 'function');
  assert.equal(typeof createRng, 'function');
  assert.equal(typeof samplePlanetGeography, 'function');
  assert.equal(typeof SIM_X_ASPECT, 'number');
  for (const sym of [
    CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
    OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
    ROLE_COLLECTION, ROLE_EXPANSION, ROLE_AGGRESSION, ROLE_CONSOLIDATION, ROLE_IMPROVISATION,
    ACT_IDLE, ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
    CARGO_ENERGY, CARGO_SALVAGE
  ]) {
    assert.equal(typeof sym, 'number');
  }
});

// 2. Named RNG stream isolation
check('A20-02 Named RNG streams (7 streams) are strictly isolated', () => {
  const a = new NMBEngine(777777, GAME.presets.standard);
  const b = new NMBEngine(777777, GAME.presets.standard);
  for (let i = 0; i < 50; i++) {
    a.rng.swarm();
    a.rng.space();
  }
  for (const name of ['world', 'improv', 'combat', 'weather', 'draft']) {
    for (let k = 0; k < 20; k++) {
      assert.equal(a.rng[name](), b.rng[name](), `Stream ${name} diverged at roll ${k}`);
    }
  }
  for (let k = 0; k < 20; k++) {
    assert.equal(a.rand(), b.rand(), `Alias rand() diverged at roll ${k}`);
  }
});

// 3. Deterministic RNG save/reload round-trip
check('A20-03 Save v2 serializes and restores all 7 named RNG cursors bit-identically', () => {
  assert.equal(GAME.saveKey, 'nmb-von-neumann-v1');
  const a = new NMBEngine(888123, GAME.presets.standard);
  a.skipIntro();
  a.chooseDirective('collection');
  a.phase = 'accumulation';
  for (let t = 0; t < 200; t++) a.step(0.1);
  const counts = { world: 3, improv: 7, combat: 11, swarm: 13, weather: 17, draft: 19, space: 23 };
  for (const [k, n] of Object.entries(counts)) {
    for (let i = 0; i < n; i++) a.rng[k]();
  }
  const raw = a.serialize();
  const parsed = JSON.parse(raw);
  assert.equal(parsed.v, 2);
  assert.ok(parsed.rngState && typeof parsed.rngState === 'object');
  for (const k of ['main', 'world', 'improv', 'combat', 'swarm', 'weather', 'draft', 'space']) {
    assert.ok(Number.isInteger(parsed.rngState[k]) && parsed.rngState[k] >= 0);
  }
  const b = NMBEngine.safeLoad(raw);
  assert.ok(b instanceof NMBEngine);
  for (const k of ['world', 'improv', 'combat', 'swarm', 'weather', 'draft', 'space']) {
    for (let i = 0; i < 20; i++) {
      assert.equal(b.rng[k](), a.rng[k](), `Reloaded rng.${k} diverged at roll ${i}`);
    }
  }
});

// 4. v: 1 backup to <saveKey>.v1-backup-<ts>, E6 corrupt backup, legacy key non-interference, throwing storage
check('A20-04 v1 save archives to <saveKey>.v1-backup-<ts> & initializes clean v2 without throwing (E18/E6)', () => {
  const v1Raw = JSON.stringify({ v: 1, seed: 12345, windowNum: 4, resources: { common: 999 } });
  assert.equal(NMBEngine.safeLoad(v1Raw), null, 'safeLoad must reject v: 1 payloads');

  const storage = makeMockStorage({
    [GAME.saveKey]: v1Raw,
    'nmb-progression-v1': '{"legacy":true}'
  });
  const res = NMBEngine.loadFromStorage(storage, {
    now: () => 1733850000000,
    createFresh: () => new NMBEngine(55555, GAME.presets.standard)
  });
  assert.equal(res.status, 'v1_backed_up');
  assert.equal(res.backupKey, 'nmb-von-neumann-v1.v1-backup-1733850000000');
  assert.equal(storage.getItem(res.backupKey), v1Raw);
  assert.ok(res.engine instanceof NMBEngine);
  assert.equal(JSON.parse(storage.getItem(GAME.saveKey)).v, 2);
  assert.equal(storage.getItem('nmb-progression-v1'), '{"legacy":true}');
  assert.equal(storage.keys().some(k => k.includes('.corrupt-')), false);

  // Corrupt JSON backup
  const corruptStorage = makeMockStorage({ [GAME.saveKey]: '{bad json' });
  const cRes = NMBEngine.loadFromStorage(corruptStorage, {
    now: () => 1733850001111,
    createFresh: () => new NMBEngine(55556, GAME.presets.standard)
  });
  assert.equal(cRes.status, 'corrupt_backed_up');
  assert.equal(cRes.backupKey, 'nmb-von-neumann-v1.corrupt-1733850001111'); // gitleaks:allow (a storage key name, not a secret; the Administrator, 2026-12-21)
  assert.equal(corruptStorage.getItem(cRes.backupKey), '{bad json');
  assert.ok(cRes.engine instanceof NMBEngine);
  assert.equal(JSON.parse(corruptStorage.getItem(GAME.saveKey)).v, 2);

  // Partial QuotaExceededError on backup setItem only (v: 1): must preserve original save untouched & report v1_backup_failed
  const partialQuotaV1 = (() => {
    const map = new Map([[GAME.saveKey, v1Raw]]);
    return {
      getItem(k) { return map.has(k) ? map.get(k) : null; },
      setItem(k, v) {
        if (k.includes('.v1-backup-')) throw new Error('QuotaExceededError');
        map.set(k, String(v));
      },
      removeItem(k) { map.delete(k); },
      keys() { return Array.from(map.keys()); }
    };
  })();
  const pqV1Res = NMBEngine.loadFromStorage(partialQuotaV1, {
    now: () => 1733850002000,
    createFresh: () => new NMBEngine(55558, GAME.presets.standard)
  });
  assert.equal(pqV1Res.status, 'v1_backup_failed');
  assert.equal(pqV1Res.backupKey, null);
  assert.equal(partialQuotaV1.getItem(GAME.saveKey), v1Raw, 'Original v1 save must remain untouched when backup fails');
  assert.ok(pqV1Res.engine instanceof NMBEngine);

  // Partial QuotaExceededError on backup setItem only (corrupt): must preserve original save untouched & report corrupt_backup_failed
  const partialQuotaCorrupt = (() => {
    const map = new Map([[GAME.saveKey, '{bad json']]);
    return {
      getItem(k) { return map.has(k) ? map.get(k) : null; },
      setItem(k, v) {
        if (k.includes('.corrupt-')) throw new Error('QuotaExceededError');
        map.set(k, String(v));
      },
      removeItem(k) { map.delete(k); },
      keys() { return Array.from(map.keys()); }
    };
  })();
  const pqCorruptRes = NMBEngine.loadFromStorage(partialQuotaCorrupt, {
    now: () => 1733850002001,
    createFresh: () => new NMBEngine(55559, GAME.presets.standard)
  });
  assert.equal(pqCorruptRes.status, 'corrupt_backup_failed');
  assert.equal(pqCorruptRes.backupKey, null);
  assert.equal(partialQuotaCorrupt.getItem(GAME.saveKey), '{bad json', 'Original corrupt save must remain untouched when backup fails');
  assert.ok(pqCorruptRes.engine instanceof NMBEngine);

  // Backup key collision at identical now() timestamp must append -1, -2 suffix without overwriting prior backups
  const v1RawA = JSON.stringify({ v: 1, seed: 111, windowNum: 2 });
  const v1RawB = JSON.stringify({ v: 1, seed: 222, windowNum: 3 });
  const v1RawC = JSON.stringify({ v: 1, seed: 333, windowNum: 4 });
  const tsCol = 1733850003333;
  const colStorage = makeMockStorage({
    [GAME.saveKey]: v1RawB,
    [`${GAME.saveKey}.v1-backup-${tsCol}`]: v1RawA
  });
  const colRes1 = NMBEngine.loadFromStorage(colStorage, {
    now: () => tsCol,
    createFresh: () => new NMBEngine(55560, GAME.presets.standard)
  });
  assert.equal(colRes1.status, 'v1_backed_up');
  assert.equal(colRes1.backupKey, `${GAME.saveKey}.v1-backup-${tsCol}-1`);
  assert.equal(colStorage.getItem(`${GAME.saveKey}.v1-backup-${tsCol}`), v1RawA, 'Existing backup must not be overwritten');
  assert.equal(colStorage.getItem(colRes1.backupKey), v1RawB);
  colStorage.setItem(GAME.saveKey, v1RawC);
  const colRes2 = NMBEngine.loadFromStorage(colStorage, {
    now: () => tsCol,
    createFresh: () => new NMBEngine(55561, GAME.presets.standard)
  });
  assert.equal(colRes2.status, 'v1_backed_up');
  assert.equal(colRes2.backupKey, `${GAME.saveKey}.v1-backup-${tsCol}-2`);
  assert.equal(colStorage.getItem(colRes2.backupKey), v1RawC);

  // Throwing storage safety
  const throwingStorage = {
    getItem() { throw new Error('QuotaExceededError'); },
    setItem() { throw new Error('QuotaExceededError'); },
    removeItem() { throw new Error('QuotaExceededError'); }
  };
  const tRes = NMBEngine.loadFromStorage(throwingStorage, {
    createFresh: () => new NMBEngine(55557, GAME.presets.standard)
  });
  assert.equal(tRes.status, 'empty');
  assert.ok(tRes.engine instanceof NMBEngine);
});

// 5. Strict v: 2 field clamping
check('A20-05 v2 safeLoad strictly clamps hostile/NaN/out-of-range M2 fields', () => {
  const base = new NMBEngine(333444, GAME.presets.standard);
  const bad = JSON.parse(base.serialize());
  bad.exhaustion = 4.5;
  bad.aggressionStreak = -9;
  bad.gambleFailStreak = 999;
  bad.failureSchemaXpThisWindow = 250;
  bad.fragmentationMemory = -50;
  bad.convergenceState = 'hacked';
  bad.convergenceRoute = 'invalid';
  bad.bankedIntrospections = 99;
  bad.bankedDraftQueue = [
    { windowNum: 1, era: 'early' },
    { windowNum: -5, era: 'bogus' },
    { windowNum: 5, era: 'mid' },
    { windowNum: 8, era: 'late' },
    { windowNum: 9, era: 'late' },
    { windowNum: 10, era: 'late' }
  ];
  bad.currentDraftEra = 'nonsense';
  bad.rngState = { main: NaN, world: 0, combat: -1, swarm: Infinity };
  // Hostile rival mods, assimilatedBy, node.owner, caches[].faction, and probeHist string-Infinity
  if (Array.isArray(bad.rivals) && bad.rivals.length > 0) {
    bad.rivals[0].mods = {
      ...(bad.rivals[0].mods || {}),
      combatMult: 1e9,
      speedBonus: -1e9,
      repMult: 1e300,
      harvestFlat: -500
    };
    bad.rivals[0].assimilatedBy = 99999;
  }
  if (Array.isArray(bad.nodeState) && bad.nodeState.length >= 2) {
    bad.nodeState[0][1] = 1e9;
    bad.nodeState[1][1] = -1e9;
  }
  bad.caches = [
    { x: 0, y: 0, stored: 10, cap: 120, faction: 'evil' },
    { x: 0.01, y: 0.01, stored: 10, cap: 120, faction: 9999 }
  ];
  bad.probeHist = new Array(30).fill(0);
  bad.probeHist[0] = '1e500';
  bad.probeHist[1] = 12;

  const reloaded = NMBEngine.safeLoad(JSON.stringify(bad));
  assert.ok(reloaded instanceof NMBEngine);
  assert.equal(reloaded.exhaustion, 1);
  assert.equal(reloaded.aggressionStreak, 0);
  assert.equal(reloaded.gambleFailStreak, 20);
  assert.equal(reloaded.failureSchemaXpThisWindow, 40);
  assert.equal(reloaded.fragmentationMemory, 0);
  assert.equal(reloaded.convergenceState, 'contested');
  assert.equal(reloaded.convergenceRoute, null);
  assert.equal(reloaded.bankedDraftQueue.length, GAME.memory.maxBankedIntrospections);
  assert.equal(reloaded.bankedIntrospections, GAME.memory.maxBankedIntrospections);
  for (const item of reloaded.bankedDraftQueue) {
    assert.ok(['early', 'mid', 'late'].includes(item.era));
    assert.ok(item.windowNum >= 1 && item.windowNum <= 9999);
  }
  assert.ok(['early', 'mid', 'late'].includes(reloaded.currentDraftEra));
  for (const k of ['world', 'improv', 'combat', 'swarm', 'weather', 'draft', 'space']) {
    const v = reloaded.rng[k]();
    assert.ok(Number.isFinite(v) && v >= 0 && v < 1);
  }
  const maxFac = reloaded.rivals.length;
  if (reloaded.rivals.length > 0) {
    assert.ok(reloaded.rivals[0].mods.combatMult >= 0.35 && reloaded.rivals[0].mods.combatMult <= 12);
    assert.ok(reloaded.rivals[0].mods.speedBonus >= -0.45 && reloaded.rivals[0].mods.speedBonus <= 3.0);
    assert.ok(reloaded.rivals[0].mods.repMult >= 0.4 && reloaded.rivals[0].mods.repMult <= 12);
    assert.ok(reloaded.rivals[0].mods.harvestFlat >= 0 && reloaded.rivals[0].mods.harvestFlat <= 20);
    assert.equal(reloaded.rivals[0].assimilatedBy, maxFac);
  }
  assert.equal(reloaded.nodes[0].owner, maxFac);
  assert.equal(reloaded.nodes[1].owner, -1);
  assert.equal(reloaded.caches[0].faction, 0);
  assert.equal(reloaded.caches[1].faction, maxFac);
  assert.ok(reloaded.playerProbeCount >= 12, `probeHist "1e500" must not wipe valid probe counts (got ${reloaded.playerProbeCount})`);
});

// 6. Golden-Hash determinism harness (3 seeds x 3,000 ticks)
const computedHashes = {};
check('A20-06 Golden Hash determinism (3 seeds x 3,000 ticks binary SHA-256)', () => {
  for (const seed of GOLDEN_SEEDS) {
    const r1 = runGoldenSeed(seed);
    const r2 = runGoldenSeed(seed);
    assert.equal(r1.hash, r2.hash, `Non-deterministic Golden Hash on seed ${seed}`);
    computedHashes[seed] = r1.hash;
    console.log(`  GOLDEN[${seed}] = ${r1.hash} (${r1.msPerStep} ms/step, ${r1.elapsedMs}ms)`);
    if (FROZEN_GOLDEN_HASHES) {
      assert.equal(
        r1.hash,
        FROZEN_GOLDEN_HASHES[seed],
        `Golden Hash mismatch on seed ${seed}: got ${r1.hash}, expected ${FROZEN_GOLDEN_HASHES[seed]}`
      );
    }
  }
});

// 7. Static zero-circular-import & 1-line facade check (Wave A1)
check('A20-07 src/sim/*.js has 0 circular imports & src/sim.js is a 1-line re-export', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(__dirname, '..');
  const simFacade = fs.readFileSync(path.join(repoRoot, 'src/sim.js'), 'utf8').trim();
  assert.equal(simFacade, "export * from './sim/index.js';", 'src/sim.js must be a 1-line re-export of ./sim/index.js');

  const expectedFiles = [
    'state.js', 'rng.js', 'grid.js', 'probes.js', 'swarm.js',
    'combat.js', 'economy.js', 'convergence.js', 'events.js', 'save.js', 'index.js'
  ];
  const simDir = path.join(repoRoot, 'src/sim');
  const graph = new Map();
  for (const fname of expectedFiles) {
    const full = path.join(simDir, fname);
    assert.ok(fs.existsSync(full), `Missing expected module src/sim/${fname}`);
    const content = fs.readFileSync(full, 'utf8');
    const deps = [];
    const re = /^(?:import|export)\s+[\s\S]*?from\s+['"](\.\/[^'"]+)['"]/gm;
    let m;
    while ((m = re.exec(content)) !== null) {
      deps.push(m[1].replace(/^\.\//, ''));
    }
    graph.set(fname, deps);
  }

  // DFS cycle detection (0 = unvisited, 1 = visiting, 2 = done)
  const color = new Map();
  const stack = [];
  function dfs(node) {
    color.set(node, 1);
    stack.push(node);
    for (const next of (graph.get(node) || [])) {
      const c = color.get(next) || 0;
      if (c === 1) {
        const cyc = stack.slice(stack.indexOf(next)).concat(next).join(' -> ');
        assert.fail(`Circular import detected in src/sim/: ${cyc}`);
      }
      if (c === 0) dfs(next);
    }
    stack.pop();
    color.set(node, 2);
  }
  for (const fname of expectedFiles) {
    if ((color.get(fname) || 0) === 0) dfs(fname);
  }
});

// 8. Save/reload mid-banked-draft preserves pendingWindowAdvance (M1 Iter 3)
check('A20-08 Save/reload mid-banked-draft preserves pendingWindowAdvance and advances windowNum', () => {
  const eng = new NMBEngine(20261209, GAME.presets.standard);
  eng.skipIntro();
  eng.chooseDirective('expand');
  eng.windowNum = 2;
  eng.bankedDraftQueue = [{ windowNum: 1, era: 'early' }];
  eng.bankedIntrospections = 1;
  eng._enterIntrospection();
  assert.equal(eng.phase, 'introspection');
  assert.equal(eng._internal.currentDraftIsBanked, false);

  // Confirm live window-end draft -> enters banked draft with pendingWindowAdvance = true
  eng.introspectionPicks = { accumulation: [0, 1], hivemind: [0, 1], blueprint: [2, 3] };
  assert.equal(eng.confirmIntrospectionPools(), true);
  assert.equal(eng.phase, 'introspection');
  assert.equal(eng.windowNum, 2);
  assert.equal(eng._internal.currentDraftIsBanked, true);
  assert.equal(eng._internal.pendingWindowAdvance, true);

  // Save and reload mid-banked-draft
  const raw = eng.serialize();
  const parsed = JSON.parse(raw);
  assert.equal(parsed._pendingWindowAdvance, true);
  assert.equal(parsed._currentDraftIsBanked, true);
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded instanceof NMBEngine);
  assert.equal(loaded.phase, 'introspection');
  assert.equal(loaded.windowNum, 2);
  assert.equal(loaded._internal.currentDraftIsBanked, true);
  assert.equal(loaded._internal.pendingWindowAdvance, true);

  // Confirm final banked draft on reloaded engine -> must advance windowNum 2 -> 3
  loaded.introspectionPicks = { accumulation: [0, 1], hivemind: [0, 1], blueprint: [2, 3] };
  assert.equal(loaded.confirmIntrospectionPools(), true);
  assert.equal(loaded.windowNum, 3, 'Expected windowNum to advance 2 -> 3 after confirming final banked draft post-reload');
  assert.equal(loaded._internal.pendingWindowAdvance, false);
  assert.equal(loaded._internal.currentDraftIsBanked, false);
});

// 9. V8 fast-properties headroom guard (<= 268 own properties after 600 ticks)
check('A20-09 NMBEngine stays <= 268 own properties after 600 ticks (V8 Fast Properties guard)', () => {
  const e = new NMBEngine(20261209);
  const initKeys = Object.keys(e).length;
  e.skipIntro();
  e.chooseDirective('expand');
  for (let i = 0; i < 600; i++) e.step(0.1);
  const runtimeKeys = Object.keys(e).length;
  assert.ok(
    runtimeKeys <= 268,
    `NMBEngine own-property count (${runtimeKeys}) exceeded V8 fast-properties ceiling (268)! Group internal fields into this._internal.`
  );
  assert.equal(
    runtimeKeys,
    initKeys,
    `NMBEngine dynamically added ${runtimeKeys - initKeys} own properties during simulation (init=${initKeys}, runtime=${runtimeKeys})`
  );
  const loaded = NMBEngine.safeLoad(e.serialize());
  assert.ok(loaded instanceof NMBEngine);
  const loadedKeys = Object.keys(loaded).length;
  assert.equal(
    loadedKeys,
    initKeys,
    `NMBEngine.safeLoad() own-property count (${loadedKeys}) drifted from initKeys (${initKeys})`
  );
});

// 10. Hostile v: 2 save with omitted/null m2 or m2.rawMods cannot bypass Wave A2 soft-caps (R28/E18)
check('A20-10 Hostile v:2 save with omitted/null m2 or m2.rawMods recomputes Wave A2 soft-caps & preserves key parity', () => {
  const base = new NMBEngine(12345);
  const initKeys = Object.keys(base).length;
  const raw = base.serialize();

  // Case A: delete d.m2 entirely with inflated d.mods
  const dA = JSON.parse(raw);
  delete dA.m2;
  dA.mods.repMult = 12;
  dA.mods.combatMult = 12;
  dA.mods.soldierCombatMult = 12;
  dA.mods.energyDrainCut = 0.6;
  dA.mods.harvestFlat = 20;
  dA.mods.speedBonus = 3.0;
  const loadedA = NMBEngine.safeLoad(JSON.stringify(dA));
  assert.ok(loadedA instanceof NMBEngine);
  assert.ok(loadedA.mods.repMult <= 2.0, `Expected repMult <= 2.0, got ${loadedA.mods.repMult}`);
  assert.ok(loadedA.mods.combatMult <= 2.2, `Expected combatMult <= 2.2, got ${loadedA.mods.combatMult}`);
  assert.ok(loadedA.mods.energyDrainCut <= 0.45, `Expected energyDrainCut <= 0.45, got ${loadedA.mods.energyDrainCut}`);
  assert.ok(loadedA.mods.harvestFlat <= 1.2, `Expected harvestFlat <= 1.2, got ${loadedA.mods.harvestFlat}`);
  assert.ok(loadedA.mods.speedBonus <= 0.80, `Expected speedBonus <= 0.80, got ${loadedA.mods.speedBonus}`);
  assert.equal(Object.keys(loadedA).length, initKeys, 'Key parity preserved after omitted-m2 load');

  // Case B: d.m2.rawMods = null with inflated d.mods
  const dB = JSON.parse(raw);
  dB.m2.rawMods = null;
  dB.mods.repMult = 12;
  dB.mods.combatMult = 12;
  dB.mods.energyDrainCut = 0.6;
  const loadedB = NMBEngine.safeLoad(JSON.stringify(dB));
  assert.ok(loadedB instanceof NMBEngine);
  assert.ok(loadedB.mods.repMult <= 2.0, `Expected repMult <= 2.0, got ${loadedB.mods.repMult}`);
  assert.ok(loadedB.mods.combatMult <= 2.2, `Expected combatMult <= 2.2, got ${loadedB.mods.combatMult}`);
  assert.ok(loadedB.mods.energyDrainCut <= 0.45, `Expected energyDrainCut <= 0.45, got ${loadedB.mods.energyDrainCut}`);
  assert.equal(Object.keys(loadedB).length, initKeys, 'Key parity preserved after null-rawMods load');
});

console.log(`ALL_M2_SPLIT_SAVE_TESTS_PASS (${passed}/10)`);
