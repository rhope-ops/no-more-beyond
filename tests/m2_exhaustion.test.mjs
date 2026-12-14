import assert from 'node:assert/strict';
import {
  NMBEngine,
  CAT_COLLECTOR,
  CAT_SOLDIER,
  ROLE_AGGRESSION,
  ROLE_COLLECTION,
  ACT_FIGHT,
  ACT_HARVEST,
  CARGO_SALVAGE,
  OUT_NORMAL
} from '../src/sim.js';
import { _simGeoDist2 } from '../src/sim/grid.js';
import { GAME } from '../src/catalog.js';

// 1. V8 Fast-Properties Key Ceiling & Parity Gate (<= 268 keys, exact parity across runtime + save/load)
{
  const eng = new NMBEngine(20261209);
  const k0 = Object.keys(eng).length;
  assert.ok(k0 <= 268, `Expected <= 268 own keys at init, got ${k0}`);
  eng.phase = 'accumulation';
  for (let i = 0; i < 200; i++) {
    if (eng.miraclePrompt) eng.resolveMiracleChoice('autonomy');
    if (eng.collapsePrompt) eng.resolveCollapseChoice('assimilate');
    eng.step(0.1);
  }
  const k1 = Object.keys(eng).length;
  assert.equal(k1, k0, `Runtime key parity drifted: init=${k0} vs runtime=${k1}`);
  const loaded = NMBEngine.safeLoad(eng.serialize());
  assert.ok(loaded, 'safeLoad succeeded');
  const k2 = Object.keys(loaded).length;
  assert.equal(k2, k0, `Loaded key parity drifted: init=${k0} vs loaded=${k2}`);
  console.log(`PASS 1/12 V8 key parity gate (keys=${k0} <= 268)`);
}

// 2. Safety Valve 1 (R30): Worldgen Uncommon Vein Guarantee across 5 seeds
{
  const seeds = [20261209, 1337, 424242, 77777, 999001];
  for (const seed of seeds) {
    const eng = new NMBEngine(seed);
    const checkCore = (cx, cy, facId, label) => {
      const lim = 1.5 * eng.getTerritoryRadius(facId);
      const lim2 = lim * lim;
      const found = eng.nodes.some(nd => nd.tier === 1 && nd.amount >= 40 && _simGeoDist2(nd.x, nd.y, cx, cy) <= lim2);
      assert.ok(found, `Seed ${seed}: ${label} missing >=40 Uncommon vein within 1.5x territory radius (${lim.toFixed(4)})`);
    };
    checkCore(eng.bivouacs[0].x, eng.bivouacs[0].y, 0, 'Player Core');
    for (const rv of eng.rivals) {
      checkCore(rv.x, rv.y, rv.id, `Rival ${rv.name}`);
    }
  }
  console.log('PASS 2/12 Worldgen Uncommon vein guarantee (5 seeds, Player + all Rivals)');
}

// 3. Safety Valve 2 (R30): Core Transmutation (10 Common -> 1 Uncommon, cap 6/window, equal parity)
{
  const eng = new NMBEngine(20261209);
  eng.resources.common = 100;
  eng.resources.uncommon = 0;
  const pDone = eng.transmuteCommonToUncommon(0, 10);
  assert.equal(pDone, 6, 'Player transmutation capped at 6/window');
  assert.equal(eng.resources.uncommon, 6);
  assert.equal(eng.resources.common, 40);
  assert.equal(eng.m2.transmutedThisWindow, 6);
  assert.equal(eng.transmuteCommonToUncommon(0, 2), 0, 'Player cannot exceed 6/window');

  const rv = eng.rivals[0];
  rv.res.common = 100;
  rv.res.uncommon = 0;
  const rDone = eng.transmuteCommonToUncommon(rv.id, 10);
  assert.equal(rDone, 6, 'Rival transmutation capped at 6/window');
  assert.equal(rv.res.uncommon, 6);
  assert.equal(rv.res.common, 40);
  assert.equal(rv.transmutedThisWindow, 6);
  assert.equal(eng.transmuteCommonToUncommon(rv.id, 1), 0, 'Rival cannot exceed 6/window');

  eng._advanceNextWindow();
  assert.equal(eng.m2.transmutedThisWindow, 0, 'Player transmutation resets on next window');
  assert.equal(rv.transmutedThisWindow, 0, 'Rival transmutation resets on next window');
  console.log('PASS 3/12 Core Transmutation 10->1 cap 6/w (Player + Rival + window reset)');
}

