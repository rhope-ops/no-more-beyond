// AG-G7: Boarding, junctions, and ASI last strike by hand (Battle, Melee, play-plan, auto, world). Run: node --test previews/westerlund/ag-g7.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, BOARD_LIMIT, auto, look } from './battle.js';
import { Melee } from './melee.js';
import { boardChance } from './play-plan.js';
import { SHIPS } from './battle-ships.js';
import { HULLS } from './intel-data.js';
import { dress } from './intel.js';
import { create } from './game-systems.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

test('AG-G7.1: boarding enforces sight/range/speed limits, matches 500-fight measured chance within 5 points, and machine ships are almost never taken', () => {
  assert.ok(BOARD_LIMIT && BOARD_LIMIT.near > 0 && BOARD_LIMIT.fast > 0, 'BOARD_LIMIT table exists');

  const me = clone(SHIPS.find((s) => s.id === 'exu-P-ship2'));
  const foe = clone(SHIPS.find((s) => s.id === 'spc-R-role1'));
  // Range & speed limits
  const bFar = new Battle([me, foe], { seed: 1, d: BOARD_LIMIT.near + 5000, sims: false, record: false });
  const qFar = boardChance(bFar, { ...look(bFar, 0), seen: 'now' }, 0);
  assert.equal(qFar.ok, false, 'refuses boarding when too far');
  assert.match(qFar.why, /far/i);

  const bFast = new Battle([me, foe], { seed: 1, d: 8000, drift: -(BOARD_LIMIT.fast + 200), sims: false, record: false });
  const qFast = boardChance(bFast, { ...look(bFast, 0), seen: 'now' }, 0);
  assert.equal(qFast.ok, false, 'refuses boarding when too fast');
  assert.match(qFast.why, /fast/i);

  const bBlind = new Battle([me, foe], { seed: 1, d: 8000, sims: false, record: false });
  const qBlind = boardChance(bBlind, { ...look(bBlind, 0), seen: 'never' }, 0);
  assert.equal(qBlind.ok, false, 'refuses boarding when not in sight');

  // Miner / zero-troop ship (spc) cannot board
  const spcShip = dress(Object.keys(HULLS).find((h) => HULLS[h].fleet === 'spc' && HULLS[h].cls === 1));
  const bMiner = new Battle([spcShip, clone(foe)], { seed: 1, d: 6000, sims: false, record: false });
  bMiner.sides[1].on = false;
  assert.equal(boardChance(bMiner, { ...look(bMiner, 0), seen: 'now' }, 0).ok, false, 'miner ship with 0 boarding troops cannot board');

  // Forecast 26 s horizon: long valid flight (18 km -> 27.5 s) against unshielded ship stays open
  const bLong = new Battle([clone(me), (() => { const d2 = clone(foe); for (const p of d2.parts) if (p.kind === 'shield' || p.kind === 'flak') { p.kind = 'none'; p.arm = undefined; p.share = 0; } return d2; })()], { seed: 1, d: 18000, sims: false, record: false });
  bLong.sides[1].on = false;
  const qLong = boardChance(bLong, { ...look(bLong, 0), seen: 'now' }, 0, { fc: { off: [[0, 26]] } });
  assert.equal(qLong.ok, true, '18 km boarding within BOARD_LIMIT is valid');
  assert.ok(qLong.chance > 0.9, `unshielded 18 km boarding stays open past 26 s forecast horizon (got ${qLong.chance})`);

  // Calibrated scene: foe shield off, 1 flak battery active, enemy holds fire so boarding resolves purely
  const prep = (seed) => {
    const a = clone(me), dShip = clone(foe);
    a.fit = { ...a.fit, pods: 2 };
    a.board = { craft: 'pod', men: 5, dead: .4, robots: false };
    for (const p of dShip.parts) {
      if (p.kind === 'shield') { p.kind = 'none'; p.arm = undefined; p.share = 0; }
    }
    const b = new Battle([a, dShip], { seed, d: 7000, sims: false, record: false });
    b.sides[1].on = false;
    return b;
  };

  const bRef = prep(1);
  const shown = boardChance(bRef, { ...look(bRef, 0), seen: 'now' }, 0);
  assert.equal(shown.ok, true, shown.why);
  assert.ok(shown.chance > 0.05 && shown.chance < 0.99, `nontrivial boarding chance: ${shown.chance}`);
  assert.ok(shown.men > 0 && shown.foeUp > 0, 'reports who can die');

  let wins = 0;
  const N = 500;
  for (let i = 1; i <= N; i++) {
    const b = prep(1000 + i);
    b.turn([[{ t: 0, do: 'take', what: 'ship' }, { t: 0, do: 'board', hand: true }], []]);
    for (let t = 0; t < 20 && !b.over; t++) b.turn([[], []]);
    if (b.over?.winner === 0 && b.over?.how === 'capture') wins++;
  }
  const measured = wins / N;
  const diff = Math.abs(shown.chance - measured);
  assert.ok(diff <= 0.05, `shown ${(shown.chance * 100).toFixed(1)}% vs measured ${(measured * 100).toFixed(1)}% (diff ${(diff * 100).toFixed(1)} pts > 5)`);

  // Machine ship (ASI, equal class): almost never taken
  const asi = dress(Object.keys(HULLS).find((h) => HULLS[h].fleet === 'asi' && HULLS[h].cls === 1));
  for (const p of asi.parts) if (p.kind === 'shield') { p.kind = 'none'; p.arm = undefined; p.share = 0; }
  const bMach = new Battle([clone(me), clone(asi)], { seed: 42, d: 6000, sims: false, record: false });
  bMach.sides[1].on = false;
  const qMach = boardChance(bMach, { ...look(bMach, 0), seen: 'now' }, 0);
  assert.equal(qMach.machine, true, 'flags machine ship');
  assert.ok(qMach.chance < 0.15, `machine ship capture chance should be very low (${qMach.chance})`);
  let machWins = 0;
  for (let i = 1; i <= 100; i++) {
    const bm = new Battle([clone(me), clone(asi)], { seed: 2000 + i, d: 6000, sims: false, record: false });
    bm.sides[1].on = false;
    bm.turn([[{ t: 0, do: 'take', what: 'ship' }, { t: 0, do: 'board', hand: true }], []]);
    for (let t = 0; t < 15 && !bm.over; t++) bm.turn([[], []]);
    if (bm.over?.winner === 0 && bm.over?.how === 'capture') machWins++;
  }
  assert.ok(machWins / 100 < 0.15, `machine ship actually taken ${machWins}/100 times`);
});

