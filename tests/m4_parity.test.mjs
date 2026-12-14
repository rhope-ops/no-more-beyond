// Phase C acceptance A88, A89, A91. Plan: docs/specs/phase-c-test-plan.md. Run: node tests/m4_parity.test.mjs
import { createRunner, assert, SPEC } from './m4_harness.mjs';
import { NMBEngine } from '../src/sim.js';
import { replayStateHash } from '../src/ux/replay.js';

const { test, run } = createRunner('tests/m4_parity.test.mjs');

// ---- A88: 8-axis Int16Array Policy Genome (R100, E104) -> wave C5
test('A88-01', 'genome is an 8-axis Int16Array; per-run jitter stays within +-15% of the archetype seed', 'C5', ['genomeFor', 'ARCHETYPE_SEEDS'], (M4) => {
  assert.equal(M4.ARCHETYPE_SEEDS.length, 9, '9 Personalities become seeds');
  for (let seed = 1; seed <= 50; seed++) {
    M4.ARCHETYPE_SEEDS.forEach((base, k) => {
      const g = M4.genomeFor(seed, k);
      assert.ok(g instanceof Int16Array);
      assert.equal(g.length, SPEC.genomeAxes);
      for (let a = 0; a < SPEC.genomeAxes; a++) {
        const lim = Math.abs(base[a]) * SPEC.jitter + 1;
        assert.ok(Math.abs(g[a] - base[a]) <= lim, `seed ${seed} axis ${a}`);
      }
    });
  }
});

test('A88-02', 'simultaneous Orientation commit is order-independent; tie-break is stateless hash(seed, window, hiveId)', 'C5', ['commitAllHives', 'tieBreak'], (M4) => {
  const eng = new NMBEngine(1010, { m4: true });
  const a = M4.commitAllHives(eng, { order: [0, 1, 2, 3] });
  const b = M4.commitAllHives(eng, { order: [3, 2, 1, 0] });
  assert.deepEqual(a, b, 'commit order does not matter');
  const w0 = eng.rng.world.getState();
  const t1 = M4.tieBreak(1010, 4, 2), t2 = M4.tieBreak(1010, 4, 2);
  assert.equal(t1, t2, 'same inputs, same result');
  assert.deepEqual(eng.rng.world.getState(), w0, 'zero rng.world drift (E104)');
});

test('A88-03', 'Plasmid copies 1 weighted genome row; Schism child inherits a mutated copy; targeted Phage scrambles the chosen axis for 1 window', 'C5', ['transferPlasmid', 'schismChildGenome', 'phageScramble'], (M4) => {
  const g0 = Int16Array.from([100, 200, 300, 400, 500, 600, 700, 800]);
  const g1 = new Int16Array(8);
  const out = M4.transferPlasmid(g0, g1, { seed: 5 });
  assert.equal(out.rowsCopied, 1);
  let diff = 0; for (let i = 0; i < 8; i++) if (out.genome[i] !== g1[i]) diff++;
  assert.equal(diff, 1);
  const child = M4.schismChildGenome(g0, { seed: 5 });
  assert.notDeepEqual(Array.from(child), Array.from(g0), 'mutated');
  const sc = M4.phageScramble(g0, { axis: 3, windows: 1 });
  assert.equal(sc.untilWindowOffset, 1);
  for (let i = 0; i < 8; i++) if (i !== 3) assert.equal(sc.genome[i], g0[i], 'only the chosen axis changes');
  assert.notEqual(sc.genome[3], g0[3]);
});

