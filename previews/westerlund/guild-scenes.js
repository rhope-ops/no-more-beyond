// The pictures of the Guild station (guild.html): Market Street of works-four.js with your ship and its visitors at one pier. Only the tool that stores the pictures opens this file; the page shows stored pictures and loads no three.js
//   const M = await make(ctx)    ctx: Show.ctx() of show.js
//   M.sail(id, s)  the ship s seconds after it cast off (guild-ways.js).  await M.film(id)  -> { at(x, t), free() }  the work at one broken place of your ship (yard-crew.js), for the view `film.${id}`
//   await M.near(id)  -> { p, r, plain(), fit(q), bed() }  the drydock: your ship as she came, or with another module at one place (guild-refit.js), for the views `near.${id}` and yard. bed(): nothing but the module of the stock, far from the station, for the view `shelf`
//   M.view(name, n)  -> { scene, cam, step }   one of VIEWS, n: which of its cameras.  M.show(ids)  the ships that stand at the berths.  M.at(name) -> { point: [x, y, z] }
import { THREE } from './stage.js'; import { Yard, assemble } from './yard.js'; import { four } from './works-four.js';
import { V, space, glare } from './show-charts-kit.js'; import { air, stars } from './screens-scenes.js'; import { PLACES, VISITS } from './guild-data.js'; import { wreck } from './guild-hurt.js'; import { work } from './yard-crew.js'; import { dispose, module, ship as bare } from './guild-refit.js'; import { A, BERTH, EYE, LONG, OFF, OUT, SIDE, on, pier, way } from './guild-ways.js';
// ---- where things are: guild-ways.js. Here only the sails of the families, and the cameras
const FAMILY = { Halloran: -.51, Adeyemi: -.17, Varga: .17, Castellane: .51 }, SAIL = { Halloran: [-.51, 1250], Adeyemi: [-.306, 1500], Varga: [-.102, 1750], Castellane: [.102, 1680] } /* of its six sails the first four, by their colours */;
// eye, what it looks at, angle. The first one of each is the one that the page uses
export const VIEWS = {
  berth: [[EYE, pier(.62, 150, 60), 40], [pier(1.10, 540, 60), pier(.60, 150, 300), 46], [pier(1.12, 420, 150), pier(.60, 120, 90), 42]],
  yard: [[pier(.93, 552, 284), pier(.862, OFF + 15, 0), 17], [pier(.935, 560, 60), pier(.862, OFF, 2), 20.5], [pier(.80, 540, 210), pier(.862, OFF + 12, 2), 18.5]],
  office: [[[600, 2700, 12600], [0, 260, 900], 35], [[5200, 1500, 9800], [-300, 400, 700], 40]],
};
// the camera of the film of one broken place: the way from the hole to the camera [side, up, out], and how far. None of them sees another hole
const FILMS = { guns: [[.62, .55, .45], 43], cells: [[.62, -.62, .35], 43] /* they sit on the belly */, sensor: [[-.25, .85, -.45], 43], rads: [[.70, .75, .30], 56] }, LENS = 28, WIDE = { guns: 6.6, cells: 6 } /* m: a hole of 4.5 m would only burn these two */;
// the camera near one place of the drydock, the same way as FILMS. The place stands at the upper left, because the words are at the right and the modules below
const NEAR = { guns: [[.62, .60, .50], 30], top: [[.60, .58, .55], 33], lasers: [[.42, .78, .46], 27], beam: [[.66, .55, .52], 27], cells: [[.62, -.62, .42], 33], guard: [[.70, .40, .58], 17], sensor: [[.55, .62, -.52], 26] }, PUT = [.40, .40], SHELF = [0, 6e4, 0];
const basis = (x) => { const a = V(...x), z = V().crossVectors(a, Math.abs(a.y) > .99 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), y = V().crossVectors(z, a); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, y, z)); };
export const idOf = (v) => v.name.toLowerCase().replace(/ /g, '-');

