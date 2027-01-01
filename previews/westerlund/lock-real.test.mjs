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
  gunDataOf, hasFreeBit, hitRealTurret, initRealGuns, modulesOf, realLiveRatio, repairRealTurret, stepRealGuns,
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

  // Own hull occlusion check: pick a gun with at least one blocked direction and one clear direction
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
  if (keel) {
    keel.yaw = 0; keel.pitchNow = 0;
    for (let i = 0; i < 60; i++) stepRealGuns(s, 0.1, 1, [1], () => [0.866, -0.5, 0], () => 3.0, { fire: false });
    assert.ok(keel.pitchNow > 20, `keel turret elevated in mount frame to ${keel.pitchNow.toFixed(1)} deg`);
    assert.equal(keel.bearing, true, 'keel turret bears on target below the hull');
  }

  // Siege ship derives its firepower from its counted Dreadnought guns (gfdRrole8, 1394m, no hard-coded harm pool)
  assert.equal(TYPES.siege.harm, undefined, 'no hard-coded siege harm pool');
  assert.equal(classOfLen(TYPES.siege.len), 5, 'siege ship is Dreadnought class');
  const fSiege = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', list: [['flag', 'Ultimatum', { ...TYPES.siege }]], seed: 5 });
  assert.equal(fSiege.s[1].real.guns.length, gunDataOf('gfdRrole8').guns.length);
  assert.ok(fSiege.s[1].harm > 25, `siege ship harm ${fSiege.s[1].harm} derived from counted Dreadnought guns`);
});

test('2: weapon banks respect class caps (Cr 4, BC 6, DN 8, Sov 16), player choices <= 8, advanced factions have more modules', () => {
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

  assert.ok(modulesOf('nmb').length > modulesOf('exu').length);
  assert.ok(modulesOf('uic').length > modulesOf('spc').length);
  assert.ok(modulesOf('asi').length > modulesOf('gfd').length);
});

test('3: extra auto-locks by class, Focus strictly beats Spread on primary target (measured across all 4 classes), crew scales extra locks', () => {
  assert.deepEqual(EXTRA_LOCKS.slice(3), [2, 3, 5, 8]);
  for (let c = 3; c <= 6; c++) assert.ok(SPREAD_KEEP[c] < 1, `class ${c} spread < focus`);
  assert.ok(SPREAD_KEEP[3] < SPREAD_KEEP[4] && SPREAD_KEEP[4] < SPREAD_KEEP[5] && SPREAD_KEEP[5] < SPREAD_KEEP[6]);

  const foes10 = Array.from({ length: 10 }, (_, i) => ['escort', `E${i + 1}`, { model: 'gfdRrole1', len: 166 }]);
  const fSov = new Fight({ fight: 2, fleet: 'exu', ship: 'capital', foe: 'gfd', list: foes10, seed: 4, how: { model: 'exuPship5', len: 3287 } });
  fSov.step(DT, {});
  assert.equal(fSov.locks[0], fSov.cur, 'ring target stays primary lock');
  assert.equal(fSov.locks.length, 1 + 8, 'Sovereign holds 1 ring target + 8 extra auto-locks');

  // Measure actual primary-target damage in Focus vs Spread for Cruiser, Battlecruiser, Dreadnought, Sovereign
  for (const [model, len] of [['exuPship2', 602], ['jsnPship3', 1236], ['exuPship3', 1519], ['exuPship5', 3287]]) {
    const run = (spread) => {
      const s = { model, len, fleet: model.slice(0, 3), helm: { n: [1, 0, 0], up: [0, 1, 0] }, has: { crew: 'steady' } };
      initRealGuns(s);
      s.real.spread = spread;
      let primaryDmg = 0;
      for (let i = 0; i < 60 * 12; i++) {
        const shots = stepRealGuns(s, DT, 1, [1, 2, 3, 4], () => [1, 0, 0], () => 3.0, { fire: true, includeSpinal: true });
        for (const sh of shots) if (sh.to === 1) primaryDmg += sh.dmg;
      }
      return primaryDmg;
    };
    const dFocus = run(false), dSpread = run(true);
    assert.ok(dFocus > dSpread && dSpread > 0, `${model} Focus (${dFocus.toFixed(1)}) > Spread (${dSpread.toFixed(1)})`);
  }

  const qGreen = extraLockQuality({ has: { crew: 'green' } });
  const qSteady = extraLockQuality({ has: { crew: 'steady' } });
  const qVet = extraLockQuality({ has: { crew: 'veteran' } });
  assert.ok(qGreen < qSteady && qSteady < qVet);
  assert.ok(extraLockQuality({ crewLevel: 2 }) < extraLockQuality({ crewLevel: 9 }));
});

