// The gear of a construction site of the Extrasolar Union: tug, jig, store raft, freighter, scaffold, crew, and the goods as they lie in the store.
// One geometry each, made once and drawn as instances. 1 unit = 1 m. Each part has a job; the comment names it. Trusses are triangles, tanks are round, only containers are boxes.
import { THREE, M, kitMesh, TAU } from './show-sky-kit.js';
import { Kit } from './kit.js';
export const PAL = { hull: '#7d8487', hull2: '#4b5257', dark: '#1a1d20', trim: '#b9a04a', rad: '#33383c', tank: '#a4a7a4', truss: '#7a8084', window: '#ffe2b0', bay: '#ffe7c0', engine: '#ffd2a0', fold: '#9a5cff', beacon: '#ffffff', suit: '#d0cfc6', pack: '#8f9490', c1: '#4a555c', c2: '#6a6552', c3: '#2d4a66', plate: '#8d9294', violet: '#8f48ff' };
// a beam of three rods. Only a triangle is stiff, so every frame here is one. h: height of the triangle, flat side up at y
const tri = (k, x0, x1, h, y = 0, z = 0, r = h * .06, bays = Math.max(1, Math.round(Math.abs(x1 - x0) / h / 1.15))) => { const C = [[y, z - h * .58], [y, z + h * .58], [y - h, z]], P = (x, i) => [x, C[i][0], C[i][1]]; for (let i = 0; i < 3; i++) { k.strut(P(x0, i), P(x1, i), r, 'truss', M.bare, 4); for (let b = 0; b <= bays; b++) { const x = x0 + (x1 - x0) * b / bays, X = x0 + (x1 - x0) * (b + 1) / bays; k.strut(P(x, i), P(x, (i + 1) % 3), r * .7, 'truss', M.bare, 3); if (b < bays) k.strut(P(x, b % 2 ? i : (i + 1) % 3), P(X, b % 2 ? (i + 1) % 3 : i), r * .6, 'truss', M.bare, 3); } } };
const lampOn = (k, x, y, z, s = .7) => { k.cyl(x - s, x, s * .6, s, y, z, 'dark', M.dark); k.cyl(x, x + .12, s * .82, s * .82, y, z, 'bay', M.glow); };

