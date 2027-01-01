// node --test previews/westerlund/lock-shields-neven.test.mjs
// Scripted proof for Job 4: modular vs encompassing vs two-layer shields (no shared shield),
// Perdition's Reach weak shield + cracking/opening bone armor, Nevenium Lance (270-360 deg slow mount,
// shootable, hits less hard than railgun, dodgeable) & Nevenium Cannon (spinal, bow-aligned, dodgeable),
// railgun unchanged (flat 170, bow on target), and ladder showcase battles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight } from './lock.js';
import { FLEETS, shieldOf } from './lock-fleets.js';
import { BONE } from './lock-bone.js';
import { NEVEN } from './lock-neven.js';
import { mixOf } from './lock-mix.js';
import { battle } from './ladder-run.js';

const DT = 1 / 60;

test('1: all 9 factions match Job 4 shield trait defaults and no shield is ever shared between ships', () => {
  assert.equal(shieldOf('nmb', 'flag', 1500).kind, 'encompassing');
  assert.equal(shieldOf('nmb', 'flag', 1500).layers, 2);
  assert.equal(shieldOf('nmb', 'cruiser', 600).layers, 1);
  assert.equal(shieldOf('uic', 'flag', 1400).kind, 'encompassing');
  assert.equal(shieldOf('uic', 'flag', 1400).layers, 2);
  assert.ok(FLEETS.nmb.shield.x > FLEETS.uic.shield.x && FLEETS.uic.shield.x > FLEETS.cng.shield.x);
  assert.equal(shieldOf('cng', 'flag', 1400).kind, 'encompassing');
  assert.equal(shieldOf('cng', 'flag', 1400).layers, 1);
  assert.equal(shieldOf('exu', 'flag', 1500).kind, 'modular');
  assert.equal(shieldOf('jsn', 'flag', 1500).kind, 'modular');
  assert.equal(shieldOf('asi', 'flag', 1500).kind, 'modular');
  assert.equal(shieldOf('gfd', 'flag', 1400).kind, 'modular');
  assert.equal(shieldOf('gfd', 'flag', 1400).layers, 2);
  assert.equal(shieldOf('gfd', 'cruiser', 600).layers, 1);
  assert.equal(shieldOf('spc', 'flag', 1400).kind, 'modular');
  assert.equal(shieldOf('spc', 'flag', 1400).one, true);
  assert.ok(FLEETS.spc.shield.x < 1);
  assert.equal(shieldOf('mma', 'cruiser', 600).one, true);
  assert.ok(FLEETS.mma.shield.x < FLEETS.spc.shield.x);

  // Two identical 2-layer modular Federation flagships + two 2-layer encompassing NMB dreadnoughts: NO shared shield
  const f = new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', seed: 11,
    list: [
      ['flag', 'A', { model: 'gfdAship3', len: 1400 }],
      ['flag', 'B', { model: 'gfdAship3', len: 1400 }],
      ['flag', 'C', { model: 'nmbPship3', len: 1500 }],
      ['flag', 'D', { model: 'nmbPship3', len: 1500 }],
    ],
  });
  const [a, b, c, d] = f.foes;
  assert.notEqual(a.walls, b.walls);
  assert.notEqual(a.outerWalls, b.outerWalls);
  const bBefore = b.sh, dBefore = d.sh;
  f.hurt(a.k, 500, 'slug', null, 'bow');
  f.hurt(c.k, 500, 'slug');
  assert.equal(b.sh, bBefore, 'damaging ship A must never touch ship B shield');
  assert.equal(d.sh, dBefore, 'damaging ship C must never touch ship D shield');
});

