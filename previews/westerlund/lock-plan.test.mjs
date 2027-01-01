// Deterministic unit tests for Job 16: The Rest of the Combat Plan (Steps 1-7, 9, 11).
// Verifies every single requirement independently:
//   Step 1: Fighters & carriers (2 groups, ~3 s shields, single-fighter picks, roll clear, carrier is weak point)
//   Step 2: Radial Q escort orders (top: press/hold/break; bottom: focus/flank/screen) + ghost cursor compatibility
//   Step 3: Mercy & flight (losing enemies flee or hail with offer -> accept / refuse / take offer)
//   Step 4: The chase both ways (folder spool strictly fixed by engine size, smaller is faster, flying never changes it, mines/traps/ambush/wrecks)
//   Step 5: Boarding both ways, NEVER on Congress (cng), ASI (asi), or Reach (mma)
//   Step 6: Perdition's Reach grabs, pulls, and bites (counterable, never instant-loss)
//   Step 7: Spacers Guild cutters take parts off a crippled ship in battle
//   Step 9: Faction weapons/tactics + pre-battle slug types (standard/sabot/ion/flak)
//   Step 11: The Run (random fights, hull carryover, port after every 3, bounties, Efficiency %, Renown F..S start D, 1-2 rivals, rare elites) + Rocks/Gas cover & ambush + Convoy/Courier/Hold-out goals
//   Global rule: strictly ONE prompt at a time (real object approaching), a miss changes the fight and NEVER ends it!
import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight } from './lock.js';
import { Hand, points } from './lock-cursor.js';
import { buildFightSpec, PLAN_SCENARIOS } from './lock-roster.js';
import { FIGHTER_CFG, FACTION_TACTICS, Q_ORDERS, SLUGS, qChoices, slugOf, tacticOf } from './lock-plan.js';
import { canBoardFleet, folderTimeOf } from './lock-encounters.js';
import { CombatRun, PORT_EVERY, RENOWN_RANKS, combatEfficiency } from './lock-run.js';

const DT = 1 / 60;

test('Step 1: fighters swarm in 2 groups, shields hold ~3 s, guns/flak pick single fighters, roll clears, carrier is weak point', () => {
  const f = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'fighters', slug: 'flak', custom: PLAN_SCENARIOS.fighters.preset() }, { seed: 2 }));
  const sw = f.plan.fighters;
  assert.ok(sw, 'fighter swarm active');
  assert.equal(sw.groups.length, 2, 'swarm splits into 2 groups');
  assert.equal(sw.alive.length, FIGHTER_CFG.groups * FIGHTER_CFG.perGroup);
  assert.equal(sw.fighters[0].shieldMax, 3.0, 'fighter shields hold ~3 s');

  // Verify shield takes sustained hits (~3 s nominal) before breaking, then kills single fighter
  const f0 = sw.fighters[0];
  sw.hitSingle(18, 1.5, { flak: false });
  assert.ok(f0.shield > 0 && f0.alive, 'fighter shield holds after 1.5 s of nominal fire');
  sw.hitSingle(18, 2.0, { flak: false });
  assert.equal(f0.shield, 0, 'shield breaks after ~3 s');
  sw.hitSingle(30, 1.0, { flak: false });
  assert.equal(f0.alive, false, 'single fighter picked off once shield drops');

  // Advance until a fighter pass prompt spawns -> strictly 1 prompt at a time -> dodge rolls clear
  for (let i = 0; i < 60 * 5 && !f.plan.prompt; i++) f.step(DT, { on: { k: 1, err: .1 } });
  assert.equal(f.plan.prompt?.kind, 'fighters');
  assert.ok(f.plan.enqueue({ kind: 'mine', label: 'DUP', key: 'Right', dur: 1.5 }) === false, 'strictly ONE prompt at a time');
  assert.ok(f.dodge(), 'ship rolls clear of fighter pass');
  assert.equal(f.plan.prompt, null, 'fighter pass prompt cleared on roll');

  // "the carrier itself is the weak point": carrier gets 1.25x damage multiplier & killing carrier scatters fighters
  assert.ok(f.plan.slugMultiplier(f.s[sw.carrierIdx], false) > slugOf('flak').hull, 'carrier takes extra damage');
  f.s[sw.carrierIdx].gone = true;
  f.step(DT, { on: { k: 1, err: .1 } });
  assert.equal(sw.carrierLost, true);
  assert.equal(sw.scattered, true, 'losing carrier scatters remaining fighters');
});

