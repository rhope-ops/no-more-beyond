// Tests for firing-solution.js: movement lead prediction, Firing Solution timing window,
// Yomi growth/decay/bleed, dt-independent maneuver drops, captain skill, size asymmetry,
// swarm attention splitting & fighter screening, emergency evasive maneuvers,
// determinism, and save/load round-trip.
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

test('firing-solution: per-weapon lead prediction, shooter-frame motion, precision armor pen, and time-bounded window', () => {
  const shooter = { p: [0, 0, 0], v: [0, 500, 0] };
  const target = { p: [8000, 1000, 0], v: [200, -100, 50], a: [10, -25, 12], radius: 40 };
  const low = projectTarget(shooter, target, 4000, 0.0);
  const high = projectTarget(shooter, target, 4000, 1.0);
  assert.ok(high.leadError < low.leadError, `high Yomi leadError (${high.leadError}) must beat low (${low.leadError})`);
  assert.equal(high.leadError, 0);
  assert.ok(high.precisionFactor > low.precisionFactor);
  assert.equal(high.projectedPath.length, DEFAULTS.leadPathSamples + 1);

  // Shooter velocity shifts aimPoint when inheritVelocity is true.
  const worldFrame = projectTarget(shooter, target, 4000, 1.0, DEFAULTS, { inheritVelocity: false });
  assert.ok(Math.hypot(
    high.aimPoint[0] - worldFrame.aimPoint[0],
    high.aimPoint[1] - worldFrame.aimPoint[1],
    high.aimPoint[2] - worldFrame.aimPoint[2],
  ) > 500, 'inherited shooter velocity must shift aim point');

  const st = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500, p: [0, 0, 0], v: [0, 0, 0], captainSkill: 3 },
    { id: 'foe', side: 1, cls: 3, tonnes: 120000, p: [8000, 0, 0], v: [120, 40, 0], a: [6, -12, 0], captainSkill: 1 },
    { id: 'ally', side: 0, cls: 1, tonnes: 3500, p: [100, 0, 0] },
  ], { seed: 7 });
  for (let i = 0; i < 15; i++) stepYomi(st, 1, {});
  const y = getYomi(st, 'me', 'foe');
  assert.ok(y > 0.5, `expected Yomi > 0.5, got ${y}`);

  // Reject self/friendly targets.
  assert.equal(openFiringSolution(st, 'me', 'me').ok, false);
  assert.equal(openFiringSolution(st, 'me', 'ally').ok, false);

  // Mixed-weapon order computes per-weapon leads and picks highest-harm primary lead deterministically.
  const wA = openFiringSolution(st, 'me', 'foe', [
    { id: 'beam1', harm: 1, speed: 200000 },
    { id: 'rail1', harm: 2, speed: 8000 },
  ]);
  const wB = openFiringSolution(st, 'me', 'foe', [
    { id: 'rail1', harm: 2, speed: 8000 },
    { id: 'beam1', harm: 1, speed: 200000 },
  ]);
  assert.ok(wA.ok && wB.ok);
  assert.equal(wA.lead.tFlight, wB.lead.tFlight);
  assert.ok(wA.weaponLeads[0].tFlight < wA.weaponLeads[1].tFlight, 'fast beam must have shorter flight time than rail');
  assert.ok(wA.yomiRing.radius < DEFAULTS.yomiRingOuterRadius);
  assert.ok(wA.yomiRing.radius >= DEFAULTS.yomiRingInnerRadius);
  assert.equal(wA.yomiRing.tightness, y);

  // At equal Yomi, high acceleration + long flight time reduces precisionFactor and armorPenBonus.
  const stStill = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500, p: [0, 0, 0], captainSkill: 2 },
    { id: 'calm', side: 1, cls: 2, tonnes: 20000, p: [4000, 0, 0], v: [0, 0, 0], a: [0, 0, 0], captainSkill: 2 },
    { id: 'acc', side: 1, cls: 2, tonnes: 20000, p: [28000, 0, 0], v: [0, 0, 0], a: [0, 35, 0], captainSkill: 2 },
  ], { seed: 9 });
  stStill.yomi.me.calm = 0.55;
  stStill.yomi.me.acc = 0.55;
  const wCalm = openFiringSolution(stStill, 'me', 'calm', [{ id: 'g', harm: 1, speed: 4000 }]);
  const wAcc = openFiringSolution(stStill, 'me', 'acc', [{ id: 'g', harm: 1, speed: 4000 }]);
  const eCalm = evaluateSolution(wCalm, wCalm.idealT);
  const eAcc = evaluateSolution(wAcc, wAcc.idealT);
  assert.ok(eCalm.perfect && eAcc.perfect, 'single-weapon ideal alignment can be perfect');
  assert.ok(eCalm.armorPenBonus > eAcc.armorPenBonus * 1.5, `precision must govern armor pen (${eCalm.armorPenBonus} vs ${eAcc.armorPenBonus})`);

  // Out-of-bounds clicks score zero.
  const early = evaluateSolution(wA, -0.5);
  const late = evaluateSolution(wA, wA.end + 1.5);
  assert.equal(early.outOfBounds, true);
  assert.equal(early.share, 0);
  assert.equal(late.outOfBounds, true);
  assert.equal(late.share, 0);

  // bestPass clamps to windowPasses - 1.
  const st1 = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500 },
    { id: 'foe', side: 1, cls: 2, tonnes: 20000 },
  ], { seed: 3, settings: { windowPasses: 1 } });
  const w1 = openFiringSolution(st1, 'me', 'foe', [{ id: 'g', harm: 1, speed: 8000 }]);
  assert.equal(w1.bestPass, 0);
  assert.ok(w1.idealT <= w1.end);

  // Different same-length ship ids produce different window seeds.
  const stIds = createTracker([
    { id: 'sw0', side: 0, cls: 0, tonnes: 900 },
    { id: 'sw1', side: 0, cls: 0, tonnes: 900 },
    { id: 'cap', side: 1, cls: 3, tonnes: 120000 },
  ], { seed: 5 });
  const ws0 = openFiringSolution(stIds, 'sw0', 'cap', [{ id: 'a', harm: 1, speed: 5000 }, { id: 'b', harm: 1, speed: 7000 }, { id: 'c', harm: 1, speed: 9000 }]);
  const ws1 = openFiringSolution(stIds, 'sw1', 'cap', [{ id: 'a', harm: 1, speed: 5000 }, { id: 'b', harm: 1, speed: 7000 }, { id: 'c', harm: 1, speed: 9000 }]);
  assert.ok(ws0.idealT !== ws1.idealT || ws0.speed.some((v, idx) => v !== ws1.speed[idx]), 'distinct same-length ids must produce distinct window seeds');
});

