// The faults that the review of 2026-12-24 found in the fight: boarding, joints and the seven new weapons. Each test failed before its repair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, look, plan } from './battle.js';
import { Eyes, boardChance, boardWork } from './play-plan.js';
import { SHIPS } from './battle-ships.js';
import { HULLS } from './intel-data.js';
import { Melee, shipOrders } from './melee.js';
import { autoOrders, fleeOrders } from './play-choice.js';
import { FieldBattle } from './field-battle.js';
import { fighter, ready, told } from './play-world.js';
import { shift } from './field.js';
import { result } from './game-arena.js';
import { create, open } from './game-systems.js';
import { LARGE, fit } from './show-panels-build.js';
import { fromScreen, toShip, check, sheet } from './ship-rules.js';
import { bill } from './ship-yard.js';
import { MODULES, THROWER, CARRIES, WEAPONS, loadOf, SIGN, hasMineSign, TOLD, tellOf } from './weapons.js';
import { TABS } from './game-panels.js';
import { readFile } from 'node:fs/promises';

const clone = (s, more = {}) => ({ ...JSON.parse(JSON.stringify(s)), ...more }), ship = (id, more) => clone(SHIPS.find((s) => s.id === id), more);

test('the chance to board comes in slices of at most 8 ms, and it is the same chance', () => {
  const T = []; for (const id of ['spc-R-role1', 'exu-P-ship2', 'gfd-R-role1']) {
    const b = new Battle([ship('exu-P-ship2'), ship(id)], { seed: 1, d: 9000, sims: false, record: false }); b.sides[1].on = false; b.sides[1].why = 'order'; const v = { ...look(b, 0), seen: 'now' }, whole = boardChance(b, v, 0), w = boardWork(b, v, 0);
    assert.equal(w.q.ok, true, w.q.why); for (let n = 0; !w.done; n++) { assert.ok(n < 2000); const cpu = () => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; } /* this thread only: the compiler and the collector of node work beside it and stop no page. Some machines count it in steps of 4 ms, and it is never more than the time on the clock */, c = cpu(), p = performance.now(); w.step(); T.push(Math.min(cpu() - c, performance.now() - p)); }
    assert.deepEqual(w.q, whole, id); assert.equal(w.q.n, 200);
  }
  T.sort((a, b) => a - b); assert.ok(T.length > 20, `${T.length} slices`); assert.ok(T[Math.floor(T.length * .95)] <= 8, `95 of 100 slices take at most ${T[Math.floor(T.length * .95)].toFixed(1)} ms`);
  const b = new Battle([ship('exu-P-ship2'), ship('gfd-R-role1')], { seed: 1, d: 9000, sims: false, record: false }); b.sides[1].on = false; let looks = 0; const w = boardWork(b, { ...look(b, 0), seen: 'now' }, 0, {}, () => looks++); w.step(5); assert.ok(looks <= 8 && !w.done, 'it looks at the clock after each bite');
});

test('only a scan shows how many people are alive in the other ship', () => {
  const b = new Battle([ship('exu-P-ship2'), ship('spc-R-role1')], { seed: 1, d: 8000, sims: false, record: false }); b.sides[1].on = false; const q = boardChance(b, new Eyes().see({ ...look(b, 0), seen: 'now' }, b), 0);
  assert.equal(q.ok, true, q.why); assert.equal(q.foeUp, null); assert.equal(q.foeDie, null); assert.equal(q.machine, false); b.sides[0].scan = b.turns; assert.ok(boardChance(b, new Eyes().see({ ...look(b, 0), seen: 'now' }, b), 0).foeUp > 0);
});