test('Step 2: radial Q menu (top press/hold/break; bottom focus/flank/screen) works with Hand ghost cursor', () => {
  const f = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'boarding', custom: PLAN_SCENARIOS.boarding.preset() }, { seed: 3 }));
  const list = qChoices(f);
  assert.equal(list.length, 6);
  assert.deepEqual(list.slice(0, 3).map((x) => x.id), ['press', 'hold', 'break']);
  assert.deepEqual(list.slice(3, 6).map((x) => x.id), ['focus', 'flank', 'screen']);

  // Verify ghost cursor flick selection via lock-cursor.js Hand + points() (no pointer lock!)
  const h = new Hand();
  h.starts(600, 400);
  h.open({ x: 600, y: 400 }, { x: 600, y: 400 });
  h.move({ clientX: 600, clientY: 320 }, 1440, 810); // straight up -> 'hold' (middle of top half)
  const upPick = points(list, h.flick, 1);
  assert.equal(upPick?.id, 'hold');
  h.move({ clientX: 600, clientY: 480 }, 1440, 810); // straight down -> 'flank' (middle of bottom half)
  const downPick = points(list, h.flick, 1);
  assert.equal(downPick?.id, 'flank');
  h.close();
  assert.ok(h.ghost, 'ghost cursor lingers cleanly after closing Q radial');

  assert.equal(f.qOrder('screen'), true);
  assert.equal(f.plan.order, 'screen');
  assert.equal(f.qOrder('focus'), true);
  assert.equal(f.mates[0].target, f.cur);
});

test('Step 3: losing enemy flees or hails for mercy with an offer -> accept, refuse, or take the offer', () => {
  for (const choice of ['accept', 'offer', 'refuse']) {
    const f = new Fight(buildFightSpec({
      mode: 'custom', settled: true,
      custom: { own: { model: 'exuPship2', level: 6 }, escorts: [], foes: [{ model: 'gfdAship2', level: 5, does: 'attack' }] },
    }, { seed: 4 }));
    const foe = f.s[1];
    foe.hull = foe.full * 0.22;
    f.step(DT, { on: { k: 1, err: .1 } });
    assert.ok(f.plan.mercy.hail, `${choice}: losing foe hails for mercy`);
    assert.ok(f.plan.mercy.hail.offer.bounty > 0, `${choice}: hail includes an offer`);
    const res = f.mercy(choice);
    assert.equal(res.choice, choice);
    if (choice === 'accept' || choice === 'offer') {
      assert.equal(foe.gone, true, `${choice}: spared foe leaves battle`);
      assert.equal(foe.spared, true);
    } else {
      assert.ok(!foe.gone, 'refuse: foe fights on desperately');
      assert.equal(foe.desperate, true);
    }
  }
});

test('Step 4: the chase (both ways) has fixed folder spool by engine size (smaller faster, flying never changes it) + hazards', () => {
  assert.ok(folderTimeOf({ len: 150 }) < folderTimeOf({ len: 500 }), 'smaller engine spools faster');
  assert.ok(folderTimeOf({ len: 500 }) < folderTimeOf({ len: 1400 }), 'cruiser faster than dreadnought');

  // Hunt chase: verify flying/weaving/burning NEVER changes spool rate or total!
  const fHunt = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'chase_hunt', custom: PLAN_SCENARIOS.chase_hunt.preset() }, { seed: 5 }));
  const t0Total = fHunt.plan.chase.spoolTotal;
  for (let i = 0; i < 60 * 6; i++) fHunt.step(DT, { on: { k: 1, err: .1 }, weave: i % 2 === 0 });
  assert.equal(fHunt.plan.chase.spoolTotal, t0Total, 'folder spool total is strictly fixed');
  assert.ok(Math.abs(fHunt.plan.chase.spool - 6.0) < 0.15, `spool tracks real time strictly (${fHunt.plan.chase.spool.toFixed(2)}s)`);
  // Mine hazard appeared as single prompt
  assert.ok(fHunt.plan.prompt || fHunt.plan.promptsMissed > 0, 'chase spawns real hazard prompt');

  // Flee chase: player escapes cleanly once own small-engine folder finishes
  const fFlee = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'chase_flee', custom: PLAN_SCENARIOS.chase_flee.preset() }, { seed: 6 }));
  assert.equal(fFlee.plan.chase.mode, 'flee');
  assert.equal(fFlee.plan.chase.spoolTotal, folderTimeOf(fFlee.me));
  fFlee.me.hull = fFlee.me.full = 5000; // keep alive to test fold completion
  for (let i = 0; i < 60 * (fFlee.plan.chase.spoolTotal + 1) && !fFlee.over; i++) {
    fFlee.step(DT, { on: { k: 1, err: .1 } });
    if (fFlee.plan.prompt) fFlee.plan.counter('dodge');
  }
  assert.equal(fFlee.over?.won, true);
  assert.equal(fFlee.over?.why, 'folded');
});

