// node --test previews/westerlund/lock-modules.test.mjs
// Deterministic unit tests for Job 16 Step 8: Damage by real module.
// Proves:
//   1. All 180 armed combat hulls load real per-ship module coordinates from hull-data.js & 6-side armor (never shared)
//   2. Strict ray evaluation order: 1. Shield -> 2. Armor of that exact side -> 3. Real 3D modules sorted front-to-back
//   3. Damaged module works noticeably slower/weaker; destroyed module is silent (0 output)
//   4. Reactor kill rule: kills ONLY when BOTH shield AND armor of that side are gone (never through intact shield or armor)
//   5. Shifting armor plates (NMB/UIC) reinforce breached sides while donor plates remain
//   6. Ace AI (NMB ace / veteran / gunner Lv >= 7) actively aims at vulnerable player modules & exposed reactor; non-aces don't
//   7. Perdition's Reach bone carapace acts as side armor; Battlecruiser+ repair restores damaged (state 1) modules only
//   8. HUD moduleStrip renders cleanly with [M] toggle and ace aim telegraph, and defaults are enabled on lock/ladder
import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight, HOW } from './lock.js';
import {
  ARMOR_SIDES, SIDE_DIR, armorSideOf, applyModuleRayHit, buildHullRay,
  chooseAceTarget, initShipModules, isAceAttacker, moduleSummary,
  repairShipModule, shieldStandingOnSide, stepArmorShift, wholeModules,
} from './lock-modules.js';
import { ROSTER, SETTLED_HOW, CUSTOM_PRESETS, buildFightSpec } from './lock-roster.js';
import { SERIES } from './ladder-run.js';
import { assignRealLocks, stepRealGuns } from './lock-real.js';
import { Hud } from './lock-hud.js';

const DT = 1 / 60;

test('1: all 180 roster hulls get real per-ship modules and 6-side armor with zero shared state', () => {
  assert.ok(ROSTER.length >= 180, `expected >= 180 roster hulls, got ${ROSTER.length}`);
  for (const r of ROSTER) {
    const s = { model: r.model, fleet: r.fleet, len: r.len, full: r.hull, hull: r.hull };
    const sys = initShipModules(s);
    assert.ok(sys.mods.some((m) => m.role === 'reactor'), `${r.model} has reactor`);
    assert.ok(sys.mods.some((m) => m.role === 'engines'), `${r.model} has engines`);
    assert.ok(sys.mods.some((m) => m.role === 'sensors'), `${r.model} has sensors`);
    for (const side of ARMOR_SIDES) {
      assert.ok(sys.armor[side].max >= 8 && sys.armor[side].hp === sys.armor[side].max, `${r.model} ${side} armor`);
    }
  }
  // Two identical ships never share armor or module objects
  const f = new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'exu', seed: 3,
    list: [
      ['cruiser', 'Copy A', { model: 'exuPship2', len: 602 }],
      ['cruiser', 'Copy B', { model: 'exuPship2', len: 602 }],
    ],
  });
  const [a, b] = f.foes;
  assert.notEqual(a.modSys, b.modSys);
  assert.notEqual(a.armor, b.armor);
  assert.notEqual(a.mods, b.mods);
  const bBow0 = b.armor.bow.hp;
  a.armor.bow.hp = 0;
  assert.equal(b.armor.bow.hp, bBow0, 'damaging ship A bow armor never alters ship B bow armor');
});

