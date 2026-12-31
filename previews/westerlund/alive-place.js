// Where everything of the living new game is, and what moves there. Metres; the middle is the hub at the end of the western cylinder of Two Rivers, x runs out of the hub along the axis, y is up on the picture
import { V, rot, go, turned, nose, ONE } from './alive.js';
export const R_EARTH = 6.371e6, UP = [0, 1, 0], SUN = V.unit([.62, .34, .71]);
export const EARTH = V.mul(V.unit([.30, -.80, -.52]), R_EARTH * 2.35); // the middle of the Earth
export const HUB = [18300, 0, -15000]; // the hub in the space of the model of the capital
export const TILT = rot([.35, .1, 1], .42);
const TAU = Math.PI * 2; export const SPIN = TAU / 130; // one turn in 130 s: 0.95 g on the ground
export const look = (f, up = UP) => { const b = V.mul(V.unit(f), -1), r = V.unit(V.cross(up, b)); return [r, V.cross(b, r), b]; };
// the turn of a place: the way of the sun and of the Earth in the place, as nearly as both can be had (the sun exactly)
export const seen = (sun, earth) => { const base = (a, b) => { const z = V.unit(V.cross(a, b)); return [a, V.cross(z, a), z]; }, L = base(V.unit(sun), V.unit(earth)), W = base(SUN, V.unit(EARTH)); return ONE.map((_, i) => [0, 1, 2].map((k) => L[0][i] * W[0][k] + L[1][i] * W[1][k] + L[2][i] * W[2][k])); }; // rows: where x, y, z of the place go
export const back = (R, v) => R.map((r) => V.dot(r, v)); // from the capital into the place
let s0 = 11; const rnd = () => ((s0 = (s0 * 48271) % 2147483647) / 2147483647);

// ---------- the capital: a frame that stands, and two cylinders that turn against each other
export const capital = (t) => { const at = V.mul(HUB, -1), o = []; o.push({ is: 'frame', at, plate: 420, dark: 1 }); for (const [is, e] of [['west', 1], ['east', -1]]) { const R = rot([1, 0, 0], e * SPIN * t), m = [0, 0, -15000 * e]; o.push({ is, at: V.add(at, V.sub(m, go(R, m))), turn: R, plate: 420, dark: 1 }); } return o; };
export const windows = (t) => [{ at: [0, 0, 0], spin: SPIN * t }, { at: [0, 0, 30000], spin: -SPIN * t }];

// ---------- places. at: its middle; turn: how it lies; the lamps and the ships are in its own file
export const yard = { at: [1500, -900, 2500], turn: seen([-.78, .50, .30], [.05, -.50, -.86]) };
export const harbour = { at: [-1900, 0, 0], turn: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], inside: true };
// inside there are three suns: the light that the mirrors throw through the three windows. They turn with the cylinder
export const suns = (t) => [0, 1, 2].map((k) => { const a = (k / 3 + .2592) * TAU + SPIN * t; return V.unit([.38, Math.cos(a), Math.sin(a)]); });
