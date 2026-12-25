// The gun heads that wait for a yes (docs/tasks/westerlund-bow.md). A hull with fixed light guns gets small mounts on its skin: a head turns until its barrel points at the target, so the beam lies on the line of the barrel and the ship keeps its heading.
// A head is a mount and a mouth, never a module: shipFrom() gives the same ship before and after. Each light gun has its own pair, because one place never sees all around.
// The foot is a mount that never turns: a plate of the hull itself would give the ship more hull cells, and the rules would count another ship.
// Nothing here is drawn without the switch of draft.js. The heads come after all other parts and take nothing from the dice of the model
import { M } from './kit.js'; import { THREE } from './stage.js'; import { draw, sliver } from './shard-asi.js';
const V = (...a) => new THREE.Vector3(...a), HEX = [.52, .34, 0, 0];

// ---- one shape for each builder. s: half the width of the house, m. +x: the way of the barrel, y = 0: the middle, round which the head turns. foot: what stands still on the skin, from y = -h to about -.4 s
const STYLE = {
  // the machine: one closed shard, sunk in the hull to its middle. Only a dark blade stands out, and the light leaves at its point
  asi: {
    foot(k, s, h) { up(k, (q) => q.loft([[-h - s * .3, s * .74, s * 1.9], [-h + s * .03, s * .62, s * 1.7]], 'hexv', 'dark', HEX, { smooth: false })); },
    head(k, s) { draw(k, sliver(-s * 1.5, s * 2.8, s * .5, s * .54, s * .62, s * .9, { tip: [0, 0], at: [.36, .3, .34, .42], st: .32 }), s * .02); k.cyl(s * 2.6, s * 2.82, s * .1, s * .09, 0, 0, 'mach2', M.bare, 'hex'); k.cyl(s * 2.82, s * 2.84, s * .06, s * .06, 0, 0, 'spark', M.glow, 'hex'); return [s * 2.86, s * .1]; },
  },
  // No More Beyond: a dark hooded house in the same ceramic as the hull, one edge of gold, and the glass far back in the hood
  nmb: {
    foot(k, s, h) { up(k, (q) => { q.loft([[-h * 2.4, s * 1.5, s * 1.5], [-h * .55, s * 1.3, s * 1.3], [-h * .4, s * 1.02, s * 1.02]], 'hex', 'c4', M.hull, { smooth: false }); q.loft([[-h * .56, s * 1.33, s * 1.33], [-h * .5, s * 1.3, s * 1.3]], 'hex', 'trim', M.plain, { smooth: false }); q.loft([[-h * .42, s * .8, s * .8], [-s * .2, s * .7, s * .7]], 'hex', 'dark', M.bare, { smooth: false }); }); },
    head(k, s) {
      const C = [.36, .06, 0, 1]; k.loft([[-s * 1.5, s * .34, s * .22], [-s * .95, s * .86, s * .66], [s * .15, s * 1.02, s * .8], [s * 1.25, s * .72, s * .6]], 'hexv', 'dark', C, { smooth: false });
      for (const e of [0, 1, 2, 3, 4, 5]) k.at(0, 0, 0, (q) => { q.loft([[-s * 1.05, s * .2, s * .05, s * .72], [s * .1, s * .5, s * .09, s * .86], [s * 2.35, s * .12, s * .05, s * .44]], 'slab', e % 2 ? 'dark' : 'c4', C, { smooth: false }); q.strut([-s * 1, s * .78, 0], [s * .1, s * .96, 0], s * .03, 'trim', M.plain, 4); q.strut([s * .1, s * .96, 0], [s * 2.35, s * .5, 0], s * .03, 'trim', M.plain, 4); }, e * Math.PI / 3);
      k.cyl(s * 1, s * 2.1, s * .4, s * .34, 0, 0, 'dark', M.bare, 'oct'); for (const x of [1.35, 1.7]) k.ring(s * x, s * .4, s * .05, s * .07, 'hull2', M.bare, { n: 16 }); k.cyl(s * 2.1, s * 2.13, s * .24, s * .24, 0, 0, 'lens', M.glass, 'oct'); return [s * 2.15, s * .17];
    },
  },
  // the Spacers, the raft: a breech from a container press, two cheeks from ship plate, a barrel strung in hoops
  spc: {
    foot(k, s, h) { up(k, (q) => { q.cyl(-h * 1.3, -h * .62, s * 1.5, s * 1.5, 0, 0, 'hull2', M.hull, 'oct'); q.cyl(-h * .62, -h * .52, s * 1.36, s * 1.36, 0, 0, 'dark', M.bare); q.radial(8, (p) => p.box(-h * .57, s * 1.42, 0, h * .2, s * .16, s * .22, 'rust', M.bare)); q.cyl(-h * .52, -s * .5, s * .95, s * .8, 0, 0, 'hull2', M.bare, 'oct'); }); },
    head(k, s) {
      for (const z of [-1, 1]) { k.box(-s * .1, 0, z * s * .82, s * 2.1, s * 1.5, s * .24, 'hull2', M.hull, { taper: [.7, 1] }); k.box(-s * .1, 0, z * s * .97, s * .7, s * .7, s * .12, 'trim', M.haz); }
      k.box(-s * .7, 0, 0, s * 1.6, s * 1.22, s * 1.34, 'dark', M.hull); k.row(4, -s * 1.35, -s * .1, (x) => k.box(x, 0, 0, s * .1, s * 1.36, s * 1.46, 'hull2', M.bare)); k.cyl(-s * 1.9, -s * 1.45, s * .34, s * .46, 0, 0, 'rust', M.bare, 'oct');
      k.cyl(s * .1, s * 2.75, s * .4, s * .34, 0, 0, 'dark', M.bare, 'oct'); k.radial(4, (q) => q.cyl(s * .1, s * 2.7, s * .07, s * .07, s * .52, 0, 'truss', M.bare), .78); k.row(5, s * .55, s * 2.45, (x, i) => k.ring(x, s * .5, s * .1, s * .14, i === 4 ? 'trim' : i % 2 ? 'rust' : 'hull2', i === 4 ? M.haz : M.bare, { n: 20 }));
      k.tube([[-s * 1.3, s * .62, s * .3], [-s * .6, s * 1.02, s * .5], [s * .4, s * .8, s * .3], [s * .7, s * .5, s * .1]], s * .1, 'dark', M.bare); k.cyl(s * 2.75, s * 2.78, s * .26, s * .26, 0, 0, 'lens', M.glass, 'oct'); return [s * 2.8, s * .16];
    },
  },
};
function up(k, fn) { return k.at(0, 0, 0, fn, 0, 0, Math.PI / 2); } // round the way out of the skin: +x of the drawing goes up

