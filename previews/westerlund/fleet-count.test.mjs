// Tests of the fleet count engine (fleet-rules.js, fleet-fight.js, fleet-count.mjs) for both RULES_1 and RULES_2:
// isolation from live game pages/fights, purity, standard ships & 70-pt mixes, RULES_2 mechanics (shield break/delay,
// destructible turrets/PD, crews, range falloff, hull fire rate, target switch, reverse speed, hit-and-run, ambush, salvo),
// Proof 1 (all Count 1 proofs on RULES_2), Proof 2 (hand-count <= 5% with crew 10), Proof 3 (RULES_1 reproduces 3 rows of
// Report 1 number for number), Proof 4 (Fighter & gun-only Cruiser 0/200 vs awake Dreadnought), Proof 5 (45-55% over 400).
// Run: node --test previews/westerlund/fleet-count.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHIPS, DIRS } from './gun-list.js';
import {
  CLASSES, CLASS_STATS, SHIELD, TURRET_GUNS, SPINAL_GUNS, CARRIERS, POINTS, RULES_1, RULES_2,
} from './fleet-rules.js';
import {
  classOf, penetration, dirBit, ALL_FREE, bitMask, hasFreeBit, gunProfile, standardShipData, shipBlueprint, fight,
} from './fleet-fight.js';
import { ROSTER, POINT_MIXES, buildFleet, runMatchup } from './fleet-count.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BY_ID = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

test('no game page and no live fight loads fleet-rules.js, fleet-fight.js, or fleet-count.mjs', () => {
  const allowed = new Set(['fleet-rules.js', 'fleet-fight.js', 'fleet-count.mjs', 'fleet-count.test.mjs']);
  const needles = ['fleet-rules.js', 'fleet-fight.js', 'fleet-count.mjs'];
  const hits = [];
  for (const name of readdirSync(HERE)) {
    if (allowed.has(name)) continue;
    if (!/\.(html|js|mjs)$/.test(name)) continue;
    const text = readFileSync(resolve(HERE, name), 'utf8');
    // gun-list.test.mjs names the four fleet-count files in its allowlist but must never import/load them
    if (name === 'gun-list.test.mjs') {
      if (/import\b[^\n]*fleet-(rules|fight|count)/.test(text)) hits.push(`${name}:import`);
      continue;
    }
    for (const needle of needles) {
      if (text.includes(needle)) hits.push(`${name}:${needle}`);
    }
  }
  assert.deepEqual(hits, [], `unexpected references: ${hits.join(', ')}`);
});

test('fleet-fight.js is pure (no DOM, three, fs, Math.random, or Date) and fleet-rules.js has no logic', () => {
  const fightSrc = readFileSync(resolve(HERE, 'fleet-fight.js'), 'utf8');
  for (const bad of ['document.', 'window.', 'node:fs', "'three'", '"three"', 'Math.random', 'Date.']) {
    assert.ok(!fightSrc.includes(bad), `fleet-fight.js must not reference ${bad}`);
  }
  const rulesSrc = readFileSync(resolve(HERE, 'fleet-rules.js'), 'utf8');
  assert.ok(!/\bfunction\b|=>/.test(rulesSrc), 'fleet-rules.js must hold pure numbers with no functions/logic');
});