test('2: strict ray evaluation order: shield -> armor of that exact side -> real 3D modules front-to-back', () => {
  const f = new Fight({
    fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 11,
    how: { realModules: true, realGuns: false },
  });
  const s = f.s[1];
  const rct = s.modSys.mods.find((m) => m.role === 'reactor');
  assert.ok(rct, 'cruiser has real reactor placement from hull-data.js');

  // Step A: Shield stops entire hit -> armor & internal modules untouched
  const rayBow = buildHullRay(s, SIDE_DIR.bow, { targetPoint: rct.p });
  assert.equal(rayBow.side, 'bow');
  const armBow0 = s.armor.bow.hp, rctHp0 = rct.hp;
  const res1 = applyModuleRayHit(s, rayBow, { shieldBefore: 50, shieldHeld: 40 }, 0);
  assert.equal(res1.stage, 'shield');
  assert.equal(s.armor.bow.hp, armBow0, 'shield stopped hit before armor');
  assert.equal(rct.hp, rctHp0, 'shield stopped hit before reactor');

  // Step B: Shield down, intact bow armor stops hit -> internal modules untouched, other 5 sides untouched
  const armPort0 = s.armor.port.hp, armDorsal0 = s.armor.dorsal.hp, armStern0 = s.armor.stern.hp;
  const hitPart = Math.max(5, Math.floor(s.armor.bow.max * 0.4));
  const res2 = applyModuleRayHit(s, rayBow, { shieldBefore: 0, shieldHeld: 0 }, hitPart);
  assert.equal(res2.stage, 'armor');
  assert.equal(s.armor.bow.hp, armBow0 - hitPart);
  assert.equal(s.armor.port.hp, armPort0, 'port armor untouched by bow hit');
  assert.equal(s.armor.dorsal.hp, armDorsal0, 'dorsal armor untouched by bow hit');
  assert.equal(s.armor.stern.hp, armStern0, 'stern armor untouched by bow hit');
  assert.equal(rct.hp, rctHp0, 'intact bow armor prevented internal module damage');
  assert.ok(res2.events.some((e) => e.kind === 'armorhit' && e.side === 'bow'));

  // Step C: Breach bow armor with a hit large enough to break it -> emits armorbreach
  const res3 = applyModuleRayHit(s, rayBow, { shieldBefore: 0, shieldHeld: 0 }, s.armor.bow.hp + 20);
  assert.equal(s.armor.bow.hp, 0);
  assert.equal(s.armor.bow.breached, true);
  assert.ok(res3.events.some((e) => e.kind === 'armorbreach' && e.side === 'bow'));

  // Step D: Check dorsal & ventral face classification
  assert.equal(armorSideOf([0, 0.9, 0.1]), 'dorsal');
  assert.equal(armorSideOf([0, -0.9, -0.1]), 'ventral');
  assert.equal(armorSideOf([0.9, 0, 0]), 'bow');
  assert.equal(armorSideOf([-0.9, 0, 0]), 'stern');
  assert.equal(armorSideOf([0, 0, 0.9]), 'star');
  assert.equal(armorSideOf([0, 0, -0.9]), 'port');

  // Step E: Now with shield=0 AND bow armor breached, ray penetrates modules strictly ordered by tNear
  const res4 = applyModuleRayHit(s, rayBow, { shieldBefore: 0, shieldHeld: 0 }, 999);
  assert.equal(res4.stage, 'module');
  assert.ok(res4.modulesHit.length >= 1, 'penetrated into real modules');
  for (let i = 1; i < res4.modulesHit.length; i++) {
    assert.ok(res4.modulesHit[i].tNear >= res4.modulesHit[i - 1].tNear, 'modules hit sorted front-to-back');
  }
});

