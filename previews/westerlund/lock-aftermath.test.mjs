// Deterministic unit tests for Job 17: After the Fight (lock-aftermath.js + lock-run.js persistence).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFTERMATH_CFG,
  AftermathState,
  applyBattleCasualties,
  buildWrecksFromFight,
  createDefaultCrew,
  discoveryChance,
  repairCost,
  resolveEject,
} from './lock-aftermath.js';
import { CombatRun } from './lock-run.js';
import { BY_MODEL } from './lock-roster.js';

test('wrecks persist after battle with real broken pieces and cuttable modules', () => {
  const fakeFight = {
    s: [
      { k: 0, name: 'Arsia Mons', model: 'exuPship2', fleet: 'exu', len: 480, gone: false },
      { k: 1, name: 'Praetorian', model: 'gfdAship2', fleet: 'gfd', len: 520, kind: 'cruiser', gone: true, adrift: false },
      { k: 2, name: 'Litany', model: 'mmaPship2', fleet: 'mma', len: 430, kind: 'cruiser', gone: true, adrift: true },
      { k: 3, name: 'Amendment', model: 'cngAship1', fleet: 'cng', len: 210, kind: 'escort', gone: true, escaped: true },
    ],
  };
  const wrecks = buildWrecksFromFight(fakeFight, { seed: 42 });
  assert.equal(wrecks.length, 2, 'escaped ships do not leave wrecks; destroyed & disabled ships do');
  assert.equal(wrecks[0].pieces, 2, 'destroyed ship splits into 2 drifting tangible hull halves');
  assert.equal(wrecks[1].pieces, 1, 'disabled ship stays whole as a drifting hulk');
  assert.ok(wrecks[0].modules.length >= 2, 'wrecks expose cuttable modules');
  assert.ok(wrecks[0].plateKg > 0 && wrecks[0].partsKg > 0, 'wrecks carry strippable plate & parts');
  assert.ok(wrecks.every((w) => Array.isArray(w.survivors)), 'every wreck carries a survivors array');
  assert.ok(wrecks.some((w) => w.survivors.length > 0), 'at least one wreck holds living survivors');

  // IDs are unique across separate fights in a run
  const wrecks2 = buildWrecksFromFight(fakeFight, { seed: 42, runTag: 'f2-42' });
  assert.notEqual(wrecks[0].modules[0].id, wrecks2[0].modules[0].id, 'module IDs do not collide across fights');
  assert.notEqual(wrecks[0].survivors[0]?.id, wrecks2[0].survivors[0]?.id, 'survivor IDs do not collide across fights');
});

test('flying to each wreck, EVA cutting, carrying aboard, and inventory growth', () => {
  const af = new AftermathState({ seed: 7, hullFrac: 0.45, bounty: 500 });
  assert.ok(af.wrecks.length >= 3);
  const w0 = af.wrecks[0];
  const w1 = af.wrecks[1];

  // Start EVA on wreck 0 module 0
  const mod = w0.modules[0];
  const s0 = af.evaStart(w0.id, mod.id);
  assert.equal(s0.ok, true);
  assert.equal(af.eva.phase, 'cutting');
  assert.equal(af.crewOutside, true);

  // Flying to another wreck while crew are outside is blocked until recall/finish
  const blockedFly = af.flyTo(w1.id);
  assert.equal(blockedFly.ok, false);
  assert.equal(blockedFly.why, 'crew_outside');

  // Advance until cutting completes -> switches to carrying aboard
  let sawCarry = false;
  let sawDone = false;
  for (let i = 0; i < 60 && !sawDone; i++) {
    const evs = af.advance(0.5);
    if (evs.some((e) => e.kind === 'eva_carry')) sawCarry = true;
    if (evs.some((e) => e.kind === 'eva_done')) sawDone = true;
  }
  assert.equal(sawCarry, true, 'EVA transitions from cutting to carrying aboard');
  assert.equal(sawDone, true, 'EVA completes and deposits salvaged module/parts');
  assert.equal(mod.taken, true, 'module marked taken on wreck');
  assert.equal(af.inv.modules.length, 1, 'module added to inventory');
  assert.ok(af.inv.plate >= mod.plate && af.inv.parts >= mod.parts, 'plate & parts deposited into inventory');

  // Now crew are aboard — can fly to wreck 1
  const flyOk = af.flyTo(w1.id);
  assert.equal(flyOk.ok, true);
  assert.equal(af.selectedId, w1.id);
});

