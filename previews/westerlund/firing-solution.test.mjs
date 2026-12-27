// Tests for firing-solution.js: movement lead prediction, Firing Solution timing window,
// Yomi growth/decay/bleed, captain skill, size asymmetry, swarm attention splitting & fighter screening,
// emergency evasive maneuvers (gating, Yomi slash, repeat fatality without care, single-crew cushion, applyCare),
// determinism, save/load round-trip, and performance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS,
  sizeFactor,
  createTracker,
  getYomi,
  maxIncomingYomi,
  projectTarget,
  stepYomi,
  openFiringSolution,
  evaluateSolution,
  canEmergencyEvade,
  triggerEmergencyEvade,
  applyCare,
  saveState,
  loadState,
} from './firing-solution.js';

function assertFinite(v, path = 'root') {
  if (typeof v === 'number') {
    assert.ok(Number.isFinite(v), `${path} is non-finite: ${v}`);
    return;
  }
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) assertFinite(x, `${path}.${k}`);
  }
}

test('firing-solution: movement lead prediction and ring timing window favor ideal click and high Yomi', () => {
  const shooter = { p: [0, 0, 0], v: [0, 0, 0] };
  const target = { p: [8000, 1000, 0], v: [200, -100, 50], a: [10, -25, 12] };
  const low = projectTarget(shooter, target, 4000, 0.0);
  const high = projectTarget(shooter, target, 4000, 1.0);
  assert.ok(high.leadError < low.leadError, `high Yomi leadError (${high.leadError}) must beat low (${low.leadError})`);
  assert.equal(high.leadError, 0);
  assert.equal(high.projectedPath.length, DEFAULTS.leadPathSamples + 1);

  const st = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500, p: [0, 0, 0], v: [0, 0, 0], captainSkill: 3 },
    { id: 'foe', side: 1, cls: 3, tonnes: 120000, p: [8000, 0, 0], v: [120, 40, 0], a: [6, -12, 0], captainSkill: 1 },
  ], { seed: 7 });
  for (let i = 0; i < 15; i++) stepYomi(st, 1, {});
  const y = getYomi(st, 'me', 'foe');
  assert.ok(y > 0.5, `expected Yomi > 0.5, got ${y}`);

  const win = openFiringSolution(st, 'me', 'foe', [
    { id: 'rail1', harm: 2, speed: 8000 },
    { id: 'rail2', harm: 1.5, speed: 8000 },
    { id: 'beam1', harm: 1, speed: 200000 },
  ]);
  assert.ok(win.ok);
  assert.ok(win.yomiRing.radius < DEFAULTS.yomiRingOuterRadius);
  assert.ok(win.yomiRing.radius >= DEFAULTS.yomiRingInnerRadius);
  assert.equal(win.yomiRing.tightness, y);

  const ideal = evaluateSolution(win, win.idealT);
  const miss = evaluateSolution(win, win.idealT + 0.9);
  assert.ok(ideal.ok && ideal.perfect);
  assert.equal(ideal.share, 1);
  assert.ok(ideal.hitBonus > miss.hitBonus);
  assert.ok(ideal.armorPenBonus > miss.armorPenBonus);
  assert.ok(miss.share < ideal.share);
});