test('3: reactor kill rule — NEVER kills with shield or side armor up; DOES kill once BOTH are gone', () => {
  const mk = () => {
    const f = new Fight({
      fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 17,
      how: { realModules: true, realGuns: false },
    });
    const s = f.s[1];
    s.sh = 0; s.down = f.t + 99;
    const rct = s.modSys.mods.find((m) => m.role === 'reactor');
    return { f, s, rct };
  };

  // Case A: Shield UP, side armor ALREADY gone -> reactor CANNOT be destroyed or kill the ship
  {
    const { s, rct } = mk();
    s.armor.port.hp = 0; s.armor.port.breached = true;
    const ray = buildHullRay(s, SIDE_DIR.port, { targetPoint: rct.p });
    const res = applyModuleRayHit(s, ray, { shieldBefore: 10, shieldHeld: 0 }, 5000);
    assert.equal(res.reactorKill, false, 'shield up protects reactor from kill even when armor is gone');
    assert.ok(rct.hp > 0 && rct.state < 2, 'reactor survives when shield was standing');
  }

  // Case B: Shield DOWN, side armor UP (even 1 HP left!) -> reactor CANNOT be destroyed or kill the ship
  {
    const { s, rct } = mk();
    s.armor.port.hp = 1; s.armor.port.breached = false;
    const ray = buildHullRay(s, SIDE_DIR.port, { targetPoint: rct.p });
    const res = applyModuleRayHit(s, ray, { shieldBefore: 0, shieldHeld: 0 }, 5000);
    assert.equal(res.reactorKill, false, 'intact side armor (even 1 HP) protects reactor from kill');
    assert.ok(rct.hp > 0 && rct.state < 2, 'reactor survives the breaching shot');
  }

  // Case C: BOTH shield DOWN AND side armor GONE -> direct reactor shot destroys reactor and kills ship!
  {
    const { f, s, rct } = mk();
    s.armor.port.hp = 0; s.armor.port.breached = true;
    f.hurt(1, 5000, 'aimed', null, 'port', { p: rct.p, dir: SIDE_DIR.port, role: 'reactor' });
    const evs = f.take();
    assert.equal(rct.state, 2, 'reactor destroyed once both shield and side armor are gone');
    assert.ok(evs.some((e) => e.kind === 'reactorkill' && e.k === 1), 'reactorkill event emitted');
    assert.equal(s.gone, true, 'reactor destruction kills enemy ship');
    assert.equal(s.ended, 'reactor', 'ship death cause recorded as reactor');
  }

  // Case D: Player ship reactor protection & kill through Fight.strikes()
  {
    const f = new Fight({
      fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 19,
      how: { realModules: true, realGuns: false, flies: true, tough: 'swift' },
    });
    const M = f.me, s = f.s[1];
    const rct = M.modSys.mods.find((m) => m.role === 'reactor');
    // Put enemy on player's port side with shield down & armor intact
    M.sh = 0; M.down = 99; M.round = true;
    M.armor.port.hp = 5; M.armor.port.breached = false;
    s.flare = { from: 0, hit: 0, u: [0, 0, -1], aimMod: { modId: rct.id, role: 'reactor', p: rct.p, side: 'port', name: 'Reactor', label: 'RCT', exposed: false } };
    f.strikes(s, 1);
    assert.ok(!f.over && rct.state < 2, 'player reactor protected while port armor stands');
  }
});