// 4. Safety Valve 3 (R30): Home-Field 1.5x Defense & W1-2 25% Core HP Loss Cap
{
  // 4a. 1.5x Home-Field Defense inside own Core radius vs neutral ground
  // Phase A (flag-off) model: home field multiplies outgoing damage; M2.5 folds it into the single defAdv clamp
  // (incoming damage), so this probe keeps the world flag-off whatever GAME.m25 defaults to.
  const runCombatProbe = (insideHome) => {
    const e = new NMBEngine(1337, { m25: false });
    e.phase = 'accumulation';
    e.m2.supplyFactor = 1.0;
    e.exhaustion = 0;
    const core = e.bivouacs[0];
    // Position either at Core or far away (with a relay so coverage is equal, isolating home-field 1.5x!)
    const tx = insideHome ? core.x : (core.x > 0 ? core.x - 0.35 : core.x + 0.35);
    const ty = core.y;
    if (!insideHome) e.bivouacs.push({ x: tx, y: ty, hp: 100, kind: 'relay' });
    const pIdx = e.spawnProbe(tx, ty, CAT_SOLDIER, 1, 0, OUT_NORMAL);
    const rv = e.rivals[0];
    const rIdx = e.spawnProbe(tx + 0.002, ty, CAT_SOLDIER, 1, rv.id, OUT_NORMAL);
    e.hp[pIdx] = 100;
    e.hp[rIdx] = 100;
    e._f64[0] = 0.1;
    // Build spatial grid cell for rIdx
    const gW = e._gridW, gH = e._gridH;
    const gx = Math.max(0, Math.min(gW - 1, ((tx + 1.0) * 0.5 * gW) | 0));
    const gy = Math.max(0, Math.min(gH - 1, ((ty + 0.85) / 1.70 * gH) | 0));
    const cell = gy * gW + gx;
    e._gridHead.fill(-1);
    e._gridMask.fill(0);
    e._gridNext[rIdx] = -1;
    e._gridHead[cell] = rIdx;
    e._gridMask[cell] = (1 << (rv.id & 31));
    e._resolveProbeCombat(pIdx, 0, CAT_SOLDIER, 1, gx, gy);
    return 100 - e.hp[rIdx];
  };
  const dmgHome = runCombatProbe(true);
  const dmgAway = runCombatProbe(false);
  assert.ok(dmgHome > dmgAway * 1.45 && dmgHome < dmgAway * 1.55, `Expected ~1.5x home defense, got home=${dmgHome.toFixed(3)} away=${dmgAway.toFixed(3)}`);

  // 4b. W1-2 Core HP loss cap <= 25%, uncapped in W3
  const eCap = new NMBEngine(20261209);
  eCap.phase = 'accumulation';
  eCap.windowNum = 1;
  eCap.interactiveCollapse = false;
  const rv = eCap.rivals[0];
  const initRvHp = rv.maxHp;
  eCap.revealFog(rv.x, rv.y, 0.25);
  for (let k = 0; k < 45; k++) {
    eCap.spawnProbe(rv.x + (k % 7) * 0.005, rv.y + Math.floor(k / 7) * 0.005, CAT_SOLDIER, 3, 0);
  }
  for (let i = 0; i < 120; i++) {
    if (eCap.miraclePrompt) eCap.resolveMiracleChoice('autonomy');
    eCap.step(0.1);
  }
  assert.ok(rv.alive, 'W1 Rival Core cannot be killed past 25% loss cap');
  assert.ok(rv.hp >= initRvHp * 0.74, `W1 Rival Core HP should stay >= 75%, got ${rv.hp.toFixed(1)}/${initRvHp}`);

  // Now advance to W3 and verify siege is uncapped
  eCap.windowNum = 3;
  rv.coreHpLossThisWindow = 0;
  for (let i = 0; i < 200 && rv.alive; i++) {
    if (eCap.miraclePrompt) eCap.resolveMiracleChoice('autonomy');
    eCap.step(0.1);
  }
  assert.ok(!rv.alive || rv.hp < initRvHp * 0.50, 'W3 siege is uncapped and drops rival Core below 50%');
  console.log('PASS 4/12 Home-Field 1.5x defense & W1-2 25% Core HP loss cap (uncapped W3)');
}

// 5. Safety Valve 4 (R17): Near-Orbit >= 1 Nevenite/window floor
{
  const eng = new NMBEngine(20261209);
  eng.phase = 'accumulation';
  eng.nearOrbitUnlocked = true;
  eng.resources.nevenite = 0;
  eng.m2.nearOrbitNeveniteThisWindow = 0;
  eng._enterIntrospection();
  assert.ok(eng.resources.nevenite >= 1.0, `Expected >= 1.0 Nevenite floor grant, got ${eng.resources.nevenite}`);
  console.log('PASS 5/12 Near-Orbit 1d >= 1 Nevenite/window floor');
}

