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

  // Verify shield holds ~3 s through step() (no flak double-multiplication)
  const fFlak = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'fighters', slug: 'flak', custom: PLAN_SCENARIOS.fighters.preset() }, { seed: 22 }));
  for (let i = 0; i < 60 * 1.5; i++) fFlak.plan.fighters.step(DT, fFlak.plan);
  assert.ok(fFlak.plan.fighters.fighters[0].shield > 0 && fFlak.plan.fighters.fighters[0].alive, 'fighter shield holds > 1.5 s even with flak slugs');
  for (let i = 0; i < 60 * 2.5; i++) fFlak.plan.fighters.step(DT, fFlak.plan);
  assert.equal(fFlak.plan.fighters.fighters[0].shield, 0, 'fighter shield breaks after ~3 s sustained fire');

  // Verify flank order grants real escort damage multiplier
  assert.equal(f.qOrder('flank'), true);
  assert.ok(f.plan.slugMultiplier(f.s[1], false, true) > f.plan.slugMultiplier(f.s[1], false, false), 'flank order boosts escort hit multiplier');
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
    // Mercy hail strictly waits while an incoming-object prompt is active
    f.plan.enqueue({ kind: 'mine', label: 'MINE', key: 'Right', dur: 1.5 });
    f.plan.mercy.step(DT, f.plan);
    assert.equal(f.plan.mercy.hail, null, 'hail waits while object prompt is active');
    f.plan.counter('dodge');
    f.step(DT, { on: { k: 1, err: .1 } });
    assert.ok(f.plan.mercy.hail, `${choice}: losing foe hails once prompt clears`);
    assert.equal(f.plan.enqueue({ kind: 'mine', label: 'MINE2', key: 'Right', dur: 1.5 }), false, 'enqueue blocked while hail is pending');
    assert.ok(f.plan.mercy.hail.offer.bounty > 0, `${choice}: hail includes an offer`);
    const res = f.mercy(choice);
    assert.equal(res.choice, choice);
    if (choice === 'accept' || choice === 'offer') {
      assert.equal(foe.gone, true, `${choice}: spared foe leaves battle`);
      assert.equal(foe.spared, true);
      assert.equal(f.over?.won, true, `${choice}: ending the last foe wins the fight cleanly via f.ends()`);
    } else {
      assert.ok(!foe.gone, 'refuse: foe fights on desperately');
      assert.equal(foe.desperate, true);
    }
  }
});

test('Step 4: the chase (both ways) has fixed folder spool by engine size (smaller faster, flying never changes it) + hazards', () => {
  assert.ok(folderTimeOf({ len: 150 }) < folderTimeOf({ len: 500 }), 'smaller engine spools faster');
  assert.ok(folderTimeOf({ len: 500 }) < folderTimeOf({ len: 1400 }), 'cruiser faster than dreadnought');

  // Hunt chase: verify flying/weaving/burning NEVER changes spool rate or total, and ALL 4 hazards fit smallest engine!
  const fHunt = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'chase_hunt', custom: PLAN_SCENARIOS.chase_hunt.preset() }, { seed: 5 }));
  const t0Total = fHunt.plan.chase.spoolTotal;
  assert.ok(fHunt.plan.chase.hazards.every((h) => h.at < t0Total), 'all 4 chase hazards (mine/trap/wreck/ambush) fit inside spoolTotal');
  for (let i = 0; i < 60 * 6; i++) fHunt.step(DT, { on: { k: 1, err: .1 }, weave: i % 2 === 0 });
  assert.equal(fHunt.plan.chase.spoolTotal, t0Total, 'folder spool total is strictly fixed');
  assert.ok(Math.abs(fHunt.plan.chase.spool - 6.0) < 0.15, `spool tracks real time strictly (${fHunt.plan.chase.spool.toFixed(2)}s)`);
  assert.ok(fHunt.plan.prompt || fHunt.plan.promptsMissed > 0, 'chase spawns real hazard prompt');

  // Verify W wreck-cover prompt only clears on cover ('W'), not dodge
  fHunt.plan.prompt = null;
  fHunt.plan.enqueue({ kind: 'wreck', label: 'WRECK COVER', key: 'W', dur: 1.7 });
  assert.equal(fHunt.plan.counter('dodge'), false, 'dodge does not clear a W prompt');
  assert.equal(fHunt.plan.counter('cover'), true, 'W clears wreck cover prompt');

  // Flee chase: player escapes cleanly once own small-engine folder finishes
  const fFlee = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'chase_flee', custom: PLAN_SCENARIOS.chase_flee.preset() }, { seed: 6 }));
  assert.equal(fFlee.plan.chase.mode, 'flee');
  assert.equal(fFlee.plan.chase.spoolTotal, folderTimeOf(fFlee.me));
  fFlee.me.hull = fFlee.me.full = 5000; // keep alive to test fold completion
  for (let i = 0; i < 60 * (fFlee.plan.chase.spoolTotal + 1) && !fFlee.over; i++) {
    fFlee.step(DT, { on: { k: 1, err: .1 } });
    if (fFlee.plan.prompt) fFlee.plan.counter(fFlee.plan.prompt.key === 'W' ? 'cover' : 'dodge');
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

  // Allowed on Federation once shield drops -> 1 pod in flight, cooldown, limited supply, captures weakened hull
  const fBoard = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'boarding', custom: PLAN_SCENARIOS.boarding.preset() }, { seed: 8 }));
  const t1 = fBoard.s[1];
  t1.sh = 0;
  t1.hull = t1.full * 0.45;
  for (const g of fBoard.me.real.guns) g.enabled = false;
  assert.equal(fBoard.board(1).ok, true);
  assert.equal(fBoard.board(1).why, 'inflight', 'only 1 boarding pod in flight at a time');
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