test('4: damaged modules work slower/weaker, destroyed modules are silent, and BC+ repair only restores damaged (state 1)', () => {
  const f = new Fight({
    fight: 0, fleet: 'exu', ship: 'capital', foe: 'exu', size: 'cruiser', seed: 21,
    how: { realModules: true, realGuns: false, crews: true },
  });
  const M = f.me;
  const baseOut = moduleSummary(M);
  assert.equal(baseOut.engines, 1);
  assert.equal(baseOut.sensors, 1);
  assert.equal(baseOut.guns, 1);
  assert.equal(baseOut.shield, 1);
  assert.equal(baseOut.radiators, 1);

  // Damage all engine modules (state 1) -> noticeably slower
  for (const m of M.modSys.mods.filter((x) => x.role === 'engines')) { m.state = 1; m.hp = Math.ceil(m.maxHp * 0.4); }
  M.modOut = moduleSummary(M);
  assert.ok(M.modOut.speedMult > 0 && M.modOut.speedMult < 0.6, `damaged engines slow ship (${M.modOut.speedMult})`);

  // Destroy all engine modules (state 2) -> silent (0 output)
  for (const m of M.modSys.mods.filter((x) => x.role === 'engines')) { m.state = 2; m.hp = 0; }
  M.modOut = moduleSummary(M);
  assert.equal(M.modOut.engines, 0, 'destroyed engines are silent');
  assert.equal(M.modOut.speedMult, 0);

  // Destroy all sensor modules -> extra auto-locks drop to 0
  for (const m of M.modSys.mods.filter((x) => x.role === 'sensors')) { m.state = 2; m.hp = 0; }
  M.modOut = moduleSummary(M);
  assert.equal(M.modOut.sensors, 0, 'destroyed sensors are silent');
  assignRealLocks(M, 1, [1, 2, 3, 4], (k) => k, () => [1, 0, 0]);
  assert.equal(M.real.locks.length, 1, 'destroyed sensors drop extra auto-locks to 0');

  // Destroy all gun modules -> stepRealGuns emits zero shots (silent)
  for (const m of M.modSys.mods.filter((x) => x.role === 'guns')) { m.state = 2; m.hp = 0; }
  M.modOut = moduleSummary(M);
  const shots = stepRealGuns(M, 0.2, 1, [1], () => [1, 0, 0], () => 1.5, { fire: true, t: 1 });
  assert.equal(shots.length, 0, 'destroyed guns are completely silent');

  // Destroy all missile bays -> missiles blocked with 'offline'
  if (M.modSys.mods.some((x) => x.role === 'missiles')) {
    for (const m of M.modSys.mods.filter((x) => x.role === 'missiles')) { m.state = 2; m.hp = 0; }
    M.modOut = moduleSummary(M);
    f.s[1].L = 1;
    assert.equal(f.bars(f.kind, f.s[1]), 'offline', 'destroyed missile bays report offline');
  }

  // Repair restores state 1 (damaged), NEVER state 2 (destroyed)
  wholeModules(M);
  const gMod = M.modSys.mods.find((x) => x.role === 'guns');
  gMod.state = 2; gMod.hp = 0;
  assert.equal(repairShipModule(M, 'guns'), null, 'cannot battle-repair a destroyed (state 2) module');
  gMod.state = 1; gMod.hp = Math.ceil(gMod.maxHp * 0.4);
  assert.ok(repairShipModule(M, 'guns'), 'can battle-repair a damaged (state 1) module on BC+');
  assert.equal(gMod.state, 0);
  assert.equal(gMod.hp, gMod.maxHp);

  // Shield generator destroyed -> regen stops
  for (const m of M.modSys.mods.filter((x) => x.role === 'shield')) { m.state = 2; m.hp = 0; }
  M.modOut = moduleSummary(M);
  assert.equal(M.modOut.shieldRegenMult, 0, 'destroyed shield generators halt regen');

  // Radiator destroyed -> heat cooling drastically reduced
  for (const m of M.modSys.mods.filter((x) => x.role === 'radiators')) { m.state = 2; m.hp = 0; }
  M.modOut = moduleSummary(M);
  assert.ok(M.modOut.coolMult <= 0.2, `destroyed radiators cripple cooling (${M.modOut.coolMult})`);
});

test('5: NMB and UIC shifting armor plates reinforce breached sides while donor plates remain', () => {
  const f = new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'nmb', seed: 5,
    list: [
      ['cruiser', 'Ruthenium', { model: 'nmbPship2', len: 472 }],
      ['cruiser', 'Linnaeus', { model: 'uicAship3', len: 621 }],
      ['cruiser', 'Standing Order', { model: 'exuPship2', len: 602 }],
    ],
  });
  const [nmb, uic, exu] = f.foes;
  assert.equal(nmb.modSys.shifting, true, 'NMB has shifting armor plates');
  assert.equal(uic.modSys.shifting, true, 'UIC has shifting armor plates');
  assert.equal(exu.modSys.shifting, false, 'Union does not have shifting armor plates');

  nmb.armor.bow.hp = 0; nmb.armor.bow.breached = true;
  exu.armor.bow.hp = 0; exu.armor.bow.breached = true;
  const nmbDonor0 = nmb.armor.stern.hp + nmb.armor.port.hp + nmb.armor.star.hp;
  for (let i = 0; i < 60 * 10; i++) { stepArmorShift(nmb, DT); stepArmorShift(exu, DT); }
  const nmbDonor1 = nmb.armor.stern.hp + nmb.armor.port.hp + nmb.armor.star.hp;
  assert.ok(nmb.armor.bow.hp > nmb.armor.bow.max * 0.2, 'NMB shifted plates close breached bow');
  assert.equal(nmb.armor.bow.breached, false, 'NMB breach closed once reinforced');
  assert.ok(nmbDonor1 < nmbDonor0, 'donor plates were actually transferred (no free armor)');
  assert.equal(exu.armor.bow.hp, 0, 'non-shifting Union armor stays breached');
  assert.equal(exu.armor.bow.breached, true);
});