// 6. Soldier Alloy Sinks & 0.30 Off-Caste Combat Cap (R30, R6)
{
  const eng = new NMBEngine(20261209);
  const cMk1 = eng._getRepCost(1, CAT_SOLDIER);
  const cMk2 = eng._getRepCost(2, CAT_SOLDIER);
  const cMk3 = eng._getRepCost(3, CAT_SOLDIER);
  assert.ok(Math.abs(cMk1.uncommon - 0.8) < 1e-6, `MK-I Soldier uncommon cost expected 0.8, got ${cMk1.uncommon}`);
  assert.ok(Math.abs(cMk2.uncommon - 2.5) < 1e-6, `MK-II Soldier uncommon cost expected 2.5 (1.5+1.0), got ${cMk2.uncommon}`);
  assert.ok(Math.abs(cMk3.rare - 2.4) < 1e-6, `MK-III Soldier rare cost expected 2.4 (1.2+1.2), got ${cMk3.rare}`);

  // Equal parity rival soldier extra cost
  const rv = eng.rivals[0];
  rv.res.uncommon = 0.5;
  assert.equal(eng._canAffordSoldierExtra(0, rv.res), false, 'Rival cannot afford MK-I Soldier with 0.5 Uncommon');
  rv.res.uncommon = 1.0;
  assert.equal(eng._canAffordSoldierExtra(0, rv.res), true, 'Rival affords MK-I Soldier with 1.0 Uncommon');
  eng._spendSoldierExtra(0, rv.res);
  assert.ok(Math.abs(rv.res.uncommon - 0.2) < 1e-6, 'Rival spends 0.8 Uncommon for MK-I Soldier');

  // Off-caste combat cap <= 0.30x Soldier base
  const measureDmg = (cat) => {
    const e = new NMBEngine(4242);
    e.phase = 'accumulation';
    e.m2.supplyFactor = 1.0;
    e.exhaustion = 0;
    const tx = e.bivouacs[0].x, ty = e.bivouacs[0].y;
    const pIdx = e.spawnProbe(tx, ty, cat, 1, 0, OUT_NORMAL);
    const rIdx = e.spawnProbe(tx + 0.002, ty, CAT_SOLDIER, 1, e.rivals[0].id, OUT_NORMAL);
    e.hp[pIdx] = 100; e.hp[rIdx] = 100;
    e._f64[0] = 0.1;
    const gW = e._gridW, gH = e._gridH;
    const gx = Math.max(0, Math.min(gW - 1, ((tx + 1.0) * 0.5 * gW) | 0));
    const gy = Math.max(0, Math.min(gH - 1, ((ty + 0.85) / 1.70 * gH) | 0));
    const cell = gy * gW + gx;
    e._gridHead.fill(-1); e._gridMask.fill(0);
    e._gridNext[rIdx] = -1; e._gridHead[cell] = rIdx; e._gridMask[cell] = (1 << (e.rivals[0].id & 31));
    e._resolveProbeCombat(pIdx, 0, cat, 1, gx, gy);
    return 100 - e.hp[rIdx];
  };
  const solDmg = measureDmg(CAT_SOLDIER);
  const colDmg = measureDmg(CAT_COLLECTOR);
  assert.ok(colDmg <= solDmg * 0.305 && colDmg >= solDmg * 0.295, `Off-caste cap expected 0.30x, got ${(colDmg / solDmg).toFixed(4)}`);
  console.log('PASS 6/12 Soldier alloy sinks (Player + Rival) & 0.30 off-caste combat cap');
}