test('mines of a real game: a mine that nobody woke lies there in the next fight, after a save too', () => {
  const g = create({ seed: 1 }), at = g.w.ships[g.w.me.ship].at, foe = Object.keys(g.w.ships).find((id) => g.w.ships[id].own === 'pir' && g.w.ships[id].state === 'fit' && HULLS[g.w.ships[id].hull]); g.w.ships[foe].at = at;
  const start = (G) => { G.x('test').fight({ sides: [[G.w.me.ship], [foe]], place: at, why: 'test' }); const setup = G.setup((q) => fighter(q)); return { setup, R: ready(setup) }; }, A = start(g), P = A.R.place, own = { ...A.R.own, mines: 2, mineAct: 'pull' };
  const b = new Melee([own, A.R.foe], { seed: 3, at: P.at, teams: [0, 1], rocks: P.rocks, mines: P.mines, sims: false }); b.sides[1].on = false; b.turn([[{ t: 0, do: 'mine', act: 'pull' }], []]); for (const m of b.mines) if (!m.legacy) { m.live = true; m.c = [m.c[0], 90000, m.c[2]]; } // far from both ships, so nobody wakes them
  const laid = b.mines.filter((m) => !m.legacy).length; assert.ok(laid > 0); const r = told(b, A.setup, [0, 0], g.systems); g.end({ ...r, won: null, lost: [], fled: [g.w.me.ship], taken: [] });
  const g2 = open(g.save()), again = start(g2), kept = again.setup.field.content.left.filter((q) => q.kind === 'mine').length; assert.equal(kept, laid); const next = again.R.place;
  assert.equal(next.mines.filter((m) => m.act === 'pull' && m.own).length, laid); assert.equal(next.rocks.some((q) => q.left?.kind === 'mine'), false, 'a mine is no rock'); assert.equal(ready(again.setup).place.mines.length, next.mines.length, 'ready() twice gives them one time each');
});

test('a hex full of wreckage forgets wreckage, not mines', () => { const g = create({ seed: 1 }), at = g.w.ships[g.w.me.ship].at; g.keep(at, [...Array.from({ length: 120 }, (_, i) => ({ kind: 'debris', balls: [[1000 + i, 200, 300, 99], [1200, 200, 300, 90]] })), { kind: 'mine', c: [1, 2, 3], own: 'exu', act: 'fly' }]); const l = Object.values(g.w.hexes).find((h) => h.left).left; assert.equal(l.length, 13); assert.equal(l.at(-1).kind, 'mine'); });

const still = (b) => b.turn(b.sides.map(() => [])), far = { seed: 3, sims: false, record: false }, R = SHIPS[2];
test('a mine belongs to the player or to a faction, never to who built the hull; a ship beside the one that laid it is safe; a sign works for 30 days', () => {
  const lay = (foe, day = 0) => { const b = new FieldBattle([clone(R, { owner: 'me', fleet: 'exu', mines: 2 }), clone(R, foe)], { ...far, day, at: [[0, 0], [3600, 0]] }); b.turn([[{ t: 0, do: 'mine', act: 'fly' }], []]); assert.ok(b.mines.every((m) => m.own === 'me')); return b.mines.some((m) => !m.live); };
  assert.equal(lay({ owner: 'exu', fleet: 'exu' }), true, 'a ship of the same yard is still an enemy'); assert.equal(lay({ owner: 'gfd', mineSigns: { me: { own: 'me', from: 0, until: 30 } } }, 30), false); assert.equal(lay({ owner: 'gfd', mineSigns: { me: { own: 'me', from: 0, until: 30 } } }, 31), true);
  const m = new Melee([clone(R, { owner: 'me', mines: 2 }), clone(R, { owner: 'gfd' }), clone(R, { owner: 'cng' })], { ...far, teams: [0, 0, 1], at: [[0, 0], [2000, 1500], [60000, 0]] }); m.turn([[{ t: 0, do: 'mine', act: 'fly', on: 2 }], [], []]); assert.equal(m.mines.length, 2); assert.ok(m.mines.every((q) => q.live), 'the friend beside it does not wake it');
  const g = create({ seed: 1 }), S = { ...g.w.ships[g.w.me.ship], mineSigns: { uic: { own: 'uic', until: 9 } } }, f = fighter(S); assert.equal(f.owner, 'me'); assert.equal(f.mineSigns.uic.until, 9); assert.equal(f.nevenite, S.hold.nevenite);
});