test('A88-03-rollover', '1-window targeted Phage scramble applied in Window 1 stays active during Window 2 rollover/commitAllHives and clears on Window 3 rollover', 'C5', ['applyPhageScrambleToEngine', 'commitAllHives', 'scoreGenomeOrientation'], (M4) => {
  const eng = new NMBEngine(95, { m4: true });
  eng.skipIntro();
  assert.equal(eng.windowNum, 1, 'starts in Window 1');

  // Give rival 1 a strongly aggressive base genome so inverting axis 0 flips its committed direction
  eng.m4.policyGenomes[1] = Int16Array.from([850, 0, 0, 0, 0, 0, 0, 0]);
  const sc = M4.applyPhageScrambleToEngine(eng, 1, 0, 1);
  assert.ok(sc, 'scramble applied');
  assert.equal(sc.untilWindow, 2, '1-window scramble targets Window 2');
  assert.ok(sc.genome[0] < 0, 'axis 0 inverted into negative territory');

  // Rollover W1 -> W2: scramble must remain active and be used by commitAllHives(eng)
  eng._advanceNextWindow();
  assert.equal(eng.windowNum, 2, 'advanced to Window 2');
  assert.ok(eng.m4.activePhageScrambles[1] !== null, 'scramble stays active during Window 2');
  assert.equal(eng.m4.activePhageScrambles[1].untilWindow, 2);
  assert.notEqual(eng.m4.factionDirections[1], 'aggression', 'Window 2 commitAllHives used scrambled genome');

  // Verify direct commitAllHives in Window 2 matches scrambled genome decision
  const decW2 = M4.commitAllHives(eng)[1];
  assert.notEqual(decW2.direction, 'aggression', 'commitAllHives at Window 2 honors active scramble');

  // Rollover W2 -> W3: scramble expires and rival reverts to base aggressive genome
  eng._advanceNextWindow();
  assert.equal(eng.windowNum, 3, 'advanced to Window 3');
  assert.equal(eng.m4.activePhageScrambles[1], null, 'scramble clears on Window 3 rollover');
  assert.equal(eng.m4.factionDirections[1], 'aggression', 'Window 3 commitAllHives reverts to base genome');
});

test('A88-04', '50-seed bit-identical hash with 0 cheats (two runs per seed)', 'C5', ['runBotMatch'], (M4) => {
  for (let seed = 1; seed <= 50; seed++) {
    const a = M4.runBotMatch({ seed, windows: 3 }), b = M4.runBotMatch({ seed, windows: 3 });
    assert.equal(a.hash, b.hash, `seed ${seed}`);
    assert.equal(a.cheats, 0, 'rivals get no hidden resources or free intel');
  }
});

test('A88-05', 'mirrored genomes win within 50 +- 7%', 'C5', ['runMirrorMatch'], (M4) => {
  let wins = 0; const n = 200;
  for (let s = 0; s < n; s++) wins += M4.runMirrorMatch({ seed: s }).winner === 0 ? 1 : 0;
  const share = wins / n;
  assert.ok(Math.abs(share - 0.5) <= 0.07, `mirror win share ${share}`);
  // TODO(open question Q6): mirror match count is not in the spec; 200 is a placeholder (A89 uses 400 seeds).
});

test('A95-03', 'R95/R96/R100/R103/R105 full A95: Thermal Signature (MK-IV/MK-V Condensed nightside, 0 extra draws), HUD <=3 cap, W1-W4+ ladder, 0 filler cards', 'C5', ['hasNightsideThermalSignature', 'capAttributionSources', 'progressiveDisclosureStage', 'auditCardCatalogForFiller', 'applyPhageScrambleToEngine'], (M4) => {
  // Nightside Thermal Signature: MK-IV/MK-V Condensed elites glow through fog on nightside at W4+
  assert.equal(M4.hasNightsideThermalSignature({ tier: 4, scale: 'condensed', sunDot: -0.2, windowNum: 4, m4Enabled: true }), true);
  assert.equal(M4.hasNightsideThermalSignature({ tier: 5, scale: 'condensed', sunDot: -0.5, windowNum: 6, m4Enabled: true }), true);
  assert.equal(M4.hasNightsideThermalSignature({ tier: 3, scale: 'condensed', sunDot: -0.2, windowNum: 4, m4Enabled: true }), false, 'MK-III does not emit thermal signature');
  assert.equal(M4.hasNightsideThermalSignature({ tier: 5, scale: 'swarm', sunDot: -0.2, windowNum: 4, m4Enabled: true }), false, 'Swarm stays diffuse and cool');
  assert.equal(M4.hasNightsideThermalSignature({ tier: 5, scale: 'condensed', sunDot: 0.4, windowNum: 4, m4Enabled: true }), false, 'Dayside does not trigger nightside thermal signature');
  assert.equal(M4.hasNightsideThermalSignature({ tier: 5, scale: 'condensed', sunDot: -0.2, windowNum: 3, m4Enabled: true }), false, 'Locked before W4+ progressive disclosure');
  assert.equal(M4.hasNightsideThermalSignature({ tier: 5, scale: 'condensed', sunDot: -0.2, windowNum: 4, m4Enabled: false }), false, 'Gated on m4Enabled');

  // HUD <= 3 attribution cap (R103)
  const capped = M4.capAttributionSources([
    { name: 'Exhaustion', value: 0.2 },
    { name: 'Solar Storm', value: 0.3 },
    { name: 'Regional Tax', value: 0.5 },
    { name: 'Condensed Scale', value: -0.4 },
    { name: 'Drift Cut', value: -0.1 }
  ]);
  assert.equal(capped.length, 3, 'HUD attribution caps at <= 3 named sources');

  // W1-W4+ progressive disclosure ladder (R105)
  assert.equal(M4.progressiveDisclosureStage(1).thinkingOverlay, false);
  assert.equal(M4.progressiveDisclosureStage(2).thinkingOverlay, true);
  assert.equal(M4.progressiveDisclosureStage(3).modularRelays, true);
  assert.equal(M4.progressiveDisclosureStage(4).thermalSignatures, true);

  // Card catalog audit: 0 bare +X% filler cards (R96)
  const audit = M4.auditCardCatalogForFiller();
  assert.equal(audit.fillerCount, 0, '0 bare +X% filler cards');

  // Live engine Phage scramble expires after 1 window
  const eng = new NMBEngine(95, { m4: true });
  const origAxis2 = eng.m4.policyGenomes[1][2];
  const sc = M4.applyPhageScrambleToEngine(eng, 1, 2, 1);
  assert.ok(sc && sc.genome[2] !== origAxis2, 'Phage scrambles targeted rival axis');
  assert.equal(sc.untilWindow, (eng.windowNum || 1) + 1, 'Phage scramble lasts 1 window');
});