test('2: modular vs encompassing vs two-layer shields in a scripted fight', () => {
  // Encompassing 2-layer (UIC Dreadnought): outer layer breaks first without bleeding into inner layer or hull
  const fUic = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'uic', size: 'capital', seed: 3 });
  const u = fUic.s[1];
  assert.equal(u.shieldKind, 'encompassing');
  assert.equal(u.round, true);
  assert.equal(u.layers, 2);
  assert.ok(u.outer > 0 && u.inner > 0);
  const inner0 = u.inner, hull0 = u.hull;
  fUic.hurt(1, u.outer + 50, 'slug'); // big hit shatters outer layer only
  const ev1 = fUic.take();
  assert.ok(ev1.some((e) => e.kind === 'layerbroke' && e.k === 1), 'outer layer break announced');
  assert.equal(u.outer, 0);
  assert.equal(u.inner, inner0, 'outer break absorbs overflow without touching inner layer');
  assert.equal(u.hull, hull0, 'hull untouched while inner layer stands');
  fUic.hurt(1, u.inner + 20, 'slug'); // next hit penetrates inner layer into hull
  assert.equal(u.inner, 0);
  assert.ok(u.hull < hull0, 'hull takes damage once both layers are broken');

  // Modular 2-layer (Federation capital): bow outer+inner break while port/star/stern keep both layers!
  const fGfd = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'gfd', size: 'capital', seed: 4 });
  const g = fGfd.s[1];
  assert.equal(g.shieldKind, 'modular');
  assert.equal(g.layers, 2);
  assert.ok(g.walls && g.outerWalls);
  const portOuter0 = g.outerWalls.port, portInner0 = g.walls.port;
  fGfd.hurt(1, g.outerWalls.bow + 40, 'slug', null, 'bow');
  assert.equal(g.outerWalls.bow, 0);
  assert.ok(g.walls.bow > 0, 'bow inner wall stands after bow outer layer breaks');
  fGfd.hurt(1, g.walls.bow + 30, 'slug', null, 'bow');
  assert.equal(g.walls.bow, 0);
  assert.equal(g.outerWalls.port, portOuter0, 'port outer layer untouched when bow breaks');
  assert.equal(g.walls.port, portInner0, 'port inner layer untouched when bow breaks');

  // Guild single weak modular shield: never 4 walls, flank hits bypass the single forward arc
  const fSpc = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'spc', size: 'capital', seed: 5 });
  const sp = fSpc.s[1];
  assert.equal(sp.shieldKind, 'modular');
  assert.equal(sp.oneShield, true);
  assert.equal(sp.walls, undefined);
  assert.equal(sp.layers, 1);
  const spSh0 = sp.sh, spHull0 = sp.hull;
  fSpc.hurt(1, 20, 'slug', null, 'port'); // flank bypasses single forward modular emitter
  assert.equal(sp.sh, spSh0, 'flank shot bypasses single forward modular shield');
  assert.equal(sp.hull, spHull0 - 20);
});

test('3: Perdition Reach has a very weak shield and dense bone armor that cracks on hit 1 and opens on hit 2', () => {
  const f = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'mma', size: 'cruiser', seed: 7 });
  const s = f.s[1];
  assert.ok(s.bone, 'Reach ship has bone armor');
  assert.ok(s.top < 35, `Reach shield must be very weak (got ${s.top})`);
  // Drop the weak shield first
  s.sh = 0;
  const h0 = s.hull;

  // Hit #1 on intact bow bone: absorbs 70% (30% through) and CRACKS bow bone
  f.hurt(1, 30, 'slug', null, 'bow');
  const e1 = f.take();
  assert.equal(s.bone.bow, 1, 'bow bone is cracked');
  assert.ok(e1.some((e) => e.kind === 'bonecrack' && e.zone === 'bow'));
  assert.ok(Math.abs((h0 - s.hull) - 30 * BONE.absorb) < .01, 'intact bone absorbs 70%');

  // Hit #2 on the SAME cracked zone (bow): OPENS the crack!
  const h1 = s.hull;
  f.hurt(1, 30, 'slug', null, 'bow');
  const e2 = f.take();
  assert.equal(s.bone.bow, 2, 'hitting cracked bone again splits it open');
  assert.ok(e2.some((e) => e.kind === 'boneopen' && e.zone === 'bow'));
  assert.ok(Math.abs((h1 - s.hull) - 30 * BONE.openHitMult) < .01);

  // Hit #3 through the opened bow crack: amplified 1.8x damage!
  const h2 = s.hull;
  f.hurt(1, 30, 'slug', null, 'bow');
  assert.ok(Math.abs((h2 - s.hull) - 30 * BONE.openMult) < .01, 'opened crack amplifies damage to 1.8x');

  // Untouched port side still has intact bone armor (30% through)
  const h3 = s.hull;
  f.hurt(1, 30, 'slug', null, 'port');
  assert.equal(s.bone.port, 1);
  assert.ok(Math.abs((h3 - s.hull) - 30 * BONE.absorb) < .01, 'other side stays intact until cracked');
});