test('firing-solution: Yomi grows steadily, dt-independent maneuver drop, agile jink bleed, and captain skill', () => {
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

  // Tactic switch bleeds Yomi; rapid alternating respects tacticBleedCooldownSec.
  stepYomi(st, 0.5, { dumb: { tactic: 'flank' }, ace: { tactic: 'flank' } });
  const yDumbAfterSwitch = getYomi(st, 'obs', 'dumb');
  assert.ok(yDumbAfterSwitch < yDumb);
  const yAceAfterSwitch = getYomi(st, 'obs', 'ace');
  assert.ok(yAceAfterSwitch / yAce < yDumbAfterSwitch / yDumb, 'higher captain skill must bleed a larger fraction on tactic change');
  stepYomi(st, 0.2, { dumb: { tactic: 'hold' } }); // inside bleed cooldown
  assert.ok(getYomi(st, 'obs', 'dumb') > yDumbAfterSwitch * 0.85, 'rapid alternating tactic must not double-bleed inside cooldown');

  // dt-independent abrupt acceleration drop at dt=1 vs dt=1/60.
  const mk = () => createTracker([
    { id: 'obs', side: 0, cls: 2, tonnes: 30000 },
    { id: 'tgt', side: 1, cls: 0, tonnes: 180, a: [0, 0, 0], predictability: 0.9 },
  ], { seed: 13 });
  const sCoarse = mk();
  const sFine = mk();
  sCoarse.yomi.obs.tgt = 0.8;
  sFine.yomi.obs.tgt = 0.8;
  stepYomi(sCoarse, 1.0, { tgt: { a: [0, 25, 0] } });
  stepYomi(sFine, 1 / 60, { tgt: { a: [0, 25, 0] } });
  assert.ok(sFine.ships.tgt.predictability < 0.28, `fine-step maneuver must drop predictability (${sFine.ships.tgt.predictability})`);
  assert.ok(getYomi(sFine, 'obs', 'tgt') < 0.8, 'fine-step hard jink must bleed Yomi immediately');

  // Small agile ship loses enemy Yomi faster than equally erratic large ship.
  const stSize = createTracker([
    { id: 'cap', side: 0, cls: 3, tonnes: 120000 },
    { id: 'tiny', side: 1, cls: 0, tonnes: 180, a: [0, 0, 0], predictability: 0.1 },
    { id: 'huge', side: 1, cls: 3, tonnes: 120000, a: [0, 0, 0], predictability: 0.1 },
  ], { seed: 14 });
  stSize.yomi.cap.tiny = 0.8;
  stSize.yomi.cap.huge = 0.8;
  stepYomi(stSize, 0.5, {});
  assert.ok(getYomi(stSize, 'cap', 'tiny') < getYomi(stSize, 'cap', 'huge'), 'capital must lose Yomi faster on jinking tiny ship');
});