test('no gravity well hurts the ship that fired it or that laid its mine, none reaches through a rock or past its range, and one pulls nevenite in the hold', () => {
  const hurt = (S) => S.P.reduce((n, p) => n + p.hurt, 0) + (S.holdTear || 0), two = (more, o) => new FieldBattle([clone(R, { owner: 'me', gravity: 2, mines: 2 }), clone(R, { owner: 'gfd', ...more })], { ...far, at: [[0, 0], [9000, 0]], ...o });
  const a = two({}); a.turn([[{ t: 0, do: 'gravity' }], []]); assert.equal(hurt(a.sides[0]), 0); assert.ok(hurt(a.sides[1]) > 0);
  const b = two({}, { at: [[0, 0], [3600, 0]] }); b.turn([[{ t: 0, do: 'mine', act: 'pull' }], []]); still(b); assert.ok(b.log.some((e) => e.kind === 'gravity' && e.mine)); assert.equal(hurt(b.sides[0]), 0, 'its own mine does not pull it'); assert.ok(hurt(b.sides[1]) > 0);
  const f = two({}, { at: [[0, 0], [60000, 0]] }); f.turn([[{ t: 0, do: 'gravity' }], []]); assert.equal(f.sides[0].gravity, 2, 'too far: the shot stays on board'); assert.equal(hurt(f.sides[1]), 0);
  const w = (rocks) => { const q = two({}, { rocks }); q.wells.push({ id: 1, side: 0, on: 1, t0: 0, t1: 10, bent: 0, at: [4000, 0, 0] }); still(q); return hurt(q.sides[1]); }; assert.ok(w([]) > 0); assert.equal(w([{ balls: [[6500, 0, 0, 900]] }]), 0, 'a rock between them');
  const h = two({ nevenite: 4e5 }); h.turn([[{ t: 0, do: 'gravity' }], []]); assert.ok(h.sides[1].holdTear > 0);
});

test('a Folder engine that a captain shut down for a gravity well starts again when no well can pull it, and its own well does not shut it', () => {
  const pair = (a, c, d) => new Melee([clone(R, { owner: 'me', ...a }), clone(R, { owner: 'gfd', ...c })], { ...far, teams: [0, 1], at: [[0, 0], [d, 0]] }), off = (l) => l.filter((o) => o.do === 'folder').map((o) => o.on), crews = { plan: (b, k) => shipOrders(b, k).orders, auto: (b) => autoOrders(b) };
  for (const [n, f] of Object.entries(crews)) {
    const near = pair({}, { gravity: 1 }, 20000); assert.deepEqual(off(f(near, 0)), [false], `${n}: it shuts down`); near.sides[0].folderOff = true; near.sides[0].folderUp = Infinity; assert.deepEqual(off(f(near, 0)), [], `${n}: it stays off`); near.sides[1].gravity = 0; assert.deepEqual(off(f(near, 0)), [true], `${n}: it starts again`);
    const away = pair({}, { gravity: 1 }, 60000); assert.deepEqual(off(f(away, 0)), [], `${n}: too far to pull`); const own = pair({ gravity: 1 }, {}, 20000); own.turn([[{ t: 9.5, do: 'gravity' }], []]); assert.equal(own.wells.length, 1); assert.deepEqual(off(f(own, 0)), [], `${n}: its own well`);
  }
});

test('nothing in the orders of a crew stops a ship that flees, with each of the new weapons on the other side', () => {
  for (const foe of [{ gravity: 2 }, { plasma: 4 }, { jammer: 3 }, { rocks: 3 }, { mines: 2 }]) for (const d of [5000, 20000]) {
    const b = new Melee([clone(R, { owner: 'me' }), clone(R, { owner: 'gfd', ...foe })], { ...far, teams: [0, 1], at: [[0, 0], [d, 0]] }); let ran = 0; for (let n = 0; n < 5 && !b.over; n++) { b.turn([fleeOrders(b), shipOrders(b, 1).orders]); if (b.over || b.sides[0].flee) ran++; else if (!b.stuck(b.sides[0])) assert.fail(`${JSON.stringify(foe)} at ${d}: it stopped in turn ${n}`); } assert.ok(ran > 0);
    const c = new Melee([clone(R, { owner: 'me' }), clone(R, { owner: 'gfd', ...foe })], { ...far, teams: [1, 0], at: [[0, 0], [d, 0]] }); c.sides[1].flee = 1; c.sides[1].thrust = 1; c.turn([shipOrders(c, 0).orders, shipOrders(c, 1).orders]); assert.ok(c.over || c.sides[1].flee || c.stuck(c.sides[1]), 'plan() too');
  }
  const b = new Melee([clone(R, { owner: 'me' }), clone(R, { owner: 'gfd' })], { ...far, teams: [0, 1], at: [[0, 0], [30000, 0]] }), S = b.sides[0]; S.folderOff = true; S.folderUp = Infinity; assert.ok(fleeOrders(b).some((o) => o.do === 'folder' && o.on), 'it starts the engine that it needs');
});