test('AG-G7.1: boarding works in Melee, auto uses it, Reach takes valuable people, and captured ships go to salvage/yard with prisoners', () => {
  // 1. Melee boarding
  const a = clone(SHIPS.find((s) => s.id === 'exu-P-ship2'));
  const f1 = clone(SHIPS.find((s) => s.id === 'spc-R-role1'));
  const f2 = clone(SHIPS.find((s) => s.id === 'gfd-R-role1'));
  a.fit = { ...a.fit, pods: 4 };
  a.board = { craft: 'pod', men: 8, dead: .3, robots: false };
  for (const p of f1.parts) if (p.kind === 'shield' || p.kind === 'flak') { p.kind = 'none'; p.arm = undefined; p.share = 0; }
  const m = new Melee([a, f1, f2], { seed: 7, at: [[0, 0], [5000, 0], [18000, 0]], teams: [0, 1, 1], sims: false, record: false });
  m.sides[1].on = false;
  m.turn([[{ t: 0, do: 'take', what: 'ship' }, { t: 0, do: 'board', on: 1, hand: true }], [], []]);
  for (let t = 0; t < 18 && !m.sides[1].end; t++) m.turn([[], [], []]);
  assert.equal(m.sides[1].end?.how, 'capture', `Melee target captured (got ${m.sides[1].end?.how})`);

  // 2. auto() uses boarding on a near, slow, unshielded, weakened human ship
  const fWeak = clone(f1);
  for (const p of fWeak.parts) if (p.arm) { p.kind = 'none'; p.arm = undefined; p.share = 0; }
  const bAuto = new Battle([clone(a), fWeak], { seed: 3, d: 6000, sims: false, record: false });
  bAuto.sides[1].on = false;
  bAuto.sides[0].scan = 5;
  const vAuto = { ...look(bAuto, 0), seen: 'now' };
  const autoOrd = auto(vAuto, bAuto.mind[0]);
  assert.ok(autoOrd.some((o) => o.do === 'board'), `auto() orders boarding when target is near, slow, unshielded, and weak (${JSON.stringify(autoOrd)})`);

  // 3. Perdition's Reach takes valuable people alive (xeno / notable)
  const reach = dress(Object.keys(HULLS).find((h) => HULLS[h].fleet === 'mma' && HULLS[h].cls === 1));
  const target = clone(f1);
  target.notable = [{ name: 'Dr. Valued', kind: 'xeno', at: -1, skill: 6 }];
  const bReach = new Battle([reach, target], { seed: 9, d: 5000, sims: false, record: false });
  bReach.sides[1].on = false;
  bReach.turn([[{ t: 0, do: 'take', what: 'ship' }, { t: 0, do: 'board' }], []]);
  for (let t = 0; t < 20 && !bReach.over; t++) bReach.turn([[], []]);
  assert.ok(bReach.sides[1].crew.some((c) => c.notable === 'Dr. Valued' && c.captive && c.state !== 'dead'), 'Reach captured notable xeno alive');

  // 4. World integration: captured ship goes to salvage prizes & yard, and its crew goes to prisoners
  const g = create({ seed: 1 });
  const foeId = Object.keys(g.w.ships).find((id) => g.w.ships[id].own === 'pir' && g.w.ships[id].state === 'fit' && HULLS[g.w.ships[id].hull]);
  assert.ok(foeId, 'found pirate ship');
  const port = g.w.me.at;
  g.w.ships[foeId].at = port;
  assert.ok(g.x('test').fight({ sides: [[g.w.me.ship], [foeId]], place: port, why: 'test' }));
  g.end({ won: 0, how: 'capture', lost: [], fled: [], taken: [foeId], hurt: { [foeId]: 0.2 }, dead: {}, ships: {} });
  assert.equal(g.w.ships[foeId].own, 'me', 'captured ship belongs to player');
  const v = g.view();
  assert.ok(v.salvage.prizes.some((p) => p.id === foeId), 'captured ship appears in salvage prizes');
  assert.ok(v.yard.ships.some((s) => s.id === foeId), 'captured ship appears in yard ships');
  assert.ok(v.crew.cells.length > 0, `captured crew appear in cells (got ${v.crew.cells.length})`);
});

