// Tests for Job 5: Real counted guns from gun-list.js, 108-direction hull arcs, capped weapon banks (<= 8 choices),
// multi-lock Focus/Spread, autonomous full-damage Sovereign fighting, smooth turret slewing, shootable turrets
// (half strength -> destroyed into barrels/plates/ring), capital-only battle repair, and 60fps JS CPU budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight } from './lock.js';
import { TYPES } from './lock-mix.js';
import { SHIPS as GUN_SHIPS } from './gun-list.js';
import {
  BANK_CAPS, EXTRA_LOCKS, MAX_CHOICES, SPREAD_KEEP,
  bearingSummary, canRepairInBattle, classOfLen, dirBit, extraLockQuality,
  gunDataOf, hasFreeBit, hitRealTurret, initRealGuns, modulesOf, repairRealTurret, stepRealGuns,
} from './lock-real.js';

const DT = 1 / 60;

test('1: every ship counts its real drawn guns from gun-list.js with 108-direction hull arcs and no hidden guns', () => {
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
  const raw = gunDataOf('exuPship3');
  const s = { model: 'exuPship3', len: 1519, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  const R = initRealGuns(s);
  const partial = R.guns.find((g) => g.turn && g.kind !== 'guard' && hasFreeBit(g.free, dirBit(1, 0, 0)) && !hasFreeBit(g.free, dirBit(-1, 0, 0)));
  assert.ok(partial, 'exuPship3 has forward-clear / stern-blocked turrets');
  // Point target dead astern (-x) where hull blocks it -> must NOT bear even after slewing
  partial.yaw = 180;
  stepRealGuns(s, DT, 1, [1], () => [-1, 0, 0], () => 3.0, { fire: false });
  assert.equal(partial.bearing, false, 'gun blocked by own hull in 108-dir mask never bears');
  // Point target dead ahead (+x) where clear -> bears once slewed
  partial.yaw = 0;
  stepRealGuns(s, DT, 1, [1], () => [1, 0, 0], () => 3.0, { fire: false });
  assert.equal(partial.bearing, true, 'gun with clear 108-dir hull arc and aligned barrel bears');

  // Siege ship gets the real guns of its own Dreadnought class (gfdRrole8, 1394m, 40 drawn guns)
  assert.equal(classOfLen(TYPES.siege.len), 5, 'siege ship is Dreadnought class');
  assert.ok(TYPES.siege.harm >= 40, 'siege ship no longer uses Cruiser harm=20 pool');
  const fSiege = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', list: [['flag', 'Ultimatum', { ...TYPES.siege }]], seed: 5 });
  assert.equal(fSiege.s[1].real.guns.length, gunDataOf('gfdRrole8').guns.length);
  assert.equal(fSiege.s[1].real.cls, 5);
});

test('2: weapon banks respect class caps (Cr 4, BC 6, DN 8, Sov 16), player choices <= 8, advanced factions have more modules', () => {
  assert.deepEqual(BANK_CAPS.slice(3), [4, 6, 8, 16]);
  assert.equal(MAX_CHOICES, 8);

  // Verify across ALL 291 catalog ships in gun-list.js!
  for (const raw of GUN_SHIPS) {
    const s = { model: raw.id, len: raw.len, fleet: raw.fleet, helm: { n: [1, 0, 0], up: [0, 1, 0] } };
    const R = initRealGuns(s);
    assert.ok(R.banks.length <= BANK_CAPS[R.cls], `${raw.id} banks ${R.banks.length} <= ${BANK_CAPS[R.cls]}`);
    assert.ok(R.choices.length <= MAX_CHOICES, `${raw.id} choices ${R.choices.length} <= 8`);
  }

  // Sovereign with > 8 banks groups paired banks into <= 8 choices and toggleChoice controls them
  const fSov = new Fight({ fight: 2, fleet: 'exu', ship: 'capital', foe: 'gfd', seed: 3, how: { model: 'exuPship5', len: 3287, realGuns: true } });
  assert.equal(fSov.me.real.cls, 6);
  assert.ok(fSov.me.real.banks.length <= 16 && fSov.me.real.banks.length > 0);
  assert.ok(fSov.me.real.choices.length <= 8);
  assert.equal(fSov.toggleChoice(0), false);
  assert.equal(fSov.toggleChoice(0), true);

  // Advanced factions have more module kinds than standard/improvised factions
  assert.ok(modulesOf('nmb').length > modulesOf('exu').length);
  assert.ok(modulesOf('uic').length > modulesOf('spc').length);
  assert.ok(modulesOf('asi').length > modulesOf('gfd').length);
});

test('3: extra auto-locks by class (Cr 2, BC 3, DN 5, Sov 8), Focus > Spread, bigger ships lose less, crew scales extra locks', () => {
  assert.deepEqual(EXTRA_LOCKS.slice(3), [2, 3, 5, 8]);
  // Focus (1.0) always beats Spread; bigger ships lose less by spreading
  for (let c = 3; c <= 6; c++) assert.ok(SPREAD_KEEP[c] < 1, `class ${c} spread < focus`);
  assert.ok(SPREAD_KEEP[3] < SPREAD_KEEP[4] && SPREAD_KEEP[4] < SPREAD_KEEP[5] && SPREAD_KEEP[5] < SPREAD_KEEP[6]);

  // Spawn 10 enemies against a Sovereign -> locks 1 ring target + 8 extra = 9 total locks
  const foes10 = Array.from({ length: 10 }, (_, i) => ['escort', `E${i + 1}`, { model: 'gfdRrole1', len: 166 }]);
  const fSov = new Fight({ fight: 2, fleet: 'exu', ship: 'capital', foe: 'gfd', list: foes10, seed: 4, how: { model: 'exuPship5', len: 3287, realGuns: true } });
  fSov.step(DT, {});
  assert.equal(fSov.locks[0], fSov.cur, 'ring target stays primary lock');
  assert.equal(fSov.locks.length, 1 + 8, 'Sovereign holds 1 ring target + 8 extra auto-locks');

  // Cruiser holds 1 ring target + 2 extra = 3 locks
  const fCr = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', list: foes10, seed: 4, how: { realGuns: true } });
  fCr.step(DT, {});
  assert.equal(fCr.locks.length, 1 + 2, 'Cruiser holds 1 ring target + 2 extra auto-locks');

  // Focus vs Spread toggle and damage ordering
  assert.equal(fCr.focusMode, 'focus');
  assert.equal(fCr.toggleSpread(), true);
  assert.equal(fCr.focusMode, 'spread');

  // Crew & level strictly scale extra-lock quality
  const qGreen = extraLockQuality({ has: { crew: 'green' } });
  const qSteady = extraLockQuality({ has: { crew: 'steady' } });
  const qVet = extraLockQuality({ has: { crew: 'veteran' } });
  assert.ok(qGreen < qSteady && qSteady < qVet);
  assert.ok(extraLockQuality({ crewLevel: 2 }) < extraLockQuality({ crewLevel: 9 }));
});

test('4: greatest ship of a faction (Sovereign) fights autonomously at full damage and wins hands-off while I watch', () => {
  const foes = [
    ['cruiser', 'Praetorian', { model: 'gfdAship2', len: 599, hull: 160 }],
    ['cruiser', 'Lord Justice', { model: 'gfdAship2', len: 599, hull: 160 }],
    ['escort', 'Lictor', { model: 'gfdRrole1', len: 166, hull: 70 }],
    ['escort', 'Bailiff', { model: 'gfdRrole2', len: 168, hull: 70 }],
  ];
  const f = new Fight({
    fight: 2, fleet: 'nmb', ship: 'capital', foe: 'gfd', list: foes, seed: 7,
    how: { model: 'nmbProle10', len: 3000, ownHull: 6000, ownShield: 2400, realGuns: true },
  });
  let realShots = 0;
  for (let i = 0; i < 60 * 45 && !f.over; i++) {
    f.step(DT, {}); // ZERO player clicks, ZERO dodges: pure watch-only autonomous battle!
    for (const e of f.take()) if (e.kind === 'realshot') realShots++;
  }
  assert.ok(realShots >= 10, `Sovereign fired ${realShots} autonomous real-gun shots`);
  assert.equal(f.over?.won, true, 'lone Sovereign wins hands-off while player watches');
  assert.ok(f.me.hull > f.me.full * .5, 'Sovereign finishes healthy');
});

test('5: turrets turn smoothly, break to half strength then destroy into barrels/plates/ring, and only BC+ repair in battle', () => {
  const s = { model: 'exuPship3', len: 1519, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  const R = initRealGuns(s);
  const tur = R.guns.find((g) => g.turn && g.kind === 'rail');
  assert.ok(tur);
  tur.yaw = 0;
  // Target at +90 deg starboard (0, 0, 1): turret slews smoothly (never teleports in 1 frame!)
  const yaws = [tur.yaw];
  for (let i = 0; i < 6; i++) {
    stepRealGuns(s, 0.5, 1, [1], () => [0, 0, 1], () => 3.0, { fire: false });
    yaws.push(+tur.yaw.toFixed(2));
  }
  assert.ok(yaws[1] > 0 && yaws[1] < 90, `smooth partial turn after 0.5s: ${yaws.join(' -> ')}`);
  assert.ok(yaws[1] < yaws[2] && yaws[2] < yaws[3], `strictly smooth monotonic slew: ${yaws.join(' -> ')}`);

  // First break -> half strength (hurt = 1, 50% DPS); second break -> destroyed (hurt = 2, barrels/plates/ring)
  tur.yaw = 90; tur.bearing = true;
  const fullDps = tur.dmg / tur.reload;
  let ev1 = null;
  while (tur.hurt === 0) ev1 = hitRealTurret(s, tur.maxHp * .75, [0, 0, 1], tur.idx);
  assert.equal(tur.hurt, 1);
  assert.equal(ev1.event, 'turrethurt');
  // Half strength check: DPS of hurt=1 turret is exactly half
  const oneHurt = bearingSummary({ real: { guns: [tur] } }).dps;
  assert.ok(Math.abs(oneHurt - fullDps * .5) < 1e-9, `half-strength turret DPS ${oneHurt} === ${fullDps * .5}`);

  // Capital repair restores hurt=1 turret on Battlecruiser+ (len > 800), NOT on Cruiser (len <= 800)
  const cr = { model: 'exuPship2', len: 602, fleet: 'exu', helm: { n: [1, 0, 0], up: [0, 1, 0] } };
  initRealGuns(cr);
  assert.equal(canRepairInBattle(cr), false, 'Cruiser cannot repair in battle');
  assert.equal(canRepairInBattle(s), true, 'Battlecruiser/Dreadnought can repair in battle');
  assert.ok(repairRealTurret(s), 'capital repairs half-strength turret');
  assert.equal(tur.hurt, 0);

  // Second break destroys turret completely into barrels, plates, and ring (cannot be repaired in battle)
  let ev2 = null;
  for (let i = 0; i < 10 && tur.hurt < 2; i++) ev2 = hitRealTurret(s, tur.maxHp * 2, [0, 0, 1], tur.idx);
  assert.equal(tur.hurt, 2);
  assert.equal(ev2.event, 'turretoff');
  assert.deepEqual(ev2.parts, ['barrels', 'plates', 'ring']);
  assert.equal(repairRealTurret(s), null, 'destroyed turret cannot be repaired in battle');
});

test('6: busiest-moment JS CPU budget stays well below 16.6 ms (60+ fps headroom)', () => {
  const foes10 = Array.from({ length: 10 }, (_, i) => ['cruiser', `C${i + 1}`, { model: 'gfdAship2', len: 599, hull: 400 }]);
  const f = new Fight({
    fight: 2, fleet: 'nmb', ship: 'capital', foe: 'gfd', list: foes10, seed: 9,
    how: { model: 'nmbProle10', len: 3000, ownHull: 12000, ownShield: 4000, realGuns: true },
  });
  f.setSpread(true);
  const t0 = performance.now();
  let steps = 0;
  for (let i = 0; i < 300 && !f.over; i++) { f.step(DT, {}); f.take(); steps++; }
  const msPerFrame = (performance.now() - t0) / Math.max(1, steps);
  console.log(`# Sovereign (72 guns) vs 10 cruisers busiest JS step: ${msPerFrame.toFixed(3)} ms/frame (${steps} steps)`);
  assert.ok(msPerFrame < 8.0, `busiest-moment JS step took ${msPerFrame.toFixed(3)} ms/frame (must be << 16.6 ms)`);
});