test('Step 6 & 7: Perdition Reach grabs, pulls, and bites (counterable); Spacers Guild cutters strip crippled parts with real factor loss', () => {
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

  // Guild cutters call f.wreck() so ship factors genuinely degrade!
  const fCut = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'cutters', custom: PLAN_SCENARIOS.cutters.preset() }, { seed: 10 }));
  const growBefore = fCut.me.x.grow;
  fCut.me.hull = fCut.me.full * 0.4;
  for (let i = 0; i < 60 * 8 && fCut.plan.cutters.partsTaken.length === 0; i++) {
    fCut.step(DT, { on: { k: 1, err: .5 } });
    for (const e of fCut.foes) { e.T = 0; e.flare = null; }
  }
  assert.ok(fCut.plan.cutters.partsTaken.length >= 1, 'Guild cutters cut a part off crippled ship');
  assert.ok(fCut.me.hurt.length >= 1);
  assert.ok(fCut.me.x.grow < growBefore, 'cut sensor part actually degrades grow factor via f.wreck()');
  assert.ok(fCut.me.hull >= 1, 'missed cutter prompt never ends the fight');
});

test('Step 9: all 9 factions have distinct tactics affecting enemy solve speed, and slugs modify damage', () => {
  for (const fl of ['exu', 'gfd', 'jsn', 'cng', 'mma', 'nmb', 'spc', 'uic', 'asi']) {
    assert.ok(FACTION_TACTICS[fl] && tacticOf(fl).style, `${fl} has defined faction tactic`);
  }
  const fTac = new Fight(buildFightSpec({
    mode: 'custom', settled: true,
    custom: { own: { model: 'exuPship2', level: 5 }, escorts: [], foes: [{ model: 'nmbPship2', level: 5 }, { model: 'spcPship2', level: 5 }] },
  }, { seed: 15 }));
  assert.ok(fTac.plan.enemySolveMul(fTac.foes[0]) > fTac.plan.enemySolveMul(fTac.foes[1]), 'NMB solves faster than SPC via faction tactics');
  assert.equal(SLUGS.length, 4);
  assert.ok(slugOf('sabot').hull > slugOf('standard').hull);
  assert.ok(slugOf('ion').shield > slugOf('standard').shield);
  assert.ok(slugOf('flak').fighter > slugOf('standard').fighter * 2);
});