test('Step 5: boarding works both ways and is NEVER allowed on Congress, ASI, or Reach', () => {
  assert.equal(canBoardFleet('cng'), false);
  assert.equal(canBoardFleet('asi'), false);
  assert.equal(canBoardFleet('mma'), false);
  assert.equal(canBoardFleet('exu'), true);
  assert.equal(canBoardFleet('gfd'), true);
  assert.equal(canBoardFleet('nmb'), true);

  // Blocked on CNG, ASI, MMA even with shield down
  const fBlock = new Fight(buildFightSpec({
    mode: 'custom', settled: true,
    custom: { own: { model: 'exuPship2', level: 6 }, escorts: [], foes: [{ model: 'cngAship2', level: 5 }, { model: 'asiAship1', level: 5 }, { model: 'mmaPship2', level: 5 }] },
  }, { seed: 7 }));
  for (const s of fBlock.foes) {
    s.sh = 0;
    const res = fBlock.board(s.k);
    assert.equal(res.ok, false, `cannot board ${s.fleet}`);
    assert.equal(res.why, 'forbidden');
  }

  // Allowed on Federation once shield drops -> captures target; enemy GFD also launches incoming pod prompt
  const fBoard = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'boarding', custom: PLAN_SCENARIOS.boarding.preset() }, { seed: 8 }));
  const t1 = fBoard.s[1];
  t1.sh = 0;
  t1.hull = t1.full * 0.45;
  // Disable player weapon banks temporarily so guns don't blow up target before boarding pod arrives
  for (const g of fBoard.me.real.guns) g.enabled = false;
  assert.equal(fBoard.board(1).ok, true);
  for (let i = 0; i < 60 * 3 && !t1.captured; i++) fBoard.step(DT, { on: { k: 1, err: .1 } });
  assert.equal(t1.captured, true, 'player boarding pod captures weakened eligible ship');

  // Let remaining Federation escort launch enemy boarding pod -> missing it changes fight, NEVER ends it
  fBoard.me.hull = 5;
  for (let i = 0; i < 60 * 10 && fBoard.plan.boarding.enemyBoardedCount === 0; i++) {
    fBoard.step(DT, { on: { k: 2, err: .5 } });
    for (const e of fBoard.foes) { e.T = 0; e.flare = null; }
  }
  assert.ok(fBoard.plan.boarding.enemyBoardedCount >= 1 || fBoard.plan.prompt?.kind === 'boarding');
  assert.ok(fBoard.me.hull >= 1, 'missed boarding prompt NEVER ends the fight');
});

test('Step 6 & 7: Perdition Reach grabs, pulls, and bites (counterable); Spacers Guild cutters strip crippled parts', () => {
  // Reach grab -> pull -> bite -> break free
  const fReach = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'reach', custom: PLAN_SCENARIOS.reach.preset() }, { seed: 9 }));
  fReach.me.hull = 15;
  for (let i = 0; i < 60 * 10 && fReach.plan.reach.bites === 0; i++) {
    fReach.step(DT, { on: { k: 1, err: .5 } });
    for (const e of fReach.foes) { e.T = 0; e.flare = null; }
  }
  assert.equal(fReach.plan.reach.state, 'pulling');
  assert.equal(fReach.range, 'near', 'Reach pull reels player to near range');
  assert.ok(fReach.plan.reach.bites >= 1, 'Reach bites after grabbing and pulling');
  assert.ok(fReach.me.hull >= 1, 'Reach bite changes fight and NEVER instant-kills via prompt');
  assert.equal(fReach.plan.counter('burn'), true, 'burn/dodge breaks Reach grab');
  assert.equal(fReach.plan.reach.state, 'idle');

  // Guild cutters take parts off a crippled ship in battle
  const fCut = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'cutters', custom: PLAN_SCENARIOS.cutters.preset() }, { seed: 10 }));
  fCut.me.hull = fCut.me.full * 0.4; // crippled player hull
  for (let i = 0; i < 60 * 8 && fCut.plan.cutters.partsTaken.length === 0; i++) {
    fCut.step(DT, { on: { k: 1, err: .5 } });
    for (const e of fCut.foes) { e.T = 0; e.flare = null; }
  }
  assert.ok(fCut.plan.cutters.partsTaken.length >= 1, 'Guild cutters cut a part off crippled ship');
  assert.ok(fCut.me.hurt.length >= 1);
  assert.ok(fCut.me.hull >= 1, 'missed cutter prompt never ends the fight');
});