test('4: Nevenium Lance turns slowly 270-360 deg, hits less hard than railgun, can be dodged with double right click, and mount can be shot off', () => {
  const mk = (seed = 9) => new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', seed,
    list: mixOf(['lance']),
    how: { each: true, cross: true, falls: true },
  });

  // (a) Slow turret slewing off-bow (90 deg starboard -> slews slowly at ~28 deg/s and fires without bow turning!)
  const f1 = mk(9), s1 = f1.s[1];
  assert.ok(s1.mount && s1.mount.arc >= 270 && s1.mount.arc <= 360);
  s1.loads = 0;
  // Turn enemy hull 90 deg away from player so bow is NOT pointed at player, yet within 320 deg turret arc!
  const toMe = [-f1.to(1)[0], -f1.to(1)[1], -f1.to(1)[2]];
  const L = Math.hypot(toMe[0], toMe[2]) || 1;
  s1.helm.n = [-toMe[2] / L, 0, toMe[0] / L]; // perpendicular!
  s1.helm.up = [0, 1, 0];
  let charged = false, aimed = false, hitLost = 0;
  for (let i = 0; i < 60 * 25 && !hitLost; i++) {
    f1.me.hull = f1.me.full;
    // Keep ship bow perpendicular to verify the turret slews independently
    const d = [-f1.to(1)[0], -f1.to(1)[1], -f1.to(1)[2]], l = Math.hypot(d[0], d[2]) || 1;
    s1.helm.n = [-d[2] / l, 0, d[0] / l];
    f1.step(DT, {});
    for (const e of f1.take()) {
      if (e.kind === 'charge' && e.weapon === 'nevenium_lance') charged = true;
      if (e.kind === 'aimed' && e.weapon === 'nevenium_lance') aimed = true;
      if (e.kind === 'struck' && e.with === 'nevenium_lance') hitLost = e.lost / f1.me.full;
    }
  }
  assert.ok(charged && aimed, 'Nevenium Lance charges and announces aimed even off-bow');
  assert.ok(Math.abs(s1.mount.yaw) > 60, `turret slewed slowly off bow (yaw=${s1.mount.yaw.toFixed(1)})`);
  assert.ok(hitLost > .40 && hitLost < .52, `Nevenium Lance hits less hard than railgun (lost ${(hitLost * 100).toFixed(1)}% vs railgun 70%)`);

  // (b) Double right click (burn) dodges Nevenium Lance cleanly
  const f2 = mk(10);
  f2.s[1].loads = 0;
  for (let i = 0; i < 60 * 20 && !f2.mix.aimed; i++) { f2.me.hull = f2.me.full; f2.step(DT, {}); f2.take(); }
  assert.equal(f2.mix.siege.weapon, 'nevenium_lance');
  assert.equal(f2.tip.id, 'spine');
  const hullBefore = f2.me.hull;
  f2.burn();
  const evEvade = f2.take();
  assert.ok(evEvade.some((e) => e.kind === 'siegeends' && e.how === 'evaded' && e.weapon === 'nevenium_lance'));
  assert.equal(f2.me.hull, hullBefore, 'double right click evades Lance with 0 hull loss');

  // (c) Mount can be shot off: stops active charge and disables Lance permanently
  const f3 = mk(11), s3 = f3.s[1];
  s3.loads = 0; s3.sh = 0;
  for (let i = 0; i < 60 * 15 && !f3.mix.siege; i++) { f3.me.hull = f3.me.full; f3.step(DT, {}); f3.take(); }
  assert.equal(f3.mix.siege.weapon, 'nevenium_lance');
  f3.hurt(1, s3.mount.maxHp + 10, 'aimed', 'mount');
  const evOff = f3.take();
  assert.equal(s3.mount.gone, true, 'mount shot off');
  assert.ok(!s3.hurt.includes('mount'), 'wreck(mount) never leaks bogus mount entry into s.hurt');
  assert.ok(evOff.some((e) => e.kind === 'mountoff' && e.k === 1));
  assert.equal(f3.mix.siege, null, 'active Lance charge cancelled when mount shot off');
  for (let i = 0; i < 60 * 12; i++) { f3.me.hull = f3.me.full; f3.step(DT, {}); }
  assert.equal(f3.mix.siege, null, 'shot-off Lance never charges again');
});

