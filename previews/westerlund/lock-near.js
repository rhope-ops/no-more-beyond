// What is near and streams past, so that speed, turns and dodges can be read ("i have no sense of movement in space without a point of reference", the Maintainer, 2026-12-29). Dust at three depths, and a loose swarm of rocks. All of it stands in space, the ship flies through it. It is there in full in every fight, on every computer: it costs next to nothing. No rules here
// Pure: numbers and places. lock-swarm.js draws it
export const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; const sat = (x) => Math.max(0, Math.min(1, x));
// extra: it streams by so much faster than the ship really flies. dust: grains, size of the box round the ship or round the middle between eye and ship (lens), thickness, light, length of a streak in seconds. rocks: number, box, smallest and largest radius in m
export const NEAR = { extra: 1.1, dust: [{ n: 48, box: 1100, lens: .55, w: .1, k: .34, q: .03 }, { n: 130, box: 1900, w: .24, k: .6, q: .036 }, { n: 150, box: 5400, w: .6, k: .42, q: .05 }], rocks: { n: 46, box: 7600, r: [5, 44], shapes: 3 } };
// WORLD: where the planet stands, always the same place of the sky. The eye mostly looks at the enemies, up and to the right, so the planet stands low on the left. MOON: when the eye looks up and the planet leaves the picture, the moon is there. to: directions, half: degrees of its radius
const toward = (az, el) => { const r = Math.PI / 180; return [Math.cos(el * r) * Math.cos(az * r), Math.sin(el * r), Math.cos(el * r) * Math.sin(az * r)]; };
export const WORLD = { to: toward(-46, -27), half: 19, lum: .2 }, MOON = { to: toward(-30, 16), half: 1.5, far: 8e4 };
// one place of an endless box that goes with the ship: x is where the ship is, run how far the grains have drifted besides
export const wrap = (i, box, x, run = 0) => { const z = (rnd(i) * box - run - x) % box; return x + (z < 0 ? z + box : z) - box / 2; };
// how much of a rock is there: none at the edge of the box, before the lens, inside the own ship or before the target
export function shows(p, r, { c, L, eye, aim, box }) {
  let k = 1; for (let j = 0; j < 3; j++) k = Math.min(k, sat((1 - Math.abs(p[j] - c[j]) / (box / 2)) * 7)); const d = (a) => Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); k = Math.min(k, sat((d(c) - .62 * L - r) / (.3 * L)));
  if (eye) { const e = d(eye); k = Math.min(k, sat((e - 240 - r) / 320)); if (aim) { const a = aim.map((x, j) => x - eye[j]), l = Math.hypot(...a) || 1, b = a.reduce((s, x, j) => s + x * (p[j] - eye[j]), 0) / l / (e || 1); if (e < l) k = Math.min(k, sat((Math.acos(Math.min(1, Math.max(-1, b))) - .045) / .04)); } } return k;
}
