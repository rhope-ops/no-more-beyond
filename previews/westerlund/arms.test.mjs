// "Weapons out" must do something on every ship of every fleet. Set THREE_DIR to the folder of three.js. No THREE_DIR: the test is skipped, not passed
//   THREE_DIR=…/node_modules/three node --test arms.test.mjs        FLEETS=nmb,jsn: only these
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url';
const DIR = process.env.THREE_DIR, LEAST = 250, PX = 700; // 250: the old Penalty Clause, where the owner saw nothing move, had 177. LEAST: moved size x way, in pixels squared, on a picture that shows the ship 700 pixels long
if (!DIR) test('weapons out', { skip: 'THREE_DIR is not set' }, () => {});
else {
  registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
  const THREE = await import('three'), { Yard, assemble } = await import('./yard.js'), { catalog, NEW_ONLY, NEWS, WORKS } = await import('./data.js');
  // the fleets load with the line of app.js itself, so the test sees what the page sees
  const line = readFileSync(new URL('app.js', import.meta.url), 'utf8').match(/const fleetMod = (.*);/)[1].replace(/import\(/g, 'imp('), load = new Function('NEW_ONLY', 'NEWS', 'WORKS', 'imp', `return ${line}`)(NEW_ONLY, NEWS, WORKS, (p) => import(new URL(p, import.meta.url)));
  const build = (m, f, q) => { const e = m.models[q.set][q.key], { pal, look } = q.set === 'P' ? m.next : q.set === 'S' ? m.rig : m, k = new Yard(pal, 'ABRKYD'.indexOf(q.set) * 31 + q.key.length * 7 + (+q.key.slice(-1) || 0) + 3); e[2](k); const G = assemble(k, look, 3, f, /^(station|colony|yard|def)/.test(q.key)); (m.dress || (() => {}))(THREE, G); return { k, u: G.userData, G, name: e[0] }; };
  // the middle and the size of each moving part and of each door
  const look = ({ k, u, G }) => { G.updateMatrixWorld(true); const out = [], a = new THREE.Vector3(), b = new THREE.Box3(), s = new THREE.Vector3(); for (const p of u.parts) if (p.geo) { p.geo.boundingBox || p.geo.computeBoundingBox(); const c = p.geo.boundingBox; for (let i = 0; i < 8; i++) out.push([a.set(i & 1 ? c.max.x : c.min.x, i & 2 ? c.max.y : c.min.y, i & 4 ? c.max.z : c.min.z).applyMatrix4(p.node.matrixWorld).clone(), p.kind === 'spin' || p.kind === 'haul' || p.o.slow || p.home?.kind === 'spin' ? 0 : c.getSize(s).length() / 8]); }
    for (const q of k.lids || []) { const P = q.part.geo.attributes.position; b.makeEmpty(); for (let i = q.from * 3; i < q.to * 3; i++) b.expandByPoint(a.fromBufferAttribute(P, i)); out.push([b.getCenter(new THREE.Vector3()), b.getSize(s).length()]); } return out; };
  const moved = (a, b, len) => a.reduce((n, [p, s], i) => n + s * p.distanceTo(b[i][0]), 0) * (PX / len) ** 2;
  for (const f of (process.env.FLEETS || 'spc,exu,jsn,nmb,gfd,mma,cng,uic,asi').split(',')) test(`weapons out: ${f}`, async () => {
    const m = await load(f), bad = [], fixed = [], none = []; let n = 0; for (const q of catalog(f)) {
      if (!m.models[q.set]?.[q.key]) { none.push(`${q.set} ${q.key}`); continue; } const x = build(m, f, q), { u } = x, id = `${f} ${q.set} ${q.key} ${x.name}`; n++; if (!u.arms) { if (u.armed) fixed.push(id); if (process.env.SAY) console.log(id.padEnd(48), u.armed ? 'fixed' : 'no weapons'); continue; }
      u.show(false); u.step(9, false, true); const a = look(x); u.show(true); u.step(9, false, true); let best = 0; const t0 = u.st.t; for (let i = 0; i < 10; i++) { u.st.t = t0 + i * 2.3; u.step(0, false, true); best = Math.max(best, moved(a, look(x), u.len)); }
      u.show(false); u.st.t = t0; u.step(9, false, true); const back = moved(a, look(x), u.len); if (process.env.SAY) console.log(id.padEnd(48), u.hides ? 'out' : 'ready', Math.round(best), back > 1 ? `BACK ${Math.round(back)}` : ''); if (best < LEAST) bad.push(`${id}: ${best.toFixed(0)}`); if (back > 1) bad.push(`${id}: ${back.toFixed(0)} away from its rest after "hide"`);
    } console.log(`${f}: ${n} models, ${fixed.length} with fixed weapons only${none.length ? `, no model yet: ${none.join(', ')}` : ''}`); assert.deepEqual(bad, []);
  });
  // "This ship fires": wherever the point is, a gun of the ship (or a missile, if it has no gun) must get there. If none reaches it, the ship turns. After that it is exactly where it was
  const { OwnFire } = await import('./own-fire.js'), { guns, bear } = await import('./mouths.js'), scene = new THREE.Scene(), WAYS = [[1, 0, 0], [-1, .1, .2], [.2, 1, 0], [.1, -1, .2], [0, 0, 1], [.3, .1, -1]];
  for (const f of (process.env.FLEETS || 'spc,exu,jsn,nmb,gfd,mma,cng,uic,asi').split(',')) test(`this ship fires: ${f}`, async () => {
    const m = await load(f), bad = []; let n = 0, turns = 0, slow = 0; for (const q of catalog(f)) {
      if (!m.models[q.set]?.[q.key] || q.set === 'S' || /^colony|^role12$/.test(q.key)) continue; const x = build(m, f, q), { u, G } = x, id = `${f} ${q.set} ${q.key} ${x.name}`; if (!u.armed) continue; n++; const own = new OwnFire(scene, G), c = u.box.getCenter(new THREE.Vector3());
      for (const w of WAYS) { const to = new THREE.Vector3(...w).normalize().multiplyScalar(u.len * .9).add(c), what = own.at(to), turn = own.way?.T || 0; if (!what.length) { bad.push(`${id}: nothing fires at ${w}`); break; } if (turn) { turns++; slow = Math.max(slow, turn); }
        let t = 0, off = 0, shots = 0; for (; t < 60; t += .1) { u.step(.1, true); const on = own.step(.1); for (const j of own.jobs) if (!j.w && own.t > j.t0 + .95 && own.t < j.t0 + .9 + j.T) { shots++; off = Math.max(off, bear(j.m.now(), to).over); } if (!on) break; }
        if (t >= 60) bad.push(`${id}: no end after ${w}`); if (off > .08) bad.push(`${id}: ${off.toFixed(2)} rad off at ${w}`); if (what.some((k) => k !== 'cell') && !shots) bad.push(`${id}: no shot at ${w}`); if (G.position.lengthSq() || G.quaternion.w !== 1) bad.push(`${id}: not back after ${w}`); if (own.told) own.told.length = 0; }
      own.free(); if (process.env.SAY) console.log(id); } console.log(`${f}: ${n} armed models fire at ${WAYS.length} points each, ${turns} turns, the longest ${slow.toFixed(1)} s`); assert.deepEqual(bad, []);
  });
}