test('time-lapse repair strictly requires real parts (from wrecks OR faction/nearby ship call)', () => {
  const af = new AftermathState({ seed: 11, hullFrac: 0.4, bounty: 500, inv: { plate: 0, parts: 0, modules: [] } });
  const need = repairCost(af.hullFrac, af.ownLen);
  assert.ok(need.plate > 0 && need.parts > 0);

  // Cannot repair without parts
  const chkFail = af.canRepair();
  assert.equal(chkFail.ok, false);
  assert.equal(chkFail.why, 'no_parts');
  const startFail = af.startRepair();
  assert.equal(startFail.ok, false);
  assert.equal(startFail.why, 'no_parts');

  // Calling faction costs credits, adds noise (discovery risk), and delivers real parts after delay
  const riskBefore = af.risk;
  const bountyBefore = af.bounty;
  const callRes = af.callHelp('faction');
  assert.equal(callRes.ok, true);
  assert.equal(af.bounty, bountyBefore - AFTERMATH_CFG.help.faction.cost);
  assert.ok(af.risk > riskBefore, 'calling faction raises discovery risk');

  let arrived = false;
  for (let i = 0; i < 80 && !arrived; i++) {
    const evs = af.advance(0.5);
    if (af.visitor) {
      assert.equal(af.startRepair().why, 'visitor');
      af.dismissVisitor();
    }
    if (evs.some((e) => e.kind === 'help_arrived')) arrived = true;
  }
  assert.equal(arrived, true);
  assert.ok(af.inv.plate >= need.plate && af.inv.parts >= need.parts);

  // Now repair succeeds and advances hull in time-lapse
  const hullStart = af.hullFrac;
  const repRes = af.startRepair();
  assert.equal(repRes.ok, true);
  assert.ok(af.repair != null);
  let done = false;
  for (let i = 0; i < 80 && !done; i++) {
    const evs = af.advance(0.5);
    if (af.visitor) af.dismissVisitor();
    if (evs.some((e) => e.kind === 'repair_done')) done = true;
  }
  assert.equal(done, true);
  assert.ok(af.hullFrac > hullStart + 0.25, 'time-lapse repair restored significant hull');
});

test('discovery risk escalates monotonically and active visitor blocks work until forced Engage or Move On', () => {
  const r0 = discoveryChance(0);
  const r15 = discoveryChance(15);
  const r45 = discoveryChance(45);
  const rEva = discoveryChance(45, { evaMin: 20 });
  const rRep = discoveryChance(45, { evaMin: 20, repairMin: 25, noise: 0.2 });
  assert.ok(r0 < r15 && r15 < r45 && r45 < rEva && rEva < rRep, 'risk strictly escalates');
  assert.ok(rRep <= AFTERMATH_CFG.riskCap, 'risk clamped cleanly');

  const af = new AftermathState({ seed: 19, hullFrac: 0.6, bounty: 600, inv: { plate: 500, parts: 500, modules: [] } });
  const v = af.spawnVisitor('patrol');
  assert.ok(v && v.foes.length > 0 && v.etaMin > 0 && v.forced === false);
  for (const foe of v.foes) {
    assert.ok(BY_MODEL[foe.model], `visitor ship model ${foe.model} exists in roster`);
  }
  assert.equal(af.evaStart(af.wrecks[0].id).why, 'visitor', 'new EVA blocked while visitor approaches');
  assert.equal(af.startRepair().why, 'visitor', 'new repair blocked while visitor approaches');
  assert.equal(af.callHelp('faction').why, 'visitor', 'help call blocked while visitor approaches');
  assert.equal(af.rescueSurvivors(af.wrecks[0].id).why, 'visitor', 'rescue blocked while visitor approaches');

  // Ignoring visitor counts down real seconds (leaves >= 20s even mid-EVA so time-lapse never rushes an ambush)
  af.eva = { wreckId: af.wrecks[0].id, moduleId: 'm-test', label: 'test', phase: 'cutting', elapsedMin: 0, totalMin: 10, carryMin: 4, progress: 0, workers: [], isStrip: false };
  af.advance(1.5);
  assert.ok(af.visitor.etaSec >= 20 && !af.visitor.forced, 'visitor ETA stays in real seconds even during EVA');
  let forced = false;
  for (let i = 0; i < 60 && !forced; i++) {
    const evs = af.advance(0.8);
    if (evs.some((e) => e.kind === 'visitor_forced')) forced = true;
  }
  assert.equal(forced, true, 'ignored visitor reaches ship and emits visitor_forced');

  // Shared threshold: hullFrac=0.992 must report full (no free 0-cost repair loop)
  const afFull = new AftermathState({ seed: 20, hullFrac: 0.992, bounty: 100 });
  assert.equal(afFull.canRepair().why, 'full');
  assert.equal(afFull.startRepair().why, 'full');
});

