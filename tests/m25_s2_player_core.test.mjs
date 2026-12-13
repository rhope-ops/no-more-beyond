// M2.5 S2 "Player core" live test: builds the engine as the game does (new NMBEngine(seed, { m25: true })),
// gives the player inputs through the engine methods the radial menu calls, advances the world with
// engine.step (the game loop) and checks what the loop did: Focal Coherence (R47), Quorum Call (R48),
// Avatar (R49), Living Chains and the Whip-Sling (R55), the R44 finite-mass guards and the flag-off contract.
// Setup only grants resources / unlocks and places probes; the S2 effects come from the step.
// Run: node tests/m25_s2_player_core.test.mjs
import assert from 'node:assert/strict';
import { NMBEngine, computeUnifiedBandwidth, CELLFX_FC, CELLFX_AVATAR } from '../src/sim.js';
import { GAME } from '../src/catalog.js';

// Flag-off signature of the S2-13 run, refreshed after M1 R6/R8 plasticity & 3-lane traffic updates + Phase 5 equal-parity 0.30 off-caste deployedAggro weighting (deterministic & zero M2.5 state).
const FLAG_OFF_SIG = 'introspection|1|100|952.908355185|254.208037797|397.852239355|40.980000000|6.904000000|130.985728082|0|1';

let passed = 0;
function test(name, fn) { const t0 = performance.now(); fn(); console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(0)}ms)`); passed++; }

function makeWorld(seed, extra = {}) {
  const e = new NMBEngine(seed, { m25: true, ...extra });
  e.step(0.05);
  e.phase = 'accumulation';
  e.directiveLocked = true; e.directivePrompt = false;
  return e;
}
function hold(e) { // keep the window open and the Core alive; no decision prompt pauses the loop
  e.phaseTime = 0; e.coreHp = Math.max(e.coreHp, 50);
  if (e.miraclePrompt) e.resolveMiracleChoice('self');
  if (e.collapsePrompt) e.collapsePrompt = null;
}
function zeroRes(e) { for (const r of GAME.resources) e.resources[r.id] = 0; }
function countFx(e, bit) { let n = 0; for (const v of e.m25.presence.cellFx) if (v & bit) n++; return n; }
function spyOn(e, name) { // observe calls without changing them
  const calls = [];
  const orig = e[name];
  e[name] = function (...a) { const r = orig.apply(this, a); calls.push({ args: a, ret: r }); return r; };
  return calls;
}

// ---------- R47 Focal Coherence ----------
test('S2-01 R47 Focal Coherence: activation pays the 3 s fee, bakes CELLFX_FC, drains Energy and Q each tick', () => {
  const e = makeWorld(20261209);
  const b = e.bivouacs[0];
  const pr = e.m25.presence;
  e.energy = 1; // short of the fee
  assert.equal(e.activateFocalCoherence(b.x, b.y), false, 'refused when Energy cannot pay the fee');
  pr.fcQ[0] = 0;
  e.energy = e.energyCap;
  assert.equal(e.activateFocalCoherence(b.x, b.y), false, 'refused when Q == 0');
  pr.fcQ[0] = 300;
  const r = GAME.m25Config.fcRadiusDefault;
  const upkeep = 0.50 + 4.0 * (r / 0.22) ** 2;
  const e0 = e.energy;
  assert.equal(e.activateFocalCoherence(b.x, b.y), true);
  assert.ok(Math.abs((e0 - e.energy) - 3 * upkeep) < 1e-9, 'fee = 3 s of upkeep');
  assert.equal(pr.fcActive[0], 1);
  const fcCells = countFx(e, CELLFX_FC);
  assert.ok(fcCells >= 20 && fcCells <= 60, 'circle of radius 0.11 baked into cellFx: ' + fcCells);
  // Energy drain: twin world (same seed, same inputs) without the circle; one step apart
  const twin = makeWorld(20261209);
  twin.energy = e.energy;
  pr.fcKappaQ[0] = 0;
  const q0 = pr.fcQ[0];
  e.step(0.1); twin.step(0.1);
  assert.ok(Math.abs((twin.energy - e.energy) - upkeep * 0.1) < 1e-6, `upkeep drained: ${twin.energy - e.energy} vs ${upkeep * 0.1}`);
  assert.equal(pr.fcQ[0], q0 - 1, 'Q drains 1 per tick in the field');
  for (let s = 0; s < 40; s++) { hold(e); e.energy = e.energyCap; e.step(0.1); }
  assert.ok(e.m25.player.fcBonus > 0, 'effBonus = kappa * s * g stored');
  assert.ok(e._m25FcBonusAt(b.x, b.y) > 0, 'probes inside the circle get the bonus');
  assert.equal(e._m25FcBonusAt(b.x + 0.5, b.y), 0, 'probes outside get none');
});

test('S2-02 R47 forced release at Q == 0 with a 60-tick tail clears only the FC bits', () => {
  const e = makeWorld(31337);
  const b = e.bivouacs[0];
  const pr = e.m25.presence;
  e.energy = e.energyCap;
  assert.ok(e.activateFocalCoherence(b.x, b.y));
  const other = (b.y > 0 ? 0 : 47) * 64 + 5; // a cell far from the circle
  pr.cellFx[other] |= 4; // another bit (quarry cover) must survive the release
  pr.fcQ[0] = 3;
  let releasedAt = -1;
  for (let s = 0; s < 10 && releasedAt < 0; s++) {
    hold(e); e.energy = e.energyCap; e.step(0.1);
    if (pr.fcActive[0] === 0) releasedAt = s;
  }
  assert.ok(releasedAt >= 0, 'released');
  assert.equal(pr.fcQ[0], 0);
  assert.equal(pr.fcTailTicks[0], 60, '6 s tail');
  assert.equal(countFx(e, CELLFX_FC), 0, 'FC bits cleared');
  assert.ok(pr.cellFx[other] & 4, 'other cellFx bits untouched');
  hold(e); e.step(0.1);
  assert.equal(pr.fcTailTicks[0], 59, 'tail counts down');
});

test('S2-03 R47 release when Energy cannot pay the upkeep', () => {
  const e = makeWorld(4242);
  const b = e.bivouacs[0];
  e.energy = e.energyCap;
  assert.ok(e.activateFocalCoherence(b.x, b.y, 0.22));
  let released = false;
  for (let s = 0; s < 20 && !released; s++) {
    hold(e);
    e.energy = 0; e.energyNet = 0; e.energyIn = 0;
    e.step(0.1);
    released = e.m25.presence.fcActive[0] === 0;
  }
  assert.ok(released, 'circle released once Energy ran out');
  assert.equal(countFx(e, CELLFX_FC), 0);
});

// ---------- R48 Quorum Call ----------
function quorumWorld(seed, risk, tierRes) {
  const e = makeWorld(seed);
  zeroRes(e);
  Object.assign(e.resources, tierRes);
  e.riskIdx = risk;
  return e;
}
const TIER2 = { common: 7.4, uncommon: 1.5 };
const TIER3 = { common: 9.6, uncommon: 2.0, rare: 1.2 };

test('S2-04 R48 Quorum Call: helpers gather, the assembly works, one probe of the tier spawns at the centre', () => {
  const e = quorumWorld(9001, 1, TIER2);
  const b = e.bivouacs[0];
  const cx = b.x + 0.03, cy = b.y;
  for (let i = 0; i < 20; i++) e.spawnProbe(cx, cy, 0, 1, 0); // 21 probes -> 8% cap = 1 helper
  const s = e.openQuorumCall(cx, cy);
  assert.ok(s >= 0 && s < 16, 'slot opened');
  const co = e.m25.coop;
  assert.equal(co.asmTier[s], 2, 'highest affordable tier (MK-II)');
  assert.equal(co.asmNeed[s], 1);
  assert.ok(e.resources.common < 1e-9 && e.resources.uncommon < 1e-9, 'cost escrowed at open');
  const spawns = spyOn(e, 'spawnProbe');
  let sawAssemble = false;
  let done = -1;
  for (let t = 0; t < 400 && done < 0; t++) {
    hold(e); e.energy = e.energyCap;
    const n0 = spawns.length;
    e.step(0.1);
    if (co.asmState[s] === 2) { sawAssemble = true; assert.equal(co.asmHave[s], 1, 'have = need before assembly'); }
    if (co.asmState[s] === 0) {
      done = t;
      const mine = spawns.slice(n0).filter(c => c.args[3] === 2 && Math.abs(c.args[0] - cx) < 1e-6 && Math.abs(c.args[1] - cy) < 1e-6);
      assert.equal(mine.length, 1, 'exactly one MK-II probe spawned at the centre');
      assert.equal(mine[0].args[4], 0, 'player faction');
      const idx = mine[0].ret;
      assert.ok(idx >= 0 && e.alive[idx] && e.faction[idx] === 0 && e.tier[idx] === 2, 'the probe is alive in the pool');
    }
  }
  assert.ok(sawAssemble, 'went through ASSEMBLE');
  assert.ok(done >= 0, 'completed');
});

test('S2-05 R48 timeout: Conservative packs a Seed; the Seed expires with a 50% refund', () => {
  const e = quorumWorld(9002, 0, TIER3);
  const far = { x: e.bivouacs[0].x + 0.6, y: -e.bivouacs[0].y * 0.5 }; // no player probes there
  const s = e.openQuorumCall(far.x, far.y);
  assert.ok(s >= 0);
  const co = e.m25.coop;
  assert.equal(co.asmTier[s], 3);
  let seeded = false;
  for (let t = 0; t < 700 && !seeded; t++) { hold(e); e.step(0.1); seeded = co.asmState[s] === 3; }
  assert.ok(seeded, 'Seed packed at the deadline');
  assert.equal(co.facSeedCount[0], 1);
  // the Seed lives 1800 ticks; jump its deadline (setup) and let the loop expire it
  co.asmDeadline[s] = e.m25.tick + 1;
  for (let p = 0; p < e.maxProbes; p++) if (e.alive[p] && e.faction[p] === 0) e.killProbe(p); // no deliveries this step
  const rare0 = e.resources.rare;
  hold(e); e.step(0.1);
  assert.equal(co.asmState[s], 0, 'slot freed');
  assert.equal(co.facSeedCount[0], 0);
  assert.ok(Math.abs((e.resources.rare - rare0) - 0.6) < 1e-9, '50% of the 1.2 Rare escrow refunded: ' + (e.resources.rare - rare0));
});

test('S2-06 R48 timeout: Bold forces a solo build (Anomaly chance = Fidelity loss)', () => {
  const e = quorumWorld(9003, 2, TIER2);
  const far = { x: e.bivouacs[0].x + 0.6, y: -e.bivouacs[0].y * 0.5 };
  const s = e.openQuorumCall(far.x, far.y);
  assert.ok(s >= 0);
  const co = e.m25.coop;
  assert.equal(co.asmPosture[s], 2);
  const spawns = spyOn(e, 'spawnProbe');
  let done = false;
  for (let t = 0; t < 700 && !done; t++) { hold(e); e.step(0.1); done = co.asmState[s] === 0; }
  assert.ok(done, 'completed at the deadline without helpers');
  const solo = spawns.filter(c => c.args[3] === 2 && Math.abs(c.args[0] - far.x) < 1e-6);
  assert.equal(solo.length, 1, 'one solo probe');
  assert.ok(solo[0].args[5] === 0 || solo[0].args[5] === 3, 'outcome Normal or Anomaly');
});

test('S2-07 R48 timeout with 2 Seeds alive cancels and refunds 90%; a Quorum Call on a Seed resumes it', () => {
  const e = quorumWorld(9004, 0, TIER3);
  const co = e.m25.coop;
  const b = e.bivouacs[0];
  const pts = [[b.x + 0.5, -0.5], [b.x + 0.6, -0.4], [b.x + 0.7, -0.3]];
  const slots = [];
  for (const [x, y] of pts) { Object.assign(e.resources, TIER3); slots.push(e.openQuorumCall(x, y)); }
  assert.ok(slots.every(s => s >= 0));
  const dl = co.asmDeadline[slots[2]];
  assert.equal(co.asmDeadline[slots[0]], dl, 'same gather window');
  for (let t = 0; t < 700 && e.m25.tick < dl - 1; t++) { hold(e); e.step(0.1); }
  for (let p = 0; p < e.maxProbes; p++) if (e.alive[p] && e.faction[p] === 0) e.killProbe(p); // no deliveries this step
  const rare0 = e.resources.rare;
  hold(e); e.step(0.1);
  assert.equal(co.facSeedCount[0], 2, 'two Seeds');
  assert.equal(co.asmState[slots[2]], 0, 'third call cancelled');
  assert.ok(Math.abs((e.resources.rare - rare0) - 1.08) < 1e-9, '90% of 1.2 Rare refunded: ' + (e.resources.rare - rare0));
  const r = e.openQuorumCall(pts[0][0], pts[0][1]);
  assert.equal(r, slots[0], 'Quorum Call on the Seed cell resumes that slot');
  assert.equal(co.asmState[r], 1);
  assert.equal(co.asmHave[r], 0);
  assert.equal(co.facSeedCount[0], 1);
});

// ---------- R49 Avatar ----------
test('S2-08 R49 Avatar: preview, manifest through the loop (both avAlive = 1, U includes b_AV, Memory lock used), reabsorb', () => {
  const e = makeWorld(777);
  const b = e.bivouacs[0];
  const cx = b.x + 0.02, cy = b.y;
  for (let i = 0; i < 150; i++) e.spawnProbe(cx, cy, 0, 1, 0);
  const pv = e.previewAvatarImprint(cx, cy);
  assert.ok(pv.aspectIdx >= 0 && pv.aspectIdx <= 4 && pv.share > 0 && pv.share <= 1);
  assert.equal(pv.aspectIdx, 0, 'a collector ring previews Quarry Sovereign');
  zeroRes(e);
  assert.equal(e.manifestAvatar(cx, cy), -1, 'refused without Exotic and Nevenite');
  e.resources.exotic = 8; e.resources.nevenite = 2;
  const used0 = e.getArchiveUsed();
  const s = e.manifestAvatar(cx, cy);
  assert.ok(s >= 0, 'Avatar assembly opened');
  assert.equal(e.resources.exotic, 0); assert.equal(e.resources.nevenite, 0);
  const co = e.m25.coop, pr = e.m25.presence;
  assert.equal(co.asmNeed[s], 10);
  for (let t = 0; t < 400 && !co.avAlive[0]; t++) { hold(e); e.energy = e.energyCap; e.step(0.1); }
  assert.equal(co.avAlive[0], 1, 'coop.avAlive');
  assert.equal(pr.avAlive[0], 1, 'presence.avAlive');
  assert.equal(co.avAspect[0], pv.aspectIdx, 'aspect locked at open');
  assert.ok(countFx(e, CELLFX_AVATAR) > 0, 'aura baked');
  const lock = co.avMemLock[0];
  assert.ok(lock >= 35 && lock <= 50);
  assert.equal(e.getArchiveUsed() - used0, lock, 'Memory lock counts as used');
  hold(e); e.step(0.1);
  const ping = e.getGlobalAttentionUsed();
  const want = computeUnifiedBandwidth(ping, false, 0.11, pr.fcTailTicks[0], true, pr.avIsVanguard[0] === 1).U;
  assert.ok(Math.abs(pr.lastU - want) < 1e-12 && pr.lastU - ping >= 0.10 - 1e-12, 'U includes b_AV');
  assert.equal(e.manifestAvatar(cx, cy), -1, 'one Avatar per faction');
  e.phase = 'introspection';
  const res = e.reabsorbPlayerAvatar();
  assert.ok(res && res.reabsorbed);
  assert.equal(co.avAlive[0], 0); assert.equal(pr.avAlive[0], 0);
  assert.equal(countFx(e, CELLFX_AVATAR), 0, 'aura cleared');
  assert.equal(e.getArchiveUsed(), used0, 'Memory lock freed');
});

// ---------- R55 Living Chains ----------
test('S2-09 R55 Living Chain grows from swarm probes through the loop; Whip-Sling launches 12 links', () => {
  const e = makeWorld(5150);
  const b = e.bivouacs[0];
  assert.equal(e.growLivingChain(b.x, b.y), -1, 'needs the low-orbit unlock');
  e.lowOrbitUnlocked = true;
  assert.equal(e.growLivingChain(b.x + 0.5, b.y), -1, 'needs a bivouac within 0.12');
  const id = e.growLivingChain(b.x + 0.01, b.y);
  assert.ok(id >= 0);
  const ch = e.m25.chains;
  assert.equal(ch.anchorBivIdx[id], 0);
  assert.ok(ch.rockIdx[id] >= 0 && ch.rockIdx[id] < 8);
  for (let i = 0; i < 260; i++) e.spawnProbe(b.x, b.y, 0, 1, 0); // mirrored into the swarm pool
  let prev = 0, grew = 0;
  for (let t = 0; t < 600 && ch.linkCount[id] < 192; t++) {
    hold(e); e.energy = e.energyCap; e.step(0.1);
    if (ch.linkCount[id] > prev) grew++;
    assert.ok(ch.linkCount[id] - prev <= 4, '<= 4 links per pass');
    prev = ch.linkCount[id];
  }
  assert.ok(grew > 10, 'links were added by the loop');
  assert.equal(ch.linkCount[id], 192, 'chain reached 192 links: ' + ch.linkCount[id]);
  assert.equal(e.triggerPlayerWhipSling(), true, 'charge starts');
  let launched = null;
  for (let t = 0; t < 60 && !launched; t++) { hold(e); e.energy = e.energyCap; e.step(0.1); launched = ch.lastLaunchEvent; }
  assert.ok(launched, 'launched after the 3 s charge');
  assert.equal(launched.launched, 12);
  assert.equal(ch.linkCount[id], 180, 'link count dropped by n = 12');
  assert.ok(ch.slingCd[id] > 0, 'cooldown');
  assert.equal(e.triggerPlayerWhipSling(), false, 'refused on cooldown');
});

// ---------- R44 finite-mass guards ----------
test('S2-10 R44 Nevenite floor debits the Nevenite orbital rock by exactly what it grants (flag-on)', () => {
  const e = makeWorld(2024);
  e.nearOrbitUnlocked = true;
  const nv = e.orbitalNodes.filter((n) => n.tier === 4);
  assert.ok(nv.length >= 1, 'world has a Nevenite rock');
  const rockSum = () => nv.reduce((a, n) => a + n.amount, 0);
  // full floor: 1.0 Nevenite moves from the rock to the stock
  e.m2.nearOrbitNeveniteThisWindow = 0;
  let r0 = rockSum(), s0 = e.resources.nevenite;
  e._enterIntrospection();
  assert.ok(Math.abs((e.resources.nevenite - s0) - 1.0) < 1e-9, 'floor grants 1.0');
  assert.ok(Math.abs((r0 - rockSum()) - 1.0) < 1e-9, 'rock loses exactly 1.0');
  // nearly empty rock: the floor grants only what is left, never mints
  for (const n of nv) n.amount = 0;
  nv[0].amount = 0.4;
  e.phase = 'accumulation';
  e.m2.nearOrbitNeveniteThisWindow = 0;
  s0 = e.resources.nevenite;
  e._enterIntrospection();
  assert.ok(Math.abs((e.resources.nevenite - s0) - 0.4) < 1e-9, 'granted only the rock mass');
  assert.equal(rockSum(), 0, 'rock emptied');
  // flag-off keeps the R17 1.0 floor
  const f = new NMBEngine(2024, { m25: false });
  f.step(0.05); f.phase = 'accumulation';
  f.nearOrbitUnlocked = true; f.m2.nearOrbitNeveniteThisWindow = 0;
  const fb = f.resources.nevenite;
  f._enterIntrospection();
  assert.ok(Math.abs(f.resources.nevenite - fb - 1.0) < 1e-9, 'flag-off floor grants 1.0');
});

test('S2-11 R44 Collection bonus (Option A): flag-on deliveries debit traceMu with 0 minted; 0 bonus when empty', () => {
  // R44 Option A: with M2.5 on, Collection debits integer milli-units from the probe's 16x12 traceMu block
  // and credits only the debited amount to rare/exotic/nevenite (0 minted when traceMu === 0). (Flag-off: S2-13.)
  const A = makeWorld(11);
  A.windowDirective = 'collection';
  for (let i = 0; i < 30; i++) A.spawnProbe(A.bivouacs[0].x, A.bivouacs[0].y, 0, 1, 0);
  A.m25.traceMu.fill(20000);
  const sumT = () => A.m25.traceMu.reduce((s, v) => s + v, 0);
  const orig = A._deliverProbeCargo;
  let traceDebitedDeliveries = 0;
  A._deliverProbeCargo = function (...a) {
    const t0 = sumT();
    const tr0 = this.resources.rare + this.resources.exotic + this.resources.nevenite;
    const r = orig.apply(this, a);
    const debitedMu = t0 - sumT();
    const tr1 = this.resources.rare + this.resources.exotic + this.resources.nevenite;
    assert.ok(debitedMu >= 0, 'traceMu never increases on delivery');
    if (debitedMu > 0) {
      // Trace credit must at least cover the debited milli-units (and equals it for T1/T2 cargo)
      assert.ok(tr1 - tr0 + 1e-6 >= debitedMu / 1000, 'credited trace matches debited traceMu');
      traceDebitedDeliveries++;
    }
    return r;
  };
  for (let t = 0; t < 300; t++) { hold(A); A.energy = A.energyCap; A.step(0.1); }
  assert.ok(traceDebitedDeliveries > 0, 'flag-on Collection deliveries debited traceMu');

  // Empty traceMu: 0 debited and 0 bonus minted (only cargo gain itself is credited)
  A.m25.traceMu.fill(0);
  let emptyDeliveries = 0;
  A._deliverProbeCargo = function (idx, ...rest) {
    const t0 = sumT();
    const cType = this.cargoType[idx];
    const tr0 = this.resources.rare + this.resources.exotic + this.resources.nevenite;
    const r = orig.call(this, idx, ...rest);
    assert.equal(sumT(), t0, 'empty traceMu stays 0');
    if (cType === 0 || cType === 1) {
      const tr1 = this.resources.rare + this.resources.exotic + this.resources.nevenite;
      assert.ok(Math.abs(tr1 - tr0) < 1e-9, '0 trace minted when traceMu === 0');
      emptyDeliveries++;
    }
    return r;
  };
  for (let t = 0; t < 300; t++) { hold(A); A.energy = A.energyCap; A.step(0.1); }
  assert.ok(emptyDeliveries > 0, 'empty-trace Collection deliveries occurred with 0 minted');
});

// ---------- R48 / R49 review fixes ----------
function aliveProbes(e) { let n = 0; for (let p = 0; p < e.maxProbes; p++) if (e.alive[p] && e.faction[p] === 0) n++; return n; }

test('S2-14 R48 helpers of all open assemblies together stay <= 8% of the player probes', () => {
  const e = quorumWorld(9101, 1, {});
  const b = e.bivouacs[0];
  for (let i = 0; i < 40; i++) e.spawnProbe(b.x + 0.03, b.y, 0, 1, 0);
  const co = e.m25.coop;
  const slots = [];
  for (const dx of [0.02, 0.04]) { Object.assign(e.resources, TIER3); slots.push(e.openQuorumCall(b.x + dx, b.y)); }
  assert.ok(slots.every((s) => s >= 0) && slots[0] !== slots[1]);
  let maxSum = 0;
  for (let t = 0; t < 40; t++) {
    hold(e); zeroRes(e); e.energy = e.energyCap; e.step(0.1);
    let sum = 0;
    for (let s = 0; s < 16; s++) if (co.asmState[s] === 1 || co.asmState[s] === 2) sum += co.asmHave[s];
    const cap = Math.floor(0.08 * e.playerProbeCount);
    assert.ok(sum <= cap, `helpers ${sum} <= cap ${cap}`);
    maxSum = Math.max(maxSum, sum);
  }
  const cap = Math.floor(0.08 * e.playerProbeCount);
  assert.ok(cap < 4, 'cap smaller than the two needs together: ' + cap);
  assert.equal(maxSum, cap, 'helpers fill up to the faction cap');
});

test('S2-15 R48 Measured timeout with have >= need/2 extends once, then Seeds', () => {
  const e = quorumWorld(9102, 1, TIER3);
  const b = e.bivouacs[0];
  const cx = b.x + 0.6, cy = -b.y * 0.5; // far from the Core: only the pinned probe is near
  for (let i = 0; i < 30; i++) e.spawnProbe(b.x, b.y, 0, 1, 0); // 8% cap >= 1
  let helper = e.spawnProbe(cx, cy, 0, 1, 0);
  const pin = () => {
    if (!e.alive[helper] || e.faction[helper] !== 0) helper = e.spawnProbe(cx, cy, 0, 1, 0);
    e.px[helper] = cx; e.py[helper] = cy;
    e.repTimer[helper] = 99; e.repChannel[helper] = 0;
    for (let p = 0; p < e.maxProbes; p++) { // exactly one probe near the centre (children of the helper leave)
      if (p !== helper && e.alive[p] && e.faction[p] === 0 && Math.hypot(e.px[p] - cx, e.py[p] - cy) < 0.08) e.killProbe(p);
    }
  };
  const s = e.openQuorumCall(cx, cy);
  assert.ok(s >= 0);
  const co = e.m25.coop;
  assert.equal(co.asmNeed[s], 2); assert.equal(co.asmPosture[s], 1);
  const dl1 = co.asmDeadline[s];
  for (let t = 0; t < 700 && e.m25.tick < dl1; t++) { hold(e); pin(); e.step(0.1); }
  assert.equal(co.asmHave[s], 1, 'one helper: have ' + co.asmHave[s] + ' state ' + co.asmState[s]);
  assert.equal(co.asmState[s], 1, 'extended: still gathering');
  assert.equal(co.asmPosture[s], 0, 'next timeout Seeds');
  assert.ok(co.asmDeadline[s] > dl1, 'new deadline');
  const dl2 = co.asmDeadline[s];
  for (let t = 0; t < 700 && e.m25.tick < dl2; t++) { hold(e); pin(); e.step(0.1); }
  assert.equal(co.asmState[s], 3, 'packed into a Seed after the extension');
  assert.equal(co.facSeedCount[0], 1);
  // Resume pays nothing: with no MK-II+ tier affordable the menu still offers it, and the engine resumes it
  zeroRes(e);
  assert.equal(e._canAffordRepTier(1), false, 'no MK-II alloys');
  assert.equal(e.hasPlayerSeedAt(cx, cy), true, 'menu sees the Seed at this cell');
  assert.equal(e.hasPlayerSeedAt(cx + 0.5, cy), false, 'no Seed elsewhere');
  assert.equal(e.openQuorumCall(cx, cy), s, 'Seed resumed without alloys');
  assert.equal(co.asmState[s], 1, 'gathering again');
  assert.equal(e.hasPlayerSeedAt(cx, cy), false, 'no Seed left after the resume');
});

test('S2-16 R49 Avatar fails at completion when Memory is too full: no Avatar, 90% refund', () => {
  const e = makeWorld(778);
  const b = e.bivouacs[0];
  const cx = b.x + 0.02, cy = b.y;
  for (let i = 0; i < 150; i++) e.spawnProbe(cx, cy, 0, 1, 0);
  zeroRes(e);
  e.resources.exotic = 8; e.resources.nevenite = 2;
  const s = e.manifestAvatar(cx, cy);
  assert.ok(s >= 0);
  e.fragmentationMemory = e.getEffectiveCapacity(); // Memory fills while the choir convenes (setup)
  const co = e.m25.coop;
  let freed = false;
  for (let t = 0; t < 400 && !freed; t++) {
    hold(e); e.energy = e.energyCap;
    const x0 = e.resources.exotic, v0 = e.resources.nevenite;
    e.step(0.1);
    if (co.asmState[s] === 0) {
      freed = true;
      assert.ok(Math.abs((e.resources.exotic - x0) - 7.2) < 1e-9, 'Exotic 90% back: ' + (e.resources.exotic - x0));
      assert.ok(Math.abs((e.resources.nevenite - v0) - 1.8) < 1e-9, 'Nevenite 90% back');
    }
  }
  assert.ok(freed, 'slot freed');
  assert.equal(co.avAlive[0], 0); assert.equal(e.m25.presence.avAlive[0], 0);
});

test('S2-17 R48 completion with every pool full refunds 90%; a swarm overflow is a real probe (no refund)', () => {
  for (const full of [true, false]) {
    const e = quorumWorld(9103 + (full ? 0 : 1), 1, TIER2);
    const b = e.bivouacs[0];
    const cx = b.x + 0.03, cy = b.y;
    for (let i = 0; i < 20; i++) e.spawnProbe(cx, cy, 0, 1, 0);
    const s = e.openQuorumCall(cx, cy);
    const co = e.m25.coop;
    for (let t = 0; t < 100 && co.asmState[s] !== 2; t++) { hold(e); zeroRes(e); e.step(0.1); }
    assert.equal(co.asmState[s], 2, 'assembling');
    for (let p = 0; p < e.maxProbes; p++) if (e.alive[p] && e.faction[p] === 0) e.killProbe(p); // no deliveries
    co.asmProgress[s] = co.asmWork[s] - 1; // finishes on the next tick (setup)
    e._freeTop = 0; // physical pool full
    const pool = e.m25.swarm64k;
    if (full) { pool.maxProbes = 0; e.logicalMultiplier = GAME.convergence.playerMaxLogicalMult; } // swarm and logical full
    zeroRes(e);
    let swarmAdded = 0;
    const origSpawn = e.spawnProbe;
    e.spawnProbe = function (...a) { const n0 = pool.activeCount; const r = origSpawn.apply(this, a); if (Math.abs(a[0] - cx) < 1e-5 && a[3] === 2) swarmAdded += pool.activeCount - n0; return r; };
    const log = [];
    const origLog = e.logEvent;
    e.logEvent = function (msg, ...a) { log.push(msg); return origLog.call(this, msg, ...a); };
    hold(e); e.step(0.1);
    assert.equal(co.asmState[s], 0, 'slot freed');
    const refunded = log.some((m) => m.includes('NO ROOM'));
    if (full) {
      assert.ok(refunded, 'refund event');
      assert.ok(e.resources.uncommon >= 1.35 - 1e-9 && e.resources.common >= 7.4 * 0.9 - 1e-9, '90% of the escrow back: ' + e.resources.uncommon);
    } else {
      assert.ok(!refunded && log.includes('QUORUM ASSEMBLY COMPLETE'), 'completed without refund');
      assert.equal(swarmAdded, 1, 'the assembled probe went to the swarm pool');
      assert.ok(e.resources.uncommon < 1.35, 'no refund');
    }
  }
});

// ---------- save round-trip ----------
test('S2-12 save: Focal Coherence, assembly slots and the Avatar survive a reload', () => {
  const e = quorumWorld(6060, 0, TIER3);
  const b = e.bivouacs[0];
  e.energy = e.energyCap;
  assert.ok(e.activateFocalCoherence(b.x + 0.1, b.y));
  const s = e.openQuorumCall(b.x + 0.4, b.y - 0.2);
  const co = e.m25.coop;
  co.avAlive[0] = 1; co.avAspect[0] = 3; co.avMemLock[0] = 40; co.avCell[0] = 77; co.avBornTick[0] = 1;
  e.m25.player.avX = b.x; e.m25.player.avY = b.y;
  const raw = e.serialize();
  const L = NMBEngine.safeLoad(raw);
  assert.ok(L && L.m25 && L.m25.enabled);
  const pr = L.m25.presence, lc = L.m25.coop, pl = L.m25.player;
  assert.equal(pr.fcActive[0], 1);
  assert.ok(Math.abs(pr.fcRadius[0] - 0.11) < 1e-6);
  assert.ok(Math.abs(pl.fcX - (b.x + 0.1)) < 1e-6);
  assert.equal(lc.asmState[s], 1); assert.equal(lc.asmTier[s], 3);
  assert.ok(Math.abs(pl.asmX[s] - (b.x + 0.4)) < 1e-6);
  assert.equal(lc.avAlive[0], 1); assert.equal(pr.avAlive[0], 1); assert.equal(lc.avAspect[0], 3); assert.equal(lc.avMemLock[0], 40);
  L.phase = 'accumulation'; hold(L); L.energy = L.energyCap; L.step(0.1);
  assert.ok(countFx(L, CELLFX_FC) > 0 && countFx(L, CELLFX_AVATAR) > 0, 'cellFx baked again after the load');
});

// ---------- flag-off contract ----------
test('S2-13 flag-off: no S2 state, menu methods refuse, numbers match the pre-S2 run of the same seed', () => {
  const f = new NMBEngine(20261209, { m25: false, m4: false });
  f.step(0.05); f.phase = 'accumulation'; f.directiveLocked = true; f.directivePrompt = false;
  const b = f.bivouacs[0];
  assert.equal(f.activateFocalCoherence(b.x, b.y), false);
  assert.equal(f.openQuorumCall(b.x, b.y), -1);
  assert.equal(f.manifestAvatar(b.x, b.y), -1);
  assert.equal(f.growLivingChain(b.x, b.y), -1);
  f.windowDirective = 'collection';
  f.nearOrbitUnlocked = true;
  for (let t = 0; t < 900; t++) {
    if (f.miraclePrompt) f.resolveMiracleChoice('self');
    if (t === 880) { f.phaseTime = f.getWindowDuration(); f.m2.nearOrbitNeveniteThisWindow = 0; } // window end: R17 floor
    f.step(0.1);
  }
  assert.equal(f.m25.player, null, 'no S2 state flag-off');
  const sig = [f.phase, f.windowNum, f.playerProbeCount, ...GAME.resources.map(r => f.resources[r.id].toFixed(9)), f.energy.toFixed(9),
    f.getArchiveUsed(), f.m2.nearOrbitNeveniteThisWindow].join('|');
  // Recorded with the same script on 66dcd44 (before S2): flag-off must stay bit-identical.
  assert.equal(sig, FLAG_OFF_SIG, 'flag-off signature');
});

console.log(`\nm25_s2_player_core: ${passed} passed`);