test('dirBit, classOf, gunProfile, standard ships (Part C), and 70-point mixes (Part E.8) obey the spec', () => {
  for (let i = 0; i < DIRS.length; i++) {
    const [x, y, z] = DIRS[i];
    assert.equal(dirBit(x, y, z), i, `DIRS[${i}] mismatch`);
  }
  assert.deepEqual([18, 60, 61, 250, 251, 500, 501, 800, 801, 1300, 1301, 2700, 2701].map(classOf), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6]);
  assert.equal(penetration(1.0, 1.0), 1);
  assert.equal(penetration(0.24, 1.0), 0);
  assert.ok(Math.abs(penetration(0.5, 1.0) - 0.125) < 1e-12);

  // Union >= 3-barrel step-down and NMB 3.4x fire rate under both RULES_1 and RULES_2
  for (const rules of [RULES_1, RULES_2]) {
    const exuTriple = gunProfile({ kind: 'rail', bore: 5.0, barrels: 3, free: ALL_FREE, d: [1, 0, 0] }, 6, 'exu', rules);
    assert.equal(exuTriple.size, 2);
    const jsnTriple = gunProfile({ kind: 'rail', bore: 5.0, barrels: 3, free: ALL_FREE, d: [1, 0, 0] }, 6, 'jsn', rules);
    assert.equal(jsnTriple.size, 3);
    const nmbGun = gunProfile({ kind: 'rail', bore: 4.05, barrels: 1, free: ALL_FREE, d: [1, 0, 0] }, 6, 'nmb', rules);
    assert.ok(Math.abs(nmbGun.reload - rules.TURRET_GUNS[3].reload / 3.4) < 1e-9);
  }

  // Standard ships match Part C exact weapon/torpedo/PD/fighter counts and symmetric thirds
  const checkStd = (name, spinals, turrets, torps, pd, fighters) => {
    const bp = shipBlueprint(standardShipData(name), { rules: RULES_2 });
    assert.equal(bp.weapons.filter((w) => w.role === 'spinal').length, spinals, `${name} spinals`);
    assert.equal(bp.weapons.filter((w) => w.role === 'turret').length, turrets, `${name} turrets`);
    assert.equal(bp.torps, torps, `${name} torps`);
    assert.equal(bp.pds.length, pd, `${name} pd`);
    assert.equal(bp.fighters, fighters, `${name} fighters`);
    // Port and starboard counts must be equal for bilateral symmetry
    const portBit = dirBit(0, 0, -1), stbdBit = dirBit(0, 0, 1);
    const tList = bp.weapons.filter((w) => w.role === 'turret');
    const portOnly = tList.filter((w) => hasFreeBit(w.free, portBit) && !hasFreeBit(w.free, stbdBit)).length;
    const stbdOnly = tList.filter((w) => hasFreeBit(w.free, stbdBit) && !hasFreeBit(w.free, portBit)).length;
    assert.equal(portOnly, stbdOnly, `${name} port/stbd symmetry`);
  };
  checkStd('Frigate', 2, 8, 4, 4, 0);
  checkStd('Cruiser', 1, 12, 7, 6, 0);
  checkStd('Battlecruiser', 1, 14, 8, 8, 0);
  checkStd('Carrier', 0, 14, 8, 8, 40);
  checkStd('Dreadnought', 1, 36, 14, 12, 0);
  checkStd('Sovereign', 1, 48, 30, 36, 0);

  // Every 70-point mix sums to exactly 70 points
  assert.equal(POINT_MIXES.length, 8);
  for (const m of POINT_MIXES) {
    const pts = m.dn * POINTS.Dreadnought + (m.bc + m.car) * POINTS.Battlecruiser + m.cr * POINTS.Cruiser + m.fr * POINTS.Frigate;
    assert.equal(pts, 70, `${m.name} must equal 70 points, got ${pts}`);
  }
});

test('every faction 24-ship fleet has 1 DN, 3 BC (exactly 1 carrier), 8 Cr, 12 Fr and optRange uses guns only', () => {
  for (const f of ['std', ...Object.keys(ROSTER)]) {
    const { list } = buildFleet(f, { rules: RULES_2 });
    assert.equal(list.length, 24, `${f} fleet must have 24 ships`);
    const counts = { 2: 0, 3: 0, 4: 0, 5: 0 };
    let carriers = 0;
    for (const bp of list) {
      counts[bp.cls] = (counts[bp.cls] || 0) + 1;
      if (bp.fighters > 0) carriers++;
    }
    assert.deepEqual(counts, { 2: 12, 3: 8, 4: 3, 5: 1 }, `${f} fleet class mix mismatch`);
    assert.equal(carriers, 1, `${f} fleet must have exactly 1 carrier, got ${carriers}`);
  }
  for (const s of SHIPS) {
    assert.equal(
      shipBlueprint(s, { noTorps: false, rules: RULES_2 }).optRange,
      shipBlueprint(s, { noTorps: true, rules: RULES_2 }).optRange,
      `${s.id} optRange must not change when torpedoes are disabled`,
    );
  }
});

