// Does the port fit the real ships? For every station of a fleet and every ship that visits it: the port takes the containers that you see, each one lies inside the deck and the reach of a crane, nothing is above it, it is drawn where the rules say that it is, the arms have fixed hull to hold, and the ship has a berth.
// Usage: node port-fit.mjs <folder of the npm package three> <fleet of the station, for example spc> [station size 1, 2 or 3]. Exit 1 when something does not fit. Run it by hand after a change of a ship, a station or the port: the repo does not have the library
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const [dir, home, only] = process.argv.slice(2); if (!dir || !home) { console.error('usage: node port-fit.mjs <three folder> <fleet> [size]'); process.exit(2); }
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(dir, 'build/three.module.js')).href : s.startsWith('three/addons/') ? pathToFileURL(resolve(dir, 'examples/jsm', s.slice(13))).href : s, c) });
const THREE = await import('three'), { Yard, assemble } = await import('./yard.js'), { PortPage } = await import('./port-page.js'), { measure, berths, fitted, racks } = await import('./port-site.js'), { hang, stance, seat } = await import('./port-view.js'), { Port, column } = await import('./port.js'), { CLASSES } = await import('./port-data.js');
const ARMOURED = new Set(['Forward Contract', 'Long Position']); // containers behind armour from every side, by design: these load through a bay
const fleets = new Map(), made = new Map(), fleet = async (f) => fleets.get(f) || fleets.set(f, { ...await import(`./fleet-${f}.js`), roles: (await import(`./roles-${f}.js`)).roles }).get(f);
async function build(f, L, c) { const id = `${f}-${L}-${c}`; if (made.has(id)) return made.get(id); const m = await fleet(f), e = (L === 'R' ? m.roles : m.models[L])?.[c]; if (!e) return null; const k = new Yard(m.pal, 'ABRK'.indexOf(L) * 31 + c.length * 7 + (+c.slice(-1) || 0) + 3); e[2](k); const g = assemble(k, m.look, 3, f), o = { id, name: e[0], u: g.userData }; g.updateMatrixWorld(true); made.set(id, o); return o; }
let bad = 0; const fail = (t) => { bad++; console.log(`  FAIL ${t}`); };
for (const size of only ? [+only] : [1, 2, 3]) {
  const guests = []; for (const q of PortPage.guests(`f2-${home}`, size)) { if (q.ride) continue; const s = await build(q.f.slice(3), q.lang, q.key); if (s) guests.push({ ...s, cls: q.cls, mines: q.mines, fleet: q.f.slice(3) }); }
  const S = fitted(size, guests), models = []; for (const g of guests) { const t0 = performance.now(), m = measure(g.u, size, CLASSES[g.cls].hold, S); g.ms = performance.now() - t0; if (m) models.push({ id: g.id, name: g.name, fleet: g.fleet, cls: g.cls, mines: g.mines, u: g.u, ...m }); else fail(`${g.id} ${g.name}: no cargo place`); }
  S.fit = Math.max(S.fit, ...models.map((m) => m.wide));
  for (const L of ['A', 'B']) {
    const st = await build(home, L, `station${size}`); if (!st) continue; const site = berths(st.u, size, S), port = new Port({ size, fitted: S, fleet: home, front: site.front, models: models.map(({ u, ...m }) => m), berths: site.list, open: racks(st.u) }, 1), room = Math.max(...site.list.map((b) => b.clear));
    console.log(`${home} ${L} station${size} ${st.name}: ${site.list.length} berths, room ${room | 0} m, deck for ${S.box.l.toFixed(0)} x ${S.box.s.toFixed(1)} m${site.pier ? ', pier' : ''}`);
    for (const m of models) if (m.wide > room) fail(`${m.id} ${m.name} is ${m.wide | 0} m wide and finds no berth`);
    if (L === 'B') continue; const b = port.berths[0];
    for (const m of models) {
      const { u } = m, g = guests.find((q) => q.id === m.id), units = u.info.units || [], loads = m.cols.reduce((n, c) => n + c.spots.length, 0), ship = { berth: b, yaw: 0, model: m }, edge = b.wide[0] - S.box.s * 1.6;
      console.log(`  ${m.id} ${m.name}: ${m.kind}, ${m.cols.length} columns, ${m.kind === 'rack' ? `${loads} of ${units.length} containers` : 'hatch'} ${m.dim.map((x) => x.toFixed(1)).join(' x ')} m, roll ${Math.round(m.turn * 180 / Math.PI)}, ${m.ties.length} grips, ${g.ms | 0} ms`);
      if (units.length && m.kind !== 'rack' && !ARMOURED.has(m.name)) fail(`${m.name} has ${units.length} containers outside, but the port uses a hatch`);
      if (m.ties.length < S.lines + 3) fail(`${m.name} has ${m.ties.length} grips, needs ${S.lines + 3}`);
      b.slide.p = [m.shift, 0, 0]; b.deck = m.wide + S.box.s * 3; const pose = new THREE.Matrix4().compose(new THREE.Vector3(...port.docked(b, { model: m })), stance(ship), new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-m.mid, 0, 0));
      m.cols.forEach((c, i) => { const at = b.spot(c.spots[0]), w = b.workers[i]; if (at[0] < S.box.l * .2 || at[0] > b.long - S.box.l * .2) fail(`${m.name}: column ${i + 1} is off the deck, ${at[0] | 0} of ${b.long | 0} m`);
        for (const q of c.spots) { if (q.z > edge || -q.z > hang(port) || hang(port) > b.wide[0] * 2) fail(`${m.name}: a container is out of reach`); if (m.kind !== 'rack') continue; const M = seat(units[q.id], new THREE.Matrix4()).premultiply(pose), P = new THREE.Vector3(0, .5, 0).applyMatrix4(M), R = new THREE.Vector3(...b.world([b.spot(q)[0], q.u + m.dim[1] / 2, q.z])); if (P.distanceTo(R) > m.dim[1] * .06) fail(`${m.name}: container ${q.id} is drawn ${P.distanceTo(R).toFixed(1)} m from its place`); }
        // a line from the top of the stack straight up meets nothing
        if (m.kind === 'rack') for (const q of new Map(c.spots.slice().reverse().map((x) => [x.cell, x])).values()) { const o = units[q.id], up = new THREE.Vector3(0, Math.cos(m.turn), -Math.sin(m.turn)), side = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), up); for (const e of [-.4, 0, .4]) for (const f of [-.3, .3]) { const from = new THREE.Vector3(...o.p).addScaledVector(up, o.s * .8).addScaledVector(side, o.s * f); from.x += o.l * e; const ray = new THREE.Raycaster(from, up); for (const p of u.parts) { if (!p.geo || !p.node) continue; p.geo.boundingBox || p.geo.computeBoundingBox(); if (!ray.ray.intersectsBox(p.geo.boundingBox)) continue; const h = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })).raycast, l = []; h.call(new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray, l); if (l.length) { fail(`${m.name}: "${p.o.name || p.kind}" is ${l[0].distance.toFixed(0)} m above container ${q.id}`); return; } } } }
      });
    }
  }
}
console.log(bad ? `${bad} faults` : 'fits'); process.exit(bad ? 1 : 0);