test('5: Nevenium Cannon is spinal (bow must point at target), announced & dodgeable, and railgun stays flat 170', () => {
  const f = new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'uic', seed: 15,
    list: [['flag', 'Newton', { model: 'uicAship4', len: 1394, hull: 240, harm: 20, speed: .16, round: true, thin: .65, type: 'siege', greatGun: 'nevenium_cannon', first: 0 }]],
    how: { each: true, cross: true, falls: true, tough: 'swift' },
  });
  const s = f.s[1];
  // Off-bow target breaks off spinal Nevenium Cannon charge (bow must point at target!)
  for (let i = 0; i < 60 * 15 && !f.mix.siege; i++) { f.me.hull = f.me.full; f.step(DT, {}); f.take(); }
  assert.equal(f.mix.siege.weapon, 'nevenium_cannon');
  // Force bow 90 deg off target for >3s -> breaks off with why: 'bow'
  let brokeBow = false;
  for (let i = 0; i < 60 * 6 && !brokeBow; i++) {
    const d = [-f.to(1)[0], -f.to(1)[1], -f.to(1)[2]], l = Math.hypot(d[0], d[2]) || 1;
    s.helm.n = [-d[2] / l, 0, d[0] / l];
    f.step(DT, {});
    if (f.take().some((e) => e.kind === 'siegeends' && e.how === 'stopped' && e.why === 'bow')) brokeBow = true;
  }
  assert.ok(brokeBow, 'Nevenium Cannon requires bow on target');

  // When bow points at target, it announces aimed and double right click evades it
  for (let i = 0; i < 60 * 20 && !f.mix.aimed; i++) { f.me.hull = f.me.full; f.step(DT, {}); f.take(); }
  assert.equal(f.mix.siege.weapon, 'nevenium_cannon');
  f.burn();
  assert.ok(f.take().some((e) => e.kind === 'siegeends' && e.how === 'evaded' && e.weapon === 'nevenium_cannon'));

  // Player railgun stays unchanged: flat 170 even through a 1-HP outer layer on a 2-layer ship!
  const fRail = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'uic', size: 'capital', how: { tough: 'swift' } });
  assert.equal(fRail.law.great, 170);
  assert.equal(fRail.spine.g.arc, 17);
  const u = fRail.s[1];
  u.outer = 1; u.inner = 10; // only 11 total shield left across both layers
  const rh0 = u.hull;
  fRail.spine.n = fRail.needs; fRail.spine.k = 1;
  fRail.great(); fRail.land();
  assert.equal(u.outer, 0);
  assert.equal(u.inner, 0);
  assert.equal(rh0 - u.hull, 170 - 11, 'railgun carries full flat 170 through 1-HP outer + 10-HP inner layers');

  const fLance = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'cng', size: 'capital', great: 'nevenium_lance', how: { tough: 'swift' } });
  assert.equal(fLance.spine.g.arc, NEVEN.lance.arc * .5);
  fLance.spine.n = fLance.needs; fLance.spine.k = 1; fLance.s[1].sh = 0;
  const lh0 = fLance.s[1].hull;
  fLance.great(); fLance.land();
  assert.equal(lh0 - fLance.s[1].hull, NEVEN.lance.ownHarm, 'player Nevenium Lance deals 115 (< 170)');
  assert.ok(NEVEN.lance.ownHarm < 170);
});

test('6: ladder showcase battles expose encompassing, 2-layer, Reach bone, Nevenium Lance, and Nevenium Cannon', () => {
  const b7 = battle('screen'), f7 = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: b7.foe, list: b7.list, how: b7.how, seed: b7.seed });
  assert.equal(f7.s[1].shieldKind, 'encompassing');

  const b8 = battle('captain'), f8 = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: b8.foe, list: b8.list, how: b8.how, seed: b8.seed });
  assert.equal(f8.s[1].shieldKind, 'modular');
  assert.equal(f8.s[1].layers, 2);
  assert.equal(f8.s[1].greatGun, 'nevenium_lance');

  const b9 = battle('all'), f9 = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: b9.foe, list: b9.list, how: b9.how, seed: b9.seed });
  assert.equal(f9.s[1].shieldKind, 'encompassing');
  assert.equal(f9.s[1].layers, 2);
  assert.equal(f9.s[1].greatGun, 'nevenium_cannon');

  const b10 = battle('six'), f10 = new Fight({ fight: 2, fleet: 'exu', ship: 'own', foe: b10.foe, list: b10.list, how: b10.how, seed: b10.seed });
  assert.ok(f10.s[2].bone, 'Battle 10 has Reach cruiser with bone armor');
  assert.equal(f10.s[1].layers, 2);
});