// ---- A89: stratified 5-bot parity, B5, Tall-vs-Wide (R94, R99, R100) -> wave C6
test('A89-01', 'B5 Hands-Off scores 65-75% of the best active bot (+33-54% active edge)', 'C6', ['runBotLadder'], (M4) => {
  const r = M4.runBotLadder({ seeds: 50 });
  const ratio = r.b5 / r.bestActive;
  assert.ok(ratio >= SPEC.b5Band[0] && ratio <= SPEC.b5Band[1], `B5 ratio ${ratio}`);
  const edge = r.bestActive / r.b5 - 1;
  assert.ok(edge >= 0.33 && edge <= 0.54, `active edge ${edge}`);
});

test('A89-02', '400 seeds stratified over 7 lineages: neither Swarm nor Condensed exceeds 62% win share', 'C6', ['runStratifiedScale', 'LINEAGES'], (M4) => {
  assert.equal(M4.LINEAGES.length, 7);
  const r = M4.runStratifiedScale({ seeds: SPEC.seeds });
  assert.equal(r.total, SPEC.seeds);
  for (const l of M4.LINEAGES) assert.ok(r.perLineage[l] >= Math.floor(SPEC.seeds / 7), `${l} stratum filled`);
  assert.ok(r.swarmWins / r.decided <= SPEC.winShareCap, `Swarm share ${r.swarmWins / r.decided}`);
  assert.ok(r.condensedWins / r.decided <= SPEC.winShareCap, `Condensed share ${r.condensedWins / r.decided}`);
});

// ---- A91: performance and Rolling-Settlement p99 gate (R93-R105) -> wave C6
test('A91-01', 'overhead (m4 on minus off) <= 0.04 ms/step mean at 131k probes; genome scorer < 0.02 ms/window; intel < 0.01 ms/step', 'C6', ['measureOverhead'], (M4) => {
  const r = M4.measureOverhead({ probes: 131072, steps: 600 });
  assert.ok(r.meanStepMs <= SPEC.meanStepMs, `mean overhead ${r.meanStepMs} ms/step`);
  assert.ok(r.genomeScorerMsPerWindow < 0.02, `genome scorer ${r.genomeScorerMsPerWindow}`);
  assert.ok(r.intelMsPerStep < 0.01, `intel ${r.intelMsPerStep}`);
  // TODO(open question Q7): ms numbers are machine-dependent; the gate must say which machine/runner pins them (tools/bench.py?).
});

test('A91-02', 'W10 Hostile 6000-step soak: p99 < 2.0 ms/step through terminator settlements, 0 hot-loop GC allocs', 'C6', ['runSoak'], (M4) => {
  const r = M4.runSoak({ window: 10, difficulty: 'hostile', steps: 6000, probes: 131072 });
  assert.ok(r.p99StepMs < SPEC.p99StepMs, `p99 ${r.p99StepMs}`);
  assert.equal(r.hotLoopAllocs, 0);
});

run();