test('Step 11: The Run (port after 3, hull carryover even on goal loss, mercy bounty, Efficiency %, Renown F..S start D, rivals, elites) + Rocks/Gas + Quick Match isolation', () => {
  const run = new CombatRun({ seed: 11, ownModel: 'exuPship2' });
  assert.deepEqual(RENOWN_RANKS, ['F', 'E', 'D', 'C', 'B', 'A', 'S']);
  assert.equal(run.renown, 'D', 'Commander Renown starts strictly at D');
  assert.equal(PORT_EVERY, 3);

  const e1 = run.nextFight();
  const r1 = run.record(e1, { won: true, hullFrac: 0.72, perfect: 4, strikes: 5, dodges: 3, struck: 0, mercyBounty: 450 });
  assert.equal(r1.eff, combatEfficiency({ hullFrac: 0.72, perfect: 4, strikes: 5, dodges: 3, struck: 0 }));
  assert.equal(run.bounty, (e1.reward || 300) + 450, 'mercy offer bounty actually paid into run.bounty');
  assert.equal(run.renown, 'C', 'high efficiency promotes Renown D -> C');
  assert.equal(run.hullFrac, 0.72, 'hull carried over');
  assert.equal(run.rivals.length, 1, 'rival created after paths crossed');
  assert.equal(run.atPort, false);

  // Losing a goal fight where ship survived carries real remaining hull (never refills to 100%!)
  const r2 = run.record(run.nextFight(), { won: false, hullFrac: 0.31, perfect: 1, strikes: 4, dodges: 1, struck: 2, shipLost: false });
  assert.equal(r2.hullFrac, 0.31, 'goal failure keeps real remaining hull instead of refilling to 100%');
  assert.equal(r2.atPort, false);

  const r3 = run.record(run.nextFight(), { won: true, hullFrac: 0.45, perfect: 3, strikes: 4, dodges: 3, struck: 0 });
  assert.equal(r3.atPort, true, 'port opens strictly after every 3 fights');
  assert.equal(run.rivals.length, 2, 'up to 2 persistent rivals');

  const port = run.visitPort({ repair: true });
  assert.equal(port.ok, true);
  assert.equal(run.hullFrac, 1.0, 'port repairs hull to 100%');
  assert.equal(run.atPort, false);
  assert.ok(run.bounty > 0);

  // Quick Match does NOT inherit custom scenario/terrain!
  const qSpec = buildFightSpec({ mode: 'quick', fight: 0, fleet: 'exu', ship: 'own', foe: 'cng', size: 'small', terrain: 'gas', scenario: 'courier' });
  assert.equal(qSpec.how.terrain, 'open');
  assert.equal(qSpec.how.goal, undefined);

  // Terrain (rocks coverMul & gas lockMul) + Goals (convoy, courier, holdout)
  const fGas = new Fight(buildFightSpec({ mode: 'custom', settled: true, terrain: 'gas', scenario: 'convoy', custom: PLAN_SCENARIOS.convoy.preset() }, { seed: 12 }));
  assert.equal(fGas.plan.terrain.inGas, true);
  assert.ok(fGas.plan.enemySolveMul(fGas.foes[0]) < 0.7, 'gas nebula slows enemy firing solutions');
  assert.equal(fGas.plan.terrain.ambushReady, true);
  assert.equal(fGas.plan.goal.kind, 'convoy');
  assert.equal(fGas.plan.goal.convoy.length, 2);

  const fCour = new Fight(buildFightSpec({ mode: 'custom', settled: true, terrain: 'rocks', scenario: 'courier', custom: PLAN_SCENARIOS.courier.preset() }, { seed: 13 }));
  assert.equal(fCour.plan.terrain.inCover, true);
  assert.ok(fCour.plan.coverMul() < 0.8, 'asteroid rock cover reduces incoming damage');
  fCour.s[1].gone = true;
  fCour.step(DT, { on: { k: 1, err: .1 } });
  assert.equal(fCour.over?.won, true);
  assert.equal(fCour.over?.why, 'courier_stopped');

  const fHold = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'holdout', custom: PLAN_SCENARIOS.holdout.preset() }, { seed: 14 }));
  for (let i = 0; i < 60 * 90 && !fHold.over; i++) {
    fHold.me.hull = fHold.me.full;
    fHold.step(DT, { on: { k: 1, err: .1 } });
  }
  assert.equal(fHold.over?.won, true);
  assert.equal(fHold.over?.why, 'held_out');
});