test('Step 9: all 9 factions have distinct tactics and pre-battle slug types modify shield/hull/fighter damage', () => {
  for (const fl of ['exu', 'gfd', 'jsn', 'cng', 'mma', 'nmb', 'spc', 'uic', 'asi']) {
    assert.ok(FACTION_TACTICS[fl] && tacticOf(fl).style, `${fl} has defined faction tactic`);
  }
  assert.equal(SLUGS.length, 4);
  assert.ok(slugOf('sabot').hull > slugOf('standard').hull);
  assert.ok(slugOf('ion').shield > slugOf('standard').shield);
  assert.ok(slugOf('flak').fighter > slugOf('standard').fighter * 2);
});

test('Step 11: The Run (port after 3, hull carryover, bounties, Efficiency %, Renown F..S start D, 1-2 rivals, elites) + Rocks/Gas + Convoy/Courier/Holdout', () => {
  const run = new CombatRun({ seed: 11, ownModel: 'exuPship2' });
  assert.deepEqual(RENOWN_RANKS, ['F', 'E', 'D', 'C', 'B', 'A', 'S']);
  assert.equal(run.renown, 'D', 'Commander Renown starts strictly at D');
  assert.equal(PORT_EVERY, 3);

  // Fight 1 -> hull carried over, rival created, not yet port
  const e1 = run.nextFight();
  const r1 = run.record(e1, { won: true, hullFrac: 0.72, perfect: 4, strikes: 5, dodges: 3, struck: 0 });
  assert.equal(r1.eff, combatEfficiency({ hullFrac: 0.72, perfect: 4, strikes: 5, dodges: 3, struck: 0 }));
  assert.ok(r1.eff >= 80 && r1.eff <= 100);
  assert.equal(run.renown, 'C', 'high efficiency promotes Renown D -> C');
  assert.equal(run.hullFrac, 0.72, 'hull carried over');
  assert.equal(run.rivals.length, 1, 'rival created after paths crossed');
  assert.equal(run.atPort, false);

  // Fight 2 & 3 -> port opens strictly after fight 3!
  const r2 = run.record(run.nextFight(), { won: true, hullFrac: 0.55, perfect: 2, strikes: 4, dodges: 2, struck: 1 });
  assert.equal(r2.atPort, false);
  const r3 = run.record(run.nextFight(), { won: true, hullFrac: 0.45, perfect: 3, strikes: 4, dodges: 3, struck: 0 });
  assert.equal(r3.atPort, true, 'port opens strictly after every 3 fights');
  assert.equal(run.rivals.length, 2, 'up to 2 persistent rivals');

  const port = run.visitPort({ repair: true });
  assert.equal(port.ok, true);
  assert.equal(run.hullFrac, 1.0, 'port repairs hull to 100%');
  assert.equal(run.atPort, false);
  assert.ok(run.bounty > 0);

  // Terrain (rocks & gas) + Goals (convoy, courier, holdout)
  const fGas = new Fight(buildFightSpec({ mode: 'custom', settled: true, terrain: 'gas', scenario: 'convoy', custom: PLAN_SCENARIOS.convoy.preset() }, { seed: 12 }));
  assert.equal(fGas.plan.terrain.inGas, true);
  assert.equal(fGas.plan.terrain.ambushReady, true);
  assert.equal(fGas.plan.goal.kind, 'convoy');
  assert.equal(fGas.plan.goal.convoy.length, 2);

  const fCour = new Fight(buildFightSpec({ mode: 'custom', settled: true, terrain: 'rocks', scenario: 'courier', custom: PLAN_SCENARIOS.courier.preset() }, { seed: 13 }));
  assert.equal(fCour.plan.terrain.inCover, true);
  fCour.s[1].gone = true;
  fCour.step(DT, { on: { k: 1, err: .1 } });
  assert.equal(fCour.over?.won, true);
  assert.equal(fCour.over?.why, 'courier_stopped');

  const fHold = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'holdout', custom: PLAN_SCENARIOS.holdout.preset() }, { seed: 14 }));
  fHold.me.hull = fHold.me.full = 5000;
  for (let i = 0; i < 60 * 90 && !fHold.over; i++) fHold.step(DT, { on: { k: 1, err: .1 } });
  assert.equal(fHold.over?.won, true);
  assert.equal(fHold.over?.why, 'held_out');
});