// ---- the places, in metres of the model: [gun, x, y, z on the skin, the way out of the skin, size, height of the middle over the skin]. draft-heads.test.mjs measures what the two heads of a gun see together, for targets at 40 to 85 degrees off the bow and at each roll of the ship
export const HEADS = {
  'asi-A-ship2': [['Laser', -264, -6.4, 11.3, [-.22, -.37, .9], 8, 1.6], ['Laser', -260.2, 0, -4.3, [0, -.31, -.95], 8, 1.6], ['Beam', -224, -6, 19, [-.22, -.37, .9], 8, 1.6], ['Beam', -203.1, 2.3, -8.8, [-.05, .41, -.91], 8, 1.6]],
  // the laser at the mouth of the great barrel. The others hang on the inner edges of the three claws, inside the outline of the ship. So the laser does not see all around
  'nmb-P-role8': [['Laser', 236, 0, 0, [1, 0, 0], 19, 34], ['Laser', 500, 68, 0, [0, -1, 0], 7.5, 11], ['Beam', 500, -34, 58.9, [0, .5, -.866], 7.5, 11], ['Beam', 500, -34, -58.9, [0, .5, .866], 7.5, 11]],
  'spc-B-ship3': [['Laser', -672, 85, 0, [0, 1, 0], 19, 29], ['Laser', -672, -85, 0, [0, -1, 0], 19, 29], ['Beam', 570, 106, 36, [0, 0, 1], 13, 20], ['Beam', 570, 106, -36, [0, 0, -1], 13, 20]],
};
// The Congress shows no gun. Its hulls have gun slits in the front edges that are closed in rest, and nothing is added to the skin. When a gun charges, the leaves of the slit nearest to the target go under the skin. A dark mirror stands deep inside, and the light starts in the middle of the slit and goes straight to the target: there is no barrel that can point another way.
// [gun, y: the place along the upper slit, m]. The same in the lower slit. D, H: half depth and half height of the hull, for the edge x = D (1 - |y| / H). deep: of the mirror under the edge
export const SLITS = { 'cng-O-ship2': { D: 363, H: 300, w: 8, deep: 20, at: [['Laser', 134], ['Beam', 86]] } };
function slits(k, { D, H, w, deep, at }) {
  const lids = k.mouths.filter((m) => m.kind === 'beam').map((m) => [Math.sign(m.p.y), m.lid]);
  for (const e of [1, -1]) for (const [gun, y] of at) { const x = D * (1 - y / H), lid = lids.find(([q]) => q === e)[1];
    k.at(x - deep, y * e, 0, (q) => q.part('sweep', { axis: [0, 1, 0], amp: 0, slow: 1, ph: 0, foot: 1 }, (p) => { p.cyl(-w * .3, 0, w * .5, w * .42, 0, 0, 'dark', M.bare, 'oct'); p.cyl(0, w * .02, w * .36, w * .36, 0, 0, 'lens', M.glass, 'oct'); }));
    k.at(x, y * e, 0, (q) => q.part('sweep', { axis: [0, 1, 0], amp: 1, slow: 1, ph: 0, head: gun, slit: e }, (p) => p.mouth(gun === 'Laser' ? 'laser' : 'beam', 0, 0, 0, w * .16, { in: 0, lid }))); }
  return k;
}
export function heads(k, id) {
  if (SLITS[id]) return slits(k, SLITS[id]); const shape = STYLE[id.slice(0, 3)]; for (const [gun, x, y, z, n, s, h] of HEADS[id]) {
    const N = V(...n).normalize(), X = Math.abs(N.x) > .95 ? V(0, 0, 1) : V(1, 0, 0); X.addScaledVector(N, -X.dot(N)).normalize(); const at = V(x, y, z).addScaledVector(N, h), m = new THREE.Matrix4().makeBasis(X, N, V(0, 0, 0).crossVectors(X, N)).setPosition(at);
    k.st.push(k.m); k.m = k.m.clone().multiply(m); k.part('sweep', { axis: [0, 1, 0], amp: 0, slow: 1, ph: 0, foot: 1 }, (q) => shape.foot(q, s, h)); k.part('sweep', { axis: [0, 1, 0], amp: 1, ph: x * .01 + y, head: gun }, (q) => { const [far, r] = shape.head(q, s); q.mouth(gun === 'Laser' ? 'laser' : 'beam', far, 0, 0, r, { name: `${gun} head` }); }); k.m = k.st.pop();
  }
  return k;
}
// for a model file: the second look of these models has heads. ids: fleet-set-key
export const withHeads = (models, ids) => { for (const id of ids) { const [, set, key] = id.split('-'), m = models[set][key], fn = m[2]; m[2] = (k, ...a) => { const r = fn(k, ...a); if (k.draft) heads(k, id); return r; }; } return models; };