test('RULES_2 mechanics: shield break/delay, destructible turrets, crews/range/switch, reverse speed, ambush, salvo', () => {
  const mk = (id, len, guns = [], cells = 0) => ({ id, name: id, fleet: 'test', len, cells, guns });
  const gun = (kind, bore, free = ALL_FREE) => ({ kind, bore, barrels: 1, turn: kind !== 'spine', free, d: [1, 0, 0] });

  // 1. Shield delay (8 s) and permanent break (Part B.3)
  const breaker = mk('breaker', 1800, [gun('spine', 6.0)]); // 600 dmg every 17 s -> breaks Frigate shield (72) on first shot!
  const targetFr = mk('target-fr', 400, []);
  const rBreak = fight([breaker], [targetFr], {
    rules: RULES_2, seed: 1, startDist: 5000, noMove: true, noTurn: true, noMiss: true, noTurretDamage: true, maxSeconds: 12,
  });
  assert.equal(rBreak.sides[1].endShield, 0, 'broken shield must stay at 0 even after >8 s');
  assert.equal(rBreak.sides[1].shieldRegen, 0, 'broken shield must never regenerate');

  // 2. Destructible turrets on visible side only (Part B.7)
  // Medium gun (depth 3.2) vs Dreadnought (armor 7.5, shield 3600): pen = (3.2/7.5)^3 = 0.078 < 0.5 -> shoots visible turrets/PD!
  const bowBit = dirBit(1, 0, 0), sternBit = dirBit(-1, 0, 0);
  const attackerM = mk('att-m', 3200, Array.from({ length: 24 }, () => gun('rail', 1.5, ALL_FREE)));
  const dnTurrets = mk('dn-t', 1800, [
    gun('spine', 6.0, bitMask(bowBit)), // indestructible
    ...Array.from({ length: 8 }, () => gun('guard', 0.2, bitMask(bowBit))), // bow-visible PD (hp 10, armor 1)
    ...Array.from({ length: 4 }, () => gun('rail', 0.5, bitMask(sternBit))), // stern-only turrets (hidden from bow attacker)
  ]);
  const rTur = fight([attackerM], [dnTurrets], {
    rules: RULES_2, seed: 2, startDist: 3000, noMove: true, noTurn: true, noMiss: true, noShieldRegen: true, maxSeconds: 200,
  });
  assert.equal(rTur.sides[1].endShield, 0, 'shield must break first');
  assert.equal(rTur.sides[1].turretsLost, 8, 'all 8 bow-visible PD mounts must be shot off while 4 stern-only mounts stay intact');
  assert.equal(rTur.sides[1].turretLost, 8 * RULES_2.TURRET_HP.pd.hp, 'only visible mounts lose turret HP');

  // 3. Crew & range falloff (Part B.5)
  const gunner = mk('gunner', 1200, Array.from({ length: 10 }, () => gun('rail', 3.0)));
  const dummyDN = mk('dummy-dn', 1800, []);
  const rC1 = fight([gunner], [dummyDN], { rules: RULES_2, crew: 1, seed: 5, startDist: 2000, noMove: true, noTurn: true, maxSeconds: 60 });
  const rC10 = fight([gunner], [dummyDN], { rules: RULES_2, crew: 10, seed: 5, startDist: 2000, noMove: true, noTurn: true, maxSeconds: 60 });
  assert.ok(rC10.sides[0].hits > rC1.sides[0].hits, `crew 10 (${rC10.sides[0].hits}) must out-hit crew 1 (${rC1.sides[0].hits})`);
  const rNear = fight([gunner], [dummyDN], { rules: RULES_2, crew: 5, seed: 5, startDist: 1000, noMove: true, noTurn: true, maxSeconds: 60 });
  const rFar = fight([gunner], [dummyDN], { rules: RULES_2, crew: 5, seed: 5, startDist: 7800, noMove: true, noTurn: true, maxSeconds: 60 });
  assert.ok(rNear.sides[0].hits > rFar.sides[0].hits, `near hits (${rNear.sides[0].hits}) must exceed far hits (${rFar.sides[0].hits})`);

  // 4. Ambush: defender does not fire for 12 s, great turret needs +36 s (180 deg / 5 deg/s), shield starts at 50% (Part B.10)
  const ambAtt = mk('amb-att', 650, [gun('rail', 1.5)], 56);
  const ambDef = mk('amb-def', 3200, [gun('rail', 4.5)]); // 1 great turret (5 deg/s -> 36 s slew + 12 s sleep = 48 s!)
  const rAmb12 = fight([ambAtt], [ambDef], { rules: RULES_2, ambush: true, seed: 1, maxSeconds: 11.5 });
  assert.equal(rAmb12.sides[1].shots, 0, 'ambushed defender must not shoot during first 12 s');
  assert.equal(rAmb12.sides[1].startShield, RULES_2.CLASS_STATS[6].hp * RULES_2.SHIELD.ratio * 0.5, 'ambushed shield starts at 50%');
  const rAmb45 = fight([ambAtt], [ambDef], { rules: RULES_2, ambush: true, seed: 1, maxSeconds: 45 });
  assert.equal(rAmb45.sides[1].shots, 0, 'great turret (5 deg/s) must still be turning 180 deg at 45 s (12 + 36 = 48 s)');

  // 5. Blind PD, single-target spread, stranded fighters, great-gun closing, blocked-spinal optRange on RULES_2
  const torpBoat = mk('torp-boat', 400, [], 64);
  const blindDef = mk('blind-def', 1800, Array.from({ length: 12 }, () => gun('guard', 0.2, 0)));
  const clearDef = mk('clear-def', 1800, Array.from({ length: 12 }, () => gun('guard', 0.2, ALL_FREE)));
  const rBlind = fight([torpBoat], [blindDef], { rules: RULES_2, seed: 7, startDist: 4000, noMove: true, noTurn: true, maxSeconds: 30 });
  const rClear = fight([torpBoat], [clearDef], { rules: RULES_2, seed: 7, startDist: 4000, noMove: true, noTurn: true, maxSeconds: 30 });
  assert.equal(rBlind.sides[1].torpsStopped, 0);
  assert.ok(rClear.sides[1].torpsStopped > 0);

  // Single-gun ship in spread vs focus facing 2 targets must not suffer spread penalty (only 1 target engaged)
  const oneGunCr = mk('one-gun-cr', 650, [gun('rail', 1.5, ALL_FREE)]);
  const dummyFr = mk('dummy-fr', 400, []);
  const rFoc1 = fight([oneGunCr], [dummyFr, dummyFr], { rules: RULES_2, seed: 3, startDist: 3000, noMove: true, noTurn: true, fireMode: 'focus', maxSeconds: 40 });
  const rSpr1 = fight([oneGunCr], [dummyFr, dummyFr], { rules: RULES_2, seed: 3, startDist: 3000, noMove: true, noTurn: true, fireMode: 'spread', maxSeconds: 40 });
  assert.equal(rSpr1.sides[0].hits, rFoc1.sides[0].hits, 'single-gun ship must not incur spread penalty');

  // Stranded fighters: battle ends immediately once the carrier dies even while launched fighters remain alive
  const carrierOnly = shipBlueprint(standardShipData('Carrier'), { rules: RULES_2 });
  const killerSov = shipBlueprint(standardShipData('Sovereign'), { rules: RULES_2 });
  const stdFtrBp = { std: shipBlueprint(standardShipData('Fighter'), { rules: RULES_2 }) };
  const rCar = fight([carrierOnly], [killerSov], { rules: RULES_2, seed: 1, startDist: 6000, fighterBps: stdFtrBp, maxSeconds: 120 });
  assert.equal(rCar.winner, 1, 'Sovereign must win as soon as the carrier dies');
  assert.ok(rCar.sides[0].fightersLaunched > 0 && rCar.sides[0].fightersLost === rCar.sides[0].fightersLaunched, 'stranded fighters must all count as lost');

  // Two great-gun Sovereigns (12 km reach, starting at 17 km) must close into range and fire
  const greatSov = mk('great-sov', 3200, Array.from({ length: 8 }, () => gun('rail', 4.5, ALL_FREE)));
  const rGreat = fight([greatSov], [greatSov], { rules: RULES_2, seed: 1, maxSeconds: 120 });
  assert.ok(rGreat.sides[0].shots > 0 && rGreat.sides[1].shots > 0, 'great-gun Sovereigns must close from 17 km into 12 km reach and fire');

  const blockedSpineShip = mk('blocked-spine', 1800, [gun('spine', 6.0, bitMask(sternBit)), gun('rail', 3.0, ALL_FREE)]);
  assert.ok(shipBlueprint(blockedSpineShip, { rules: RULES_2 }).optRange <= 8000);

  // 6. Salvo holds torpedoes when echelon puts < 85% of ships within 10 km (at 9 km, DN/BC are in reach, Cr/Fr are 12-13 km away)
  const stdFleet = buildFleet('std', { rules: RULES_2 }).list;
  const rSalvo = fight(stdFleet, stdFleet, {
    rules: RULES_2, seed: 1, startDist: 9000, noMove: true, noTurn: true, plan: ['holdEchSalvoB', 'hold'], maxSeconds: 5,
  });
  assert.equal(rSalvo.sides[0].torpsFired, 0, 'echelon salvo must hold torpedoes while Cruisers/Frigates are > 10 km away');
  assert.ok(rSalvo.sides[1].torpsFired > 0, 'immediate doctrine fires torpedoes when front ships are inside 10 km');

  // 7. Hull fire-rate degradation (0.4 + 0.6 * hullShare) reduces shots when damaged
  const hurtShooter = mk('hurt-s', 650, [gun('rail', 1.5)]);
  const puncher = mk('puncher', 1800, [gun('spine', 6.0)]); // drops Cruiser hull via 1/3 cap or spinal
  const rDeg = fight([hurtShooter], [puncher], { rules: RULES_2, seed: 1, startDist: 3000, noMove: true, noTurn: true, noMiss: true, noTurretDamage: true, maxSeconds: 20 });
  const rNoDeg = fight([hurtShooter], [puncher], { rules: RULES_2, seed: 1, startDist: 3000, noMove: true, noTurn: true, noMiss: true, noTurretDamage: true, noHullDegrade: true, maxSeconds: 20 });
  assert.ok(rDeg.sides[0].shots < rNoDeg.sides[0].shots, `damaged hull shots (${rDeg.sides[0].shots}) must be fewer than undegraded (${rNoDeg.sides[0].shots})`);

  // 8. Target-switch delay ((7 - crew/2) * 0.6 s): crew 10 switches faster than crew 1 when first target dies
  const swAtt = mk('sw-att', 1200, [gun('rail', 1.5)]);
  const swTgt = mk('sw-tgt', 18, []); // tiny Fighter dies on first shot, forcing switch to second Fighter
  const rSw1 = fight([swAtt], [swTgt, swTgt], { rules: RULES_2, crew: 1, seed: 1, startDist: 1000, noMove: true, noTurn: true, noMiss: true, maxSeconds: 20 });
  const rSw10 = fight([swAtt], [swTgt, swTgt], { rules: RULES_2, crew: 10, seed: 1, startDist: 1000, noMove: true, noTurn: true, noMiss: true, maxSeconds: 20 });
  assert.ok(rSw10.seconds < rSw1.seconds, `crew 10 target-switch kill (${rSw10.seconds}s) must beat crew 1 (${rSw1.seconds}s)`);

  // 9. Ambush torpedo 1.5x damage <= 25 s and reverse speed 1/3 (kite Frigate caught by charging Sovereign: 210/3=70 < 80 m/s)
  const ambTorp = mk('amb-t', 650, [], 8); // 1 torpedo
  const ambSov = mk('amb-s', 3200, []);
  const rAmbT = fight([ambTorp], [ambSov], { rules: RULES_2, ambush: true, seed: 1, noMove: true, noTurn: true, noMiss: true, maxSeconds: 10 });
  assert.equal(rAmbT.sides[0].damageDealt, RULES_2.TORPEDO.dmg * RULES_2.AMBUSH.torpDamageMult, 'ambush torpedo <= 25 s must deal 1.5x damage');
  const kiterFr = mk('kite-fr', 400, []);
  const chaserSov = mk('chase-sov', 3200, [gun('rail', 4.5)]);
  const rCatch = fight([kiterFr], [chaserSov], { rules: RULES_2, seed: 1, startDist: 13000, plan: ['kite', 'charge'], maxSeconds: 300 });
  assert.equal(rCatch.winner, 1, '80 m/s charging Sovereign must catch 210/3 = 70 m/s kiting Frigate');

  // 10. Echelon holds BC 1 km, Cr 3 km, Fr 4 km behind DN throughout the approach (even past 55 s where Fr would overtake DN)
  const unarmedStd = (cls) => {
    const d = standardShipData(cls);
    return shipBlueprint({ ...d, cells: 0, guns: [] }, { rules: RULES_2, fightersOverride: 0 });
  };
  const echSide = [unarmedStd('Dreadnought'), unarmedStd('Battlecruiser'), unarmedStd('Cruiser'), unarmedStd('Frigate')];
  const rEch = fight(echSide, [unarmedStd('Sovereign')], {
    rules: RULES_2, seed: 1, startDist: 17000, plan: ['chargeBig', 'hold'], maxSeconds: 55, recordPositions: true,
  });
  const posByCls = Object.fromEntries(rEch.sides[0].positions.map((p) => [p.cls, p.x]));
  const dBC = posByCls[5] - posByCls[4], dCr = posByCls[5] - posByCls[3], dFr = posByCls[5] - posByCls[2];
  assert.ok(dBC >= 800 && dBC <= 1200, `BC echelon lag ${dBC.toFixed(0)} m must stay near 1000 m`);
  assert.ok(dCr >= 2800 && dCr <= 3200, `Cr echelon lag ${dCr.toFixed(0)} m must stay near 3000 m`);
  assert.ok(dFr >= 3800 && dFr <= 4200, `Fr echelon lag ${dFr.toFixed(0)} m must stay near 4000 m`);
  const bsMirror = shipBlueprint(BY_ID['exu-P-ship3'], { rules: RULES_2 });
  const rBsSym = fight([bsMirror], [bsMirror], { rules: RULES_2, seed: 1, plan: 'chargeBig', maxSeconds: 60, recordPositions: true });
  assert.ok(Math.abs(rBsSym.sides[0].positions[0].x + rBsSym.sides[1].positions[0].x) < 1e-3, 'broadside mirror must advance symmetrically');

  // 11. Broadside-heavy ship (bestBearing = -90 deg) on hitAndRun still aims its bow spinal, fires, and retreats past 20 km
  const portBit = dirBit(0, 0, -1);
  const broadsideSpinal = mk('bs-spinal', 1200, [
    gun('spine', 6.0, bitMask(bowBit)),
    ...Array.from({ length: 12 }, () => gun('rail', 3.0, bitMask(portBit))),
  ]);
  const bsBp = shipBlueprint(broadsideSpinal, { rules: RULES_2 });
  assert.ok(Math.abs(bsBp.bestBearing) > 0.5, 'test hull must have broadside bestBearing');
  const rHR = fight([bsBp], [unarmedStd('Sovereign')], {
    rules: RULES_2, seed: 1, startDist: 16000, plan: ['hitAndRun', 'hold'], maxSeconds: 140, recordPositions: true,
  });
  assert.ok(rHR.sides[0].shots > 0, 'broadside-heavy ship on hitAndRun must turn bow spinal onto target and fire');
  const pA = rHR.sides[0].positions[0], pB = rHR.sides[1].positions[0];
  const hrDist = Math.hypot(pB.x - pA.x, pB.z - pA.z);
  assert.ok(pA.hrPhase === 'retreat' && hrDist > 20000, `ship must retreat after firing spinal (phase=${pA.hrPhase}, dist=${hrDist.toFixed(0)} m)`);

  // 12. Reach-aware largest/smallest targeting: Frigate with 3 km guns on chargeBig shoots an in-reach Frigate when DN is beyond 3 km reach
  const lightFr = mk('light-fr', 400, Array.from({ length: 4 }, () => gun('rail', 0.5, ALL_FREE)));
  const mixedB = [...Array.from({ length: 15 }, () => unarmedStd('Frigate')), unarmedStd('Dreadnought')];
  const rReach = fight([lightFr], mixedB, {
    rules: RULES_2, seed: 1, startDist: 2500, noMove: true, noTurn: true, plan: ['chargeBig', 'hold'], maxSeconds: 15,
  });
  assert.ok(rReach.sides[0].shots > 0, 'Frigate on chargeBig must shoot in-reach Frigates when DN is beyond 3 km reach');

  // 13. Fleet ambush starts near 3 km even on chargeBig (no echelon lag), and BC-led echelon starts at true 17 km (not 19 km)
  const rAmbPos = fight(stdFleet, [unarmedStd('Sovereign')], {
    rules: RULES_2, seed: 1, ambush: true, noMove: true, plan: ['chargeBig', 'hold'], maxSeconds: 1, recordPositions: true,
  });
  const minAmbX = Math.min(...rAmbPos.sides[0].positions.map((p) => p.x));
  assert.ok(minAmbX >= -3600, `ambushing fleet must start near 3 km astern, not echelon-lagged (min x=${minAmbX.toFixed(0)} m)`);
  const bcLed = [unarmedStd('Battlecruiser'), unarmedStd('Cruiser')];
  const rBcStart = fight(bcLed, bcLed, {
    rules: RULES_2, seed: 1, startDist: 17000, noMove: true, plan: 'holdEchSalvoB', maxSeconds: 1, recordPositions: true,
  });
  const bcA = rBcStart.sides[0].positions.find((p) => p.cls === 4).x;
  const bcB = rBcStart.sides[1].positions.find((p) => p.cls === 4).x;
  assert.ok(Math.abs((bcB - bcA) - 17000) < 1, `BC-led echelon must start at 17 km, got ${(bcB - bcA).toFixed(0)} m`);
});