test('MOVE ON is always available and strictly records left-behind crew vs recall', () => {
  // Immediate move on with nobody outside
  const af1 = new AftermathState({ seed: 3, hullFrac: 0.7 });
  const out1 = af1.moveOn();
  assert.equal(out1.ok, true);
  assert.equal(af1.ended, true);
  assert.equal(out1.leftBehind.length, 0);

  // Move on with leaveCrew: false leaves nobody missing
  const afKeep = new AftermathState({ seed: 4, hullFrac: 0.7 });
  afKeep.evaStart(afKeep.wrecks[0].id, afKeep.wrecks[0].modules[0].id);
  const outKeep = afKeep.moveOn({ leaveCrew: false });
  assert.equal(outKeep.leftBehind.length, 0);
  assert.equal(outKeep.crew.filter((m) => m.status === 'missing').length, 0);

  // Move on with leaveCrew: true marks every baseline human EVA worker as missing
  const af2 = new AftermathState({ seed: 4, hullFrac: 0.7 });
  const w = af2.wrecks[0];
  af2.evaStart(w.id, w.modules[0].id);
  assert.equal(af2.crewOutside, true);
  const expectedMissing = af2.eva.workers
    .map((id) => af2.crew.find((m) => m.id === id))
    .filter((m) => m && m.status === 'fit' && m.kind === 'person')
    .map((m) => m.name);
  assert.ok(expectedMissing.length >= 1, 'test crew has human workers outside on EVA');
  const out2 = af2.moveOn({ leaveCrew: true });
  assert.equal(out2.ok, true);
  assert.equal(af2.ended, true);
  assert.deepEqual(out2.leftBehind, expectedMissing);
  for (const name of expectedMissing) {
    assert.equal(out2.crew.find((m) => m.name === name).status, 'missing');
  }
});

