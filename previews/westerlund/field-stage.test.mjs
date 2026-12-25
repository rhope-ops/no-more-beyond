// The stage of a fight (show-field-kit.js) with three ships: each shot, beam, strike, shield light and camera goes to its own target.
//   THREE_DIR=…/node_modules/three node --test field-stage.test.mjs      No THREE_DIR: the tests are skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict';
const DIR = process.env.THREE_DIR;
if (!DIR) test('stage', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { library } = await import('./plan-models.mjs'); await library(DIR);
  const THREE = await import('three'), { Stage, V } = await import('./show-field-kit.js');
  // three ships, far from each other: 0 the player, 1 and 2 enemies. No rocks
  const AT = [[0, 0], [9000, -4000], [9000, 4000]];
  const make = (n = 3, many = n > 2) => {
    const side = (k) => ({ k, team: k ? 1 : 0, at: [...AT[k]], y: 0, yaw: 0, roll: 0, mark: null, end: null, P: [{ p: [0, 0, 0] }, { p: [40, 0, 0] }], ship: { citadel: [0, 0, 0], fleet: 'nmb' }, guns: [], Q: 0, on: true });
    const b = { many, t: 10, sides: Array.from({ length: n }, (_, k) => side(k)), fly: [], rocks: { bodies: [], clouds: [] }, mines: [], arrived: () => true, cap: () => 1 };
    const ships = b.sides.map((S) => { const G = new THREE.Group(); G.position.set(S.at[0], 0, S.at[1]); return { G, len: 500, u: { step() {} }, dark() {} }; });
    const lines = [], looks = [], fx = { lines, begin() { lines.length = 0; }, end() {}, line: (...a) => lines.push(a.slice(0, 6)), glow() {}, puff() {}, boil() {}, muzzle() {}, strike() {} };
    const st = Object.create(Stage.prototype);
    Object.assign(st, { b, ships, fx, items: Array.from({ length: 64 }, () => ({ kind: '', on: false, t0: 0, t1: 0, o: V(), p: V(), d: V(), s: 1, side: 0, to: 1, seed: 0, id: 0, at: -1, end: Infinity, bend: null })), next: 0, byId: new Map(), aim: null, dust: [], cut: { who: -1, at: -9, n: 0 },
      shields: ships.map(() => ({ hits: Array.from({ length: 12 }, () => ({ e: V(), t: -99 })), k: 0, m: {}, begin() {}, hit() {}, meet: (a, c) => ({ e: c.clone(), p: c.clone() }) })), mouth: () => null, light() {},
      film: { cam: { position: V(), fov: 40 }, look: (...a) => looks.push(a), ctx: { R: { domElement: { height: 540 } } } } });
    return { st, b, lines, looks };
  };
  const near = (p, k, far = 80) => assert.ok(Math.hypot(p.x - AT[k][0], p.z - AT[k][1]) < far, `${p.x.toFixed(0)}, ${p.z.toFixed(0)} is not at ship ${k}`);
  const shot = (b, id, side, to, what = 'missile') => { b.fly.push({ id, side, to }); return { kind: 'launch', side, id, what, from: 0, at: 1, t: 10, t1: 14 }; };

  test('a shot ends at the ship that it flies to, and so do its strike, its burst and its shield light', () => {
    for (const to of [1, 2]) {
      const { st, b } = make(); st.event(shot(b, 1, 0, to)); const q = st.byId.get(1); near(q.p, to);
      st.event({ kind: 'plate', side: to, id: 1, t: 14 }); near(st.items.find((i) => i.on && i.kind === 'strike').p, to);
      st.event(shot(b, 2, 0, to)); st.event({ kind: 'stopped', side: to, id: 2, t: 14 });
      assert.equal(st.shields[to].hits.filter((h) => h.t === 14).length, 1); assert.equal(st.shields.filter((s) => s.hits.some((h) => h.t === 14)).length, 1);
    }
    const { st, b } = make(); st.event(shot(b, 1, 2, 1, 'slug')); near(st.byId.get(1).p, 1); near(st.byId.get(1).o, 2);
    st.event({ kind: 'launch', side: 1, id: 2, what: 'missile', from: 0, at: 1, t: 10, t1: 14, to: 2 }); near(st.byId.get(2).p, 2); // the event itself may name the target
  });
  test('with two ships the target is the other one', () => {
    const { st, b } = make(2); st.event({ kind: 'launch', side: 1, id: 1, what: 'missile', from: 0, at: 1, t: 10, t1: 14 }); near(st.byId.get(1).p, 0); assert.equal(st.other(0), 1); assert.equal(st.other(1), 0); void b;
  });
  test('each beam ends at its own target', () => {
    const { st, b, lines } = make();
    for (const S of b.sides) S.on = false; // shields off: the shield case has its own test below
    for (const [k, to] of [[0, 2], [1, 0], [2, 0]]) b.sides[k].guns.push({ i: 0, arm: 'laser', ok: true, lit: 1, litOn: to });
    st.draw(10, 1); assert.equal(lines.length, 3);
    [[0, 2], [1, 0], [2, 0]].forEach(([k, to], n) => { const l = lines[n]; near({ x: l[0], z: l[2] }, k); near({ x: l[3], z: l[5] }, to, 200); });
  });
  test('a ship that is out fires no beam, and a boat is no missile', () => {
    const { st, b, lines } = make(); b.sides[1].guns.push({ i: 0, arm: 'laser', ok: true, lit: 1, litOn: 0 }); b.sides[1].end = { how: 'leaves', gone: true }; st.draw(10, 1); assert.equal(lines.length, 0);
    st.event({ kind: 'launch', side: 0, id: 9, what: 'boat', from: 0, at: 0, t: 10, t1: 30 }); assert.equal(st.items.filter((i) => i.on).length, 0);
  });
  test('several ships: a beam ends on the shield of its target, on its part when the shield is off, and nowhere when the target is gone', async () => {
    const { Shield } = await import('./show-weapons-kit.js'), { st, b, lines } = make(), scene = new THREE.Scene(), box = new THREE.Box3(new THREE.Vector3(-280, -40, -60), new THREE.Vector3(280, 40, 60));
    st.shields = st.ships.map((a) => { scene.add(a.G); const s = new Shield(scene, { g: a.G, box }, 'panes', { d: [26, 0, 0] }); s.hits = Array.from({ length: 12 }, () => ({ e: V(), t: -99 })); s.k = 0; s.begin = s.hit = () => {}; return s; });
    b.sides[0].guns.push({ i: 0, arm: 'laser', ok: true, lit: 1, litOn: 2 }); st.draw(10, 1);
    const s = st.shields[2], l = lines[0], end = V(l[3], l[4], l[5]), unit = end.clone().applyMatrix4(s.m.matrixWorld.clone().invert()).divide(s.r), part = V(AT[2][0] + 40, 0, AT[2][1]);
    assert.ok(Math.abs(unit.length() - 1) < 1e-6, `${unit.length()} of the shield`); assert.ok(end.distanceTo(part) < 345, `${end.distanceTo(part)} m from the part`); assert.ok(end.distanceTo(V(l[0], l[1], l[2])) < part.distanceTo(V(l[0], l[1], l[2])));
    assert.equal(s.hits.filter((h) => h.t === 10).length, 1); st.draw(10.3, 1); assert.equal(s.hits.filter((h) => h.t > 0).length, 1); st.draw(11.2, 1); assert.equal(s.hits.filter((h) => h.t > 0).length, 2); // one flash a second
    b.sides[0].guns[0].litOn = 1; st.draw(11.3, 1); assert.equal(st.shields[1].hits.filter((h) => h.t === 11.3).length, 1); b.sides[0].guns[0].litOn = 2; // a new target flashes at once
    b.sides[2].on = false; st.draw(12, 1); near({ x: lines[0][3], z: lines[0][5] }, 2); assert.ok(V(lines[0][3], lines[0][4], lines[0][5]).distanceTo(part) < .01);
    b.sides[2].end = { gone: true }; st.draw(13, 1); assert.equal(lines.length, 0);
  });
  test('two ships: a beam ends on the shield of the other ship and lights it, as with several ships', async () => {
    const { Shield } = await import('./show-weapons-kit.js'), { st, b, lines } = make(2), scene = new THREE.Scene(), box = new THREE.Box3(new THREE.Vector3(-280, -40, -60), new THREE.Vector3(280, 40, 60)); assert.equal(b.many, false);
    st.shields = st.ships.map((a) => { scene.add(a.G); const s = new Shield(scene, { g: a.G, box }, 'panes', { d: [26, 0, 0] }); s.hits = Array.from({ length: 12 }, () => ({ e: V(), t: -99 })); s.k = 0; s.begin = s.hit = () => {}; return s; });
    b.sides[0].guns.push({ i: 0, arm: 'laser', ok: true, lit: 1, litOn: null }); st.draw(10, 1);
    const s = st.shields[1], l = lines[0], unit = V(l[3], l[4], l[5]).applyMatrix4(s.m.matrixWorld.clone().invert()).divide(s.r); assert.ok(Math.abs(unit.length() - 1) < 1e-6, `${unit.length()} of the shield`); assert.equal(s.hits.filter((h) => h.t === 10).length, 1);
    b.sides[1].on = false; st.draw(12, 1); assert.ok(V(lines[0][3], lines[0][4], lines[0][5]).distanceTo(V(AT[1][0] + 40, 0, AT[1][1])) < .01);
  });
  test('several ships: the depth pass of a far ship is off, and comes back when it is the target or the camera is near', () => {
    const { st } = make(); for (const a of st.ships) { const o = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ colorWrite: false })); a.G.add(o); a.G.updateMatrixWorld(true); a.firsts = [o]; }
    const far = st.ships[2], o = far.firsts[0]; st.film.cam.position.set(0, 0, 0); st.thin(); assert.equal(o.visible, false); assert.equal(st.ships[1].firsts[0].visible, true); // ship 1 is the target
    st.aim = 2; st.thin(); assert.equal(o.visible, true); st.aim = null; st.thin(); assert.equal(o.visible, false); st.film.cam.position.copy(far.G.position); st.thin(); assert.equal(o.visible, true);
  });
  // ---------- the heavy energy weapons (Heavy in fx-live.js)
  const { Heavy, HEAVY, lookOf } = await import('./fx-live.js');
  const heavies = (n = 2) => { const o = make(n); Object.assign(o.st.fx, { bit() {} }); o.st.heavy = new Heavy(new THREE.Scene()); for (const S of o.b.sides) { S.on = false; S.sees = true; for (const p of S.P) p.r = 9; } return o; };
  const gun = (S, arm, i = 0, more = {}) => { const p = { i, arm, ok: true, lit: null, litOn: null, aim: null, lock: 0, T: {}, ...more }; S.P[i] = Object.assign(S.P[i] || { p: [i, 0, 0], r: 9 }, p); S.guns.push(S.P[i]); return S.P[i]; };
  const beam = (o, k, p, on, t, at = 1, to = k ? 0 : 1) => { o.b.t = t; if (on) { p.lit = at; p.litOn = to; } else p.lit = p.litOn = null; o.st.event({ kind: 'beam', side: k, gun: p.i, arm: on ? p.arm : undefined, at, on, t }); };
  test('a heat lance and a particle beam fire with the heavy light, a laser and a pulse keep the thin line', () => {
    for (const arm of ['lance', 'beam', 'laser', 'emp']) { const o = heavies(), p = gun(o.b.sides[0], arm), big = arm === 'lance' || arm === 'beam'; beam(o, 0, p, true, 10); o.st.draw(11, 1.5); const thin = o.lines.filter((l) => near2(l)).length; assert.equal(o.st.heavy.surge.n, big ? 1 : 0, arm); assert.equal(thin, big ? 0 : 1, arm);
      if (big) { const [a, b] = o.st.heavy.surge.L; near({ x: a.getX(0), z: a.getZ(0) }, 0); const A = [a.getX(0), a.getZ(0)], B = [b.getX(0), b.getZ(0)], G = o.st.ships[1].G.position; assert.ok(Math.abs((B[0] - A[0]) * (G.z - A[1]) - (B[1] - A[1]) * (G.x - A[0])) / Math.hypot(B[0] - A[0], B[1] - A[1]) < 30, 'it goes through the target'); assert.ok(Math.hypot(B[0] - A[0], B[1] - A[1]) > 10000, 'the light goes on behind the target'); } }
    HEAVY.on = false; try { const o = heavies(), p = gun(o.b.sides[0], 'lance'); beam(o, 0, p, true, 10); o.st.draw(11, 1.5); assert.equal(o.st.heavy.surge.n, 0); assert.equal(o.lines.filter(near2).length, 1); } finally { HEAVY.on = true; }
    assert.notEqual(lookOf({ arm: 'lance', T: { breaks: 'x' } }, 'nmb'), lookOf({ arm: 'lance', T: {} }, 'nmb'));
  });
  const near2 = (l) => Math.hypot(l[0] - l[3], l[2] - l[5]) > 5000; // a line from ship to ship
  // real ships with real turrets. The guns of a side stand at real places of the hull, the target is all round it
  test('the barrel of a turret follows its target: the light lies on its axis and starts in the middle of its mouth', async () => {
    const { Yard, assemble } = await import('./yard.js'), bad = []; let turns = 0; for (const [f, l, key] of [['nmb', 'P', 'role5'], ['exu', 'P', 'role5'], ['jsn', 'A', 'ship2']]) {
      const M = await import(l === 'P' ? `./new-${f}.js` : `./fleet-${f}.js`), y = new Yard(M.pal, 3); M.models[l][key][2](y); const G = assemble(y, M.look, 1, f), u = G.userData; u.arm(); const x = { G, u, len: u.len, dark() {} };
      for (let i = 0; i < 12; i++) for (const y1 of [-600, 0, 600]) { const o = heavies(); o.st.ships[0] = x; const w = i * Math.PI / 6, S = o.b.sides[0], T = o.b.sides[1]; T.at = [Math.cos(w) * 5000, Math.sin(w) * 5000, y1]; o.st.ships[1].G.position.set(T.at[0], y1, T.at[1]); o.st.ships[1].G.updateMatrixWorld(true); G.updateMatrixWorld(true); u.step(0, false); x.held = null;
        const p = gun(S, 'lance'); beam(o, 0, p, true, 10); o.st.draw(11, 1.5); const m = o.st.bores.get(p).m, q = o.st.heavy.slots[0]; if (!m?.mount) { bad.push(`${f} ${i}: no turret`); continue; } turns++; m.now(); const to = V(T.at[0] + 40, y1, T.at[1]), off = m.d.angleTo(to.sub(m.p)) * 180 / Math.PI, skew = m.d.angleTo(q.m.d) * 180 / Math.PI; if (!(off < .1) || !(skew < .1) || !(q.m.p.distanceTo(m.p) < .01)) bad.push(`${f} ${i} ${y1}: ${off} degrees off the target, ${skew} degrees between barrel and light, ${q.m.p.distanceTo(m.p)} m from the mouth`); } }
    assert.equal(turns, 108); assert.deepEqual(bad, []);
  });
  // ships whose light guns are fixed barrels: the list of the rules is the list that the models show
  test('a fixed light gun: the rules know each hull that has no turret for light, and no other', async () => {
    const { Yard, assemble } = await import('./yard.js'), { mouths } = await import('./mouths.js'), { FIXED } = await import('./parts.js'), ids = new Set(), seen = []; for (const [f, k] of [['play-ships.js', 'HULLS'], ['intel-hulls.js', 'HULLS'], ['battle-ships.js', 'SHIPS']]) for (const h of Object.values((await import(`./${f}`))[k])) if (h?.id) ids.add(h.id); assert.ok(ids.size > 50, `${ids.size} hulls`);
    for (const id of ids) { const [f, l, key] = id.split('-'), M = await import(l === 'O' ? './diamond-cng.js' : l === 'P' ? `./new-${f}.js` : l === 'R' ? `./roles-${f}.js` : `./fleet-${f}.js`), F = M.pal ? M : await import(`./fleet-${f}.js`), y = new Yard(F.pal, 3); (M.models || { R: M.roles })[l][key][2](y); const G = assemble(y, F.look, 1, f); G.userData.arm(); const m = mouths(G), light = m.filter((q) => ['laser', 'beam', 'cut', 'guard'].includes(q.kind)); if (!light.some((q) => q.mount) && (light.length || m.some((q) => q.kind === 'spine' && !q.mount))) seen.push(id); }
    assert.deepEqual(seen.sort(), [...FIXED].sort());
  });
  test('a ship with fixed light guns turns its bow to the target, and its light lies on the axis of the barrel and starts in its mouth', async () => {
    const { Yard, assemble } = await import('./yard.js'), { Battle } = await import('./battle.js'), bad = []; let n = 0; for (const [file, l, key] of [['new-nmb.js', 'P', 'role8'], ['fleet-asi.js', 'A', 'ship2'], ['diamond-cng.js', 'O', 'ship2'], ['fleet-cng.js', 'A', 'ship2']]) {
      const M = await import(`./${file}`), f = file.slice(-6, -3), F = M.pal ? M : await import(`./fleet-${f}.js`), y = new Yard(F.pal, 3); M.models[l][key][2](y); const G = assemble(y, F.look, 1, f), u = G.userData; u.arm(); const x = { G, u, len: u.len, dark() {} };
      for (const at of [[5000, 0, 0], [3000, 4000, 700], [-6000, 900, -500], [-200, -9000, 0]]) { const o = heavies(), S = o.b.sides[0], T = o.b.sides[1]; o.st.ships[0] = x; T.at = [...at]; o.st.ships[1].G.position.set(at[0], at[2], at[1]); o.st.ships[1].G.updateMatrixWorld(true); S.bow = true; o.b.laws = { bow: true }; const lead = gun(S, 'beam'), two = gun(S, 'laser', 1); S.yaw = Battle.prototype.off.call({ foe: () => T }, S, lead); assert.ok(Math.abs(Battle.prototype.off.call({ foe: () => T }, S, lead)) < 1e-9);
        G.position.set(0, 0, 0); G.rotation.set(0, S.yaw, 0, 'YXZ'); G.updateMatrixWorld(true); beam(o, 0, lead, true, 10); beam(o, 0, two, true, 10); o.st.draw(11, 1.5); const q = o.st.heavy.slots[0], m = o.st.bores.get(lead).m, w = o.st.bores.get(two).m, to = V(at[0] + 40, at[2], at[1]), deg = (a, b) => a.angleTo(b) * 180 / Math.PI, thin = o.lines.find((l) => Math.hypot(l[0] - l[3], l[2] - l[5]) > 3000), A = V(thin[0], thin[1], thin[2]), B = V(thin[3], thin[4], thin[5]); n++;
        const off = deg(m.d, to.clone().sub(m.p)), skew = deg(m.d, q.m.d), side = deg(w.d, B.clone().sub(A)); if (!(off < .1 && skew < .1 && side < .1 && q.m.p.distanceTo(m.p) < .01 && A.distanceTo(w.p) < .01 && B.distanceTo(to) < 60)) bad.push(`${file} ${key} ${at}: ${off}, ${skew}, ${side} degrees, ${B.distanceTo(to)} m`); } }
    assert.equal(n, 16); assert.deepEqual(bad, []);
  });
  test('with the law bow off (the game) the light of a fixed gun starts in its barrel and goes to its target, and the ship does not turn for it', async () => {
    const { Yard, assemble } = await import('./yard.js'), M = await import('./fleet-asi.js'), y = new Yard(M.pal, 3); M.models.A.ship2[2](y); const G = assemble(y, M.look, 1, 'asi'), u = G.userData; u.arm();
    for (const bow of [false, true]) { const o = heavies(), S = o.b.sides[0], T = o.b.sides[1], at = V(5000, 700, 1500); o.st.ships[0] = { G, u, len: u.len, dark() {} }; S.bow = true; S.yaw = 1.2; o.b.laws = { bow }; o.b.off = () => 0; T.at = [at.x, at.z, at.y]; o.st.ships[1].G.position.copy(at); o.st.ships[1].G.updateMatrixWorld(true); G.position.set(0, 0, 0); G.rotation.set(0, S.yaw, 0, 'YXZ'); G.updateMatrixWorld(true); const was = G.quaternion.clone(), p = gun(S, 'laser');
      beam(o, 0, p, true, 10); o.st.draw(11, 1.5); const m = o.st.bores.get(p).m, start = m.p.clone(), l = o.lines.find((q) => Math.hypot(q[0] - q[3], q[2] - q[5]) > 3000), turned = G.quaternion.angleTo(was); G.quaternion.copy(was); G.updateMatrixWorld(true); p.aim ??= 0; o.st.settle(S); const led = G.quaternion.angleTo(was); if (bow) { assert.ok(led > .3, 'the test sees a ship that turns before its shot'); assert.ok(turned > .3, 'the test sees a ship that turns'); continue; }
      assert.ok(turned < 1e-6 && led < 1e-6, `the ship turned ${turned}, ${led}`); assert.ok(V(l[0], l[1], l[2]).distanceTo(start) < .01, 'it starts in the mouth of the barrel'); assert.ok(V(l[3], l[4], l[5]).distanceTo(at) < 200, 'and ends at the target'); }
  });
  test('two heavy shots at a time: the third gun keeps its line', () => { const o = heavies(), l = [0, 1, 2].map((i) => gun(o.b.sides[0], 'lance', i)); for (const p of l) beam(o, 0, p, true, 10); o.st.draw(11, 1.5); assert.equal(o.st.heavy.surge.n, 2); assert.equal(o.lines.filter(near2).length, 1); });
  test('a lance that the rules switch on and off with each tick is one shot, not a row of flashes', () => {
    const run = (dark, lit) => { const o = heavies(), p = gun(o.b.sides[0], 'lance'); let t = 10; for (; t < 40; t += dark + lit) { beam(o, 0, p, true, t); o.st.draw(t, 1.5); beam(o, 0, p, false, t + lit); o.st.draw(t + lit, 1.5); } return o.st.heavy.opened; };
    assert.equal(run(.1, .1), 1); assert.ok(run(3, 3) >= 4, 'the counter counts'); assert.ok(run(.8, .8) <= 1 + 30 / 1.5 / 2.5, 'more than one flash in 2.5 s');
  });
  test('the strain begins only when the rules know the second of the shot, and not for a ship that nobody sees', () => {
    const at = (arm, f = () => {}, hidden = false, k = 0) => { const o = heavies(), p = gun(o.b.sides[k], arm, 0, { aim: 1, lock: 12 }); f(o, p); o.st.draw(10, 1.5, hidden); o.st.draw(11, 1.5, hidden); return [o, p, o.st.heavy.slots.filter((s) => s.mode === 1).length]; };
    assert.equal(at('beam')[2], 1); assert.equal(at('lance')[2], 0, 'a lance does not wait'); assert.equal(at('laser')[2], 0); assert.equal(at('beam', (o, p) => { p.aim = null; })[2], 0); assert.equal(at('beam', (o) => { o.b.sides[0].hot = true; })[2], 0); assert.equal(at('beam', (o) => { o.b.sides[0].sees = false; })[2], 0); assert.equal(at('beam', undefined, true, 1)[2], 0); assert.equal(at('beam', undefined, false, 1)[2], 1);
    const [o, p] = at('beam'); assert.equal(o.st.heavy.surge.n, 0, 'no light before the shot'); beam(o, 0, p, true, 12.1); o.st.draw(12.6, 1.5); assert.equal(o.st.heavy.surge.n, 1); assert.equal(o.st.heavy.slots[0].t0, 12.1);
    const [w] = at('beam'); for (let t = 12; t < 13.2; t += .1) w.st.draw(t, 1.5); assert.equal(w.st.heavy.slots[0].mode, 0, 'no shot came: the strain dies'); assert.equal(w.st.heavy.opened, 0);
  });
  test('a strain ends when the gun is out of sight, behind a rock or out of the fight', () => {
    const run = (n, k, f) => { const o = heavies(n); gun(o.b.sides[k], 'beam', 0, { aim: 1, lock: 13 }); let hidden = false; o.st.draw(10, 1.5); o.st.draw(10.5, 1.5); assert.equal(o.st.heavy.slots[0].mode, 1); hidden = f(o) === true; const l = []; for (const t of [10.6, 12.9, 13.5, 20]) { o.st.draw(t, 1.5, hidden); l.push(o.st.heavy.slots[0].mode); } return l; };
    assert.deepEqual(run(2, 1, () => true), [0, 0, 0, 0], 'a hidden enemy goes dark at once'); assert.equal(run(2, 0, (o) => { o.b.sides[0].sees = false; })[1], 0, 'the own gun behind a rock fades'); assert.deepEqual(run(3, 1, (o) => { o.b.sides[1].end = { gone: true }; }), [0, 0, 0, 0], 'a shooter that is out'); assert.deepEqual(run(3, 0, (o) => { o.b.sides[0].end = { gone: true }; }), [0, 0, 0, 0]);
    assert.equal(run(2, 1, () => {})[0], 1, 'in sight it goes on');
  });
  test('a heavy shot stops in the picture in which its target is gone', () => { const o = heavies(3), p = gun(o.b.sides[0], 'lance'); beam(o, 0, p, true, 10); o.st.draw(11, 1.5); assert.equal(o.st.heavy.slots[0].mode, 2); o.b.sides[1].end = { gone: true }; o.st.draw(11.02, 1.5); assert.equal(o.st.heavy.slots[0].mode, 3); });
  test('the light goes in on the near side of the hull and comes out on the far side, and the fire there is large only when the part is lost', () => {
    const cells = [], own = []; for (let x = -200; x <= 200; x += 10) for (let z = -30; z <= 30; z += 10) { cells.push([x, 0, z]); own.push(0); } const main = {}, u = { n: cells.length, s: 10, cells, own };
    const o = heavies(), p = gun(o.b.sides[0], 'lance'), a = o.st.ships[1]; a.u.sim = { units: [u], chunks: [{ body: main }], main }; o.b.sides[1].P[1].ok = true; beam(o, 0, p, true, 10); o.st.draw(11, 1.5); const { o: q, m } = o.st.heavy.slots[0], [h] = q.path, along = (v) => v.clone().sub(m.p).dot(m.d), line = (v) => v.clone().sub(m.p).addScaledVector(m.d, -along(v)).length(), side = (v) => a.G.worldToLocal(v.clone());
    assert.equal(q.path.n, 1); assert.ok(along(h.b) > along(h.a) + 40, 'it goes through the hull'); assert.ok(line(h.a) < 1 && line(h.b) < 1, 'both holes lie on the straight line'); assert.ok(Math.abs(Math.abs(side(h.a).z) - 30) < 12 && Math.abs(Math.abs(side(h.b).z) - 30) < 12 && side(h.a).z * side(h.b).z < 0, `${side(h.a).z}, ${side(h.b).z}`);
    const small = h.r; o.b.sides[1].P[1].ok = false; o.st.draw(11.1, 1.5); assert.ok(h.r > small * 1.8, 'the rules say when it is large'); const at = h.b.clone(); a.G.position.x += 50; beam(o, 0, p, false, 11.2); o.st.draw(11.3, 1.5); assert.ok(Math.abs(h.b.x - at.x - 50) < 5, 'the hole stays on the ship');
    const w = heavies(), g = gun(w.b.sides[0], 'lance'); w.st.ships[1].u.sim = a.u.sim; w.b.sides[1].on = true; w.st.skin = () => true; beam(w, 0, g, true, 10); w.st.draw(11, 1.5); assert.equal(w.st.heavy.slots[0].o.path.n, 0, 'no hole behind a shield'); assert.equal(w.st.heavy.slots[0].o.soft, true);
    const r = heavies(), l = gun(r.b.sides[0], 'lance'), T = r.st.ships[1].G.position; r.st.ships[1].u.sim = a.u.sim; r.b.rocks.bodies.push({ balls: [{ c: [T.x * 1.5, 0, T.z * 1.5], r: 200 }] }); beam(r, 0, l, true, 10); r.st.draw(11, 1.5); const F = r.st.heavy.surge.L[1], end = Math.hypot(F.getX(0) - T.x * 1.5, F.getZ(0) - T.z * 1.5); assert.ok(end < 230 && end > 150, `the rock behind the ship stops the light: ${end}`);
  });
  test('a heavy beam that goes through the hull is shown from the side and from behind the ship, when nothing is in the way', () => {
    const cut = (arm, more, up = false) => { const o = heavies(), p = gun(o.b.sides[0], arm), a = o.st.ships[1], main = {}; a.u.sim = { units: [{ s: 6, n: 5, own: new Int32Array(5), cells: [-24, -12, 0, 12, 24].map((x) => [40 + x, 0, 0]) }], chunks: [{ body: main }], main }; o.b.sides[1].on = up; if (up) o.st.skin = () => true; more?.(o, a); beam(o, 0, p, true, 10); o.st.draw(11, 1.5); o.st.shoot(1, 0, true); const l = o.looks.at(-1), T = a.G.position, w = T.clone().normalize(), q = V(l[0], l[1], l[2]).sub(T); return { o, l, far: q.dot(w), side: q.clone().addScaledVector(w, -q.dot(w)).length() }; };
    for (const arm of ['lance', 'beam']) { const { o, l, far, side } = cut(arm); assert.ok(far > 300, `${far} m behind the ship`); assert.ok(side > 200 && side < far, `${side} m to the side`); o.st.shoot(1, 1, false); const n = o.looks.at(-1); assert.ok(V(n[0], n[1], n[2]).distanceTo(V(l[0], l[1], l[2])) < 60, 'it does not jump'); o.st.heavy.clear(); o.st.shoot(1, 1.5, false); assert.ok(V(...o.looks.at(-1).slice(0, 3)).distanceTo(V(n[0], n[1], n[2])) < 60, 'the hole stays in the picture when the gun is dark'); o.st.shoot(1, 0, true); const m = o.looks.at(-1); assert.ok(V(m[0], m[1], m[2]).sub(o.st.ships[1].G.position).dot(o.st.ships[1].G.position) < 0, 'the next cut is the usual one'); }
    assert.ok(cut('laser').far < 0, 'a laser keeps the usual picture'); assert.ok(cut('lance', null, true).far < 0, 'no hole behind a shield');
    const free = cut('lance').l, at = (l, k) => ({ balls: [{ c: [9000 + (l[0] - 9000) * k, l[1] * k, -4000 + (l[2] + 4000) * k], r: 60 }] }), one = cut('lance', (o) => o.b.rocks.bodies.push(at(free, .5))); assert.ok(one.far > 300 && V(...one.l.slice(0, 3)).distanceTo(V(...free.slice(0, 3))) > 200, 'a rock is in the way: another side');
    assert.ok(cut('lance', (o) => o.b.rocks.bodies.push({ balls: [{ c: [9000 + 420, 0, -4000 - 190], r: 330 }] })).far < 0, 'rock on each side: the usual picture');
  });
  test('a part that is lost to a lance adds no round light: the picture is the line and nothing else', () => { const o = heavies(), p = gun(o.b.sides[0], 'lance'), g = o.st.heavy.surge; o.b.sides[1].P[1].sim = [0, 0]; beam(o, 0, p, true, 10); o.st.draw(11, 1.5); const was = g.n; o.st.event({ kind: 'lost', side: 1, part: 1, cause: '0:0', t: 11 }); o.st.draw(12, 1.5); assert.equal(g.n, was); assert.equal(g.made.length, 2, 'the line and the threads'); assert.equal(g.orb, undefined); });
  test('the light ends when the gun is dark, the ship is out or the plan is on, and it goes on after the plan', () => {
    const o = heavies(), p = gun(o.b.sides[0], 'lance'), g = o.st.heavy; beam(o, 0, p, true, 10); o.st.draw(11, 1.5); o.st.draw(11, 1.5, false, true); assert.equal(g.surge.n, 0); assert.equal(g.surge.line.visible, false); o.st.draw(11.1, 1.5); assert.equal(g.surge.n, 1);
    beam(o, 0, p, false, 12); o.st.draw(13, 1.5); assert.equal(g.slots[0].mode, 3); o.st.draw(18, 1.5); assert.equal(g.slots[0].mode, 0); assert.equal(g.surge.n, 0);
    const m = heavies(3), q = gun(m.b.sides[1], 'lance'); beam(m, 1, q, true, 10); m.st.draw(11, 1.5); m.b.sides[1].end = { gone: true }; m.st.draw(11.5, 1.5); assert.equal(m.st.heavy.slots[0].mode, 3); m.st.draw(17, 1.5); assert.equal(m.st.heavy.slots[0].mode, 0);
  });
  test('the picture changes nothing in the rules: parts, guns and sides stay as they are', () => {
    const o = heavies(), p = gun(o.b.sides[0], 'beam', 0, { aim: 1, lock: 12 }), own = new Set(['bore', 'flash', 'flashOn']), text = () => JSON.stringify(o.b.sides, (k, v) => (own.has(k) ? undefined : v)); let was = text(); for (let t = 10; t < 12; t += .1) o.st.draw(t, 1.5); assert.equal(text(), was); beam(o, 0, p, true, 12); was = text(); for (let t = 12; t < 15; t += .1) o.st.draw(t, 1.5); assert.equal(text(), was);
  });
  test('the camera of a ship looks at its target: the one that the player aims at, else its mark, else an enemy that is still there', () => {
    const { st, b, looks } = make(); assert.equal(st.other(0), 1); b.sides[0].mark = 2; assert.equal(st.other(0), 2); st.aim = 1; assert.equal(st.other(0), 1); st.aim = null; b.sides[2].end = { gone: true }; assert.equal(st.other(0), 1); assert.equal(st.other(1), 0);
    b.sides[2].end = null; b.sides[0].mark = 2; st.shoot(0, 0, true); const [px, , pz, tx, , tz] = looks.at(-1); assert.ok((tz - pz) * (AT[2][1]) + (tx - px) * AT[2][0] > 0, 'the camera does not look to ship 2');
  });
}
if (DIR) {
  const { library } = await import('./plan-models.mjs'); await library(DIR);
  const THREE6 = await import('three'), { Stage } = await import('./show-field-kit.js'), V = (x = 0, y = 0, z = 0) => new THREE6.Vector3(x, y, z), { Melee, shipOrders } = await import('./melee.js'), { fighter } = await import('./play-world.js'), { readFileSync } = await import('node:fs');
  test('three against three for five turns: the stage follows all six ships, and draws the shot of each one that fires', () => {
    const out = [], hull = ['exu-P-role1', 'gfd-R-role3', 'exu-P-role3', 'gfd-R-role3', 'exu-P-role1', 'gfd-R-role3'], teams = [0, 0, 0, 1, 1, 1];
    const b = new Melee(hull.map((h) => fighter({ hull: h, crew: 20, wear: 0, mods: [] })), { seed: 5, teams, sims: false, at: [[0, 0], [-1500, -3500], [-1500, 3500], [14000, 0], [15000, -3500], [15000, 3500]] });
    const ships = b.sides.map(() => ({ G: new THREE6.Group(), len: 300, u: { step() {} }, dark() {} })), fx = { begin() {}, end() {}, line() {}, glow() {}, puff() {}, boil() {}, muzzle() {}, strike() {} }, st = Object.create(Stage.prototype);
    Object.assign(st, { b, ships, fx, log: 0, wrecks: [], rocks: [], prev: b.sides.map(() => [0, 0, 0, 0, 0]), cur: b.sides.map(() => [0, 0, 0, 0, 0]), items: Array.from({ length: 512 }, () => ({ kind: '', on: false, t0: 0, t1: 0, o: V(), p: V(), d: V(), s: 1, side: 0, to: 1, seed: 0, id: 0, at: -1, end: Infinity, bend: null })), next: 0, byId: new Map(), aim: 3, dust: [], cut: { who: -1, at: -9, n: 0 }, mouth: () => null, light() {}, haze() {},
      shields: ships.map(() => ({ hits: Array.from({ length: 12 }, () => ({ e: V(), t: -99 })), k: 0, m: {}, r: V(1, 1, 1), begin() {}, hit() {}, meet: (a, c) => ({ e: c.clone(), p: c.clone() }) })), skin: () => true, film: { crowd: () => ({ add: (l) => out.push(...l), act() {} }), cam: { position: V(), fov: 40 }, look() {}, ctx: { R: { domElement: { height: 540 } } } } });
    const fired = new Set(), drawn = new Set(), at = []; let turns = 0; st.mark(); st.mark();
    for (; turns < 5 && !b.over; turns++) {
      b.begin(b.sides.map((S, k) => shipOrders(b, k).orders));
      while (b.tock()) { st.mark(); st.pose(1); st.read((e) => { if (e.kind !== 'launch' || e.what === 'boat') return; fired.add(e.side); const q = st.byId.get(e.id); if (q) { drawn.add(e.side); assert.equal(q.to, b.fly.find((m) => m.id === e.id)?.to ?? q.to); assert.notEqual(teams[q.to], teams[e.side]); } }); st.draw(b.t, 1); }
      b.end(); st.read(); b.sides.forEach((S, k) => { at[k] = ships[k].G.position.clone(); });
    }
    assert.ok(turns >= 3, `${turns} turns`); for (const q of out) { assert.ok(b.sides[q.ship], 'a person belongs to a ship of the fight'); assert.ok(q.p.concat(q.v).every(Number.isFinite), 'a person has a place'); } assert.ok([2, 4, 5].some((k) => fired.has(k)), 'a third ship fires'); assert.deepEqual([...drawn].sort(), [...fired].sort()); b.sides.forEach((S, k) => { assert.ok(Math.hypot(ships[k].G.position.x - S.at[0], ships[k].G.position.z - S.at[1]) < 400, `ship ${k} is not where the rules have it`); });
  });
  test('the chart of a fight of many has each ship that the player knows, one time, and gives away no other', async () => {
    const { others } = await import('./show-field.js'), b = { sides: [0, 1, 2, 3, 4].map((k) => ({ k, y: k * 100, yaw: k })) }, c = (k, seen, hostile) => ({ k, seen, hostile, name: `S<${k}`, fleet: 'gfd', place: [k, -k] });
    const l = others([c(1, 'now', true), c(2, 'now', true), c(3, 'memory', true), c(4, 'contact', false)], b, 1); assert.deepEqual(l.map((q) => q.k), [2, 3, 4]); assert.deepEqual(l.map((q) => q.at), [[2, -2, 200], [3, -3, 0], [4, -4, 400]]); assert.deepEqual(l.map((q) => q.old), [false, true, false]); assert.equal(l[1].yaw, Math.PI); assert.match(l[2].name, /^Friend: /); assert.ok(l.every((q) => !/</.test(q.name)));
  });
  test('the page puts no second stage over the stage', () => { assert.equal(/wrapStage/.test(readFileSync(new URL('./show-field.js', import.meta.url), 'utf8')), false); });
  test('the picture goes between the player and the ship that the player aims at, and never to a ship that is not there', async () => {
    const { cutTo } = await import('./show-field.js'); assert.equal(typeof cutTo, 'function', 'cutTo');
    for (const enemy of [1, 3, 5]) for (const who of [0, 1, 3, 5]) for (const hold of [.1, 1, 2, 4]) for (let n = 0; n < 16; n++) { const w = cutTo(who, enemy, hold, !!(n & 1), !!(n & 2), !!(n & 4), !!(n & 8)); assert.ok([-1, 0, enemy].includes(w), `${who} to ${w}, enemy ${enemy}`); }
    // two ships: as it was
    for (const who of [0, 1]) for (const hold of [.1, 1, 2, 4]) for (let n = 0; n < 16; n++) { const want = !!(n & 1), seen = !!(n & 2), out = !!(n & 4), come = !!(n & 8), was = want && seen && hold > .5 ? 1 : hold < 1.7 ? -1 : out && who === 0 && seen ? 1 : come && who === 1 ? 0 : hold > 3 ? (seen ? 1 - who : 0) : -1; assert.equal(cutTo(who, 1, hold, want, seen, out, come), was); }
  });
}
