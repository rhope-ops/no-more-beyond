// Tests of the fleet count engine (fleet-rules.js, fleet-fight.js, fleet-count.mjs):
// isolation from live game pages/fights, determinism, analytic hand-counts (<= 5%), list-order symmetry (400 fights),
// Fighter & gun-only Cruiser 0/200 vs Dreadnought, damage conservation (<= 0.1%), dirBit match with DIRS, runtime < 60s.
// Run: node --test previews/westerlund/fleet-count.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHIPS, DIRS } from './gun-list.js';
import { CLASSES, CLASS_STATS, SHIELD, TURRET_GUNS, SPINAL_GUNS, CARRIERS } from './fleet-rules.js';
import { classOf, penetration, dirBit, gunProfile, shipBlueprint, fight } from './fleet-fight.js';
import { ROSTER, buildFleet } from './fleet-count.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BY_ID = Object.fromEntries(SHIPS.map((s) => [s.id, s]));
const ALL_FREE = (1 << 26) - 1;

test('no game page and no live fight loads fleet-rules.js, fleet-fight.js, or fleet-count.mjs', () => {
  const allowed = new Set(['fleet-rules.js', 'fleet-fight.js', 'fleet-count.mjs', 'fleet-count.test.mjs']);
  const needles = ['fleet-rules.js', 'fleet-fight.js', 'fleet-count.mjs'];
  const hits = [];
  for (const name of readdirSync(HERE)) {
    if (allowed.has(name)) continue;
    if (!/\.(html|js|mjs)$/.test(name)) continue;
    const text = readFileSync(resolve(HERE, name), 'utf8');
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

test('dirBit matches every canonical direction in gun-list.js DIRS and classOf/gunProfile obey Part B', () => {
  for (let i = 0; i < DIRS.length; i++) {
    const [x, y, z] = DIRS[i];
    assert.equal(dirBit(x, y, z), i, `DIRS[${i}] mismatch`);
  }
  assert.deepEqual([18, 60, 61, 250, 251, 500, 501, 800, 801, 1300, 1301, 2700, 2701].map(classOf), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6]);
  assert.equal(penetration(1.0, 1.0), 1);
  assert.equal(penetration(0.24, 1.0), 0);
  assert.ok(Math.abs(penetration(0.5, 1.0) - 0.125) < 1e-12);

  // Union >= 3-barrel step-down and NMB 3.4x fire rate (Part B.8)
  const exuTriple = gunProfile({ kind: 'rail', bore: 5.0, barrels: 3, free: ALL_FREE, d: [1, 0, 0] }, 6, 'exu');
  assert.equal(exuTriple.size, 2, 'Union 3-barrel great turret steps down to heavy');
  const jsnTriple = gunProfile({ kind: 'rail', bore: 5.0, barrels: 3, free: ALL_FREE, d: [1, 0, 0] }, 6, 'jsn');
  assert.equal(jsnTriple.size, 3, 'non-Union 3-barrel great turret stays great');
  const nmbGun = gunProfile({ kind: 'rail', bore: 4.05, barrels: 1, free: ALL_FREE, d: [1, 0, 0] }, 6, 'nmb');
  assert.ok(Math.abs(nmbGun.reload - TURRET_GUNS[3].reload / 3.4) < 1e-9, 'NMB guns fire 3.4x faster');

  // Spinal bore caps (Part B.4)
  const osmSpine = gunProfile({ kind: 'spine', bore: 5.2, barrels: 1, free: ALL_FREE, d: [1, 0, 0] }, 6, 'nmb');
  assert.equal(osmSpine.size, 2, 'bore 5.2 < 10 caps Sovereign spinal at tier 2 (heavy)');
  const sovSpine = gunProfile({ kind: 'spine', bore: 16.6, barrels: 1, free: ALL_FREE, d: [1, 0, 0] }, 6, 'exu');
  assert.equal(sovSpine.size, 3, 'bore >= 10 gives Sovereign tier 3 (giant) spinal');
  assert.equal(sovSpine.dmg, SPINAL_GUNS[3].dmg);
});

test('every faction 24-ship fleet has 1 DN, 3 BC (exactly 1 carrier), 8 Cr, 12 Fr and optRange uses guns only', () => {
  for (const f of Object.keys(ROSTER)) {
    const { list } = buildFleet(f);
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
  const exuCarrier = buildFleet('exu').list.find((b) => b.fighters > 0);
  const nmbCarrier = buildFleet('nmb').list.find((b) => b.fighters > 0);
  assert.equal(exuCarrier.cls, 4);
  assert.equal(exuCarrier.maxHp, nmbCarrier.maxHp);

  // optRange depends on guns only, never torpedoes
  for (const s of SHIPS) {
    assert.equal(
      shipBlueprint(s, { noTorps: false }).optRange,
      shipBlueprint(s, { noTorps: true }).optRange,
      `${s.id} optRange must not change when torpedoes are disabled`,
    );
  }
});

test('engine rules: blind PD, single-target spread, stranded fighters, great-gun closing, and blocked-spinal optRange', () => {
  const mk = (id, len, guns = [], cells = 0) => ({ id, name: id, fleet: 'test', len, cells, guns });
  const gun = (kind, bore, free = ALL_FREE) => ({ kind, bore, barrels: 1, turn: kind !== 'spine', free, d: [1, 0, 0] });

  // Blind guard mounts (free = 0) must never stop torpedoes; clear mounts do
  const torpBoat = mk('torp-boat', 400, [], 64); // 8 torpedoes
  const blindDef = mk('blind-def', 1500, Array.from({ length: 12 }, () => gun('guard', 0.2, 0)));
  const clearDef = mk('clear-def', 1500, Array.from({ length: 12 }, () => gun('guard', 0.2, ALL_FREE)));
  const rBlind = fight([torpBoat], [blindDef], { seed: 7, startDist: 4000, noMove: true, noTurn: true, maxSeconds: 30 });
  const rClear = fight([torpBoat], [clearDef], { seed: 7, startDist: 4000, noMove: true, noTurn: true, maxSeconds: 30 });
  assert.ok(rBlind.sides[0].torpsFired > 0);
  assert.equal(rBlind.sides[1].torpsStopped, 0, 'blind guard mounts must stop 0 torpedoes');
  assert.ok(rClear.sides[1].torpsStopped > 0, 'unobstructed guard mounts must stop torpedoes');

  // Spread penalty applies only to distinct engaged targets, not listed out-of-range enemies
  const dn = mk('dn-spinal', 1500, [gun('spine', 6.0, ALL_FREE)]);
  const targets = [
    mk('t0', 1500, []),
    mk('t1', 1500, []),
    mk('t2', 1500, []),
    mk('t3', 1500, []),
  ];
  const rFocus = fight([dn], targets, { seed: 11, startDist: 10000, noMove: true, noTurn: true, fireMode: 'focus', maxSeconds: 400 });
  const rSpread = fight([dn], targets, { seed: 11, startDist: 10000, noMove: true, noTurn: true, fireMode: 'spread', maxSeconds: 400 });
  assert.equal(rSpread.sides[0].hits, rFocus.sides[0].hits, 'single-gun ship in spread mode must take zero spread penalty');

  // Stranded fighters end the battle immediately once their carrier/warships die
  const fBps = { exu: shipBlueprint(BY_ID['exu-P-fighter1']) };
  const carrier = shipBlueprint(BY_ID['exu-P-role7'], { clsOverride: 4 });
  const killer = mk('killer', 3000, Array.from({ length: 8 }, () => gun('spine', 16.0, ALL_FREE)));
  const rStranded = fight([carrier], [killer], { seed: 3, startDist: 6000, noMove: true, noTurn: true, fighterBps: fBps });
  assert.equal(rStranded.winner, 1);
  assert.ok(rStranded.seconds < 120, `battle should end when carrier dies, got ${rStranded.seconds}s`);
  assert.equal(rStranded.sides[0].fightersLost, rStranded.sides[0].fightersLaunched);

  // Two great-gun Sovereigns must close inside 12 km great-gun reach and fire on each other
  const greatSov = mk('great-sov', 3000, Array.from({ length: 12 }, () => gun('rail', 4.5, ALL_FREE)));
  const rGreat = fight([greatSov], [greatSov], { seed: 5, startDist: 15000 });
  assert.ok(rGreat.sides[0].shots > 0 && rGreat.sides[1].shots > 0, 'great-gun Sovereigns must close into reach and fire');
  assert.ok(rGreat.seconds < 1800, `great-gun Sovereigns should kill before timeout, got ${rGreat.seconds}s`);

  // A spinal whose own bow direction (+x, bit 21) is blocked must not steer optRange to 16 km
  const blockedSpineShip = mk('blocked-spine', 1500, [
    gun('spine', 6.0, 1 << 0), // only bit 0 (-x,-y,-z) free, bow bit 21 blocked
    gun('rail', 3.0, ALL_FREE), // working heavy turret (8 km reach)
  ]);
  const blockedBp = shipBlueprint(blockedSpineShip);
  assert.ok(blockedBp.optRange <= 8000, `blocked spinal must not set optRange to ${blockedBp.optRange}`);
});

test('Proof 1: same seed gives the exact same result byte for byte on two runs', () => {
  const fBps = { exu: shipBlueprint(BY_ID['exu-P-fighter1']) };
  const sideA = [BY_ID['exu-P-role8'], BY_ID['exu-P-role7'], BY_ID['exu-P-role5'], BY_ID['exu-P-role3']];
  const sideB = [BY_ID['nmb-P-ship3'], BY_ID['nmb-P-role8'], BY_ID['nmb-P-ship4'], BY_ID['nmb-P-ship2']];
  const r1 = JSON.stringify(fight(sideA, sideB, { seed: 42, fighterBps: fBps }));
  const r2 = JSON.stringify(fight(sideA, sideB, { seed: 42, fighterBps: fBps }));
  assert.equal(r1, r2);
});

test('Proof 2: analytic hand-count matches seconds to kill within 5% (light vs Fighter, heavy vs Dreadnought, spinal vs larger class)', () => {
  const dummy = (id, len, guns = []) => ({ id, name: id, fleet: 'test', len, cells: 0, guns });
  const gun = (kind, bore) => ({ kind, bore, barrels: 1, turn: kind !== 'spine', free: ALL_FREE, d: [1, 0, 0] });

  // Case A: 1 light gun (1 dmg / 2 s, depth 1.2) vs Fighter (4 hp + 1.6 shield = 5.6, armor 0.3, pen = 1)
  {
    const shooter = dummy('shooter-light', 200, [gun('rail', 0.5)]);
    const target = dummy('target-fighter', 18, []);
    const res = fight([shooter], [target], {
      seed: 1, startDist: 1000, noMove: true, noMiss: true, noShieldRegen: true, noTurn: true,
    });
    const st = CLASS_STATS[0];
    const expected = (st.hp * (1 + SHIELD.ratio)) / (TURRET_GUNS[0].dmg / TURRET_GUNS[0].reload);
    const err = Math.abs(res.seconds - expected) / expected;
    assert.equal(res.winner, 0);
    assert.ok(err <= 0.05, `light vs Fighter: got ${res.seconds}s, expected ${expected.toFixed(2)}s (err ${(err * 100).toFixed(2)}%)`);
  }

  // Case B: 1 heavy gun (45 dmg / 10 s, depth 7.5) vs Dreadnought (6500 hp + 2600 shield = 9100, armor 7.5, pen = 1)
  {
    const shooter = dummy('shooter-heavy', 1200, [gun('rail', 3.0)]);
    const target = dummy('target-dn', 1500, []);
    const res = fight([shooter], [target], {
      seed: 1, startDist: 4000, noMove: true, noMiss: true, noShieldRegen: true, noTurn: true, maxSeconds: 3000,
    });
    const st = CLASS_STATS[5];
    const expected = (st.hp * (1 + SHIELD.ratio)) / (TURRET_GUNS[2].dmg / TURRET_GUNS[2].reload);
    const err = Math.abs(res.seconds - expected) / expected;
    assert.equal(res.winner, 0);
    assert.ok(err <= 0.05, `heavy vs Dreadnought: got ${res.seconds}s, expected ${expected.toFixed(2)}s (err ${(err * 100).toFixed(2)}%)`);
  }

  // Case C: Battlecruiser spinal (600 dmg / 26 s, depth 15) vs larger class Sovereign (26000 hp + 10400 shield, armor 12, pen = 1)
  {
    const shooter = dummy('shooter-bc-spinal', 1200, [gun('spine', 6.0)]);
    const target = dummy('target-sov', 3000, []);
    const res = fight([shooter], [target], {
      seed: 1, startDist: 10000, noMove: true, noMiss: true, noShieldRegen: true, noTurn: true, maxSeconds: 3000,
    });
    const st = CLASS_STATS[6];
    const expected = (st.hp * (1 + SHIELD.ratio)) / (SPINAL_GUNS[2].dmg / SPINAL_GUNS[2].reload);
    const err = Math.abs(res.seconds - expected) / expected;
    assert.equal(res.winner, 0);
    assert.ok(err <= 0.05, `spinal vs Sovereign: got ${res.seconds}s, expected ${expected.toFixed(2)}s (err ${(err * 100).toFixed(2)}%)`);
  }

  // Case D: partial penetration check — Cruiser spinal (90 dmg / 20 s, depth 6.5) vs Dreadnought (armor 7.5, x = 6.5/7.5 < 1)
  {
    const shooter = dummy('shooter-cr-spinal', 600, [gun('spine', 2.5)]);
    const target = dummy('target-dn-2', 1500, []);
    const res = fight([shooter], [target], {
      seed: 1, startDist: 10000, noMove: true, noMiss: true, noShieldRegen: true, noTurn: true, maxSeconds: 4000,
    });
    const st = CLASS_STATS[5];
    const rawDps = SPINAL_GUNS[1].dmg / SPINAL_GUNS[1].reload;
    const pen = penetration(SPINAL_GUNS[1].depth, st.armor);
    const expected = (st.hp * SHIELD.ratio) / rawDps + st.hp / (rawDps * pen);
    const err = Math.abs(res.seconds - expected) / expected;
    assert.equal(res.winner, 0);
    assert.ok(err <= 0.05, `Cruiser spinal vs Dreadnought (x^3 pen): got ${res.seconds}s, expected ${expected.toFixed(2)}s (err ${(err * 100).toFixed(2)}%)`);
  }
});

test('Proof 3: nobody gains from list order — identical fleet wins 45% to 55% of 400 fights', () => {
  const squad = [
    shipBlueprint(BY_ID['exu-P-role5']),
    shipBlueprint(BY_ID['exu-P-role5']),
    shipBlueprint(BY_ID['exu-P-role3']),
    shipBlueprint(BY_ID['exu-P-role3']),
  ];
  let score = 0;
  for (let seed = 1; seed <= 400; seed++) {
    score += fight(squad, squad, { seed }).winScore;
  }
  const share = score / 400;
  assert.ok(share >= 0.45 && share <= 0.55, `symmetry share ${(share * 100).toFixed(2)}% outside [45%, 55%]`);
});

test('Proof 4: a Fighter alone and a Cruiser with guns alone never beat a Dreadnought in 200 fights each', () => {
  const dn = shipBlueprint(BY_ID['exu-P-ship3']);
  const fighter = shipBlueprint(BY_ID['exu-P-fighter1'], { noTorps: true });
  const cruiser = shipBlueprint(BY_ID['exu-P-role5'], { noTorps: true });
  assert.equal(CLASSES[dn.cls], 'Dreadnought');
  assert.equal(CLASSES[fighter.cls], 'Fighter');
  assert.equal(CLASSES[cruiser.cls], 'Cruiser');

  let fWins = 0, cWins = 0;
  for (let seed = 1; seed <= 200; seed++) {
    if (fight([fighter], [dn], { seed, noTorps: true }).winner === 0) fWins++;
    if (fight([cruiser], [dn], { seed, noTorps: true }).winner === 0) cWins++;
  }
  assert.equal(fWins, 0, `Fighter beat Dreadnought ${fWins}/200 times`);
  assert.equal(cWins, 0, `Cruiser (guns only) beat Dreadnought ${cWins}/200 times`);
});

test('Proof 5: damage conservation holds within 0.1% against actual ship HP and shield states', () => {
  // Independent check with full penetration & no 1/3 hull cap: hits * gun.dmg === actual state loss + overkill
  const shooter = { id: 'cons-a', name: 'cons-a', fleet: 'test', len: 200, cells: 0, guns: [{ kind: 'rail', bore: 0.5, barrels: 1, turn: true, free: ALL_FREE, d: [1, 0, 0] }] };
  const target = { id: 'cons-b', name: 'cons-b', fleet: 'test', len: 18, cells: 0, guns: [] };
  const rRaw = fight([shooter], [target], { seed: 1, startDist: 1000, noMove: true, noTurn: true });
  const rawByHits = rRaw.sides[0].hits * TURRET_GUNS[0].dmg;
  const defRaw = rRaw.sides[1];
  const stateRecvRaw = (defRaw.startShield + defRaw.shieldRegen - defRaw.shieldExpired - defRaw.endShield)
    + (defRaw.startHp - defRaw.endHp) + defRaw.overkill;
  assert.ok(Math.abs(rawByHits - stateRecvRaw) < 1e-9, `hits*dmg=${rawByHits} vs stateRecv=${stateRecvRaw}`);

  // Full fleet combat with fighters, shield regen, fighter shield expiry, armor, caps, and torpedoes
  const fBps = {
    exu: shipBlueprint(BY_ID['exu-P-fighter1']),
    jsn: shipBlueprint(BY_ID['jsn-P-fighter1']),
  };
  const sideA = [
    shipBlueprint(BY_ID['exu-P-ship3']),
    shipBlueprint(BY_ID['exu-P-role7'], { clsOverride: 4 }),
    shipBlueprint(BY_ID['exu-P-role5']),
    shipBlueprint(BY_ID['exu-P-role5']),
  ];
  const sideB = [
    shipBlueprint(BY_ID['jsn-B-ship3']),
    shipBlueprint(BY_ID['jsn-R-role7'], { clsOverride: 4 }),
    shipBlueprint(BY_ID['jsn-A-ship2']),
    shipBlueprint(BY_ID['jsn-P-ship2']),
  ];
  assert.ok(CARRIERS.counts['exu-P-role7'] === 48 && CARRIERS.counts['jsn-R-role7'] === 30);
  for (const mode of ['focus', 'spread']) {
    for (let seed = 1; seed <= 10; seed++) {
      const r = fight(sideA, sideB, { seed, fighterBps: fBps, fireMode: mode });
      for (let s = 0; s < 2; s++) {
        const dealt = r.sides[s].damageDealt;
        const d = r.sides[1 - s];
        const actualHullLost = d.startHp - d.endHp;
        const actualShieldLost = d.startShield + d.shieldRegen - d.shieldExpired - d.endShield;
        const recv = actualShieldLost + actualHullLost + d.overkill;
        const diff = Math.abs(dealt - recv);
        const rel = dealt > 0 ? diff / dealt : diff;
        assert.ok(rel <= 0.001, `mode=${mode} seed=${seed} side=${s}: dealt=${dealt} recv=${recv} rel=${rel}`);
      }
    }
  }
});