test('7: player Reach bone armor, modular cruiser flank bypass, and player Nevenium Lance slow slew & shoot-off', () => {
  // Modular cruiser flank bypass agrees with forward-arc visual
  const fMod = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 6 });
  const mc = fMod.s[1];
  assert.equal(mc.shieldKind, 'modular');
  assert.equal(mc.walls, undefined);
  const sh0 = mc.sh, h0 = mc.hull;
  fMod.hurt(1, 20, 'slug', null, 'port');
  assert.equal(mc.sh, sh0, 'flank hit bypasses modular cruiser forward-arc shield');
  assert.equal(mc.hull, h0 - 20);

  // Player flying Perdition Reach gets bone armor in strikes(): Hit 1 cracks (30%), Hit 2 opens!
  const fMeReach = new Fight({ fight: 0, fleet: 'mma', ship: 'own', foe: 'exu', size: 'cruiser', seed: 8 });
  assert.ok(fMeReach.me.bone);
  fMeReach.me.sh = 0;
  fMeReach.strikes(fMeReach.s[1], 1);
  const e1 = fMeReach.take();
  assert.ok(e1.some((e) => e.kind === 'bonecrack' && e.k === 0), 'player Reach bone cracks on hit 1');
  fMeReach.strikes(fMeReach.s[1], 1);
  const e2 = fMeReach.take();
  assert.ok(e2.some((e) => e.kind === 'boneopen' && e.k === 0), 'player Reach bone opens on hit 2');

  // Player Nevenium Lance slews slowly and can be shot off by enemy hull damage
  const fMeLance = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'cng', size: 'cruiser', great: 'nevenium_lance', seed: 12 });
  fMeLance.me.mount.yaw = -90; // barrel pointing port while target is at bow (rel ~ 0)
  assert.equal(fMeLance.turns(fMeLance.spine.g, 1), false, 'player Lance cannot fire before slow turret slews onto target');
  for (let i = 0; i < 60 * 5; i++) { fMeLance.me.hull = fMeLance.me.full; fMeLance.step(DT, {}); }
  assert.equal(fMeLance.turns(fMeLance.spine.g, 1), true, 'player Lance bears once slow turret finishes slewing');
  fMeLance.me.sh = 0;
  fMeLance.me.mount.hp = 1;
  fMeLance.strikes(fMeLance.s[1], 1);
  assert.equal(fMeLance.me.mount.gone, true, 'enemy hull damage can shoot off player Nevenium Lance mount');
  assert.equal(fMeLance.turns(fMeLance.spine.g, 1), false);
});

test('8: railgun stays flat 170 on Reach bone, Torpedo finishes Reach ships, perfect shot respects modular sector, outer-break sets kept', () => {
  // Railgun deals flat 170 against intact, cracked, AND opened Reach bone
  for (const state of [0, 1, 2]) {
    const f = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'mma', size: 'capital', how: { tough: 'swift' } });
    const r = f.s[1];
    r.sh = 0; r.bone.bow = state;
    const h0 = r.hull;
    f.spine.n = f.needs; f.spine.k = 1;
    f.great(); f.land();
    assert.equal(h0 - r.hull, 170, `railgun stays flat 170 against Reach bone state=${state}`);
  }

  // Torpedo finishes a Reach cruiser on BOTH intact and open bone
  for (const state of [0, 2]) {
    const f = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'mma', size: 'cruiser', how: { few: true, load: ['torpedo', 'torpedo', 'torpedo', 'torpedo'] } });
    const r = f.s[1];
    r.sh = 0; r.bone.bow = state;
    f.few.does('torpedo', r, true);
    assert.equal(r.gone, true, `Torpedo finishes Reach cruiser at bone state=${state}`);
  }

  // Perfect shot hitting a modular cruiser's flank leaves its bow shield untouched
  const fFlank = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 13 });
  const c = fFlank.s[1];
  const d = [-fFlank.to(1)[0], -fFlank.to(1)[1], -fFlank.to(1)[2]], l = Math.hypot(d[0], d[2]) || 1;
  c.helm.n = [-d[2] / l, 0, d[0] / l]; c.helm.up = [0, 1, 0]; // expose flank!
  const sh0 = c.sh, h0 = c.hull;
  fFlank.painting = { k: 1, aim: true, harm: 40, shots: 1, guns: [], age: 0, landed: false, opens: false, brief: false, part: 'engines' };
  fFlank.land('engines');
  assert.equal(c.sh, sh0, 'perfect shot on modular cruiser flank does not touch bow shield');
  assert.ok(c.hull < h0, 'perfect shot on modular cruiser flank damages hull directly');

  // Ordinary shot breaking a weak 5-HP outer layer emits kept: true (no hull hole)
  const f2 = new Fight({ fight: 0, fleet: 'exu', ship: 'own', foe: 'uic', size: 'capital', seed: 14 });
  f2.s[1].outer = 5;
  f2.hurt(1, 50, 'slug');
  const hitEv = f2.take().find((e) => e.kind === 'hit' && e.k === 1);
  assert.equal(hitEv.kept, true, 'breaking weak outer layer sets kept: true so no hull hole is drawn');
});