test('a captain who holds fire holds the new weapons too', () => { const b = new Melee([clone(R), clone(R, { gravity: 1, mines: 1, jammer: 1, fighters: 4, captain: { ...clone(R).captain, captain: 0 } })], { ...far, teams: [0, 1], at: [[0, 0], [12000, 0]] }); let held = 0; for (let n = 0; n < 60; n++) { b.turns = n; const q = shipOrders(b, 1, { danger: .9 }); if (q.did?.does !== 'holds') continue; held++; assert.equal(q.orders.some((o) => ['gravity', 'mine', 'jam', 'fighters', 'fire'].includes(o.do)), false); } assert.ok(held > 0, `${held} times`); });

test('a shot at a joint can miss it: out of range it goes at the part, a wide shot goes past, and plate in front of it stops the shot', () => {
  const run = (d, { wide = 1, plate = 0, arm = 'rail', seed = 1 } = {}) => {
    const b = new Battle([ship('exu-P-ship2'), ship('spc-R-role1')], { seed, d, sims: false, record: false }), F = b.sides[1]; F.on = false; for (const p of F.P) if (p.kind === 'shield') p.ok = false; if (wide !== 1) b.spread = () => wide; const j = F.joints.find((q) => /drive/i.test(q.name)); if (plate) { const q = F.P.find((p) => p.plate && p.ok && !j.parts.includes(p.i)); q.p = [...j.p]; q.plate = { half: [30, 30, 30], t: plate }; } for (let t = 0; t < 4 && !b.over; t++) b.turn([[{ t: 0, do: 'fire', arm, at: j.parts, joint: j.j }], []]); return { hits: b.log.filter((e) => e.kind === 'joint' || e.kind === 'detach').length, landed: b.log.filter((e) => e.kind === 'impact').length, hurt: j.hurt };
  };
  for (const arm of ['rail', 'laser']) { assert.ok(run(6000, { arm }).hurt > 0, `${arm} near by`); assert.equal(run(30000, { arm }).hits, 0, `${arm} from 30 km`); assert.equal(run(6000, { arm, plate: 1e5 }).hits, 0, `${arm} behind plate`); }
  const sum = (o) => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + run(6000, { seed, ...o }).hurt, 0); assert.ok(sum({ wide: 30 }) < sum({ wide: 1 }) / 2, `${sum({ wide: 30 })} with a wide shot, ${sum({ wide: 1 })} with a good one`);
});

const melee = (a, c, d, o) => new Melee([clone(R, { owner: 'me', ...a }), clone(R, { owner: 'gfd', ...c })], { ...far, teams: [0, 1], at: [[0, 0], [d, 0]], ...o }), stopped = (S) => { for (const p of S.drives) p.ok = false; };
test('a crew throws rocks only at a ship that cannot step aside, and a weapon that cannot fire keeps nobody in the fight', () => {
  const throws = (l) => l.some((o) => o.do === 'rock'); for (const f of [(b) => shipOrders(b, 0).orders, autoOrders]) { const b = melee({ rocks: 3 }, {}, 9000); assert.equal(throws(f(b)), false, 'its drives work'); stopped(b.sides[1]); assert.equal(throws(f(b)), true, 'its drives are out'); const c = melee({ rocks: 3 }, {}, 9000); c.sides[1].anchored = { with: 0, by: 0, strain: 0, len: 9000 }; assert.equal(throws(f(c)), true, 'anchors hold it'); }
  const bare = (more, d, f = () => {}) => { const b = melee(more, {}, d); for (const p of b.sides[0].P) if (p.arm || p.stock) { p.ok = false; p.stock = 0; } f(b); return b.armed(b.sides[0]); };
  assert.equal(bare({}, 9000), false); assert.equal(bare({ rocks: 3 }, 9000), false, 'a rock at a ship that moves'); assert.equal(bare({ rocks: 3 }, 9000, (b) => stopped(b.sides[1])), false, 'a railgun breaks it'); assert.equal(bare({ rocks: 3 }, 9000, (b) => { stopped(b.sides[1]); for (const p of b.sides[1].P) if (p.arm === 'rail') p.ok = false; }), true); assert.equal(bare({ mines: 2 }, 40000), true, 'it can come nearer'); assert.equal(bare({ mines: 2 }, 40000, (b) => stopped(b.sides[0])), false, 'too far, and it cannot move'); assert.equal(bare({ plasma: 2, gravity: 1, tethers: 1, jammer: 1 }, 4000), false, 'these only help other weapons'); assert.equal(bare({ fighters: 4 }, 9000, (b) => { for (const m of b.sides[0].crew) m.state = 'dead'; }), b0(), 'nobody can fly them'); function b0() { return ['asi', 'cng'].includes(R.fleet); }
});