test('firing-solution: inverted swarm split, un-rigged fighter screen control, and size asymmetry', () => {
  const fighter = { id: 'f1', side: 0, cls: 0, tonnes: 180, crewCount: 1, isFighter: true };
  const cap = { id: 'c1', side: 1, cls: 3, tonnes: 120000, crewCount: 200 };
  assert.ok(sizeFactor(fighter, cap) > sizeFactor(cap, fighter) * 4);

  // Verify swarm penalty applies from inverted attacker engaged lists even if cap targets only sw0.
  const stInv = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000 },
    ...Array.from({ length: 6 }, (_, i) => ({ id: `sw${i}`, side: 0, cls: 0, tonnes: 900 })),
  ], { seed: 17 });
  const stOne = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000 },
    { id: 'sw0', side: 0, cls: 0, tonnes: 900 },
  ], { seed: 17 });
  for (let t = 0; t < 10; t++) {
    const uInv = { cap: { targets: ['sw0'] } };
    for (let i = 0; i < 6; i++) uInv[`sw${i}`] = { targets: ['cap'] };
    stepYomi(stInv, 0.5, uInv);
    stepYomi(stOne, 0.5, { cap: { targets: ['sw0'] }, sw0: { targets: ['cap'] } });
  }
  assert.ok(getYomi(stInv, 'cap', 'sw0') < getYomi(stOne, 'cap', 'sw0') * 0.7, '6 attackers on cap must split cap Yomi even if cap targets only sw0');

  // Compare 3 modes: bare swarm vs cap, cap + unscreened fighters (control), cap + screening fighters.
  const simEncounter = (mode, seed) => {
    const ships = [
      { id: 'cap', side: 1, cls: 3, tonnes: 120000, crewCount: 180, p: [0, 0, 0], captainSkill: 2 },
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `sw${i}`, side: 0, cls: 0, tonnes: 900, crewCount: 6, p: [4000, (i - 2.5) * 600, 0], captainSkill: 2,
      })),
    ];
    if (mode !== 'bare') {
      for (let i = 0; i < 6; i++) {
        ships.push({
          id: `fg${i}`, side: 1, cls: 0, tonnes: 180, crewCount: 1, isFighter: true,
          screeningFor: mode === 'screen' ? 'cap' : null,
          p: [1500, (i - 2.5) * 400, 200], captainSkill: 2,
        });
      }
    }
    const st = createTracker(ships, { seed });
    for (let t = 0; t < 20; t++) {
      const updates = { cap: { targets: ['sw0', 'sw1', 'sw2', 'sw3', 'sw4', 'sw5'] } };
      for (let i = 0; i < 6; i++) updates[`sw${i}`] = { targets: ['cap'] };
      stepYomi(st, 0.5, updates);
    }
    const swarmYomiOnCap = [0, 1, 2, 3, 4, 5].reduce((n, i) => n + getYomi(st, `sw${i}`, 'cap'), 0) / 6;
    const capYomiOnSwarm = [0, 1, 2, 3, 4, 5].reduce((n, i) => n + getYomi(st, 'cap', `sw${i}`), 0) / 6;
    return { swarmYomiOnCap, capYomiOnSwarm };
  };

  const bare = simEncounter('bare', 42);
  const ctrl = simEncounter('control', 42);
  const screened = simEncounter('screen', 42);
  assert.ok(bare.swarmYomiOnCap > bare.capYomiOnSwarm * 2, 'swarm must out-read unescorted capital');
  assert.ok(screened.capYomiOnSwarm > ctrl.capYomiOnSwarm * 1.4, 'screeningFor must beat unscreened fighter control on capital Yomi');
  assert.ok(screened.swarmYomiOnCap < ctrl.swarmYomiOnCap, 'screeningFor must beat unscreened fighter control on reducing swarm Yomi');

  // Un-rigged duel using IDENTICAL damage constants for bare vs control vs screened.
  const duelWins = (mode) => {
    let swarmWins = 0;
    const rounds = 40;
    for (let seed = 1; seed <= rounds; seed++) {
      const capSkill = (seed * 7) % 6;
      const swSkill = (seed * 3 + 1) % 6;
      const ships = [
        { id: 'cap', side: 1, cls: 3, tonnes: 120000, crewCount: 150, hull: 1, captainSkill: capSkill },
        ...Array.from({ length: 4 }, (_, i) => ({
          id: `sw${i}`, side: 0, cls: 0, tonnes: 1000, crewCount: 6, hull: 1, captainSkill: swSkill,
        })),
      ];
      if (mode !== 'bare') {
        for (let i = 0; i < 4; i++) {
          ships.push({
            id: `fg${i}`, side: 1, cls: 0, tonnes: 180, crewCount: 1, isFighter: true,
            screeningFor: mode === 'screen' ? 'cap' : null, hull: 1, captainSkill: 2,
          });
        }
      }
      const st = createTracker(ships, { seed });
      let capHp = 100;
      const swHp = [26 + (seed % 5) * 2, 26 + ((seed + 1) % 5) * 2, 26, 26];
      for (let t = 0; t < 160 && capHp > 0 && swHp.some((h) => h > 0); t++) {
        const liveSw = [0, 1, 2, 3].filter((i) => swHp[i] > 0);
        const u = { cap: { targets: liveSw.map((i) => `sw${i}`) } };
        for (const i of liveSw) u[`sw${i}`] = { targets: ['cap'] };
        stepYomi(st, 0.5, u);
        for (const i of liveSw) {
          const y = getYomi(st, `sw${i}`, 'cap');
          capHp -= 0.48 * (0.2 + 2.8 * y);
        }
        if (liveSw.length) {
          const tgt = liveSw[0];
          const cy = getYomi(st, 'cap', `sw${tgt}`);
          // IDENTICAL damage formula for all 3 modes — only Yomi from firing-solution.js differs.
          swHp[tgt] -= 3.9 * (0.3 + 2.6 * cy);
        }
      }
      if (capHp <= 0) swarmWins++;
    }
    return swarmWins;
  };
  const ctrlWins = duelWins('control');
  const screenWins = duelWins('screen');
  assert.ok(ctrlWins > 5 && ctrlWins < 40, `unscreened control wins should be partial: ${ctrlWins}/40`);
  assert.ok(screenWins < ctrlWins, `fighter screen must genuinely reduce swarm wins vs control (${screenWins} vs ${ctrlWins})`);
});