// 7. Deployed 2.2x Upkeep & Live Supply Factor (0.55 + 0.45 * s)
{
  const eIn = new NMBEngine(20261209);
  const eOut = new NMBEngine(20261209);
  eIn.phase = 'accumulation';
  eOut.phase = 'accumulation';
  const cx = eIn.bivouacs[0].x, cy = eIn.bivouacs[0].y;
  const farX = cx > 0 ? cx - 0.40 : cx + 0.40;
  for (let k = 0; k < 15; k++) {
    const a = eIn.spawnProbe(cx, cy, CAT_SOLDIER, 1, 0, OUT_NORMAL);
    eIn.role[a] = ROLE_AGGRESSION;
    const b = eOut.spawnProbe(farX, cy, CAT_SOLDIER, 1, 0, OUT_NORMAL);
    eOut.role[b] = ROLE_AGGRESSION;
  }
  eIn.step(0.1);
  eOut.step(0.1);
  assert.ok(eOut.m2.deployedAggroCount >= 10, `Expected deployed aggro probes, got ${eOut.m2.deployedAggroCount}`);
  assert.ok(eOut.energyOut > eIn.energyOut + 0.5, `Expected 2.2x deployed upkeep to raise energyOut (${eOut.energyOut.toFixed(2)} vs ${eIn.energyOut.toFixed(2)})`);

  // Live supply combat scaling off-relay
  const combatWithSupply = (sVal) => {
    const e = new NMBEngine(5555);
    e.phase = 'accumulation';
    e.m2.supplyFactor = sVal;
    e.exhaustion = 0;
    const tx = e.bivouacs[0].x > 0 ? e.bivouacs[0].x - 0.45 : e.bivouacs[0].x + 0.45;
    const ty = e.bivouacs[0].y;
    const pIdx = e.spawnProbe(tx, ty, CAT_SOLDIER, 1, 0, OUT_NORMAL);
    const rIdx = e.spawnProbe(tx + 0.002, ty, CAT_SOLDIER, 1, e.rivals[0].id, OUT_NORMAL);
    e.hp[pIdx] = 100; e.hp[rIdx] = 100;
    e._f64[0] = 0.1;
    const gW = e._gridW, gH = e._gridH;
    const gx = Math.max(0, Math.min(gW - 1, ((tx + 1.0) * 0.5 * gW) | 0));
    const gy = Math.max(0, Math.min(gH - 1, ((ty + 0.85) / 1.70 * gH) | 0));
    const cell = gy * gW + gx;
    e._gridHead.fill(-1); e._gridMask.fill(0);
    e._gridNext[rIdx] = -1; e._gridHead[cell] = rIdx; e._gridMask[cell] = (1 << (e.rivals[0].id & 31));
    e._resolveProbeCombat(pIdx, 0, CAT_SOLDIER, 1, gx, gy);
    return 100 - e.hp[rIdx];
  };
  const dFull = combatWithSupply(1.0);
  const dStarved = combatWithSupply(0.0);
  assert.ok(Math.abs(dStarved / dFull - 0.55) < 0.02, `Expected 0.55x combat at s=0, got ${(dStarved / dFull).toFixed(4)}`);
  console.log('PASS 7/12 Deployed 2.2x upkeep & live Supply 0.55+0.45*s scaling');
}