test('firing-solution: Yomi grows on steady flight, tightens ring monotonically, and delays/bleeds on tactic changes and captain skill', () => {
  const st = createTracker([
    { id: 'obs', side: 0, cls: 1, tonnes: 4000, captainSkill: 2 },
    { id: 'dumb', side: 1, cls: 2, tonnes: 30000, captainSkill: 0, tactic: 'hold' },
    { id: 'ace', side: 1, cls: 2, tonnes: 30000, captainSkill: 5, tactic: 'hold' },
  ], { seed: 11 });

  let prevRadius = Infinity;
  for (let i = 0; i < 8; i++) {
    stepYomi(st, 1, {});
    const w = openFiringSolution(st, 'obs', 'dumb', [{ id: 'g', harm: 1, speed: 8000 }]);
    assert.ok(w.yomiRing.radius <= prevRadius + 1e-9, `ring must tighten monotonically (${w.yomiRing.radius} > ${prevRadius})`);
    prevRadius = w.yomiRing.radius;
  }

  const yDumb = getYomi(st, 'obs', 'dumb');
  const yAce = getYomi(st, 'obs', 'ace');
  assert.ok(yDumb > yAce, `dumb target (${yDumb}) must accrue more Yomi than ace (${yAce})`);

  // Switching tactics immediately bleeds accumulated Yomi and suppresses growth during grace period.
  stepYomi(st, 0.5, { dumb: { tactic: 'flank' }, ace: { tactic: 'flank' } });
  const yDumbAfterSwitch = getYomi(st, 'obs', 'dumb');
  assert.ok(yDumbAfterSwitch < yDumb, `tactic change must bleed Yomi (${yDumbAfterSwitch} < ${yDumb})`);
  const yAceAfterSwitch = getYomi(st, 'obs', 'ace');
  assert.ok(yAceAfterSwitch / yAce < yDumbAfterSwitch / yDumb, 'higher captain skill must bleed a larger fraction on tactic change');
  stepYomi(st, 1.0, { dumb: { tactic: 'flank' } });
  assert.ok(getYomi(st, 'obs', 'dumb') <= yDumbAfterSwitch, 'grace period after tactic change must delay Yomi growth');
});

test('firing-solution: size asymmetry, swarm attention splitting, and fighter screens shape combat outcomes', () => {
  // Pairwise size asymmetry: fighter reads capital much faster than capital reads fighter.
  const fighter = { id: 'f1', side: 0, cls: 0, tonnes: 180, crewCount: 1, isFighter: true };
  const cap = { id: 'c1', side: 1, cls: 3, tonnes: 120000, crewCount: 200 };
  assert.ok(sizeFactor(fighter, cap) > sizeFactor(cap, fighter) * 4);

  // Simulate small-ship swarm vs lone capital, vs capital + fighter screen.
  const simEncounter = (withScreen, seed) => {
    const ships = [
      { id: 'cap', side: 1, cls: 3, tonnes: 120000, crewCount: 180, p: [0, 0, 0], v: [10, 0, 0], hull: 1, captainSkill: 2 },
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `sw${i}`, side: 0, cls: 0, tonnes: 900, crewCount: 6, p: [4000, (i - 2.5) * 600, 0], v: [40, 0, 0], hull: 1, captainSkill: 2,
      })),
    ];
    if (withScreen) {
      for (let i = 0; i < 6; i++) {
        ships.push({
          id: `fg${i}`, side: 1, cls: 0, tonnes: 180, crewCount: 1, isFighter: true, screeningFor: 'cap',
          p: [1500, (i - 2.5) * 400, 200], v: [60, 0, 0], hull: 1, captainSkill: 2,
        });
      }
    }
    const st = createTracker(ships, { seed });
    for (let t = 0; t < 20; t++) {
      const updates = {
        cap: { targets: ['sw0', 'sw1', 'sw2', 'sw3', 'sw4', 'sw5'] },
      };
      stepYomi(st, 0.5, updates);
    }
    const swarmYomiOnCap = [0, 1, 2, 3, 4, 5].reduce((n, i) => n + getYomi(st, `sw${i}`, 'cap'), 0) / 6;
    const capYomiOnSwarm = [0, 1, 2, 3, 4, 5].reduce((n, i) => n + getYomi(st, 'cap', `sw${i}`), 0) / 6;
    return { swarmYomiOnCap, capYomiOnSwarm };
  };

  const bare = simEncounter(false, 42);
  const screened = simEncounter(true, 42);
  assert.ok(bare.swarmYomiOnCap > bare.capYomiOnSwarm * 2, `swarm must out-read unescorted capital (${bare.swarmYomiOnCap} vs ${bare.capYomiOnSwarm})`);
  assert.ok(screened.capYomiOnSwarm > bare.capYomiOnSwarm, 'fighter screen must boost capital Yomi on swarm');
  assert.ok(screened.swarmYomiOnCap < bare.swarmYomiOnCap, 'fighter screen must reduce swarm Yomi on capital');

  // Verify small ships can win a non-0% and non-100% share vs a capital via projected-path Yomi fire.
  const duelWins = (withScreen) => {
    let swarmWins = 0;
    const rounds = 40;
    for (let seed = 1; seed <= rounds; seed++) {
      const capSkill = seed % 5;
      const swSkill = (seed + 2) % 5;
      const ships = [
        { id: 'cap', side: 1, cls: 3, tonnes: 120000, crewCount: 150, hull: 1, captainSkill: capSkill },
        ...Array.from({ length: 4 }, (_, i) => ({
          id: `sw${i}`, side: 0, cls: 0, tonnes: 1000, crewCount: 6, hull: 1, captainSkill: swSkill,
        })),
      ];
      if (withScreen) {
        for (let i = 0; i < 4; i++) {
          ships.push({ id: `fg${i}`, side: 1, cls: 0, tonnes: 180, crewCount: 1, isFighter: true, screeningFor: 'cap', hull: 1, captainSkill: 2 });
        }
      }
      const st = createTracker(ships, { seed });
      let capHp = 100;
      const swHp = [26, 26, 26, 26];
      for (let t = 0; t < 120 && capHp > 0 && swHp.some((h) => h > 0); t++) {
        stepYomi(st, 0.5, { cap: { targets: [0, 1, 2, 3].filter((i) => swHp[i] > 0).map((i) => `sw${i}`) } });
        for (let i = 0; i < 4; i++) {
          if (swHp[i] <= 0) continue;
          const y = getYomi(st, `sw${i}`, 'cap');
          capHp -= 0.35 * (0.35 + 2.4 * y);
        }
        const liveSw = [0, 1, 2, 3].filter((i) => swHp[i] > 0);
        if (liveSw.length) {
          const tgt = liveSw[0];
          const cy = getYomi(st, 'cap', `sw${tgt}`);
          swHp[tgt] -= (withScreen ? 4.4 : 2.6) * (0.6 + 1.4 * cy);
        }
      }
      if (capHp <= 0) swarmWins++;
    }
    return swarmWins;
  };
  const bareWins = duelWins(false);
  const screenWins = duelWins(true);
  assert.ok(bareWins > 5 && bareWins < 40, `swarm wins without screen should be partial: ${bareWins}/40`);
  assert.ok(screenWins < bareWins, `fighter screen must reduce swarm wins (${screenWins} vs ${bareWins})`);
});