test('crew die or are wounded in battle, deaths persist in CombatRun, wounded recover at port/time, and rescued survivors join', () => {
  const baseCrew = createDefaultCrew('exu', 5, 6);
  const { crew: afterFight, events } = applyBattleCasualties(baseCrew, {
    hullFrac: 0.15,
    struck: 9,
    won: false,
    shipLost: true,
    seed: 12,
    fleet: 'exu',
  });
  assert.ok(events.length > 0, 'heavy damage / loss inflicts casualties');
  const deadCount = afterFight.filter((m) => m.status === 'dead').length;
  const hurtCount = afterFight.filter((m) => m.status === 'wounded').length;
  assert.ok(deadCount + hurtCount > 0);

  // Persist across CombatRun save/load
  const run = new CombatRun({ seed: 12, ownModel: 'exuPship2' });
  run.crew = afterFight;
  run.inv = { plate: 210, parts: 95, modules: [{ id: 'x1', name: 'Turret', kind: 'guns' }] };
  const loaded = CombatRun.fromJSON(run.toJSON());
  assert.equal(loaded.crew.filter((m) => m.status === 'dead').length, deadCount, 'dead crew persist across save/load');
  assert.equal(loaded.inv.plate, 210);
  assert.equal(loaded.inv.modules.length, 1);

  // Port medical bay heals wounded crew even when hull is full (dead remain dead!)
  loaded.atPort = true;
  loaded.hullFrac = 1.0;
  loaded.crew.push({ id: 'hurt-test', name: 'P. Test', role: 'Medic', kind: 'person', status: 'wounded', origin: 'exu', loyalty: { captain: 75, origin: 70, current: 72 }, woundedAt: 0 });
  const portRes = loaded.visitPort({ repair: false });
  assert.ok(portRes.healed >= 1);
  assert.equal(loaded.crew.filter((m) => m.status === 'wounded').length, 0);
  assert.equal(loaded.crew.filter((m) => m.status === 'dead').length, deadCount, 'dead never resurrect at port');

  // Passive recovery also heals wounded crew even when hull is 100% and everyone is wounded
  const allHurt = createDefaultCrew('exu', 9, 2).map((m) => ({ ...m, status: 'wounded', woundedAt: 0 }));
  const afHeal = new AftermathState({ seed: 7, hullFrac: 1.0, crew: allHurt });
  for (let i = 0; i < 120; i++) afHeal.advance(1.0);
  assert.equal(afHeal.fitCrew.length, 2, 'wounded crew recover passively over time');

  // Rescued survivors join the player's crew
  const af = new AftermathState({ seed: 7, crew: loaded.crew });
  const withSurv = af.wrecks.find((w) => w.survivors.some((s) => !s.rescued));
  assert.ok(withSurv, 'demo wrecks include survivors');
  const beforeLen = af.crew.length;
  const res = af.rescueSurvivors(withSurv.id);
  assert.equal(res.ok, true);
  assert.equal(af.crew.length, beforeLen + res.joined.length, 'rescued survivors joined crew roster');
  assert.ok(af.crew.some((m) => m.rescued === true));
});

test('ship loss eject resolves cleanly to rescued or captured based on allies and enemy faction', () => {
  const crew = createDefaultCrew('exu', 9, 6);
  // Friendly fleet with allies present strongly favors rescued
  let rescuedN = 0;
  for (let s = 1; s <= 20; s++) {
    const out = resolveEject({ ownFleet: 'exu', foeFleet: 'uic', alliesPresent: 2, foePresent: 0, bounty: 500, crew, seed: s });
    assert.ok(['rescued', 'captured'].includes(out.outcome));
    assert.ok(out.byName && out.summary);
    if (out.outcome === 'rescued') rescuedN++;
  }
  assert.ok(rescuedN >= 15, `allies + friendly fleet mostly rescues (got ${rescuedN}/20)`);

  // Lone player vs hostile Reach/Federation strongly favors captured
  let capturedN = 0;
  for (let s = 1; s <= 20; s++) {
    const out = resolveEject({ ownFleet: 'exu', foeFleet: 'gfd', alliesPresent: 0, foePresent: 3, bounty: 500, crew, seed: s });
    if (out.outcome === 'captured') capturedN++;
  }
  assert.ok(capturedN >= 15, `lone pilot vs hostile fleet mostly captured (got ${capturedN}/20)`);
});

test('every spawnVisitor fleet maps strictly to valid roster ship models', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const af = new AftermathState({ seed, ownFleet: 'exu' });
    for (const kind of ['patrol', 'scavengers', 'rival']) {
      const v = af.spawnVisitor(kind);
      for (const foe of v.foes) {
        assert.ok(BY_MODEL[foe.model], `invalid visitor model ${foe.model} for ${kind}/${v.fleet}`);
      }
      af.dismissVisitor();
    }
  }
});