// 8. Salvage Anti-Loop Clamp <= 60% & Husk Reclamation (1 MK-I Soldier / 6 wrecks, consumes alloy)
{
  const eng = new NMBEngine(20261209);
  eng.phase = 'accumulation';
  eng.windowDirective = 'aggression';
  eng.mods.salvageBonus = 2.0; // Huge bonus -> must clamp at 60%
  eng.resources.common = 0;
  eng.resources.uncommon = 0;
  const pIdx = eng.spawnProbe(eng.bivouacs[0].x, eng.bivouacs[0].y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  eng.cargo[pIdx] = 20;
  eng.cargoType[pIdx] = CARGO_SALVAGE;
  // Pack MK-II Soldier wreck: (2 << 3) | CAT_SOLDIER
  eng.m2.cargoMeta[pIdx] = (2 << 3) | CAT_SOLDIER;
  const repMk2Sol = eng._getRepCost(2, CAT_SOLDIER);
  eng._deliverProbeCargo(pIdx, 0, CAT_COLLECTOR, eng.getDirective(), GAME.doctrine.priorities[1], eng.playerSpecies, null, null, null, eng.bivouacs[0].x, eng.bivouacs[0].y, null);
  assert.ok(eng.resources.common <= repMk2Sol.common * 0.6001, `Common salvage exceeded 60% clamp: ${eng.resources.common}`);
  assert.ok(eng.resources.uncommon <= repMk2Sol.uncommon * 0.6001, `Uncommon salvage exceeded 60% clamp: ${eng.resources.uncommon}`);
  assert.ok(eng.resources.common > 0 && eng.resources.uncommon > 0, 'Standard salvage still returns resources');

  // Husk Reclamation: 6 wrecks -> 1 MK-I Soldier, 0 alloy gain
  eng.mods.wreckSpawnsSoldier = true;
  eng.m2.huskReclaimCount = 0;
  const cBefore = eng.resources.common;
  const uBefore = eng.resources.uncommon;
  const countSoldiers = () => {
    let n = 0;
    for (let k = 0; k < eng._highWaterSlot; k++) if (eng.alive[k] && eng.faction[k] === 0 && eng.cat[k] === CAT_SOLDIER) n++;
    return n;
  };
  const sBefore = countSoldiers();
  for (let w = 0; w < 5; w++) {
    eng.cargo[pIdx] = 10;
    eng.cargoType[pIdx] = CARGO_SALVAGE;
    eng.m2.cargoMeta[pIdx] = (2 << 3) | CAT_SOLDIER;
    eng._deliverProbeCargo(pIdx, 0, CAT_COLLECTOR, eng.getDirective(), GAME.doctrine.priorities[1], eng.playerSpecies, null, null, null, eng.bivouacs[0].x, eng.bivouacs[0].y, null);
  }
  assert.equal(countSoldiers(), sBefore, '5 wrecks spawn 0 Soldiers');
  assert.equal(eng.resources.common, cBefore, 'Husk Reclamation consumes common alloy value');
  assert.equal(eng.resources.uncommon, uBefore, 'Husk Reclamation consumes uncommon alloy value');
  assert.equal(eng.m2.huskReclaimCount, 5);
  // 6th wreck spawns 1 MK-I Soldier
  eng.cargo[pIdx] = 10;
  eng.cargoType[pIdx] = CARGO_SALVAGE;
  eng.m2.cargoMeta[pIdx] = (2 << 3) | CAT_SOLDIER;
  eng._deliverProbeCargo(pIdx, 0, CAT_COLLECTOR, eng.getDirective(), GAME.doctrine.priorities[1], eng.playerSpecies, null, null, null, eng.bivouacs[0].x, eng.bivouacs[0].y, null);
  assert.equal(countSoldiers(), sBefore + 1, '6th wreck spawns 1 MK-I Soldier');
  assert.equal(eng.m2.huskReclaimCount, 0);
  // Verify spawned soldier is MK-I (tier === 1)
  let foundMk1 = false;
  for (let k = 0; k < eng._highWaterSlot; k++) {
    if (eng.alive[k] && eng.faction[k] === 0 && eng.cat[k] === CAT_SOLDIER && eng.tier[k] === 1) foundMk1 = true;
  }
  assert.ok(foundMk1, 'Husk Reclamation spawns MK-I Soldier');
  console.log('PASS 8/12 Salvage <= 60% clamp & Husk Reclamation (1 MK-I Soldier / 6 wrecks)');
}

// 9. Convex Exhaustion (R31, E13): Zero W1 rival self-exhaustion, siege halt, recovery, E13 bounds
{
  // 9a. 3 seeds through full W1 -> zero W1 rival self-exhaustion
  for (const seed of [20261209, 1337, 424242]) {
    const eng = new NMBEngine(seed);
    eng.phase = 'accumulation';
    eng.autoCycle = false;
    for (let i = 0; i < 1100; i++) {
      if (eng.miraclePrompt) eng.resolveMiracleChoice('autonomy');
      if (eng.collapsePrompt) eng.resolveCollapseChoice('assimilate');
      eng.step(0.1);
      if (eng.phase === 'introspection') break;
    }
    assert.equal(eng.phase, 'introspection', `Seed ${seed}: reached W1 introspection`);
    const maxRvExh = Math.max(0, ...eng.rivals.filter(r => r.alive).map(r => r.exhaustion || 0));
    assert.equal(maxRvExh, 0, `Seed ${seed}: expected zero W1 rival self-exhaustion, got ${maxRvExh}`);
  }

  // 9b. Siege halt (no defender death spiral)
  const eSiege = new NMBEngine(20261209);
  eSiege.phase = 'accumulation';
  const farX = eSiege.bivouacs[0].x > 0 ? eSiege.bivouacs[0].x - 0.45 : eSiege.bivouacs[0].x + 0.45;
  for (let k = 0; k < 20; k++) {
    const p = eSiege.spawnProbe(farX, eSiege.bivouacs[0].y, CAT_SOLDIER, 1, 0, OUT_NORMAL);
    eSiege.role[p] = ROLE_AGGRESSION;
  }
  eSiege.m2.overshootIntegral = 0;
  eSiege.m2.playerCoreBesieged = true;
  // Directly run _tickProbePrePass equivalent via step while keeping core besieged
  // Spawn 10 hostile rival soldiers at Player Core so combat.js sets playerCoreBesieged = true
  const rv0 = eSiege.rivals[0];
  for (let k = 0; k < 12; k++) {
    eSiege.spawnProbe(eSiege.bivouacs[0].x + 0.01, eSiege.bivouacs[0].y + 0.01, CAT_SOLDIER, 3, rv0.id, OUT_NORMAL);
  }
  eSiege.step(0.1);
  assert.equal(eSiege.m2.playerCoreBesieged, true, 'Player Core recognized as besieged');
  const overBefore = eSiege.m2.overshootIntegral;
  eSiege.step(0.1);
  assert.equal(eSiege.m2.overshootIntegral, overBefore, 'Zero overshoot gained while own Core is besieged');

  // 9c. Assimilate (+0.12), Dismantle (+0.06), non-Aggression decay, safe Aggression decay, Relay (-0.04), Capacity (-0.03)
  const eRec = new NMBEngine(20261209);
  eRec.phase = 'accumulation';
  eRec.exhaustion = 0.20;
  eRec.collapsePrompt = { rivalId: eRec.rivals[0].id };
  eRec.resolveCollapseChoice('assimilate');
  assert.ok(Math.abs(eRec.exhaustion - 0.32) < 1e-6, `Assimilate +0.12 expected 0.32, got ${eRec.exhaustion}`);
  eRec.collapsePrompt = { rivalId: eRec.rivals[1].id };
  eRec.resolveCollapseChoice('dismantle');
  assert.ok(Math.abs(eRec.exhaustion - 0.38) < 1e-6, `Dismantle +0.06 expected 0.38, got ${eRec.exhaustion}`);

  // Capacity card -0.03
  eRec._applyCardEffect({ capacityFlat: 20 }, 1.0);
  assert.ok(Math.abs(eRec.exhaustion - 0.35) < 1e-6, `Capacity card -0.03 expected 0.35, got ${eRec.exhaustion}`);
  // Relay card -0.04
  eRec._applyCardEffect({ addBivouac: 1 }, 1.0);
  assert.ok(Math.abs(eRec.exhaustion - 0.31) < 1e-6, `New Relay -0.04 expected 0.31, got ${eRec.exhaustion}`);

  // Non-Aggression window decay: max(0, 0.50 * X - 0.05) -> 0.50*0.31 - 0.05 = 0.105
  eRec.windowDirective = 'collection';
  eRec.m2.overshootIntegral = 0;
  eRec.m2.windowElapsed = 100;
  eRec._enterIntrospection();
  assert.ok(Math.abs(eRec.exhaustion - 0.105) < 1e-5, `Non-Aggression decay expected 0.105, got ${eRec.exhaustion}`);

  // Safe Aggression decay: 0.85 * X
  eRec.exhaustion = 0.40;
  eRec.windowDirective = 'aggression';
  eRec.m2.overshootIntegral = 0;
  eRec.m2.windowElapsed = 100;
  eRec._enterIntrospection();
  assert.ok(Math.abs(eRec.exhaustion - 0.34) < 1e-5, `Safe Aggression decay expected 0.34, got ${eRec.exhaustion}`);

  // 9d. E13 clamp at X = 1.0
  const eMax = new NMBEngine(20261209);
  const eZero = new NMBEngine(20261209);
  eMax.phase = 'accumulation';
  eZero.phase = 'accumulation';
  eMax.exhaustion = 1.0;
  eMax.m2.windowExhaustion = 1.0;
  eMax.step(0.1);
  eZero.step(0.1);
  assert.ok(eMax.energyIn >= eZero.energyIn * 0.649, `E13: Energy regen at X=1 must be >= 65% baseline (${eMax.energyIn} vs ${eZero.energyIn})`);
  assert.ok(eMax.getFidelityFor(5, CAT_SOLDIER, false) >= 0.03, 'E13: Fidelity floor >= 3% at X=1');
  assert.ok(Number.isFinite(eMax.energyIn) && Number.isFinite(eMax.energyOut) && Number.isFinite(eMax.m2.supplyFactor), 'E13: Zero NaN at X=1');
  console.log('PASS 9/12 Convex Exhaustion (zero W1 rival self-exhaustion, siege halt, recovery, E13 bounds)');
}

// 10. Fog-Gated Core Pulses & Dim-Memory lastSeen
{
  const eng = new NMBEngine(20261209);
  eng.phase = 'accumulation';
  eng.fxFloaters = [];
  eng._emitExhaustionPulse(0, 'overextended');
  assert.ok(eng.fxFloaters.some(f => f.text === '- Overextended' && f.liveOnly === false), 'Player Core emits - Overextended pulse');
  eng._emitExhaustionPulse(0, 'recovered');
  assert.ok(eng.fxFloaters.some(f => f.text === '+ Recovered' && f.liveOnly === false), 'Player Core emits + Recovered pulse');

  // Pick a fogged rival
  const rvFog = eng.rivals.find(r => r.alive && !eng.isLiveVisible(r.x, r.y));
  assert.ok(rvFog, 'Found fogged rival');
  rvFog.exhaustion = 0.25;
  rvFog.lastSeen = { hpPct: 100, probes: 10, relays: 0, caches: 0, personality: rvFog.personality, drives: null, chronicle: [], exhaustion: 0.10, lastExhaustPulse: null, windowNum: 1, t: 0 };
  eng.fxFloaters = [];
  eng._emitExhaustionPulse(rvFog.id, 'overextended');
  assert.equal(eng.fxFloaters.length, 0, 'Fogged rival does NOT push fxFloater');
  assert.equal(rvFog.lastSeen.exhaustion, 0.10, 'Dim-Memory lastSeen.exhaustion stays frozen under fog');

  // Reveal with Live Vision -> pushes liveOnly floater & updates lastSeen
  eng.revealFog(rvFog.x, rvFog.y, 0.06);
  eng._emitExhaustionPulse(rvFog.id, 'overextended');
  assert.ok(eng.fxFloaters.some(f => f.text === '- Overextended' && f.liveOnly === true), 'Live-Vision rival emits liveOnly - Overextended pulse');
  eng.step(0.1);
  assert.equal(rvFog.lastSeen.exhaustion, 0.25, 'Live-Vision step updates lastSeen.exhaustion');
  console.log('PASS 10/12 Fog-gated Core pulses & Dim-Memory lastSeen');
}

// 11. R32 Rival Threat Counter-Adaptation
{
  const eng = new NMBEngine(20261209);
  eng.phase = 'accumulation';
  const core = eng.bivouacs[0];
  // Place an outer player cache
  const outerX = Math.max(-0.85, Math.min(0.85, core.x + 0.18));
  const outerY = core.y;
  eng.caches.push({ x: outerX, y: outerY, stored: 20, cap: 120, faction: 0 });
  // Place 3 opportunists (eciton/polyergus) + 2 non-opportunists (melipona/myrmidon) within 0.55 of Player Core
  const ecSp = GAME.species.find(s => s.id === 'eciton');
  const poSp = GAME.species.find(s => s.id === 'polyergus');
  const meSp = GAME.species.find(s => s.id === 'melipona');
  for (let k = 0; k < 5; k++) {
    const rv = eng.rivals[k];
    rv.x = Math.max(-0.85, Math.min(0.85, core.x + (k - 2) * 0.08));
    rv.y = Math.max(-0.70, Math.min(0.70, core.y + 0.15));
    rv.personality = 'curious';
    rv.raidTarget = null;
    if (k < 3) rv.species = k % 2 === 0 ? ecSp : poSp;
    else rv.species = meSp;
  }
  eng.exhaustion = 0.50;
  eng.m2.counterAdaptTimer = 0;
  eng._tickCounterAdaptation(0.1);

  const raidersAt50 = eng.rivals.slice(0, 5).filter(r => r.raidTarget && r.raidTarget.counterRaid && r.raidTarget.rivalId === 0);
  assert.ok(raidersAt50.length >= 1 && raidersAt50.length <= 2, `Expected 1..2 opportunist raiders, got ${raidersAt50.length}`);
  for (const r of raidersAt50) {
    assert.ok(r.raidTarget.x !== core.x || r.raidTarget.y !== core.y, 'Opportunist raiders must hit outer cache/relay, NOT Core, when X <= 0.80');
  }
  assert.equal(eng.rivals[3].personality, 'paranoid', 'Threatened non-opportunist neighbor shifts to Guarded (paranoid)');
  assert.equal(eng.rivals[4].personality, 'paranoid', 'Threatened non-opportunist neighbor shifts to Guarded (paranoid)');

  // Now push Player exhaustion > 0.80 -> raiders may target Core
  eng.exhaustion = 0.85;
  eng.m2.counterAdaptTimer = 0;
  eng._tickCounterAdaptation(0.1);
  const raidersAt85 = eng.rivals.slice(0, 5).filter(r => r.raidTarget && r.raidTarget.counterRaid && r.raidTarget.rivalId === 0);
  assert.ok(raidersAt85.length >= 1 && raidersAt85.length <= 2);
  assert.ok(raidersAt85.every(r => r.raidTarget.x === core.x && r.raidTarget.y === core.y), 'When X > 0.80, opportunist raiders target Core');
  console.log('PASS 11/12 R32 counter-adaptation (Guarded shift + <=2 opportunist raiders + >0.80 Core raid)');
}

// 12. Save v:2 Round-Trip & Strict Clamping
{
  const eng = new NMBEngine(20261209);
  eng.exhaustion = 0.42;
  eng.aggressionStreak = 3;
  eng.m2.supplyFactor = 0.77;
  eng.m2.transmutedThisWindow = 4;
  eng.m2.coreHpLossThisWindow = 18.5;
  eng.m2.nearOrbitNeveniteThisWindow = 0.75;
  eng.m2.huskReclaimCount = 3;
  eng.m2.windowExhaustion = 0.31;
  eng.m2.playerPeakProbes = 42;
  eng.rivals[0].res.uncommon = 12.5;
  eng.rivals[0].exhaustion = 0.27;
  eng.rivals[0].level = 4;
  eng.rivals[0].lastSeen = { hpPct: 90, probes: 22, relays: 1, caches: 2, personality: 'paranoid', drives: null, chronicle: [], exhaustion: 0.27, lastExhaustPulse: '- Overextended', windowNum: 2, t: 120 };

  const raw = eng.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded, 'v2 save loaded cleanly');
  assert.equal(loaded.exhaustion, 0.42);
  assert.equal(loaded.aggressionStreak, 3);
  assert.equal(loaded.m2.supplyFactor, 0.77);
  assert.equal(loaded.m2.transmutedThisWindow, 4);
  assert.equal(loaded.m2.coreHpLossThisWindow, 18.5);
  assert.equal(loaded.m2.nearOrbitNeveniteThisWindow, 0.75);
  assert.equal(loaded.m2.huskReclaimCount, 3);
  assert.equal(loaded.m2.windowExhaustion, 0.31);
  assert.equal(loaded.m2.playerPeakProbes, 42);
  assert.equal(loaded.rivals[0].res.uncommon, 12.5);
  assert.equal(loaded.rivals[0].exhaustion, 0.27);
  assert.equal(loaded.rivals[0].level, 4);
  assert.equal(loaded.rivals[0].lastSeen.exhaustion, 0.27);
  assert.equal(loaded.rivals[0].lastSeen.lastExhaustPulse, '- Overextended');

  // Strict clamping on tampered payload
  const tampered = JSON.parse(raw);
  tampered.exhaustion = 999;
  tampered.m2.supplyFactor = -5;
  tampered.m2.transmutedThisWindow = 99;
  tampered.m2.huskReclaimCount = 99;
  tampered.m2.windowExhaustion = -2;
  tampered.rivals[0].exhaustion = 42;
  tampered.rivals[0].transmutedThisWindow = 99;
  const clamped = NMBEngine.safeLoad(JSON.stringify(tampered));
  assert.ok(clamped);
  assert.equal(clamped.exhaustion, 1);
  assert.equal(clamped.m2.supplyFactor, 0);
  assert.equal(clamped.m2.transmutedThisWindow, 6);
  assert.equal(clamped.m2.huskReclaimCount, 5);
  assert.equal(clamped.m2.windowExhaustion, 0);
  assert.equal(clamped.rivals[0].exhaustion, 1);
  assert.equal(clamped.rivals[0].transmutedThisWindow, 6);
  console.log('PASS 12/13 Save v:2 round-trip & strict clamping');
}