test('a plasma cloud and a thrown rock stop at a boulder', () => { for (const what of ['plasma', 'rock']) { const go = (rocks) => { const b = melee({ [what]: undefined, plasma: 2, rocks: 2 }, {}, 5000, { rocks, record: true }); b.sides[1].on = false; stopped(b.sides[1]); const m = b.send(b.sides[0], { kind: what, to: 1, from: -1, at: -1, J: 5e11, t1: 4 }); assert.ok(m); for (const q of b.rocks.bodies) shift(q, 0, -5000, 0); /* it comes between them later */ still(b); return b.log.some((e) => e.kind === 'rock' && e.what === what); }; assert.equal(go([]), false, what); assert.equal(go([{ balls: [[2500, 5000, 0, 600]] }]), true, what); } });

test('a pilot who flies leaves the post empty', () => { const b = melee({ fleet: 'exu', fighters: 8 }, {}, 20000), S = b.sides[0]; for (const m of S.crew) if (m.at < 0) m.state = 'dead'; const up = () => S.P.filter((p) => p.run === 'inter' && b.runs(S, p)).length, was = up(); b.obey(S, { t: 0, do: 'fighters', on: 1 }); const f = S.crew.filter((m) => m.flying); assert.ok(f.length > 0); assert.ok(up() < was, `${up()} of ${was} posts work`); });

test('two ships that are out of the fight together are both lost, also the one that blew itself up', () => {
  const setup = { sides: [[{ id: 'a', ship: { hull: 'x' } }], [{ id: 'b', ship: { hull: 'y' } }]] };
  for (const many of [false, true]) { const b = many ? melee({}, {}, 4000) : new FieldBattle([clone(R), clone(R)], { ...far, at: [[0, 0], [4000, 0]] }); for (const S of b.sides) for (const p of S.P) { p.ok = false; p.stock = 0; } b.judge(); assert.ok(b.over); assert.deepEqual(result(b, setup).lost.sort(), ['a', 'b']); }
});

test('each of the seven weapons is a part of the yard: it fits, it costs, it gives its shots, and a lost part stops it', () => {
  const plain = clone(LARGE), base = { ...plain, list: plain.list.filter((i) => !['cells', 'flak'].includes(i.id)) }, old = bill(fromScreen(base)).credits; for (const [id, M] of [...Object.entries(MODULES), ['rocks', THROWER]]) {
    const at = []; for (let x = 0; x < base.n && !at.length; x++) for (let t = 0; t < 4 && !at.length; t++) { const f = fit(base, id, x, t); if (f.ok) at.push(x, t); } assert.ok(at.length, `${id} has a place`);
    const d = fromScreen({ ...base, list: [...base.list, { uid: 90, id, x: at[0], t: at[1], op: 'person' }], next: 91 }), s = toShip(d); assert.ok(sheet(d).tonnes > sheet(fromScreen(base)).tonnes); assert.ok(bill(d).credits > old, id); assert.ok(!check(sheet(d)).faults.some((f) => f.key === 'part'));
    const b = new Battle([s, ship('exu-P-ship2')], { seed: 1, d: 4000, sims: false }), S = b.sides[0], p = S.P.find((q) => q.part === id); assert.equal(S[M.weapon], M.shots, id); for (const w of WEAPONS) if (w !== M.weapon) assert.equal(S[w], 0); assert.equal(b.has(S, M.weapon), true, id); b.lose(S, p, { id: 'test', text: 'test' }); assert.equal(b.has(S, M.weapon), false, id);
  }
});

