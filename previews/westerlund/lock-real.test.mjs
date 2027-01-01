// Tests for Job 5: Real counted guns from gun-list.js, 108-direction hull arcs, capped weapon banks (<= 8 choices),
// multi-lock Focus/Spread damage ordering, autonomous default-HOW & Sovereign watch-only fighting, smooth turret slewing,
// strictly 2-stage turret hull (half strength -> destroyed into barrels/plates/ring with intact e.kind==='turretoff'),
// enemy turret-damage firepower scaling, capital-only battle repair, and 60fps JS CPU budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight } from './lock.js';
import { TYPES } from './lock-mix.js';
import { SHIPS as GUN_SHIPS } from './gun-list.js';
import {
  BANK_CAPS, EXTRA_LOCKS, MAX_CHOICES, SPREAD_KEEP,
  bearingSummary, canRepairInBattle, classOfLen, dirBit, extraLockQuality,
  gunAimDir, gunDataOf, hasFreeBit, hitRealTurret, initRealGuns, modulesOf, realBearingRatio, realLiveRatio, repairRealTurret, stepRealGuns,
} from './lock-real.js';

const DT = 1 / 60;

test('1: every ship counts real drawn guns from gun-list.js, obeys 108-dir hull arcs, and siege ship uses real Dreadnought guns', () => {
  for (const [model, len] of [['exuPship2', 602], ['exuPship3', 1519], ['exuPship5', 3287], ['gfdRrole8', 1394], ['nmbProle10', 3000]]) {
    const raw = gunDataOf(model);
    assert.ok(raw, `${model} exists in gun-list.js`);
    const s = { model, len, fleet: raw.fleet, helm: { n: [1, 0, 0], up: [0, 1, 0] } };
    const R = initRealGuns(s);
    assert.equal(R.guns.length, raw.guns.length, `${model} exact counted gun mounts (no hidden guns)`);
    assert.equal(
      R.guns.reduce((a, g) => a + g.barrels, 0),
      raw.guns.reduce((a, g) => a + g.barrels, 0),
      `${model} exact barrel count`,
    );
  }

  // Own hull occlusion check + keel mount + side-axis mount
  const s = { model: 'exuPship3', len: 1519, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  const R = initRealGuns(s);
  const partial = R.guns.find((g) => g.turn && g.kind !== 'guard' && hasFreeBit(g.free, dirBit(1, 0, 0)) && !hasFreeBit(g.free, dirBit(-1, 0, 0)));
  assert.ok(partial, 'exuPship3 has forward-clear / stern-blocked turrets');
  partial.yaw = 180;
  stepRealGuns(s, DT, 1, [1], () => [-1, 0, 0], () => 3.0, { fire: false });
  assert.equal(partial.bearing, false, 'gun blocked by own hull in 108-dir mask never bears');
  partial.yaw = 0; partial.pitchNow = 0;
  stepRealGuns(s, DT, 1, [1], () => [1, 0, 0], () => 3.0, { fire: false });
  assert.equal(partial.bearing, true, 'gun with clear 108-dir hull arc and aligned barrel bears');

  // Keel turret (axis [0, -1, 0]) elevates in its own mount frame toward targets below the ship (ly < 0)
  const keel = R.guns.find((g) => g.turn && g.axis[1] < -0.5 && g.kind !== 'guard' && hasFreeBit(g.free, dirBit(0.866, -0.5, 0)));
  assert.ok(keel, 'exuPship3 has a keel turret');
  keel.yaw = 0; keel.pitchNow = 0;
  for (let i = 0; i < 60; i++) stepRealGuns(s, 0.1, 1, [1], () => [0.866, -0.5, 0], () => 3.0, { fire: false });
  assert.ok(keel.pitchNow > 20 && keel.bearing, `keel turret elevated to ${keel.pitchNow.toFixed(1)} deg and bears`);

  // Side-axis mount (axis [0, 0, 1]) tracks a target above & ahead cleanly without losing vertical component
  const sideShip = { model: 'spcProle5', len: 575, fleet: 'spc', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  initRealGuns(sideShip);
  const sideTur = sideShip.real.guns.find((g) => g.turn && Math.abs(g.axis[2]) > 0.7);
  assert.ok(sideTur, 'spcProle5 has a side-axis turret');
  const tDir = [0.5, 0.5, Math.sign(sideTur.axis[2]) * 0.7071];
  for (let i = 0; i < 80; i++) stepRealGuns(sideShip, 0.1, 1, [1], () => tDir, () => 2.5, { fire: false });
  const aim = gunAimDir(sideTur);
  assert.ok(aim[1] > 0.35, `side-axis turret keeps vertical aim component (${aim[1].toFixed(2)})`);

  // Siege ship derives its harm strictly from its counted Dreadnought guns (type: 'siege', no hard-coded harm pool)
  assert.equal(TYPES.siege.harm, undefined, 'no hard-coded siege harm pool');
  assert.equal(classOfLen(TYPES.siege.len), 5, 'siege ship is Dreadnought class');
  const fSiege = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', list: [['flag', 'Ultimatum', { ...TYPES.siege, type: 'siege' }]], seed: 5 });
  assert.equal(fSiege.s[1].real.guns.length, gunDataOf('gfdRrole8').guns.length);
  assert.equal(fSiege.s[1].harm, Math.round(bearingSummary(fSiege.s[1]).maxDps * .65), 'siege harm equals gun-derived maxDps formula');
});

test('2: weapon banks respect class caps (Cr 4, BC 6, DN 8, Sov 16), player choices <= 8, advanced factions have real module bonuses', () => {
  assert.deepEqual(BANK_CAPS.slice(3), [4, 6, 8, 16]);
  assert.equal(MAX_CHOICES, 8);
  for (const raw of GUN_SHIPS) {
    const s = { model: raw.id, len: raw.len, fleet: raw.fleet, helm: { n: [1, 0, 0], up: [0, 1, 0] } };
    const R = initRealGuns(s);
    assert.ok(R.banks.length <= BANK_CAPS[R.cls], `${raw.id} banks ${R.banks.length} <= ${BANK_CAPS[R.cls]}`);
    assert.ok(R.choices.length <= MAX_CHOICES, `${raw.id} choices ${R.choices.length} <= 8`);
  }
  const fSov = new Fight({ fight: 2, fleet: 'exu', ship: 'capital', foe: 'gfd', seed: 3, how: { model: 'exuPship5', len: 3287 } });
  assert.equal(fSov.me.real.cls, 6);
  assert.ok(fSov.me.real.banks.length <= 16 && fSov.me.real.banks.length > 0);
  assert.ok(fSov.me.real.choices.length <= 8);
  assert.equal(fSov.toggleChoice(0), false);
  assert.equal(fSov.toggleChoice(0), true);

  // Advanced factions have more modules AND real live combat effects (sensor_array boosts extraLockQuality, capacitor boosts reload)
  assert.ok(modulesOf('nmb').length > modulesOf('exu').length);
  assert.ok(modulesOf('uic').length > modulesOf('spc').length);
  const sCng = { model: 'cngAship2', len: 600, fleet: 'cng', has: { crew: 'steady' } };
  const sExu = { model: 'exuPship2', len: 602, fleet: 'exu', has: { crew: 'steady' } };
  initRealGuns(sCng); initRealGuns(sExu);
  assert.ok(extraLockQuality(sCng) > extraLockQuality(sExu), 'sensor_array module boosts extra-lock quality');
});

test('3: extra auto-locks by class, Focus > Spread measured across all 4 classes, Cruiser Spread hits extra locks, 100% full gun damage', () => {
  assert.deepEqual(EXTRA_LOCKS.slice(3), [2, 3, 5, 8]);
  for (let c = 3; c <= 6; c++) assert.ok(SPREAD_KEEP[c] < 1, `class ${c} spread < focus`);
  assert.ok(SPREAD_KEEP[3] < SPREAD_KEEP[4] && SPREAD_KEEP[4] < SPREAD_KEEP[5] && SPREAD_KEEP[5] < SPREAD_KEEP[6]);

  const foes10 = Array.from({ length: 10 }, (_, i) => ['escort', `E${i + 1}`, { model: 'gfdRrole1', len: 166 }]);
  const fSov = new Fight({ fight: 2, fleet: 'exu', ship: 'capital', foe: 'gfd', list: foes10, seed: 4, how: { model: 'exuPship5', len: 3287 } });
  fSov.step(DT, {});
  assert.equal(fSov.locks[0], fSov.cur, 'ring target stays primary lock');
  assert.equal(fSov.locks.length, 1 + 8, 'Sovereign holds 1 ring target + 8 extra auto-locks');

  // Measure primary-target damage in Focus vs Spread AND assert exact 100% full gun damage (sh.dmg === g.dmg) across all 4 classes
  for (const [model, len] of [['exuPship2', 602], ['jsnPship3', 1236], ['exuPship3', 1519], ['exuPship5', 3287]]) {
    const run = (spread) => {
      const s = { model, len, fleet: model.slice(0, 3), helm: { n: [1, 0, 0], up: [0, 1, 0] }, has: { crew: 'steady' } };
      initRealGuns(s);
      s.real.spread = spread;
      let primaryDmg = 0, exactFull = false;
      for (let i = 0; i < 60 * 12; i++) {
        const shots = stepRealGuns(s, DT, 1, [1, 2, 3, 4], () => [1, 0, 0], () => 3.0, { fire: true, includeSpinal: true });
        for (const sh of shots) {
          if (sh.to === 1) {
            primaryDmg += sh.dmg;
            if (!spread && Math.abs(sh.dmg - s.real.guns[sh.idx].dmg) < 1e-9) exactFull = true;
          }
        }
      }
      return { primaryDmg, exactFull };
    };
    const fRes = run(false), sRes = run(true);
    assert.ok(fRes.exactFull, `${model} primary Focus shot deals exact 100% gun damage (dmgScale=1)`);
    assert.ok(fRes.primaryDmg > sRes.primaryDmg && sRes.primaryDmg > 0, `${model} Focus (${fRes.primaryDmg.toFixed(1)}) > Spread (${sRes.primaryDmg.toFixed(1)})`);
  }

  // Cruiser in Spread mode actually damages its extra auto-locks (no wasted cooldown!)
  const fCrSp = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', list: foes10.slice(0, 4), seed: 4 });
  fCrSp.setSpread(true);
  const hitExtra = new Set();
  for (let i = 0; i < 60 * 12 && !fCrSp.over; i++) {
    fCrSp.step(DT, { on: { k: 1, err: .1 } });
    for (const e of fCrSp.take()) if (e.kind === 'realshot' && e.to !== fCrSp.cur) hitExtra.add(e.to);
  }
  assert.ok(hitExtra.size >= 1, `Cruiser in Spread damaged extra auto-locked targets: ${[...hitExtra]}`);
});

test('4: default HOW emits full-damage autonomous realshot events and shipped-stats Sovereign wins hands-off across seeds', () => {
  const fDef = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', seed: 3 });
  let fullMatch = false;
  for (let i = 0; i < 60 * 8 && !fDef.over; i++) {
    fDef.step(DT, { on: { k: 1, err: .1 } });
    for (const e of fDef.take()) {
      if (e.kind === 'realshot' && e.focus) {
        const g = fDef.me.real.guns[e.idx];
        if (Math.abs(e.dmg - g.dmg) < 1e-6) fullMatch = true;
      }
    }
  }
  assert.ok(fullMatch, 'default HOW Cruiser realshot deals exact 100% full gun damage');

  for (const seed of [1, 2, 3]) {
    const f = new Fight({
      fight: 2, fleet: 'nmb', ship: 'capital', foe: 'gfd', seed,
      how: { model: 'nmbProle10', len: 3000 },
    });
    let shots = 0;
    for (let i = 0; i < 60 * 45 && !f.over; i++) {
      f.step(DT, {});
      for (const e of f.take()) if (e.kind === 'realshot') shots++;
    }
    assert.ok(shots >= 5, `seed ${seed}: Sovereign fired ${shots} real shots`);
    assert.equal(f.over?.won, true, `seed ${seed}: shipped Sovereign wins hands-off while watching`);
  }
});

test('5: smooth turret slew, 2-stage turret break, hull-masked enemy deals 0 gun damage, strictly BC+ battle repair (even if mends:true)', () => {
  const s = { model: 'exuPship3', len: 1519, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  const R = initRealGuns(s);
  const tur = R.guns.find((g) => g.turn && g.kind === 'rail');
  assert.ok(tur);
  tur.yaw = 0;
  const yaws = [tur.yaw];
  for (let i = 0; i < 6; i++) {
    stepRealGuns(s, 0.5, 1, [1], () => [0, 0, 1], () => 3.0, { fire: false });
    yaws.push(+tur.yaw.toFixed(2));
  }
  assert.ok(Math.abs(yaws[1]) > 0 && Math.abs(yaws[1]) < 90 && Math.abs(yaws[1]) < Math.abs(yaws[2]), `smooth slew: ${yaws.join(' -> ')}`);

  // ONE giant hit on intact turret MUST stop at half strength (hurt=1)
  const giant1 = hitRealTurret(s, 10000, [0, 0, 1], tur.idx);
  assert.equal(tur.hurt, 1);
  assert.equal(giant1.event, 'turrethurt');
  assert.ok(tur.hp > 0 && tur.hp <= tur.maxHp * .5);

  // Strictly Battlecruiser+ repair in battle: Cruiser with mends:true STILL cannot repair!
  const crWithFlag = { model: 'exuPship2', len: 602, mends: true, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  initRealGuns(crWithFlag);
  assert.equal(canRepairInBattle(crWithFlag), false, 'Cruiser-length ship cannot repair even if mends:true');
  assert.equal(canRepairInBattle(s), true, 'Battlecruiser/Dreadnought can repair in battle');
  assert.ok(repairRealTurret(s));
  assert.equal(tur.hurt, 0);

  // Enemy whose guns are all hull-masked / non-bearing deals 0 ordinary gun damage
  const fMask = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'gfd', size: 'cruiser', seed: 5, how: { realGuns: false } });
  fMask.t = 1;
  for (const g of fMask.s[1].real.guns) g.bearing = false;
  assert.equal(realBearingRatio(fMask.s[1]), 0);
  const hullBefore = fMask.me.hull, shBefore = fMask.me.sh;
  fMask.strikes(fMask.s[1], 1);
  assert.equal(fMask.me.hull, hullBefore, 'hull-masked enemy deals 0 hull damage');
  assert.equal(fMask.me.sh, shBefore, 'hull-masked enemy deals 0 shield damage');

  // Fight-level test: damaging enemy ship emits actual e.kind === 'turrethurt' and e.kind === 'turretoff'
  const f = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'gfd', size: 'cruiser', seed: 5, how: { realGuns: false } });
  const foe = f.s[1];
  foe.sh = 0; foe.hull = foe.full = 5000;
  const events = [];
  for (let i = 0; i < 40; i++) { f.hurt(1, 80, 'slug', 'guns'); events.push(...f.take()); }
  const offEv = events.find((e) => e.kind === 'turretoff');
  assert.ok(offEv && offEv.gunKind, 'Fight emits turretoff with intact kind and gunKind');
  assert.deepEqual(offEv.parts, ['barrels', 'plates', 'ring']);
  assert.ok(realLiveRatio(foe) < 1);
});

test('6: busiest-moment JS CPU budget stays well below 16.6 ms (60+ fps headroom)', () => {
  const foes10 = Array.from({ length: 10 }, (_, i) => ['cruiser', `C${i + 1}`, { model: 'gfdAship2', len: 599, hull: 400 }]);
  const f = new Fight({
    fight: 2, fleet: 'nmb', ship: 'capital', foe: 'gfd', list: foes10, seed: 9,
    how: { model: 'nmbProle10', len: 3000, ownHull: 12000, ownShield: 4000 },
  });
  f.setSpread(true);
  const t0 = performance.now();
  let steps = 0;
  for (let i = 0; i < 300 && !f.over; i++) { f.step(DT, {}); f.take(); steps++; }
  const msPerFrame = (performance.now() - t0) / Math.max(1, steps);
  console.log(`# Sovereign (72 guns) vs 10 cruisers busiest JS step: ${msPerFrame.toFixed(3)} ms/frame (${steps} steps)`);
  assert.ok(msPerFrame < 8.0, `busiest-moment JS step took ${msPerFrame.toFixed(3)} ms/frame (must be << 16.6 ms)`);
});