// 13. 10-Seed W1 Rival Self-Exhaustion Sweep (R31, incl. Seed 2002) & R32 Friendly Vassal Filter
{
  const sweepSeeds = [1001, 2002, 3003, 4004, 5005, 6006, 7007, 8008, 9009, 10101];
  for (const seed of sweepSeeds) {
    const eng = new NMBEngine(seed);
    eng.skipIntro();
    eng.chooseDirective('collection');
    eng.phase = 'accumulation';
    eng.directiveLocked = true;
    eng.interactiveCollapse = false;
    for (let s = 0; s < 1500 && eng.phase === 'accumulation'; s++) {
      if (eng.miraclePrompt) eng.resolveMiracleChoice('autonomy');
      if (eng.collapsePrompt) eng.resolveCollapseChoice('assimilate');
      eng.step(0.1);
    }
    assert.ok(eng.phase === 'introspection' || eng.phase === 'orientation', `Seed ${seed}: reached W1 window end (got ${eng.phase})`);
    const maxRvExh = Math.max(0, ...eng.rivals.filter(r => r.alive).map(r => r.exhaustion || 0));
    assert.equal(maxRvExh, 0, `Seed ${seed}: expected 0 W1 rival self-exhaustion, got ${maxRvExh}`);
  }

  // R32 must exclude friendly vassal/merged rivals from player counter-adaptation
  const eVas = new NMBEngine(4242);
  eVas.phase = 'accumulation';
  eVas.exhaustion = 0.85;
  const c0 = eVas.bivouacs[0];
  const vasRv = eVas.rivals[0];
  vasRv.alive = true;
  vasRv.disposition = 'vassal';
  vasRv.personality = 'curious';
  vasRv.species = { ...vasRv.species, id: 'eciton' };
  vasRv.x = c0.x + 0.05;
  vasRv.y = c0.y;
  vasRv.raidTarget = null;
  eVas._tickCounterAdaptation(0.5);
  assert.equal(vasRv.raidTarget, null, 'Friendly vassal must not be assigned a counter-raid against player');
  assert.equal(vasRv.personality, 'curious', 'Friendly vassal must not shift to paranoid from player exhaustion');
  console.log('PASS 13/13 10-seed W1 zero rival self-exhaustion sweep & R32 vassal filter');
}

console.log('ALL_M2_EXHAUSTION_A18_TESTS_PASS');