test('Proof 1: determinism and state-based damage conservation (<= 0.1%) hold under both RULES_1 and RULES_2', () => {
  const fBps1 = { exu: shipBlueprint(BY_ID['exu-P-fighter1'], { rules: RULES_1 }), jsn: shipBlueprint(BY_ID['jsn-P-fighter1'], { rules: RULES_1 }) };
  const fBps2 = { std: shipBlueprint(standardShipData('Fighter'), { rules: RULES_2 }) };

  // Determinism under RULES_2 (with ambush, plans, fighters, turrets)
  const stdA = buildFleet('std', { rules: RULES_2 }).list;
  const stdB = [shipBlueprint(standardShipData('Sovereign'), { rules: RULES_2 })];
  const s1 = JSON.stringify(fight(stdA, stdB, { rules: RULES_2, seed: 19, fighterBps: fBps2, plan: ['chargeBig', 'kite'], ambush: true }));
  const s2 = JSON.stringify(fight(stdA, stdB, { rules: RULES_2, seed: 19, fighterBps: fBps2, plan: ['chargeBig', 'kite'], ambush: true }));
  assert.equal(s1, s2);

  // State-based damage conservation on RULES_2 (including destructible turrets, shield break/delay, ambush, fighters, torpedoes)
  const checkConservation = (r, tag) => {
    for (let s = 0; s < 2; s++) {
      const dealt = r.sides[s].damageDealt;
      const d = r.sides[1 - s];
      const actualHullLost = d.startHp - d.endHp;
      const actualShieldLost = d.startShield + d.shieldRegen - d.shieldExpired - d.endShield;
      const actualTurretLost = d.startTurretHp - d.endTurretHp;
      const recv = actualShieldLost + actualHullLost + actualTurretLost + d.overkill;
      const diff = Math.abs(dealt - recv);
      const rel = dealt > 0 ? diff / dealt : diff;
      assert.ok(rel <= 0.001, `${tag} side=${s}: dealt=${dealt} recv=${recv} rel=${rel}`);
    }
  };

  for (const mode of ['focus', 'spread']) {
    for (let seed = 1; seed <= 6; seed++) {
      checkConservation(
        fight(stdA.slice(0, 6), stdB, { rules: RULES_2, seed, fighterBps: fBps2, fireMode: mode, plan: ['chargeBig', 'hold'] }),
        `R2-${mode}-${seed}`,
      );
    }
  }
  // Ambush conservation (defender starts at 50% shield)
  checkConservation(
    fight(stdA.slice(0, 6), stdB, { rules: RULES_2, seed: 3, fighterBps: fBps2, ambush: true, plan: ['chargeBig', 'hold'] }),
    'R2-ambush',
  );
  // RULES_1 conservation
  const r1A = [shipBlueprint(BY_ID['exu-P-ship3']), shipBlueprint(BY_ID['exu-P-role7'], { clsOverride: 4 })];
  const r1B = [shipBlueprint(BY_ID['jsn-B-ship3']), shipBlueprint(BY_ID['jsn-R-role7'], { clsOverride: 4 })];
  checkConservation(fight(r1A, r1B, { rules: RULES_1, seed: 4, fighterBps: fBps1 }), 'R1');
});