test('ships of the world carry the weapons of their faction: few, always the same ones, and none on a ship outside the world', () => {
  const n = {}, N = 4000, all = { cls: 2, boards: true, digs: true }; for (const f of [...Object.keys(CARRIES), 'xft']) for (let i = 0; i < N; i++) for (const w in loadOf(`s${i}`, { owner: f, ...all })) n[`${f}.${w}`] = (n[`${f}.${w}`] || 0) + 1;
  for (const [f, l] of Object.entries(CARRIES)) { let t = 0; for (const [w, [share]] of Object.entries(l)) { t += share; assert.ok(Math.abs(n[`${f}.${w}`] / N - share) < .03, `${f}.${w}`); } assert.ok(t <= .7, f); } const who = (w) => Object.keys(CARRIES).filter((f) => CARRIES[f][w]).sort();
  assert.equal(Object.keys(n).some((k) => k.startsWith('xft')), false); assert.deepEqual(who('gravity'), ['mma', 'nmb']); assert.ok(CARRIES.mma.gravity[0] < CARRIES.nmb.gravity[0] / 3); assert.deepEqual(who('jammer'), ['asi', 'jsn']); assert.deepEqual(who('plasma'), ['gfd']); assert.deepEqual(who('rocks'), ['exu', 'spc']); assert.deepEqual(who('tethers'), ['exu', 'jsn', 'pir', 'spc']);
  assert.deepEqual(loadOf('s1', { owner: 'exu', cls: 0 }), loadOf('s1', { owner: 'exu', cls: 0 })); for (let i = 0; i < 400; i++) { const l = loadOf(`s${i}`, { owner: 'exu', cls: 0 }); assert.equal(l.tethers ?? l.rocks ?? l.fighters, undefined); }
  // the real game: a faction ship that carries something has it in the fight, the same after a save, and the player's own ship has only what is in it
  const g = create({ seed: 2 }), W = g.w, id = Object.keys(W.ships).find((q) => W.ships[q].own === 'nmb' && W.ships[q].state === 'fit' && loadOf(q, { owner: 'nmb', cls: HULLS[W.ships[q].hull]?.cls }).gravity) ?? null; assert.ok(id, 'one NMB ship of the world has a well'); W.ships[id].at = W.ships[W.me.ship].at;
  const go = (G) => { G.x('test').fight({ sides: [[G.w.me.ship], [id]], place: G.w.ships[id].at, why: 'test' }); return ready(G.setup((q) => fighter(q))); }, a = go(g); assert.equal(a.foe.gravity, 1); assert.equal(a.own.gravity, undefined); assert.equal(new Melee([a.own, a.foe], { seed: 1, at: a.place.at, teams: [0, 1], sims: false }).sides[1].gravity, 1);
  g.w.fight = null; assert.equal(go(open(g.save())).foe.gravity, 1);
});

test('the signs of mines: a friendly port sells them for 30 days, a stranger gets none, a ship that you take has them, and a save keeps them', () => {
  const g = create({ seed: 1 }), w = g.w, key = (f) => (f < 'me' ? `${f}|me` : `me|${f}`), at = w.places[w.me.at] ? w.me.at : w.ships[w.me.ship].at, f = Object.keys(CARRIES).find((q) => CARRIES[q].mines && Object.values(w.places).some((p) => p.own === q && p.tags.includes('can:trade'))) ?? 'exu', port = w.places[at], s = () => g.w.ships[g.w.me.ship]; port.own = f; w.me.faction = null;
  w.standing[key(f)] = 0; assert.equal(g.act('me', 'signs', {}).ok, false); w.standing[key(f)] = 100; w.money.me = SIGN - 1; assert.match(g.act('me', 'signs', {}).why, /credits/); w.money.me = SIGN; const a = g.act('me', 'signs', {}); assert.equal(a.ok, true, a.why); assert.equal(w.money.me, 0);
  const G = open(g.save()), F = fighter(G.w.ships[G.w.me.ship]), day = G.w.day; assert.equal(hasMineSign(F, f, day + 29), true); assert.equal(hasMineSign(F, f, day + 31), false); assert.match(TABS.find((q) => q.id === 'work').html(g.view(), {}), /signs of their mines/i);
  const e = create({ seed: 1 }), id = Object.keys(e.w.ships).find((q) => e.w.ships[q].own === 'mma' && e.w.ships[q].state === 'fit'), me = e.w.me.ship; e.w.ships[id].at = e.w.ships[me].at; e.x('test').fight({ sides: [[me], [id]], place: e.w.ships[me].at, why: 'test' }); e.end({ won: 0, lost: [], taken: [id], fled: [] }); e.drain(); assert.equal(hasMineSign(fighter(e.w.ships[me]), 'mma', e.w.day), true);
});