test('6: Ace AI aims specifically at player modules & exposed reactor; low-level non-aces do not', () => {
  const f = new Fight(buildFightSpec({ mode: 'custom', settled: true, custom: CUSTOM_PRESETS.modules.spec() }, { seed: 3 }));
  const [nmbAce, gfdHigh] = f.foes;
  assert.equal(isAceAttacker(nmbAce), true, 'NMB cruiser is an ace attacker');
  assert.equal(isAceAttacker(gfdHigh), true, 'Lv 8 gunner is an ace attacker');

  // Non-ace steady Lv 4 attacker does NOT module-snipe
  const nonAce = { has: { crew: 'steady' }, crewLevel: 4 };
  assert.equal(isAceAttacker(nonAce), false);
  assert.equal(chooseAceTarget(nonAce, f.me, SIDE_DIR.bow, 0), null);

  // While player shield stands, ace targets shield generator (or engines/guns)
  const t1 = chooseAceTarget(nmbAce, f.me, SIDE_DIR.bow, f.t);
  assert.ok(t1 && t1.role === 'shield' && t1.exposed === false, `ace targets shield gen first (got ${t1?.role})`);

  // From behind (stern), ace prioritizes engines
  f.me.sh = 0; f.me.down = 99;
  const tStern = chooseAceTarget(gfdHigh, f.me, SIDE_DIR.stern, f.t);
  assert.ok(tStern && tStern.role === 'engines', `ace targets engines from stern (got ${tStern?.role})`);

  // Once BOTH shield AND port armor are gone -> ace aims directly at exposed reactor!
  f.me.armor.port.hp = 0; f.me.armor.port.breached = true;
  const tExp = chooseAceTarget(nmbAce, f.me, SIDE_DIR.port, f.t);
  assert.ok(tExp && tExp.role === 'reactor' && tExp.exposed === true, `ace targets exposed reactor (got ${tExp?.role})`);

  // Live Fight flare attaches ace aimMod and exposes it on f.incoming
  let sawAceAim = false, sawIncomingAim = false;
  for (let i = 0; i < 60 * 12 && !sawAceAim; i++) {
    f.me.hull = f.me.full;
    f.step(DT, {});
    if ((f.incoming || []).some((q) => q.aimMod)) sawIncomingAim = true;
    for (const e of f.take()) if (e.kind === 'aceaim') sawAceAim = true;
  }
  assert.ok(sawAceAim && sawIncomingAim, 'live ace emits aceaim and exposes aimMod on f.incoming');
});