test('Proof 2: hand-count matches seconds to kill within 5% under RULES_2 (indestructible turrets, crew 10, no range loss)', () => {
  const dummy = (id, len, guns = []) => ({ id, name: id, fleet: 'test', len, cells: 0, guns });
  const gun = (kind, bore) => ({ kind, bore, barrels: 1, turn: kind !== 'spine', free: ALL_FREE, d: [1, 0, 0] });
  const base = {
    rules: RULES_2, crew: 10, noMove: true, noShieldRegen: true, noTurn: true, noTurretDamage: true, noRangeLoss: true,
  };

  // Deterministic (noMiss: true) cases across light, heavy, large spinal, and partial-penetration Cruiser spinal
  const cases = [
    ['light vs Fighter', 200, gun('rail', 0.5), 18, 0, 1000, RULES_2.TURRET_GUNS[0]],
    ['heavy vs Dreadnought', 1200, gun('rail', 3.0), 1800, 5, 4000, RULES_2.TURRET_GUNS[2]],
    ['large spinal vs Sovereign', 1200, gun('spine', 6.0), 3200, 6, 10000, RULES_2.SPINAL_GUNS[2]],
    ['Cruiser spinal vs Dreadnought (x^3)', 650, gun('spine', 2.5), 1800, 5, 10000, RULES_2.SPINAL_GUNS[1]],
  ];
  for (const [label, sLen, g, tLen, tCls, dist, spec] of cases) {
    const res = fight([dummy('s', sLen, [g])], [dummy('t', tLen, [])], { ...base, seed: 1, startDist: dist, noMiss: true, maxSeconds: 6000 });
    const st = RULES_2.CLASS_STATS[tCls];
    const rawDps = spec.dmg / spec.reload;
    const pen = penetration(spec.depth, st.armor, RULES_2);
    const expected = (st.hp * RULES_2.SHIELD.ratio) / rawDps + st.hp / (rawDps * pen);
    const err = Math.abs(res.seconds - expected) / expected;
    assert.equal(res.winner, 0);
    assert.ok(err <= 0.05, `${label}: got ${res.seconds}s, expected ${expected.toFixed(2)}s (err ${(err * 100).toFixed(2)}%)`);
  }

  // Stochastic crew-10 hit formula check (noMiss: false, averaged over 60 seeds): hitMult = 0.4 + 0.05 * 10 = 0.90
  const shooter = dummy('s-hvy', 1200, Array.from({ length: 4 }, () => gun('rail', 3.0)));
  const target = dummy('t-dn', 1800, []);
  let sumSec = 0;
  for (let seed = 1; seed <= 60; seed++) {
    sumSec += fight([shooter], [target], { ...base, seed, startDist: 4000, noMiss: false, maxSeconds: 2000 }).seconds;
  }
  const avgSec = sumSec / 60;
  const st = RULES_2.CLASS_STATS[5];
  const hitMult = RULES_2.CREW.hitBase + RULES_2.CREW.hitPerLevel * 10; // 0.90
  const effDps = (4 * RULES_2.TURRET_GUNS[2].dmg / RULES_2.TURRET_GUNS[2].reload) * RULES_2.HIT_CHANCE[2][5] * hitMult;
  const expectedCrew10 = (st.hp * (1 + RULES_2.SHIELD.ratio)) / effDps;
  const errC10 = Math.abs(avgSec - expectedCrew10) / expectedCrew10;
  assert.ok(errC10 <= 0.05, `crew-10 heavy vs DN: got ${avgSec.toFixed(2)}s, expected ${expectedCrew10.toFixed(2)}s (err ${(errC10 * 100).toFixed(2)}%)`);
});