test('firing-solution: emergency evasive direction, gating, burst expiry, repeat fatality, cushion, and applyCare', () => {
  // Refused when incoming Yomi is low, drive offline, or crewCount === 0.
  const st0 = createTracker([
    { id: 'foe', side: 1, cls: 0, tonnes: 900, p: [5000, 0, 0] },
    { id: 'cruiser', side: 0, cls: 2, tonnes: 28000, crewCount: 60, p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'empty', side: 0, cls: 2, tonnes: 28000, crewCount: 0, p: [0, 0, 0] },
    { id: 'heavy1', side: 0, cls: 3, tonnes: 120000, crewCount: 1, isFighter: false, seatCushion: 0, p: [0, 0, 0] },
  ], { seed: 21 });
  assert.equal(canEmergencyEvade(st0, 'cruiser').ok, false);
  st0.yomi.foe.empty = 0.95;
  assert.equal(canEmergencyEvade(st0, 'empty').ok, false, 'zero-crew non-drone cannot evade');
  st0.yomi.foe.heavy1 = 0.95;
  assert.equal(canEmergencyEvade(st0, 'heavy1').safeUses, 1, '1-crew non-fighter must not get fighter safeUses');
  st0.ships.cruiser.driveOk = false;
  st0.yomi.foe.cruiser = 0.95;
  assert.equal(canEmergencyEvade(st0, 'cruiser').ok, false, 'offline drive cannot evade');
  st0.ships.cruiser.driveOk = true;

  // Build incoming Yomi above threshold; direction must be perpendicular to projected velocity (+Z)!
  const incBefore = maxIncomingYomi(st0, 'cruiser').yomi;
  const pBefore = st0.ships.cruiser.p.slice();
  const ev1 = triggerEmergencyEvade(st0, 'cruiser');
  assert.ok(ev1.ok);
  assert.equal(ev1.fatal, false);
  assert.equal(ev1.hazardous, false);
  assert.ok(Math.abs(ev1.evadeDir[2]) < 1e-6, `evadeDir must be perpendicular to velocity +Z (got ${ev1.evadeDir})`);
  assert.deepEqual(st0.ships.cruiser.p, pBefore, 'evasive must not teleport position');
  assert.ok(maxIncomingYomi(st0, 'cruiser').yomi < incBefore * 0.45);
  // Acceleration burst expires cleanly after evasiveDurationSec.
  stepYomi(st0, DEFAULTS.evasiveDurationSec + 0.2, {});
  assert.deepEqual(st0.ships.cruiser.a, [0, 0, 0], 'evasive burst acceleration must expire');

  // Partial care must NOT reset evasiveUses; dead ship rejects applyCare.
  applyCare(st0, 'cruiser', { repaired: true, medical: false });
  assert.equal(st0.ships.cruiser.evasiveUses, 1);
  assert.equal(st0.ships.cruiser.needsMedical, true);
  applyCare(st0, 'cruiser', { repaired: false, medical: true });
  assert.equal(st0.ships.cruiser.evasiveUses, 0);
  // Safe reuse after full care and cooldown!
  stepYomi(st0, DEFAULTS.evasiveDurationSec, {});
  st0.yomi.foe.cruiser = 0.95;
  const evAfterCare = triggerEmergencyEvade(st0, 'cruiser');
  assert.ok(evAfterCare.ok && !evAfterCare.hazardous && !evAfterCare.fatal, JSON.stringify(evAfterCare));

  st0.ships.cruiser.alive = false;
  assert.equal(applyCare(st0, 'cruiser', { repaired: true, medical: true }).ok, false);

  // Repeat use without care across 60 seeds: heavy suffers fatalities; single-crew fighter survives 2nd, risks 3rd.
  let heavyFatal = 0;
  let fighterFatal2 = 0;
  let fighterFatal3 = 0;
  let heavyAccel = 0;
  let fighterAccel = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const sh = createTracker([
      { id: 'foe', side: 1, cls: 0, tonnes: 900, p: [5000, 0, 0] },
      { id: 'heavy', side: 0, cls: 2, tonnes: 28000, crewCount: 60, maxAccel: 18, p: [0, 0, 0] },
    ], { seed });
    sh.yomi.foe.heavy = 0.9;
    heavyAccel = triggerEmergencyEvade(sh, 'heavy').impulseAccel;
    sh.ships.heavy.evasiveCooldown = 0;
    sh.yomi.foe.heavy = 0.9;
    if (triggerEmergencyEvade(sh, 'heavy').fatal) heavyFatal++;

    const sf = createTracker([
      { id: 'foe', side: 1, cls: 3, tonnes: 120000, p: [5000, 0, 0] },
      { id: 'fgt', side: 0, cls: 0, tonnes: 180, crewCount: 1, isFighter: true, maxAccel: 70, p: [0, 0, 0] },
    ], { seed });
    sf.yomi.foe.fgt = 0.9;
    fighterAccel = triggerEmergencyEvade(sf, 'fgt').impulseAccel;
    sf.ships.fgt.evasiveCooldown = 0;
    sf.yomi.foe.fgt = 0.9;
    if (triggerEmergencyEvade(sf, 'fgt').fatal) fighterFatal2++;
    if (sf.ships.fgt.alive) {
      sf.ships.fgt.evasiveCooldown = 0;
      sf.yomi.foe.fgt = 0.9;
      if (triggerEmergencyEvade(sf, 'fgt').fatal) fighterFatal3++;
    }
  }
  assert.ok(fighterAccel > heavyAccel * 3);
  assert.ok(heavyFatal > 10, `heavy un-cared repeat fatalities expected (${heavyFatal}/60)`);
  assert.equal(fighterFatal2, 0, 'fighter 2nd use is within safeUses=2');
  assert.ok(fighterFatal3 > 0, `fighter 3rd un-cared use should risk fatality (${fighterFatal3}/60)`);
});