test('7: Perdition Reach bone armor protects internal modules until cracked open (state 2)', () => {
  const f = new Fight({
    fight: 0, fleet: 'exu', ship: 'own', foe: 'mma', size: 'cruiser', seed: 13,
    how: { realModules: true, realGuns: false },
  });
  const s = f.s[1];
  s.sh = 0; s.down = 99;
  const rct = s.modSys.mods.find((m) => m.role === 'reactor');
  assert.ok(s.bone, 'Reach ship has living bone carapace');
  assert.equal(s.bone.bow, 0);

  // Hit 1 cracks bone (state 0 -> 1): reactor protected
  f.hurt(1, 25, 'slug', null, 'bow', { p: rct.p, dir: SIDE_DIR.bow, role: 'reactor' });
  assert.equal(s.bone.bow, 1);
  assert.ok(rct.state < 2, 'cracked bone still protects reactor');

  // Hit 2 splits bone open (state 1 -> 2): bone breached
  f.hurt(1, 25, 'slug', null, 'bow', { p: rct.p, dir: SIDE_DIR.bow, role: 'reactor' });
  assert.equal(s.bone.bow, 2);
  assert.equal(s.armor.bow.breached, true, 'opened bone carapace breaches bow armor');

  // Hit 3 through open bow bone chews through forward modules (guns, radiators, folder) and damages the reactor
  f.hurt(1, 500, 'aimed', null, 'bow', { p: rct.p, dir: SIDE_DIR.bow, role: 'reactor' });
  assert.ok(s.modSys.lastHit.modulesHit.length >= 2, 'bow shot penetrated multiple modules in geometric order');
  assert.ok(rct.hp < rct.maxHp, 'shot through open bone reached and damaged the deeply buried reactor');
  // Test direct flank shot through open port bone kills reactor immediately
  const f2 = new Fight({
    fight: 0, fleet: 'exu', ship: 'own', foe: 'mma', size: 'cruiser', seed: 13,
    how: { realModules: true, realGuns: false },
  });
  const s2 = f2.s[1]; s2.sh = 0; s2.down = 99;
  const rct2 = s2.modSys.mods.find((m) => m.role === 'reactor');
  f2.hurt(1, 25, 'slug', null, 'port', { p: rct2.p, dir: SIDE_DIR.port, role: 'reactor' });
  assert.equal(s2.bone.port, 1);
  assert.ok(rct2.state < 2, 'cracked port bone still protects reactor');
  f2.hurt(1, 25, 'slug', null, 'port', { p: rct2.p, dir: SIDE_DIR.port, role: 'reactor' });
  assert.equal(s2.bone.port, 2);
  assert.equal(s2.armor.port.breached, true, 'opened port bone breaches port armor');
  f2.hurt(1, 500, 'aimed', null, 'port', { p: rct2.p, dir: SIDE_DIR.port, role: 'reactor' });
  assert.equal(s2.gone, true, 'shot through open port bone destroys reactor');
  assert.equal(s2.ended, 'reactor');
});

test('8: defaults enabled on lock/ladder and Hud.moduleStrip renders cleanly with [M] toggle', () => {
  assert.equal(HOW.realModules, true);
  assert.equal(SETTLED_HOW.realModules, true);
  assert.equal(SERIES.realModules, true);

  const f = new Fight(buildFightSpec({ mode: 'custom', settled: true, custom: CUSTOM_PRESETS.modules.spec() }, { seed: 7 }));
  f.me.armor.bow.hp = 0; f.me.armor.bow.breached = true;
  f.s[1].armor.port.hp = 0; f.s[1].armor.port.breached = true;
  const rct = f.me.modSys.mods.find((m) => m.role === 'reactor');
  f.s[1].flare = { from: f.t, hit: f.t + 0.5, u: [1, 0, 0], aimMod: { modId: rct.id, role: 'reactor', p: rct.p, side: 'bow', name: 'Reactor', label: 'RCT', exposed: true } };

  const hud = new Hud();
  const drawn = [];
  const g = new Proxy({ fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1, shadowBlur: 0, shadowColor: '' }, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'measureText') return (t) => ({ width: String(t).length * 7 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      return (...args) => { if (k === 'fillText') drawn.push(String(args[0])); };
    },
    set(o, k, v) { o[k] = v; return true; },
  });

  // With overlay on: renders armor header, own modules, target breach, and ace telegraph
  hud.showModules = true;
  hud.moduleStrip(g, f, 1366, 768, 768 / 810);
  assert.ok(drawn.some((t) => t.includes('MODULES [M]')), 'draws compact module header');
  assert.ok(drawn.some((t) => t.includes('ACE AIM')), 'draws ace module aim telegraph');
  assert.ok(drawn.some((t) => t.includes('TGT') && t.includes('BREACH')), 'draws target breach line');

  // With overlay off ([M]): hides module strip, keeps concise ace aim telegraph
  drawn.length = 0;
  hud.showModules = false;
  hud.moduleStrip(g, f, 1366, 768, 768 / 810);
  assert.ok(!drawn.some((t) => t.includes('MODULES [M]')), 'module strip hidden when toggled off');
  assert.ok(drawn.some((t) => t.includes('ACE AIM')), 'ace telegraph still warns player even when strip hidden');

  // Hear events without throwing
  hud.hear({ kind: 'armorbreach', k: 0, side: 'bow' });
  hud.hear({ kind: 'modoff', k: 0, role: 'engines', roleState: 2 });
  hud.hear({ kind: 'reactorkill', k: 1 });
  assert.ok(shieldStandingOnSide(f.me, 'bow', SIDE_DIR.bow, f.t) >= 0);
});