test('Proof 3: RULES_1 stays deterministic on the 3 reference rows under 108-direction gun-list.js', () => {
  // Exact matchups & seedBases from Count 1 (--rules=1), updated for 108-direction (10 deg x 3 heights) gun arcs:
  // Row A: Table 1 #4 (jid=4, seedBase=3000): Fighter nmb-P-fighter1 vs exu-P-fighter1 -> unchanged: 96.7%, 13.3s, 72.2%/2.2%
  const rA = runMatchup({
    id: 0, table: 1, label: 'T1 nmb vs exu Fighter', n: 60, seedBase: 3000,
    specA: { kind: 'ships', items: [{ id: 'nmb-P-fighter1', n: 1 }] },
    specB: { kind: 'ships', items: [{ id: 'exu-P-fighter1', n: 1 }] },
    opts: { rulesName: 'RULES_1' },
  });
  assert.equal((rA.win * 100).toFixed(1), '96.7');
  assert.equal(rA.sec.toFixed(1), '13.3');
  assert.equal((rA.hullA * 100).toFixed(1), '72.2');
  assert.equal((rA.hullB * 100).toFixed(1), '2.2');

  // Row B: Table 2 jsn 1 BC vs 3 Cr (jid=63, seedBase=32500): 84.0%, 59.5s, 75.3%/5.1%
  // (was 43.0%, 59.4s, 30.1%/22.6% with 26-dir 45 deg grid; 10 deg grid finds jsn-P-ship3's 20-30 deg arc with 16/24 turrets bearing)
  const rB = runMatchup({
    id: 1, table: 2, label: 'T2 jsn 1BC vs 3Cr', n: 100, seedBase: 32500,
    specA: { kind: 'ships', items: [{ id: 'jsn-P-ship3', n: 1 }] },
    specB: { kind: 'ships', items: [{ id: 'jsn-A-ship2', n: 3 }] },
    opts: { rulesName: 'RULES_1' },
  });
  assert.equal((rB.win * 100).toFixed(1), '84.0');
  assert.equal(rB.sec.toFixed(1), '59.5');
  assert.equal((rB.hullA * 100).toFixed(1), '75.3');
  assert.equal((rB.hullB * 100).toFixed(1), '5.1');

  // Row C: Table 4 nmb-P-role10 vs 1 exu fleet (jid=89, seedBase=45500): 100.0%, 95.3s, 99.5%/0.0%
  // (was 100.0%, 95.3s, 99.3%/0.0% under 26-dir grid)
  const rC = runMatchup({
    id: 2, table: 4, label: 'T4 nmb-P-role10 vs 1 exu', n: 40, seedBase: 45500,
    specA: { kind: 'ships', items: [{ id: 'nmb-P-role10', n: 1 }] },
    specB: { kind: 'fleet', fleet: 'exu', fleets: 1 },
    opts: { rulesName: 'RULES_1' },
  });
  assert.equal((rC.win * 100).toFixed(1), '100.0');
  assert.equal(rC.sec.toFixed(1), '95.3');
  assert.equal((rC.hullA * 100).toFixed(1), '99.5');
  assert.equal((rC.hullB * 100).toFixed(1), '0.0');
});