test('firing-solution: 1,000-seed determinism with evasives, finite JSON, and strict loadState validation', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    const build = () => createTracker([
      { id: 'a', side: 0, cls: 2, tonnes: 28000, crewCount: 40, p: [0, 0, 0], v: [seed % 50, 10, -5], a: [2, -1, 0.5], captainSkill: seed % 6 },
      { id: 'b', side: 1, cls: 3, tonnes: 90000, crewCount: 120, p: [6000, 200, 0], v: [-20, 5, 3], a: [-0.5, 0.4, 0], captainSkill: (seed + 2) % 6 },
    ], { seed });
    const s1 = build();
    const s2 = build();
    for (let k = 0; k < 5; k++) {
      stepYomi(s1, 0.6, { a: { tactic: k === 3 ? 'flank' : 'approach' } });
      stepYomi(s2, 0.6, { a: { tactic: k === 3 ? 'flank' : 'approach' } });
    }
    if (seed % 4 === 0) {
      s1.yomi.b.a = 0.9;
      s2.yomi.b.a = 0.9;
      triggerEmergencyEvade(s1, 'a');
      triggerEmergencyEvade(s2, 'a');
    }
    const mid = loadState(saveState(s2));
    assert.ok(mid.ok);
    const s2r = mid.state;
    stepYomi(s1, 0.8, {});
    stepYomi(s2r, 0.8, {});
    if (seed % 4 === 0 && s1.ships.a.alive) {
      s1.ships.a.evasiveCooldown = 0;
      s2r.ships.a.evasiveCooldown = 0;
      s1.yomi.b.a = 0.92;
      s2r.yomi.b.a = 0.92;
      const r1 = triggerEmergencyEvade(s1, 'a');
      const r2 = triggerEmergencyEvade(s2r, 'a');
      assert.deepEqual(r1, r2, `seed ${seed} repeat evade diverged after save/load`);
    }
    assert.equal(saveState(s1), saveState(s2r), `seed ${seed} diverged after save/load`);
    if (seed <= 50) assertFinite(s1, `seed${seed}`);
  }
  assert.equal(loadState('bad').ok, false);
  assert.equal(loadState({ v: 99 }).ok, false);
  assert.equal(loadState({ v: 1, t: 0, seed: 1, ships: {}, order: ['missing'], yomi: {}, cfg: {}, engaged: {} }).ok, false);
  assert.equal(loadState({ v: 1, t: 0, seed: 1, ships: {}, order: [], yomi: {}, engaged: {} }).ok, false);
});