test('firing-solution: emergency evasive requires high Yomi, slashes Yomi, rewards cushioned fighters, risks fatality on repeat without care', () => {
  // Refused when incoming Yomi is low.
  const st0 = createTracker([
    { id: 'foe', side: 1, cls: 0, tonnes: 900, p: [5000, 0, 0] },
    { id: 'cruiser', side: 0, cls: 2, tonnes: 28000, crewCount: 60, p: [0, 0, 0] },
  ], { seed: 21 });
  assert.equal(canEmergencyEvade(st0, 'cruiser').ok, false);
  assert.equal(triggerEmergencyEvade(st0, 'cruiser').ok, false);

  // Build incoming Yomi above threshold; first use is safe and slashes enemy Yomi.
  while (maxIncomingYomi(st0, 'cruiser').yomi < DEFAULTS.evasiveYomiThreshold + 0.05) {
    stepYomi(st0, 0.5, {});
  }
  const incBefore = maxIncomingYomi(st0, 'cruiser').yomi;
  const ev1 = triggerEmergencyEvade(st0, 'cruiser');
  assert.ok(ev1.ok);
  assert.equal(ev1.fatal, false);
  assert.equal(ev1.hazardous, false);
  assert.ok(maxIncomingYomi(st0, 'cruiser').yomi < incBefore * 0.45);
  assert.equal(st0.ships.cruiser.needsRepair, true);
  assert.equal(st0.ships.cruiser.needsMedical, true);

  // Partial care (repair only or medical only) must NOT reset evasiveUses.
  applyCare(st0, 'cruiser', { repaired: true, medical: false });
  assert.equal(st0.ships.cruiser.evasiveUses, 1);
  assert.equal(st0.ships.cruiser.needsMedical, true);
  applyCare(st0, 'cruiser', { repaired: false, medical: true });
  assert.equal(st0.ships.cruiser.evasiveUses, 0);
  assert.equal(st0.ships.cruiser.needsRepair, false);
  assert.equal(st0.ships.cruiser.needsMedical, false);

  // Repeat use without repairs+medical across 60 seeds: heavy multi-crew suffers fatalities; single-crew cushioned fighter pulls higher G safely.
  let heavyFatal = 0;
  let fighterFatal = 0;
  let heavyAccel = 0;
  let fighterAccel = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const sh = createTracker([
      { id: 'foe', side: 1, cls: 0, tonnes: 900, p: [5000, 0, 0] },
      { id: 'heavy', side: 0, cls: 2, tonnes: 28000, crewCount: 60, maxAccel: 18, p: [0, 0, 0] },
    ], { seed });
    sh.yomi.foe.heavy = 0.9;
    const h1 = triggerEmergencyEvade(sh, 'heavy');
    heavyAccel = h1.impulseAccel;
    sh.ships.heavy.evasiveCooldown = 0;
    sh.yomi.foe.heavy = 0.9;
    const h2 = triggerEmergencyEvade(sh, 'heavy');
    if (h2.fatal) heavyFatal++;

    const sf = createTracker([
      { id: 'foe', side: 1, cls: 3, tonnes: 120000, p: [5000, 0, 0] },
      { id: 'fgt', side: 0, cls: 0, tonnes: 180, crewCount: 1, isFighter: true, maxAccel: 70, p: [0, 0, 0] },
    ], { seed });
    sf.yomi.foe.fgt = 0.9;
    const f1 = triggerEmergencyEvade(sf, 'fgt');
    fighterAccel = f1.impulseAccel;
    sf.ships.fgt.evasiveCooldown = 0;
    sf.yomi.foe.fgt = 0.9;
    const f2 = triggerEmergencyEvade(sf, 'fgt');
    if (f2.fatal) fighterFatal++;
  }
  assert.ok(fighterAccel > heavyAccel * 3, `cushioned fighter accel (${fighterAccel}) must far beat heavy (${heavyAccel})`);
  assert.ok(heavyFatal > 10, `expected un-cared repeat evasives on heavy ship to be fatal often (got ${heavyFatal}/60)`);
  assert.equal(fighterFatal, 0, `single-crew fighter 2nd evasive should be within safeUses=2 (got ${fighterFatal}/60)`);
});