test('Proof 4: a lone Fighter and a Cruiser with guns alone never beat an awake Dreadnought (200 fights each, RULES_2)', () => {
  const stdDn = shipBlueprint(standardShipData('Dreadnought'), { rules: RULES_2 });
  const stdFtr = shipBlueprint(standardShipData('Fighter'), { rules: RULES_2, noTorps: true });
  const stdCr = shipBlueprint(standardShipData('Cruiser'), { rules: RULES_2, noTorps: true });
  const exuDn = shipBlueprint(BY_ID['exu-P-ship3'], { rules: RULES_2 });
  const exuFtr = shipBlueprint(BY_ID['exu-P-fighter1'], { rules: RULES_2, noTorps: true });
  const exuCr = shipBlueprint(BY_ID['exu-P-role5'], { rules: RULES_2, noTorps: true });

  let sf = 0, sc = 0, ef = 0, ec = 0;
  for (let seed = 1; seed <= 200; seed++) {
    if (fight([stdFtr], [stdDn], { rules: RULES_2, seed, noTorps: true }).winner === 0) sf++;
    if (fight([stdCr], [stdDn], { rules: RULES_2, seed, noTorps: true }).winner === 0) sc++;
    if (fight([exuFtr], [exuDn], { rules: RULES_2, seed, noTorps: true }).winner === 0) ef++;
    if (fight([exuCr], [exuDn], { rules: RULES_2, seed, noTorps: true }).winner === 0) ec++;
  }
  assert.equal(sf, 0, `Std Fighter beat Std Dreadnought ${sf}/200`);
  assert.equal(sc, 0, `Std Cruiser (guns only) beat Std Dreadnought ${sc}/200`);
  assert.equal(ef, 0, `Drawn Fighter beat Drawn Dreadnought ${ef}/200`);
  assert.equal(ec, 0, `Drawn Cruiser (guns only) beat Drawn Dreadnought ${ec}/200`);
});

test('Proof 5: equal fleets with equal plans win 45% to 55% of 400 fights (RULES_2)', () => {
  const squad = [
    shipBlueprint(standardShipData('Battlecruiser'), { rules: RULES_2 }),
    shipBlueprint(standardShipData('Cruiser'), { rules: RULES_2 }),
    shipBlueprint(standardShipData('Cruiser'), { rules: RULES_2 }),
    shipBlueprint(standardShipData('Frigate'), { rules: RULES_2 }),
    shipBlueprint(standardShipData('Frigate'), { rules: RULES_2 }),
  ];
  let winsA = 0, winsB = 0, draws = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const w = fight(squad, squad, { rules: RULES_2, seed, plan: 'holdEchSalvoB' }).winner;
    if (w === 0) winsA++;
    else if (w === 1) winsB++;
    else draws++;
  }
  const decided = winsA + winsB;
  assert.ok(decided >= 360, `too many draws (${draws}/400); equal-fleet test must decide most fights`);
  const share = winsA / decided;
  assert.ok(share >= 0.45 && share <= 0.55, `decided win share ${(share * 100).toFixed(2)}% (${winsA}/${decided}, draws=${draws}) outside [45%, 55%]`);
});