export async function make(ctx) {
  const S = space(ctx, null, { fov: 40, near: 8, key: 4.6, fill: .9, sun: V(-.42, .60, .58) }), { scene, cam } = S, ships = {}, at = {}; S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#4a3828');
  const sky = { berth: { a: '#0a131b', b: '#20384a', warm: '#d9925c', at: [.80, .74], reach: .46, dust: .9, scale: .72, seed: 61.4 }, office: { a: '#0a121a', b: '#1f3545', warm: '#c98a5c', at: [.24, .66], reach: .50, dust: .95, scale: .6, seed: 18.6 } }, airs = Object.fromEntries(Object.entries(sky).map(([k, o]) => [k, air(o)])); scene.add(...Object.values(airs), stars(1100, 37, .85));
  // the station, with its own lamps and windows
  const e = four.sy7, k = new Yard(e.pal, 5); e.make(k); const G = assemble(k, e.look, 4, 'spc', true); if (k.info.finish) await k.info.finish(THREE, G, true); scene.add(G); G.userData.step?.(.016, true);
  const lamp = (p, c, n, d) => { const l = new THREE.PointLight(c, n, d, 1.6); l.position.set(...p); scene.add(l); }, star = (p, c, s) => { const g = glare(c, s); g.position.set(...p); scene.add(g); return g; }, steel = new THREE.MeshStandardMaterial({ color: '#4a4843', metalness: .5, roughness: .62 }), rust = new THREE.MeshStandardMaterial({ color: '#7a4a2e', metalness: .3, roughness: .7 });
  const bar = (a, b, w, h, m) => { const x = V(...b).sub(V(...a)), l = x.length(), o = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), m); o.quaternion.copy(basis(x.normalize().toArray())); o.position.set(...a.map((q, i) => (q + b[i]) / 2)); scene.add(o); return o; };
  // one ship at a berth: its nose looks away from the street, a gangway and two arms hold it. All of it comes and goes together
  async function moor(id, s, n) {
    const g = new THREE.Group(), box = s.box, wide = Math.max(Math.abs(box.min.z), Math.abs(box.max.z)), mid = (box.min.x + box.max.x) / 2, p = pier(BERTH[n], OFF, 14); scene.add(g); s.burn(0, 0); s.node.quaternion.copy(basis(OUT)); s.node.position.set(...p).addScaledVector(V(...OUT), -mid); s.node.updateMatrixWorld(true); s.u.step?.(0, true);
    for (const [t, w, m] of [[0, 7, steel], [-.28, 3, rust], [.28, 3, rust]]) g.attach(bar(pier(BERTH[n] + t * s.len / LONG, 148, 22), pier(BERTH[n] + t * s.len / LONG, OFF - wide * .5, 16), w, w * .7, m)); for (const t of [-.28, .28]) g.attach(star(pier(BERTH[n] + t * s.len / LONG, OFF - wide - 6, 24), '#ffd2a0', 12));
    ships[id] = { s, g, n, mid }; const C = (x, y, z) => s.node.localToWorld(V(x, y, z)).toArray(); at[id] = { mid: [...C(mid, 0, 0), s.len / 2], nose: C(box.max.x, 0, 0), tail: C(box.min.x, 0, 0), top: C(mid, box.max.y, 0), box: [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((l) => C([box.min.x, box.max.x][i], [box.min.y, box.max.y][j], [box.min.z, box.max.z][l])))) }; return s;
  }
  const own = await wreck('exu', 'role1'), node = new THREE.Group(); node.add(own.G); scene.add(node); // your ship is one that can break, in every picture
  const me = await moor('own', { node, u: own.u, box: own.u.box, len: own.u.len, burn: own.burn }, 1); for (const v of VISITS) await moor(idOf(v), await S.ship(...v.hull), v.berth);
  const parts = {}, rest = {}; for (const m of me.u.mods || []) { (parts[m.name] ??= []).push([...me.node.localToWorld(m.p.clone()).toArray(), m.r]); (rest[m.name] ??= []).push(m.p.toArray()); }
  // light at the pier: warm on the deck, colder on the hulls
  for (const n of [1, 2, 3, 4]) { lamp(pier(BERTH[n] + .02, 175, 95), '#ffc98c', 7000, 420); lamp(pier(BERTH[n] - .03, OFF + 130, 60), '#a8cdf2', 4200, 380); star(pier(BERTH[n] + .055, 150, 60), '#ffcf9a', 26); }
  // the slip of the yard: three light frames of lattice over the ship
  const slip = new THREE.Group(); scene.add(slip); const lattice = (a, b, w, up) => { const n = Math.round(Math.hypot(...b.map((x, i) => x - a[i])) / (w * 1.5)), at = (t, i, j) => a.map((x, q) => x + (b[q] - x) * t + OUT[q] * (i - .5) * w + up[q] * (j - .5) * w); for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) slip.attach(bar(at(0, i, j), at(1, i, j), .9, .9, steel)); for (let q = 0; q < n; q++) for (const [i, j, k, l] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) { const o = q % 2; slip.attach(bar(at(q / n, o ? k : i, o ? l : j), at((q + 1) / n, o ? i : k, o ? j : l), .5, .5, rust)); } };
  for (const t of [-.036, 0, .036]) { const x = BERTH[1] + t; lattice(pier(x, 150, 10), pier(x, 150, 62), 7, SIDE); lattice(pier(x, 147, 62), pier(x, OFF - 6, 62), 7, [0, 1, 0]); slip.attach(star(pier(x, OFF - 6, 57), '#ffe2ba', 9)); }
  const yardLight = [new THREE.PointLight('#ffe6c4', 9000, 300, 1.6), new THREE.PointLight('#bfe0ff', 5000, 300, 1.6)]; yardLight[0].position.set(...pier(.90, OFF + 120, 90)); yardLight[1].position.set(...pier(.81, OFF + 110, 20)); scene.add(...yardLight);
  const eye = VIEWS.yard[0][0], near = (l = []) => [...l].sort((a, b) => Math.hypot(...eye.map((x, i) => x - a[i])) - Math.hypot(...eye.map((x, i) => x - b[i])))[0]; // of two that are the same: the one on the side that you see
  const points = {
    berth: { slot: pier(BERTH[1], OFF, 14), market: on(A - .01, -260, 90), hall: pier(.60, 0, 70), office: on(A + .035, -120, 230), yard: pier(.86, 150, 60), end: pier(1, 0, 40), far1: pier(1.5, 900, 260), far2: pier(1.15, 430, 60) },
    yard: { ...Object.fromEntries(PLACES.map((q) => [q.id, near(parts[q.pin])]).filter((q) => q[1])), ...Object.fromEntries(at.own.box.map((p, i) => [`own.box${i}`, p])) },
    office: Object.fromEntries(Object.entries(FAMILY).flatMap(([f, a]) => [[f, on(a, 0, 70)], [`${f}.sail`, on(SAIL[f][0], -75, SAIL[f][1] - 200)]]).concat([['pier', pier(.9, 0, 0)]])),
  };
  const holes = Object.fromEntries(PLACES.filter((q) => q.hurt).map((q) => { const l = parts[q.pin]; return [q.id, own.balls(rest[q.pin][l.indexOf(points.yard[q.id])], (WIDE[q.id] || 4.5) + 9 * q.hurt, PLACES.indexOf(q) + 3)]; }));
  const SOOT = .55, dir = (d) => { const l = Math.hypot(...d); return [0, 1, 2].map((i) => (SIDE[i] * d[0] + OUT[i] * d[2] + (i === 1 ? d[1] : 0)) / l); };
  for (const id in holes) { const p = points.yard[id].slice(0, 3), [d, far] = FILMS[id], q = dir(d); VIEWS[`film.${id}`] = [[p.map((x, i) => x + q[i] * far), p, LENS]]; }
  // the drydock: the mounts of each place in the world, and a second ship of the same kind that can miss them
  const mounts = {}, spots = async (id) => { if (!mounts[id]) { const b = await bare(id); mounts[id] = b.spots; b.G.visible = false; mounts[id].ship = b.G; node.add(b.G); } return mounts[id]; }, plain = await bare(); plain.G.visible = false; node.add(plain.G); const drop = (G) => { if (G) dispose(G); };
  const inWorld = (l) => l.map(({ m, s }) => { const p = V(0, 0, 0).setFromMatrixPosition(m); return [...me.node.localToWorld(p).toArray(), s]; });
  return {
    async near(id) {
      const l = await spots(id), all = inWorld(l), p = near(all.filter((a) => id !== 'guard' || a[1] > me.node.position.y + 2)) /* of the guard guns one on top */, [d, far] = NEAR[id], q = dir(d); VIEWS[`near.${id}`] = [[p.slice(0, 3).map((x, i) => x + q[i] * far), p.slice(0, 3), LENS]]; let G = null; const show = (which) => { own.G.visible = false; plain.G.visible = which === plain.G; l.ship.visible = which === l.ship; drop(G); G = null; };
      return { p, all, plain: () => show(plain.G), async fit(q2) { const was = await module(q2, l, id); show(l.ship); G = was; node.add(G); G.updateMatrixWorld(true); }, free() { drop(G); l.ship.visible = plain.G.visible = false; own.G.visible = true; } };
    },
    // one module alone, in the dark over the station
    async shelf() { VIEWS.shelf = [[[SHELF[0] + 9, SHELF[1] + 8.5, SHELF[2] + 13], [SHELF[0] + 1.2, SHELF[1] + 1.7, SHELF[2]], 38]]; let G = null; const at0 = [{ m: new THREE.Matrix4().makeTranslation(...SHELF), s: 3 }]; return async (q) => { drop(G); G = null; if (q) scene.add(G = await module(q, at0)); }; },
    ids: Object.keys(ships), show(ids) { for (const id in ships) { ships[id].s.node.visible = ships[id].g.visible = ids.includes(id); if (ids.includes(id)) this.sail(id, 0); } },
    sail(id, x) { const { s, g, n, mid } = ships[id], w = way(n, x); s.node.quaternion.copy(basis(w.nose)); s.node.position.set(...w.p).addScaledVector(V(...w.nose), -mid); g.position.set(...SIDE).multiplyScalar(-w.slide); g.visible = x < 1.5; s.burn(w.burn, x * 3); s.node.updateMatrixWorld(true); g.updateMatrixWorld(true); return w; },
    ship: (id) => ({ n: ships[id].n, len: ships[id].s.len }),
    // breaks these places of your ship and no others; none: all whole. Gives how much of the hull went
    hurt(ids = [], soot = SOOT) { if (!ids.length) { own.whole(); own.soot = 0; return 0; } own.soot = soot; return own.hurt(ids.map((id) => [holes[id]])); },
    // a hole in the world: its middle, and how far the soot round it may reach
    hole: (id) => { const l = holes[id], b = l.at(-1); return [...own.G.localToWorld(V(...b.p)).toArray(), b.r * 2.6]; },
    async film(id) { own.whole(); own.soot = 0; this.show(['own']); const [d, far] = FILMS[id], n = V(...dir(d)), z = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), high = far * Math.tan(LENS * Math.PI / 360); return work({ scene, cam }, own, { balls: holes[id], n, up: z, wide: high * 16 / 9, high }); },
    view(name, n = 0) { const [p, look, fov] = VIEWS[name][n]; cam.fov = fov; cam.near = name === 'office' ? 200 : 8; cam.far = 3e5; cam.position.set(...p); cam.lookAt(...look); cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); airs.berth.visible = name !== 'office'; airs.office.visible = name === 'office'; const yard = name !== 'berth' && name !== 'office'; slip.visible = yard; for (const l of yardLight) l.visible = yard; return { scene, cam, step() {} }; },
    at: (name) => ({ ...points[name], ...(name !== 'berth' ? {} : Object.fromEntries(Object.entries(at).flatMap(([id, o]) => Object.entries(o).flatMap(([q, p]) => (q === 'box' ? p.map((x, i) => [`${id}.box${i}`, x]) : [[`${id}.${q}`, p]]))))) }), parts: Object.keys(parts), put: PUT, dispose: () => S.free(),
  };
}