test('firing-solution: 1,000-seed determinism, finite JSON, and save/load round-trip', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    const build = () => createTracker([
      { id: 'a', side: 0, cls: 0, tonnes: 1000, p: [0, 0, 0], v: [seed % 50, 10, -5], a: [2, -1, 0.5], captainSkill: seed % 6 },
      { id: 'b', side: 1, cls: 3, tonnes: 90000, p: [6000, 200, 0], v: [-20, 5, 3], a: [-0.5, 0.4, 0], captainSkill: (seed + 2) % 6 },
    ], { seed });
    const s1 = build();
    const s2 = build();
    for (let k = 0; k < 5; k++) {
      stepYomi(s1, 0.6, { a: { tactic: k === 3 ? 'flank' : 'approach' } });
      stepYomi(s2, 0.6, { a: { tactic: k === 3 ? 'flank' : 'approach' } });
    }
    const mid = loadState(saveState(s2));
    assert.ok(mid.ok);
    const s2r = mid.state;
    stepYomi(s1, 0.8, {});
    stepYomi(s2r, 0.8, {});
    assert.equal(saveState(s1), saveState(s2r), `seed ${seed} diverged after save/load`);
    if (seed <= 50) assertFinite(s1, `seed${seed}`);
  }
  assert.equal(loadState('bad').ok, false);
  assert.equal(loadState({ v: 99 }).ok, false);
});