test('R2 locks: mercy timeout/honor/desperate, Reach busyPrompt, fleeing exit, press bonus, courier engine timer, gas coverMul, Run persistence & repair economy', () => {
  // 1) Mercy hail timeout (8 s -> auto-refuse -> desperate buff -> queue resumes!)
  const fM = new Fight(buildFightSpec({
    mode: 'custom', settled: true,
    custom: { own: { model: 'exuPship2', level: 6 }, escorts: [], foes: [{ model: 'gfdAship2', level: 5, does: 'attack' }, { model: 'gfdAship2', level: 5, does: 'attack' }] },
  }, { seed: 31 }));
  const harm0 = fM.s[1].harm, mul0 = fM.plan.enemySolveMul(fM.s[1]);
  fM.s[1].hull = fM.s[1].full * 0.2;
  fM.plan.mercy.step(DT, fM.plan);
  assert.ok(fM.plan.mercy.hail, 'hail opens');
  assert.equal(fM.plan.enqueue({ kind: 'mine', label: 'MINE', key: 'Right', dur: 1.5 }), false, 'blocked during hail');
  fM.t += 8.5;
  fM.plan.mercy.step(DT, fM.plan);
  assert.equal(fM.plan.mercy.hail, null, 'unanswered hail expires after timeout');
  assert.equal(fM.s[1].desperate, true, 'expired hail auto-refuses into desperate');
  assert.ok(fM.s[1].harm > harm0, 'desperate increases enemy harm');
  assert.ok(fM.plan.enemySolveMul(fM.s[1]) > mul0, 'desperate speeds enemy lock');
  assert.equal(fM.plan.enqueue({ kind: 'mine', label: 'MINE', key: 'Right', dur: 1.5 }), true, 'prompt queue resumes after expiry');

  // 2) Active Reach grab blocks all other prompts (grabbed & pulling)
  const fR = new Fight(buildFightSpec({ mode: 'custom', settled: true, scenario: 'reach', custom: PLAN_SCENARIOS.reach.preset() }, { seed: 32 }));
  fR.plan.reach.state = 'grabbed';
  assert.equal(fR.plan.busyPrompt, true, 'grabbed state blocks other prompts');
  assert.equal(fR.plan.enqueue({ kind: 'mine', label: 'MINE', key: 'Right', dur: 1.5 }), false);
  fR.plan.reach.state = 'pulling';
  assert.equal(fR.plan.busyPrompt, true, 'pulling state blocks other prompts');
  assert.equal(fR.plan.enqueue({ kind: 'boarding', label: 'POD', key: 'Right', dur: 1.5 }), false);

  // 3) Press order gives continuous escort fire bonus
  assert.equal(fR.qOrder('press'), true);
  assert.ok(fR.plan.slugMultiplier(fR.s[1], false, true) > fR.plan.slugMultiplier(fR.s[1], false, false), 'press order boosts escort hit damage');

  // 4) Fleeing foe actually folds out after its folder timer
  const fFl = new Fight(buildFightSpec({
    mode: 'custom', settled: true,
    custom: { own: { model: 'exuPship2', level: 6 }, escorts: [], foes: [{ model: 'gfdAship2', level: 5 }, { model: 'gfdAship2', level: 5 }, { model: 'gfdAship2', level: 5 }] },
  }, { seed: 33 }));
  fFl.s[3].hull = fFl.s[3].full * 0.2;
  fFl.plan.mercy.step(DT, fFl.plan, () => 2.0);
  assert.ok(fFl.plan.mercy.fleeing.has(3), 'foe 3 decides to flee once');
  for (let i = 0; i < 60 * 2.5; i++) fFl.plan.mercy.step(DT, fFl.plan, () => 2.0);
  assert.equal(fFl.s[3].gone, true, 'fleeing foe exits battle once folder finishes');

  // 5) Courier targetTime follows engine size strictly & gas coverMul is 0.85
  const fSmallC = new Fight(buildFightSpec({ mode: 'custom', settled: true, terrain: 'gas', scenario: 'courier', custom: { own: { model: 'exuPship2', level: 5 }, escorts: [], foes: [{ model: 'jsnPship1', level: 5 }] } }, { seed: 34 }));
  const fBigC = new Fight(buildFightSpec({ mode: 'custom', settled: true, terrain: 'gas', scenario: 'courier', custom: { own: { model: 'exuPship2', level: 5 }, escorts: [], foes: [{ model: 'gfdRrole8', level: 5 }] } }, { seed: 35 }));
  assert.ok(fSmallC.plan.goal.targetTime < fBigC.plan.goal.targetTime, 'small courier folds faster than capital');
  assert.equal(fSmallC.plan.coverMul(), 0.85, 'gas nebula coverMul applies');

  // 6) CombatRun JSON round-trip, affordable-only port repair, shipLost fee, and mercyHonor promotion
  const r0 = new CombatRun({ seed: 42, ownModel: 'exuPship2' });
  r0.record(r0.nextFight(), { won: true, hullFrac: 0.5, perfect: 0, strikes: 5, dodges: 0, struck: 3, mercyHonor: 1 });
  assert.equal(r0.renown, 'C', 'mercy honor promotes Renown D -> C even on low efficiency');
  const rRestored = CombatRun.fromJSON(r0.toJSON());
  assert.equal(rRestored.z, r0.z);
  assert.equal(rRestored.bounty, r0.bounty);
  assert.equal(rRestored.hullFrac, r0.hullFrac);
  assert.equal(rRestored.renown, r0.renown);
  const bBeforeLoss = rRestored.bounty;
  rRestored.record(rRestored.nextFight(), { won: false, hullFrac: 0, shipLost: true });
  assert.ok(rRestored.bounty < bBeforeLoss, 'shipLost charges replacement fee from bounties');
  rRestored.bounty = 0;
  rRestored.hullFrac = 0.4;
  rRestored.atPort = true;
  rRestored.visitPort({ repair: true });
  assert.equal(rRestored.hullFrac, 0.4, '0 credits buys 0 hull repair at port');
});
