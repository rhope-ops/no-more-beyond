import assert from 'node:assert/strict';
import {
  NMBEngine,
  ASM_GATHER, ASM_ASSEMBLE, ASM_SEED,
  AVATAR_ASPECTS, M25_STRAIN_CARDS,
  getHelpersNeeded, initM25CoopState,
  openCooperativeAssembly, contributeAssemblyHelper, resolveAssemblyTimeout,
  scoreAvatarImprint, getAvatarMemoryLock, reabsorbAvatar,
  attemptPhageInjection, resolveBolideImpact, advancePrecursorSpireDecode,
  updateTruceFrontier, triggerRiftSeismicQuake, attemptStormSteering
} from '../src/sim.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${ms}ms)`);
  passed++;
}

test('A44-02 R48 Cooperative Replication (+1/tier, Architect=2, Portable Seed Pattern E52 & Bold cliff)', () => {
  assert.equal(getHelpersNeeded(1), 0);
  assert.equal(getHelpersNeeded(2), 1);
  assert.equal(getHelpersNeeded(5), 4);
  assert.equal(getHelpersNeeded(5, true), 5);
  assert.equal(getHelpersNeeded(5, false, true), 10);

  const coop = initM25CoopState(16);
  const s1 = openCooperativeAssembly(coop, 0, 100, 3, 0, 10); // MK-III needs 2 helpers, Conservative
  assert.equal(coop.asmState[s1], ASM_GATHER);
  // 1 Architect fills 2 slots immediately!
  assert.equal(contributeAssemblyHelper(coop, s1, 1, true), 2);
  assert.equal(coop.asmState[s1], ASM_ASSEMBLE);

  // Isolated Conservative MK-IV times out -> Portable Seed Pattern (0 Fidelity loss; E52)
  const s2 = openCooperativeAssembly(coop, 0, 101, 4, 0, 10);
  const tOutCons = resolveAssemblyTimeout(coop, s2, 1000);
  assert.equal(tOutCons.action, 'seed');
  assert.equal(tOutCons.fidelityDelta, 0);
  assert.equal(coop.asmState[s2], ASM_SEED);

  // Isolated Bold MK-IV with 0 helpers -> forced solo with -0.08*3 - 0.20 = -0.44 Fidelity cliff
  const s3 = openCooperativeAssembly(coop, 0, 102, 4, 2, 10);
  const tOutBold = resolveAssemblyTimeout(coop, s3, 1000);
  assert.equal(tOutBold.action, 'bold_solo');
  assert.ok(Math.abs(tOutBold.fidelityDelta - (-0.44)) < 1e-6);
});

test('A44-03 R49 Contextual Hivemind Avatar Q16 Imprint Scoring, Memory Lock & Reabsorb (E51)', () => {
  assert.equal(AVATAR_ASPECTS.length, 5);
  assert.equal(M25_STRAIN_CARDS.length, 12);
  assert.equal(getAvatarMemoryLock(1), 35);
  assert.equal(getAvatarMemoryLock(4), 50);

  // Soldiers on battlefield -> Vanguard Monolith (aspect 1, exhWeight 1.60, bAV 0.15)
  const im = scoreAvatarImprint([0, 0, 0, 12, 0, 0], [0, 1, 0, 0, 0]);
  assert.equal(im.aspectIdx, 1);
  assert.equal(im.aspect.id, 'vanguard_monolith');
  assert.equal(im.aspect.exhWeight, 1.60);

  // Collectors on veins -> Quarry Sovereign (aspect 0)
  const imQ = scoreAvatarImprint([10, 0, 2, 0, 0, 0], [1, 0, 0, 0, 0]);
  assert.equal(imQ.aspectIdx, 0);

  const coop = initM25CoopState(16);
  coop.avAlive[0] = 1;
  coop.avAspect[0] = 0;
  coop.avBornTick[0] = 100;
  // < 60 s reabsorb yields 0 imprint (anti-farming)
  assert.equal(reabsorbAvatar(coop, 0, 400, false).imprintGain, 0);

  // Forced over-cap gamble reabsorb yields 0 imprint (E51)
  coop.avAlive[0] = 1;
  coop.avBornTick[0] = 100;
  assert.equal(reabsorbAvatar(coop, 0, 5000, true).imprintGain, 0);

  // Voluntary reabsorb after 180 s (1800 ticks) yields 3 * 0.02 = 0.06
  coop.avAlive[0] = 1;
  coop.avBornTick[0] = 100;
  const vol = reabsorbAvatar(coop, 0, 1900, false);
  assert.ok(Math.abs(vol.imprintGain - 0.06) < 1e-6);
});