test('the page has a line for each event of the new weapons', async () => {
  const src = (await Promise.all(['battle.js', 'field-battle.js', 'melee.js'].map((f) => readFile(new URL(`./${f}`, import.meta.url), 'utf8')))).join(''), told = new Set([...src.matchAll(/tell\('([a-z_]+)'/g)].map((m) => m[1])), ours = [...told].filter((k) => /gravity|mine|tendril|anchor|jam|fighter|plasma|rock_hit|hold|joint/.test(k)); assert.ok(ours.length >= 14, ours.join());
  const e = { side: 0, n: 3, name: 'Neck', hurt: .5 }; for (const kind of ours) for (const who of ['you', 'ally', 'they']) { const l = tellOf({ ...e, kind }, who); assert.match(l || '', /^[A-Z0-9].*\.$/, kind); assert.doesNotMatch(l, /undefined/); } assert.deepEqual(TOLD.filter((k) => !told.has(k)), []);
  assert.match(tellOf({ kind: 'stopped', by: 'gravity', what: 'missile' }), /bends/); assert.equal(tellOf({ kind: 'stopped', by: 'flak', what: 'missile' }), null); assert.equal(tellOf({ kind: 'order', do: 'mine' }, 'they'), null, 'nobody sees a mine being laid'); assert.match(tellOf({ kind: 'order', do: 'mine' }, 'you'), /mines/); assert.match(await readFile(new URL('./show-field.js', import.meta.url), 'utf8'), /tellOf\(e, /);
});

test('a ship without a weapon is not lost while it can move and has people: it runs, or nobody wins', () => {
  const strip = (b, k) => { for (const p of b.sides[k].P) if (p.arm || p.stock || p.kind === 'missiles') { p.ok = false; p.stock = 0; } }, setup = { sides: [[{ id: 'a', ship: { hull: 'x' } }], [{ id: 'b', ship: { hull: 'y' } }]] }, duel = () => new FieldBattle([clone(R), clone(R)], { ...far, at: [[0, 0], [20000, 0]] });
  for (const make of [duel, () => melee({}, {}, 20000)]) {
    const a = make(); strip(a, 0); a.judge(); assert.ok(!a.over && !a.sides[0].end, 'a haul ship does not lose at the first second'); for (const l of [autoOrders(a), plan(look(a, 0), 'full', a.mind[0])]) assert.ok(l.some((q) => q.do === 'flee'), 'its captain runs');
    for (const p of a.sides[0].drives) p.stun = a.t + 5; a.judge(); assert.ok(!a.over && !a.sides[0].end, 'a drive that sleeps for 5 s is not lost');
    stopped(a.sides[0]); a.judge(); assert.equal(a.over?.winner, 1, 'it cannot move either: beaten'); assert.equal(a.over.how, 'arms'); assert.deepEqual(result(a, setup).lost, ['a']);
    const c = make(); strip(c, 0); for (const m of c.sides[0].crew) m.state = 'dead'; c.judge(); assert.equal(c.over?.winner, 1, 'nobody on board can act');
    const q = make(); strip(q, 0); strip(q, 1); q.judge(); assert.equal(q.over?.winner, null); assert.equal(q.over.how, 'quiet'); const r = result(q, setup); assert.deepEqual([r.lost, r.taken], [[], []]);
  }
  { const b = melee({}, {}, 20000), S = b.sides[0]; strip(b, 0); S.wants = 'ship'; S.pods = 2; assert.equal(look(b, 0).bare, true, 'without guns it sends nobody: it runs'); b.sides[1].party.n = 5; assert.equal(look(b, 0).bare, false, 'it does not leave its own people in the other ship'); }
  const g = create({ seed: 5 }), haul = Object.entries(g.w.ships).find(([id, s]) => id !== g.w.me.ship && s.tags?.includes('can:carry')); assert.ok(haul, 'the world has a haul ship');
  { g.x('test').fight({ sides: [[g.w.me.ship], [haul[0]]], place: haul[1].at, why: 'test' }); const q = ready(g.setup((s) => fighter(s))), b = new Melee([q.own, { ...q.foe, parts: q.foe.parts.map((p) => (p.arm || p.kind === 'missiles' ? { ...p, kind: 'none', arm: undefined } : p)) }], { ...far, teams: [0, 1], at: [[0, 0], [20000, 0]] }); assert.equal(b.armed(b.sides[1]), false); b.judge(); assert.ok(!b.over && !b.sides[1].end, 'a haul ship of the world that never had a weapon'); }
  const m = melee({}, {}, 20000); strip(m, 0); for (let i = 0; i < 40 && !m.over; i++) m.turn(m.sides.map((S, k) => (S.end ? [] : shipOrders(m, k, { style: 'full' }).orders))); assert.ok(m.over, 'it ends'); assert.equal(m.turns > 1, true);
});