export const MODELS = {
  // pushes a section by the seam frame. Contact at x = 0, thrust goes along +x. 34 m
  tug: (k) => {
    k.radial(3, (q) => { q.strut([-1.1, 5.2, 0], [-10, 2.4, 0], .42, 'truss', M.bare, 5); q.strut([-1.1, 5.2, 0], [-10, -1.2, 2.1], .26, 'truss', M.bare, 4); q.strut([-1.1, 5.2, 0], [-10, -1.2, -2.1], .26, 'truss', M.bare, 4); q.cyl(-1.2, 0, .9, 1.25, 5.2, 0, 'trim', M.haz); });       // three legs with grip pads: they carry the push into the frame
    k.cyl(-12, -9.6, 3.4, 2.8, 0, 0, 'hull2', M.bare, 'oct');                                                                                    // thrust plate
    k.radial(3, (q) => q.at(0, 4.1, 0, (p) => p.tank(-19, 0, 0, 2.5, 7.5, 'tank')), TAU / 6); k.cyl(-27, -12, 1.5, 1.5, 0, 0, 'hull2', M.bare);     // fuel under pressure
    k.radial(3, (q) => q.plate([[-13, 2.4], [-25, 2.4], [-25, 11.5], [-23.4, 11.5]], .22, 'rad', M.plain), 0);                                    // radiators: narrow at the front, inside the shadow of the reactor shield
    k.cyl(-29.5, -26.8, 3.2, 3.8, 0, 0, 'hull2', M.bare, 'oct'); k.radial(3, (q) => q.bell(-29.6, 2, 0, 1.55), TAU / 6);                                // three engines, so one can stop
    k.at(-11.4, 4.2, 0, (q) => { q.box(0, .9, 0, 3.6, 1.9, 2.5, 'hull', M.hull, { taper: [.7, .55], bevel: .2 }); q.box(1.2, 1.25, 0, 1.3, .7, 1.7, 'window', M.glow, { taper: [.7, .6] }); }); // cab for two, with a view past the pads
    k.radial(3, (q) => lampOn(q, -8.8, 2.1, 0, .6), TAU / 6); },
  // carries a section while the crew builds it: a beam, three posts with pads at y = 0, two flood lights. 44 m
  jig: (k) => { tri(k, -22, 22, 4.6, -7, 0, .3); for (const x of [-16, 0, 16]) for (const z of [-1, 1]) { k.strut([x, -7, z * 2.6], [x, -.8, z * 6.4], .3, 'truss', M.bare, 5); k.strut([x - 6, -7, z * 2.6], [x, -1, z * 6.4], .18, 'truss', M.bare, 4); k.cyl(x - .9, x + .9, .8, .8, -.5, z * 6.4, 'trim', M.haz, 'hex'); }
    for (const e of [-1, 1]) { k.strut([e * 22, -7, 0], [e * 25, 3, 0], .24, 'truss', M.bare, 4); k.at(e * 25, 3.4, 0, (q) => lampOn(q, 1, 0, 0, 1.2), 0, 0, e > 0 ? Math.PI : 0); k.at(e * 21, -9, 0, (q) => q.tank(0, 0, 0, 1.3, 2.4)); } },
  // the store: a deck of three beams with a berth at each end and a small engine at each corner. Deck at y = 0
  raft: (k) => { for (const z of [-17, 0, 17]) tri(k, -46, 46, 6, 0, z, .34); for (const x of [-46, -23, 0, 23, 46]) k.strut([x, 0, -20.5], [x, 0, 20.5], .5, 'truss', M.bare, 4); for (let i = -2; i < 2; i++) k.strut([i * 23, 0, -17], [i * 23 + 23, 0, 17], .3, 'truss', M.bare, 3);
    for (const z of [-8.6, 8.6]) k.plate([[-45, z - 6.6], [45, z - 6.6], [45, z + 6.6], [-45, z + 6.6]], .3, 'hull2', M.hull, .2); for (const e of [-1, 1]) { k.at(e * 46, -2, 0, (q) => { q.cyl(0, 5, 3.4, 2.8, 0, 0, 'hull2', M.bare, 'oct'); q.cyl(5, 6, 3.3, 3.3, 0, 0, 'trim', M.haz); }, 0, e < 0 ? Math.PI : 0); for (const f of [-1, 1]) { k.at(e * 44, -3, f * 21.5, (q) => { q.ball(0, 0, 0, 1.7, 'tank', M.hull, 1, 8); q.bell(-1.4, 0, 0, .8); }, 0, f * Math.PI / 2); k.strut([e * 40, 0, f * 19], [e * 40, 11, f * 19], .28, 'truss', M.bare, 4); k.at(e * 40, 11, f * 19, (q) => lampOn(q, .8, 0, 0, 1), 0, f * Math.PI / 2); } } },
  // brings goods: bow with the berth, containers and plate racks along one spine, then tanks, shield, radiators, engines. 112 m. The berth is at x = 0
  freighter: (k) => { k.cyl(-3, 0, 2.7, 3.1, 0, 0, 'trim', M.haz, 'oct'); k.loft([[-3, 3, 3], [-9, 6.2, 5.2], [-17, 7.4, 6.2], [-19, 6, 5]], [[1, -.35], [.45, 1], [-.45, 1], [-1, -.35], [-.5, -1], [.5, -1]], 'hull', M.hull, { smooth: false }); k.box(-9, 5.2, 0, 4.4, 1, 6.4, 'window', M.glow, { taper: [.8, .7] }); // sloped bow: dust hits it at 2 km/s. Bridge window
    tri(k, -72, -18, 5.4, 2.4, 0, .4); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const x = -26 - i * 12.6; k.cont(x, 0, e * 7.4, 4.9, ['c1', 'c2', 'c3', 'c1'][(i + (e > 0)) % 4]); if (i % 2) k.cont(x, 5.1, e * 7.4, 4.9, 'c1'); }
    k.radial(4, (q) => q.at(0, 6, 0, (p) => p.tank(-80, 0, 0, 4.3, 8, 'tank')), TAU / 8); k.cyl(-96, -70, 2, 2, 0, 0, 'hull2', M.bare); k.loft([[-90, 7, 7], [-92, 9, 9], [-94, 9, 9]], 'oct', 'hull', M.bare, { smooth: false }); // tanks, then the shadow shield
    for (const e of [-1, 1]) k.plate([[-91, e * 5], [-60, e * 13], [-60, e * 25], [-91, e * 12]], .3, 'rad', M.plain, -4.4);                      // radiators stay in the shadow of the shield
    k.reactor(-99, 0, 0, 4.2); k.radial(3, (q) => q.bell(-104.5, 3.6, 0, 2.7), TAU / 6); k.cyl(-105, -103, 6.4, 5.6, 0, 0, 'hull2', M.bare, 'oct'); },
  // one bay of scaffold, 8 m: two rails to hold on to, one board to stand on
  scaffold: (k) => { tri(k, -4, 4, 1.5, 0, 0, .1, 4); k.plate([[-4, -.75], [4, -.75], [4, .75], [-4, .75]], .1, 'hull2', M.plain, .08); for (const x of [-4, 0, 4]) k.strut([x, 0, .8], [x, 1.2, .8], .06, 'truss', M.bare, 3); k.strut([-4, 1.2, .8], [4, 1.2, .8], .06, 'truss', M.bare, 3); },
  // goods as they lie on the deck
  plate: (k) => { for (let i = 0; i < 5; i++) k.box((i % 2) * .3 - .15, .45 + i * .72, 0, 9.4, .56, 4.6, i === 3 ? 'hull2' : 'plate', M.hull, { bevel: .06 }); for (const x of [-3, 3]) k.box(x, .06, 0, .4, .14, 5, 'dark', M.dark); },
  parts: (k) => k.cont(0, 1.6, 0, 3.1, 'c3'), supplies: (k) => k.cont(0, 1.6, 0, 3.1, 'suit'), fuel: (k) => { k.tank(0, 2, 0, 1.8, 3.6, 'tank'); for (const x of [-1.6, 1.6]) for (const e of [-1, 1]) k.strut([x, 0, e * 1.7], [x, 2, e * 1.5], .14, 'truss', M.bare, 4); },
  // nevenite: a few kilograms in the middle of a heavy cage. Violet, and the only violet thing on the site
  nevenite: (k) => { k.radial(3, (q) => { q.strut([-1.7, 1.25, 0], [1.7, 1.25, 0], .12, 'truss', M.bare, 5); q.strut([-1.7, 1.25, 0], [0, .5, 0], .07, 'truss', M.bare, 4); q.strut([1.7, 1.25, 0], [0, .5, 0], .07, 'truss', M.bare, 4); }); for (const e of [-1.7, 1.7]) k.cyl(e - .16, e + .16, 1.5, 1.5, 0, 0, 'dark', M.bare, 'hex'); k.ball(0, 0, 0, .55, 'violet', [1, 0, 2.2, 0], 1.6, 8); },
};
// a mesh of n instances (or one). name: a key of MODELS. The caller sets own: the stage frees it
export function gear(name, n = 1, o = {}) { const k = new Kit(PAL, 5); MODELS[name](k); const m = kitMesh(k, { env: 1.1, ...o }), i = new THREE.InstancedMesh(m.geometry, m.material, n); i.own = true; i.count = 0; i.frustumCulled = false; i.castShadow = o.shadow ?? true; i.receiveShadow = true; i.engines = m.geometry.userData.engines; return i; }