test('9: R1 repairs — Crew refuses dead roles, enemy missile bays silence salvos, noReactorKill guards spare/practice, shifting clears breach, modoff wording', () => {
  // (a) Crew.needs() & Crew.step() refuse to repair destroyed (state 2) engines and never strip hurt penalty
  const f = new Fight({
    fight: 0, fleet: 'exu', ship: 'capital', foe: 'exu', size: 'cruiser', seed: 31,
    how: { realModules: true, realGuns: false, crews: true },
  });
  const M = f.me;
  for (const m of M.modSys.mods.filter((x) => x.role === 'engines')) { m.state = 2; m.hp = 0; }
  f.syncModuleEffects(M);
  assert.ok(M.dead.includes('engines') && M.hurt.includes('engines'));
  assert.equal(f.crew.needs('engines'), false, 'Crew cannot repair destroyed (state 2) engines');
  assert.equal(f.crew.order('engines'), false, 'Crew.order refuses destroyed engines');
  assert.ok(M.hurt.includes('engines'), 'dead role stays hurt');

  // (b) Enemy missile ship with all missile bays destroyed launches nothing and stops reloading
  const fm = new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'gfd', seed: 32,
    list: [['cruiser', 'Ordnance', { model: 'gfdRrole4', len: 573, type: 'missile', hull: 150, harm: 16 }]],
    how: { realModules: true, realGuns: false, few: false },
  });
  const ms = fm.s[1];
  if (!ms.modSys.mods.some((x) => x.role === 'missiles')) {
    ms.modSys.mods.push({ id: 999, kind: 'missiles', role: 'missiles', size: 'M', look: '-', p: [0, 0, 0], r: 10, modIdx: -1, hp: 0, maxHp: 20, state: 2, deep: false, hitCount: 0, gunIndices: [] });
  } else {
    for (const m of ms.modSys.mods.filter((x) => x.role === 'missiles')) { m.state = 2; m.hp = 0; }
  }
  ms.modOut = moduleSummary(ms);
  ms.loads = 0; ms.T = 1;
  assert.equal(ms.modOut.missiles, 0);
  assert.equal(fm.mix.takes(ms), false, 'enemy missile ship with destroyed bays cannot launch salvo');
  ms.loads = 5;
  fm.mix.before(1.0);
  assert.equal(ms.loads, 5, 'enemy missile ship with destroyed bays does not reload');

  // (c) noReactorKill (practice or spare) keeps reactor >= 1 HP and emits no modoff/reactorkill
  const fs = new Fight({
    fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 33,
    how: { realModules: true, realGuns: false },
  });
  const ss = fs.s[1], rct = ss.modSys.mods.find((m) => m.role === 'reactor');
  ss.sh = 0; ss.down = 99; ss.armor.port.hp = 0; ss.armor.port.breached = true;
  fs.spare = 1;
  fs.hurt(1, 5000, 'aimed', null, 'port', { p: rct.p, dir: SIDE_DIR.port, role: 'reactor' });
  const evs = fs.take();
  fs.spare = null;
  assert.ok(rct.hp >= 1 && rct.state < 2, 'spared ship reactor stays alive (>= 1 HP)');
  assert.ok(!evs.some((e) => e.kind === 'reactorkill'), 'no bogus reactorkill emitted while spared');
  assert.ok(!evs.some((e) => e.kind === 'modoff' && e.role === 'reactor'), 'no bogus reactor modoff emitted while spared');

  // (d) Shifting armor clears breached immediately when plates return (hp > 0)
  const fn = new Fight({
    fight: 2, fleet: 'exu', ship: 'own', foe: 'nmb', seed: 34,
    list: [['cruiser', 'Ruthenium', { model: 'nmbPship2', len: 472 }]],
  });
  const nm = fn.s[1];
  nm.armor.bow.hp = 0; nm.armor.bow.breached = true;
  stepArmorShift(nm, 0.2);
  assert.ok(nm.armor.bow.hp > 0);
  assert.equal(nm.armor.bow.breached, false, 'breached flag cleared as soon as armor plates return');

  // (e) HUD modoff wording distinguishes single module loss from full role silence and ignores aux
  const hud = new Hud();
  hud.hear({ kind: 'modoff', k: 0, role: 'aux', roleState: 2 });
  assert.equal(hud.words.length, 0, 'aux modoff ignored');
  hud.hear({ kind: 'modoff', k: 0, role: 'guns', roleState: 1 });
  assert.equal(hud.words.at(-1)?.text, 'Weapons module lost');
  hud.hear({ kind: 'modoff', k: 0, role: 'guns', roleState: 2 });
  assert.equal(hud.words.at(-1)?.text, 'Weapons silent');
});