test('A32-01 R53 Phage Sabotage & 180 s Faction-Wide CRISPR Immunity (E34, E49)', () => {
  const coop = initM25CoopState(16);
  // Dehydrated target refused (E49)
  assert.equal(attemptPhageInjection(coop, 0, 1, 100, 100, false, true).reason, 'dehydrated');
  // Recession aborts with 50% refund (E34)
  const rec = attemptPhageInjection(coop, 0, 1, 100, 100, true, false);
  assert.equal(rec.reason, 'recession');
  assert.equal(rec.refundPct, 0.5);

  // Valid injection triggers 180 s (1800 ticks) faction-wide CRISPR on victim 1
  const ok = attemptPhageInjection(coop, 0, 1, 100, 200, false, false);
  assert.equal(ok.ok, true);
  assert.equal(ok.maxInfected, 20);
  // Second attacker (faction 2) is blocked by victim 1's faction-wide CRISPR immunity!
  const blocked = attemptPhageInjection(coop, 2, 1, 500, 200, false, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'crispr_immune');
});

test('A58h-01, A60h-01 & A79-01 R69 Bolides/Spire, R71 Truce & R90 Geo-Engineering (E65-E67, E91-E92)', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.coop = initM25CoopState(16);
  eng.m25.thermalMu.fill(500);

  // E65: Bolide inside active Core zone rejected
  const badCore = resolveBolideImpact(eng, eng.bivouacs[0].x, eng.bivouacs[0].y, 0, 500);
  assert.equal(badCore.reason, 'core_excluded');

  // Valid land Bolide debits strictly from unclaimed orbital rockMassMu (0 minted mass)
  const rockBefore = eng.m25.rockMassMu[1] + eng.m25.rockMassMu[2];
  // Force a land cell far from Core
  const wx = eng.bivouacs[0].x > 0 ? -0.5 : 0.5;
  const wy = 0.0;
  const c = ((Math.floor(((wy + 0.85) / 1.70) * 48)) * 64) + Math.floor(((wx + 1) * 0.5) * 64);
  const gIdx = Math.min(191, ((c / 64) | 0) * 4 + 2) * 256 + Math.min(255, (c % 64) * 4 + 2);
  eng._geoGrid[gIdx] = 0.15;
  eng.m25.rockMassMu[2] = 1000;
  const okB = resolveBolideImpact(eng, wx, wy, 0, 400);
  assert.equal(okB.ok, true);
  assert.equal(okB.depositedMu, 400);
  assert.equal(eng.m25.rockMassMu[2], 600);

  // Precursor Spire persists progress across interruptions & grants Relic once (E66)
  advancePrecursorSpireDecode(eng.m25.coop, 0, 600);
  assert.equal(eng.m25.coop.spireRelicGranted, false);
  const fin = advancePrecursorSpireDecode(eng.m25.coop, 0, 500);
  assert.equal(fin.decoded, true);
  assert.equal(advancePrecursorSpireDecode(eng.m25.coop, 1, 500).decoded, false, 'No duplicate Relic');

  // R71 Truce forms after 1 peaceful window & breaks with 2-window lock on raid (E67)
  assert.equal(updateTruceFrontier(eng.m25.coop, 1, false, 1), true);
  assert.equal(updateTruceFrontier(eng.m25.coop, 1, true, 1), false);
  assert.equal(eng.m25.coop.truceHostileLock[1], 2);

  // R90 Quake protects Core (E91), caps <= 1/rift/window, debits thermalMu; Storm Steering refractory (E92)
  assert.equal(triggerRiftSeismicQuake(eng, 0, 4, 10, true).reason, 'core_protected');
  const q1 = triggerRiftSeismicQuake(eng, 0, 4, 10, false);
  assert.equal(q1.ok, true);
  assert.equal(eng.m25.thermalMu[0], 250);
  assert.equal(triggerRiftSeismicQuake(eng, 0, 4, 10, false).reason, 'window_cap');
  assert.equal(attemptStormSteering(eng.m25.coop, 0, 100, 0.05, 45).reason, 'core_pin_blocked');
  assert.equal(attemptStormSteering(eng.m25.coop, 0, 100, 0.40, 0).ok, true);
  assert.equal(attemptStormSteering(eng.m25.coop, 0, 200, 0.40, 0).reason, 'refractory');
});

console.log(`ALL_M25_A51_TESTS_PASS (${passed}/${passed})`);
