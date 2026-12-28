// The inventory of a ship for every screen where you trade: the open hold, one bay for each good (hold-plan.js, hold-scene.js). A part of the kit: it knows no station and no rules
//   inside(k, { bays, pick, held })   bays: [{ id, name, much, tell, cls, level }]: what is written under a bay, and how many of its containers stand there, 0 to FULL. A press gives act('good', id)
//   spot(k, i)                        px of a bay: { x, y, w, h }. y: its deck
//   lays(shot, boxes, fly)            the same for any picture with layers of containers (guild-deck-view.js)
//   shot(baked)                       the picture for new Kit({ shots }): the baked one, or only its numbers while there is none
import { BAY, FULL, corners, lens } from './hold-plan.js'; import { esc } from './ff-kit.js';
export { FULL };
const f1 = (x) => x.toFixed(1);
// the containers are one picture for each layer. Every bay shows its own piece of it, so one container can go without a new picture
export function shot(baked) { const s = { m: lens(), at: corners(), ...baked }, half = (BAY.step - BAY.wide) / 4; return lays(s, Object.fromEntries(Object.entries(s.at).filter(([b]) => /^b\d+$/.test(b)).map(([b, [x, y, z, w, h]]) => [b, [[x - half, y - .06, z], [x + w + half, y + h, z]]]))); }
// boxes: { name: [corner, corner, and more points for a shadow] } of the world. fly: a container comes from somewhere and goes back there (kit: fill)
export function lays(s, boxes, fly) {
  const m = s.m, f = (x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w / 2 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w / 2]; };
  s.lays = !s.layers ? '' : Object.entries(boxes).flatMap(([b, [p, q, ...more]]) => { const P = [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0, 1, 2].map((c) => (i >> c & 1 ? q : p)[c])), ...more].map((v) => f(...v)), [l, t] = [0, 1].map((c) => Math.min(...P.map((v) => v[c]))), [r, d] = [0, 1].map((c) => Math.max(...P.map((v) => v[c]))), W = r - l, H = d - t; return s.layers.map(({ src, box }, j) => `<i class="lay${fly ? ' fly' : ''}" data-lay="${b}.${j}" style="left:${(l * 100).toFixed(3)}%;top:${(t * 100).toFixed(3)}%;width:${(W * 100).toFixed(3)}%;height:${(H * 100).toFixed(3)}%;background-image:url(${src});background-size:${(box[2] / W * 100).toFixed(3)}% ${(box[3] / H * 100).toFixed(3)}%;background-position:${((box[0] - l) / (W - box[2]) * 100).toFixed(3)}% ${((box[1] - t) / (H - box[3]) * 100).toFixed(3)}%"></i>`); }).join('');
  return s;
}
export function spot(k, i) { const [x, y, z, w, h] = k.shot.at[`b${i}`], a = k.p([x, y, z]), b = k.p([x + w, y + h, z]); return { x: a[0], y: a[1], w: b[0] - a[0], h: a[1] - b[1] }; }
export function inside(k, { bays, pick }) {
  const u = k.u; k.fill(Object.fromEntries(bays.map((b, i) => [`b${i}`, b.level])));
  k.more = bays.map((b, i) => { const s = spot(k, i); return `<button class="col wall bay${b.level ? '' : ' none'}" data-do="good|${b.id}" aria-pressed="${b.id === pick}" style="left:${f1(s.x)}px;top:${f1(s.y - s.h)}px;width:${f1(s.w)}px;padding-top:${f1(s.h + 9 * u)}px"><b>${esc(b.name)}</b><small data-live="much.${b.id}">${esc(b.much)}</small><small class="${b.cls || ''}" data-live="tell.${b.id}">${esc(b.tell)}</small></button>`; }).join('') + Array.from({ length: BAY.n * BAY.floors.length - bays.length }, (_, n) => { const s = spot(k, bays.length + n); return `<div class="col bay none" style="left:${f1(s.x)}px;top:${f1(s.y + 9 * u)}px;width:${f1(s.w)}px"><b>Spare bay</b></div>`; }).join('');
  const i = bays.findIndex((b) => b.id === pick); if (i >= 0) { const s = spot(k, i), r = Math.min(26 * u, s.h / 4); k.svg(`<path class="eye" d="${[[0, 0, 1, 1], [1, 0, -1, 1], [1, 1, -1, -1], [0, 1, 1, -1]].map(([a, b, c, d]) => { const X = s.x + a * s.w, Y = s.y - s.h + b * s.h; return `M${f1(X)} ${f1(Y + d * r)}V${f1(Y)}H${f1(X + c * r)}`; }).join('')}"/>`); }
}