test('10: R2 repairs — partly destroyed role rejects no-op repair, strikes() cannot bypass intact armor via dice, ladder RULES bumped', async () => {
  const { readFileSync } = await import('node:fs');
  // (a) Partly destroyed engines (1 state 2, 1 state 0 -> output 0.5, no state 1): Crew.needs is false
  const f = new Fight({
    fight: 0, fleet: 'exu', ship: 'capital', foe: 'exu', size: 'cruiser', seed: 41,
    how: { realModules: true, realGuns: false, crews: true },
  });
  const M = f.me;
  const engs = M.modSys.mods.filter((x) => x.role === 'engines');
  assert.ok(engs.length >= 2, 'capital has >= 2 engine modules');
  for (let i = 0; i < Math.ceil(engs.length / 2); i++) { engs[i].state = 2; engs[i].hp = 0; }
  f.syncModuleEffects(M);
  assert.ok(M.modOut.engines > 0 && M.modOut.engines <= 0.65, `got ${M.modOut.engines}`);
  assert.ok(M.hurt.includes('engines') && !M.dead.includes('engines'));
  assert.equal(f.crew.needs('engines'), false, 'partly destroyed role with no state-1 module cannot loop repair');
  assert.equal(f.crew.order('engines'), false);

  // (b) strikes() hit stopped by intact side armor does NOT break modules via legacy dice
  const f2 = new Fight({
    fight: 0, fleet: 'exu', ship: 'own', foe: 'exu', size: 'cruiser', seed: 42,
    how: { realModules: true, realGuns: false, tough: 'swift' },
  });
  const M2 = f2.me, s1 = f2.s[1];
  M2.sh = 0; M2.down = 99; M2.round = true;
  M2.armor.bow.max = M2.armor.bow.hp = 500;
  s1.flare = { from: 0, hit: 0, u: [1, 0, 0] };
  f2.strikes(s1, 1);
  assert.equal(M2.modSys.lastHit.stage, 'armor', 'intact side armor stopped the hit before modules');
  assert.equal(M2.modSys.lastHit.modulesHit.length, 0);
  assert.equal(M2.hurt.length, 0, 'legacy dice wreck() did not bypass intact side armor');

  // (c) ladder-page.js RULES bumped beyond 41 for realModules
  const lp = readFileSync(new URL('./ladder-page.js', import.meta.url), 'utf8');
  const m = /RULES\s*=\s*'(\d+)'/.exec(lp);
  assert.ok(m && +m[1] >= 42, `expected RULES >= 42, got ${m?.[1]}`);
});
