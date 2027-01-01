// The flexible hull (the Administrator, 2026-12-29: "it's a customizable hull in every size for every faction. so it has the themes/style of its faction, but flexibility with its modules. it would look a little less sleek and streamlined accordingly, but show me proposals").
// How a real ship does it, and what each drawing takes from it:
//   Danish Standard Flex ships: wells of one size in the deck, a frame round each, the module comes in from above and its top closes flush. German MEKO: the ring of the mount is the standard, the gun on it is not.
//   The Mark 41 launcher: eight tubes are one block with one thick lid. American LCS: one long hold with rails in place of rooms. The space station: a port of one kind for each room, and an outside frame that carries tanks, radiators and spare parts.
//   Virginia submarines: a whole section goes in between two others, with a seam all round.
// So a bay has: a cut in the armour, a thick frame that carries the load past the hole, a gap all round the module, latches at its corners, and guide rails where it is empty. One bay of each ship stands empty.
import { M } from './kit.js';
const B0 = { bevel: 0 };
export const bar = (k, x0, x1, y, z, h, w, c = 'dark', m = M.bare) => k.box((x0 + x1) / 2, y, z, x1 - x0, h, w, c, m, B0);
// a plate with cut corners, lying: half length, half width, y of its top, thickness, how much of the corner goes
export const leaf = (k, l, w, y, th, col = 'hull', m = M.hull, cut = .16) => { const c = Math.min(l, w) * 2 * cut; k.plate([[l, -w + c], [l, w - c], [l - c, w], [-l + c, w], [-l, w - c], [-l, -w + c], [-l + c, -w], [l - c, -w]], th, col, m, y - th / 2); };
// a bay in a place whose y looks out of the hull. l, w: half length and half width, d: depth. o.rim: how high the frame stands, o.t: how thick it is. fn(q, y): the module, y is the level of its top
export const bay = (k, l, w, d, fn, o = {}) => { const t = o.t ?? d * .14, r = o.rim ?? t * .7, F = o.col || 'hull2', m = o.mat || M.hull; if (!o.whole) k.carve(k.cur, k.m.clone().invert(), [-l, -d, -w], [l, o.over ?? d * 1.5, w]);
  bar(k, -l, l, -d - t / 2, 0, t, w * 2, 'dark'); for (const e of [-1, 1]) { bar(k, -l - t, l + t, (r - d) / 2, e * (w + t / 2), d + r, t, F, m); bar(k, e * (l + t / 2) - t / 2, e * (l + t / 2) + t / 2, (r - d) / 2, 0, d + r, w * 2, F, m); }
  fn(k, r); };
// the guide rails, the ring of clamps and the plugs of an empty bay
export const empty = (l, w, d) => (k) => { for (const e of [-1, 1]) { for (const a of [-.62, 0, .62]) { bar(k, a * l - l * .025, a * l + l * .025, -d * .5, e * w * .97, d * .9, w * .05, 'hull2'); } bar(k, -l * .92, l * .92, -d * .93, e * w * .52, d * .1, w * .09, 'hull2'); for (const a of [-1, 1]) bar(k, a * l * .97 - l * .02, a * l * .97 + l * .02, -d * .5, e * w * .45, d * .9, w * .07, 'hull2'); }
  for (const a of [-.5, 0, .5]) bar(k, a * l - l * .03, a * l + l * .03, -d * .96, 0, d * .07, w * 1.7, 'hull2'); for (const z of [-.2, .2]) bar(k, -l * .86, -l * .74, -d * .85, z * w, d * .18, w * .16, 'hull2'); for (const e of [-1, 1]) bar(k, -l * .9, l * .9, -d * .12, e * w * .99, d * .03, w * .015, 'window', M.glow); };
// a module: its top plate closes the bay with a gap all round, four latches hold it. fn(q): what stands on it, y = 0 is the plate
export const box = (l, w, d, col, fn, o = {}) => (k, r) => { const y = o.y ?? r * .4, g = o.gap ?? Math.min(l, w) * .06, th = o.th ?? d * .2; leaf(k, l - g, w - g, y, th, col, o.mat || M.hull, o.cut); bar(k, -l + g * 2.4, l - g * 2.4, y - th - d * .3, 0, d * .6, (w - g * 2.4) * 2, 'dark'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * (l - g * 3.2), y + th * .1, b * (w - g * .9), g * 1.8, th * .5, g * 1.4, 'hull2', M.bare, B0); if (fn) k.at(0, y, 0, fn); };