test('AG-G7.2: haulers and small ships offer visible joints, breaking a joint detaches the part and its contents, jointless ships offer none, works in Melee and auto', async () => {
  const mod = await import('./battle.js');
  assert.ok(mod.JOINT && typeof mod.jointsOf === 'function', 'battle.js exports JOINT and jointsOf');
  const { jointsOf } = mod;

  const hauler = clone(SHIPS.find((s) => s.id === 'spc-R-role1'));
  const smallGun = clone(SHIPS.find((s) => s.id === 'gfd-R-role1'));
  const warship = clone(SHIPS.find((s) => s.id === 'cng-A-ship2'));
  const cruiser = clone(SHIPS.find((s) => s.id === 'exu-P-ship2'));

  // Visible joints on haulers / small ships; none on jointless / non-hauler warship
  const hJoints = jointsOf(hauler);
  const gJoints = jointsOf(smallGun);
  assert.ok(hJoints.length >= 2, `small hauler exposes visible joints (got ${hJoints.length})`);
  assert.ok(gJoints.length >= 2, `small warship exposes visible joints (got ${gJoints.length})`);
  assert.equal(jointsOf(warship).length, 0, 'ship without visible joints offers none');
  assert.equal(jointsOf(cruiser).length, 0, 'large non-hauler warship offers no joints');

  // Aiming at Drive block joint on spc-R-role1 breaks it and detaches every part + crew inside it
  const driveJoint = hJoints.find((j) => /drive/i.test(j.name));
  assert.ok(driveJoint && driveJoint.parts.length >= 3, 'Drive block joint owns multiple parts');
  const atk = clone(cruiser);
  const tgt = clone(hauler);
  for (const p of tgt.parts) if (p.kind === 'shield') { p.kind = 'none'; p.arm = undefined; p.share = 0; }
  const b = new Battle([atk, tgt], { seed: 11, d: 6000, sims: true, record: true });
  b.sides[1].on = false;
  const v0 = look(b, 0);
  assert.ok(Array.isArray(v0.foe.joints) && v0.foe.joints.length === hJoints.length, 'look() exposes foe joints');
  for (let t = 0; t < 6 && !b.over && b.sides[1].joints[driveJoint.j].ok; t++) {
    b.turn([[{ t: 0, do: 'fire', arm: 'rail', at: driveJoint.parts, joint: driveJoint.j }, { t: 0, do: 'fire', arm: 'laser', at: driveJoint.parts, joint: driveJoint.j }], []]);
  }
  assert.equal(b.sides[1].joints[driveJoint.j].ok, false, 'targeted Drive block joint broke');
  assert.ok(b.log.some((e) => e.kind === 'detach' && e.joint === driveJoint.j), 'detach event logged');
  for (const pi of driveJoint.parts) {
    assert.equal(b.sides[1].P[pi].ok, false, `detached part ${pi} (${b.sides[1].P[pi].name}) is lost with the section`);
  }
  // Any crew stationed in detached parts are no longer able on the ship
  for (const m of b.sides[1].crew) {
    if (driveJoint.parts.includes(m.at)) assert.ok(m.state !== 'fit' && m.state !== 'hurt', 'crew in detached section went adrift');
  }

  // Breaking the Containers joint on spc-R-role1 detaches its cargo containers
  const cargoJoint = hJoints.find((j) => /container/i.test(j.name));
  assert.ok(cargoJoint && cargoJoint.cans > 0, 'Containers joint carries cargo containers');
  const bCargo = new Battle([clone(cruiser), clone(hauler)], { seed: 12, d: 6000, sims: false, record: true });
  bCargo.sides[1].on = false;
  for (let t = 0; t < 5 && !bCargo.over && bCargo.sides[1].joints[cargoJoint.j].ok; t++) {
    bCargo.turn([[{ t: 0, do: 'fire', arm: 'rail', at: [-1], joint: cargoJoint.j }, { t: 0, do: 'fire', arm: 'laser', at: [-1], joint: cargoJoint.j }], []]);
  }
  assert.equal(bCargo.sides[1].joints[cargoJoint.j].ok, false, 'cargo containers joint broke');
  assert.ok(bCargo.sides[1].detached?.some((d) => d.j === cargoJoint.j && d.cans === cargoJoint.cans), 'detached cargo containers recorded');

  // Melee joint targeting works
  const m = new Melee([clone(cruiser), clone(hauler), clone(warship)], { seed: 13, at: [[0, 0], [6000, 0], [18000, 0]], teams: [0, 1, 1], sims: false, record: true });
  m.sides[1].on = false;
  for (let t = 0; t < 6 && !m.sides[1].end && m.sides[1].joints[driveJoint.j].ok; t++) {
    m.turn([[{ t: 0, do: 'fire', arm: 'rail', on: 1, at: driveJoint.parts, joint: driveJoint.j }, { t: 0, do: 'fire', arm: 'laser', on: 1, at: driveJoint.parts, joint: driveJoint.j }], [], []]);
  }
  assert.equal(m.sides[1].joints[driveJoint.j].ok, false, 'Melee joint targeting broke enemy joint');

  // auto() aims at a visible joint on a close unshielded small ship
  const bAutoJ = new Battle([clone(cruiser), clone(hauler)], { seed: 14, d: 6000, sims: false, record: false });
  bAutoJ.sides[1].on = false;
  bAutoJ.turns = 1; // AUTO.start = 1
  const ordJ = auto({ ...look(bAutoJ, 0), seen: 'now' }, bAutoJ.mind[0]);
  assert.ok(ordJ.some((o) => o.do === 'fire' && o.joint != null), `auto() aims at a visible joint at close range (${JSON.stringify(ordJ)})`);
});