test('4: default HOW emits autonomous realshot events and a shipped-stats Sovereign wins hands-off across seeds', () => {
  // Default HOW (no realGuns override needed!) emits realshot events once Cruiser builds firing solution
  const fDef = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', seed: 3 });
  let defShots = 0;
  for (let i = 0; i < 60 * 8 && !fDef.over; i++) {
    fDef.step(DT, { on: { k: 1, err: .1 } });
    for (const e of fDef.take()) if (e.kind === 'realshot') defShots++;
  }
  assert.ok(defShots > 0, `default HOW emitted ${defShots} autonomous realshot events`);

  // Shipped-stats Sovereign (no inflated ownHull/ownShield) wins hands-off across 3 seeds while player watches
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

test('5: smooth turret slew, strictly 2-stage turret break (even on giant hit), e.kind===turretoff in Fight, enemy damage drops, BC+ repair only', () => {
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
  assert.ok(yaws[1] > 0 && yaws[1] < 90 && yaws[1] < yaws[2] && yaws[2] < yaws[3], `smooth slew: ${yaws.join(' -> ')}`);

  // ONE giant hit on intact turret MUST stop at half strength (hurt=1, never skip straight to destroyed!)
  const giant1 = hitRealTurret(s, 10000, [0, 0, 1], tur.idx);
  assert.equal(tur.hurt, 1, 'giant first hit stops at half strength (hurt=1)');
  assert.equal(giant1.event, 'turrethurt');
  assert.ok(tur.hp > 0 && tur.hp <= tur.maxHp * .5, 'half-strength turret retains positive HP');
  const fullDps = tur.dmg / tur.reload;
  tur.bearing = true;
  assert.ok(Math.abs(bearingSummary({ real: { guns: [tur] } }).dps - fullDps * .5) < 1e-9);
  assert.ok(realLiveRatio(s) < 1, 'damaged turret lowers ship realLiveRatio');

  // Battlecruiser+ repairs hurt=1 turret; Cruiser cannot repair in battle
  const cr = { model: 'exuPship2', len: 602, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  initRealGuns(cr);
  assert.equal(canRepairInBattle(cr), false);
  assert.equal(canRepairInBattle(s), true);
  assert.ok(repairRealTurret(s));
  assert.equal(tur.hurt, 0);

  // Fight-level test: damaging enemy ship emits actual e.kind === 'turrethurt' and e.kind === 'turretoff' (not overwritten!)
  const f = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'gfd', size: 'cruiser', seed: 5, how: { realGuns: false } });
  const foe = f.s[1];
  foe.sh = 0; foe.hull = foe.full = 5000;
  const events = [];
  for (let i = 0; i < 40; i++) {
    f.hurt(1, 80, 'slug', 'guns');
    events.push(...f.take());
  }
  const hurtEv = events.find((e) => e.kind === 'turrethurt');
  const offEv = events.find((e) => e.kind === 'turretoff');
  assert.ok(hurtEv && hurtEv.gunKind, 'Fight emits turrethurt with intact kind and gunKind');
  assert.ok(offEv && offEv.gunKind && Array.isArray(offEv.parts), 'Fight emits turretoff with barrels/plates/ring');
  assert.deepEqual(offEv.parts, ['barrels', 'plates', 'ring']);
  assert.ok(realLiveRatio(foe) < 1, 'destroyed enemy turrets reduce enemy live firepower ratio');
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