test('AG-G7.3: ASI last strike signals 1 turn ahead, executes ram or reactor blow when hopeless and worth the ship, can be countered, works in Melee and auto', async () => {
  const mod = await import('./battle.js');
  assert.ok(mod.LAST_STRIKE && mod.LAST_STRIKE.blowRange > 0 && mod.LAST_STRIKE.ramRange > 0, 'battle.js exports LAST_STRIKE');
  const { plan } = mod;

  const asi = dress(Object.keys(HULLS).find((h) => HULLS[h].fleet === 'asi' && HULLS[h].cls === 1));
  const foe = clone(SHIPS.find((s) => s.id === 'exu-P-ship2'));

  // 1. Reactor blow: 1-turn warning, then next turn blows reactor, hurts enemy, destroys self
  const bBlow = new Battle([clone(asi), clone(foe)], { seed: 21, d: 5000, sims: false, record: true });
  bBlow.sides[1].on = false;
  bBlow.turn([[{ t: 0, do: 'last', mode: 'blow' }], []]);
  assert.ok(bBlow.log.some((e) => e.kind === 'last_warn' && e.mode === 'blow'), 'logs 1-turn warning before reactor blow');
  assert.equal(look(bBlow, 1).foe.lastStrike, 'blow', 'enemy sees lastStrike warning on look()');
  assert.equal(bBlow.over, null, 'does not detonate on the warning turn');
  bBlow.turn([[], []]);
  assert.ok(bBlow.log.some((e) => e.kind === 'last_strike' && e.mode === 'blow'), 'reactor detonates on following turn');
  assert.ok(bBlow.sides[1].P.some((p) => p.hurt > 0 || !p.ok), 'reactor blow damages nearby enemy ship');
  assert.ok(bBlow.over != null, 'ASI ship is destroyed by its own last strike');

  // 2. Ram + counter: breaking drives during warning turn stops the ram
  const bRam = new Battle([clone(asi), clone(foe)], { seed: 22, d: 6000, sims: false, record: true });
  bRam.sides[1].on = false;
  bRam.turn([[{ t: 0, do: 'last', mode: 'ram' }], []]);
  assert.ok(bRam.log.some((e) => e.kind === 'last_warn' && e.mode === 'ram'), 'logs 1-turn warning before ram');
  // Counter: enemy destroys ASI drives during the warning turn
  for (const p of bRam.sides[0].drives) { p.ok = false; p.hurt = 1; }
  bRam.turn([[], []]);
  assert.ok(bRam.log.some((e) => e.kind === 'last_fail' && e.mode === 'ram'), 'breaking drives counters the ram');
  assert.ok(!bRam.log.some((e) => e.kind === 'last_strike'), 'countered ram does not hit');

  // Uncountered ram succeeds and damages target
  const bRamHit = new Battle([clone(asi), clone(foe)], { seed: 23, d: 6000, sims: false, record: true });
  bRamHit.sides[1].on = false;
  bRamHit.turn([[{ t: 0, do: 'last', mode: 'ram' }], []]);
  bRamHit.turn([[], []]);
  assert.ok(bRamHit.log.some((e) => e.kind === 'last_strike' && e.mode === 'ram'), 'uncountered ram executes');
  assert.ok(bRamHit.sides[1].P.some((p) => p.hurt > 0 || !p.ok), 'ram damages enemy');

  // 3. plan() and auto() choose last strike when ASI is disarmed, close, and target is worth the ship (and NOT against a tiny ship)
  const weakAsi = clone(asi);
  for (const p of weakAsi.parts) if (p.arm || p.kind === 'missiles') { p.kind = 'none'; p.arm = undefined; p.share = 0; }
  const bPlan = new Battle([clone(weakAsi), clone(foe)], { seed: 24, d: 5000, sims: false, record: false });
  bPlan.sides[0].full0 = 100;
  const pOrd = plan(look(bPlan, 0), 'full', bPlan.mind[0]);
  assert.ok(pOrd.some((o) => o.do === 'last'), `plan() triggers ASI last strike when hopeless and target worth the ship (${JSON.stringify(pOrd)})`);
  const aOrd = auto(look(bPlan, 0), bPlan.mind[0]);
  assert.ok(aOrd.some((o) => o.do === 'last'), `auto() triggers ASI last strike when hopeless and target worth the ship (${JSON.stringify(aOrd)})`);

  // Not worth the ship against a tiny target
  const tiny = clone(SHIPS.find((s) => s.id === 'spc-R-role1'));
  const bSmall = new Battle([clone(weakAsi), tiny], { seed: 25, d: 5000, sims: false, record: false });
  bSmall.sides[0].full0 = 100;
  assert.ok(!plan(look(bSmall, 0), 'full', bSmall.mind[0]).some((o) => o.do === 'last'), 'ASI does not sacrifice itself for a tiny ship');

  // 4. Melee reactor blow hits nearby enemy ship, and sight() exposes joints/tonnes/lastStrike
  const { sight } = await import('./sight.js');
  const m = new Melee([clone(asi), clone(foe), clone(tiny)], { seed: 26, at: [[0, 0], [4500, 0], [20000, 0]], teams: [0, 1, 1], sims: false, record: true });
  m.sides[1].on = false;
  assert.ok(sight(m, 0, null, 2).foe.joints.length >= 2, 'sight() exposes visible foe joints');
  assert.ok(sight(m, 0, null, 1).foe.tonnes > 0, 'sight() exposes foe tonnes');
  m.turn([[{ t: 0, do: 'last', mode: 'blow', on: 1 }], [], []]);
  assert.ok(m.log.some((e) => e.kind === 'last_warn'), 'Melee logs last strike warning');
  assert.equal(sight(m, 1, null, 0).foe.lastStrike, 'blow', 'sight() exposes lastStrike warning');
  m.turn([[], [], []]);
  assert.ok(m.log.some((e) => e.kind === 'last_strike' && e.mode === 'blow'), 'Melee executes reactor blow');
  assert.ok(m.sides[1].P.some((p) => p.hurt > 0 || !p.ok), 'Melee reactor blow damages nearby enemy');
  assert.ok(m.sides[2].P.every((p) => p.hurt === 0), 'far ship outside blowRange is untouched');

  // 5. Disarmed ASI stays alive through its warning turn, and defender has full 10s counter turn to burn out of blowRange
  const bEscape = new Battle([clone(weakAsi), clone(foe)], { seed: 27, d: 7850, sims: false, record: true });
  bEscape.sides[1].on = false;
  bEscape.turn([[{ t: 0, do: 'last', mode: 'blow' }], []]);
  assert.equal(bEscape.over, null, 'disarmed ASI survives warning turn to threaten last strike');
  bEscape.turn([[], [{ t: 0, do: 'burn', way: 1 }]]);
  assert.ok(bEscape.d > mod.LAST_STRIKE.blowRange, `defender burned outside blowRange during 10s counter turn (d=${bEscape.d})`);
  assert.ok(bEscape.sides[1].P.every((p) => p.hurt === 0), 'escaped defender took 0 damage from reactor blow');
});
