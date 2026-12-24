// Plain stand-in plans: a row of boxes with a mass, sections and modules, for things that have no cut model. They give the simulation all that it needs (mass, order of work, damage) and no picture.
// A plan from plan-models.mjs with the same key (yard4, ship4) always wins over the stand-in. All sizes and masses are samples.
import { CRAFT, MIX } from './build-data.js';
// n boxes in a row along x. Each one comes in from above
const row = ({ id, name, len, wide, n, kg, mods = [], ...o }) => { const step = len / n; return { id, name, fleet: id.split('-')[0], len, kg, plain: 1, byHand: 0, units: [{ name: 'Main hull', kind: 'root', axis: 0, mid: [0, 0, 0], at: [0, 0, 0] }],
  sec: Array.from({ length: n }, (_, i) => ({ kg: kg / n, unit: 0, at: [(i + .5) * step - len / 2, 0, 0], box: [step / 2, wide / 2, wide / 2], r: Math.hypot(step, wide, wide) / 2, seam: i ? wide * 4 : 0, touch: [i - 1, i + 1].filter((j) => j >= 0 && j < n), way: [0, 1, 0], gone: wide * 1.5, block: [], mods: mods.flatMap((m, k) => (m[2] === i ? [k] : [])) })),
  mods: mods.map(([kind, nm, sec]) => ({ kind, name: nm, p: [(sec + .5) * step - len / 2, 0, 0], r: wide / 4, sec })), ...o }; };
const extra = 1 + Object.values(MIX.ship).reduce((a, b) => a + b, 0), many = (n, kind, name, from, step = 1) => Array.from({ length: n }, (_, i) => [kind, `${name} ${i + 1}`, from + i * step]);
export const craftPlan = (f, k) => row({ id: `${f}-K-${k}`, name: CRAFT[k].name, len: CRAFT[k].len, wide: CRAFT[k].len / 4, n: 3, kg: CRAFT[k].dry / extra, craft: k });
export const refineryPlan = (f) => row({ id: `${f}-K-refinery`, name: 'Refinery', len: 240, wide: 70, n: 8, kg: 1.6e7, mods: [['reactor', 'Reactor', 0]] });
export const sovereignYard = (f) => row({ id: `${f}-Y-yard4`, name: 'Sovereign yard', len: 5600, wide: 900, n: 60, kg: 2.5e10, mods: [['reactor', 'Reactor', 0], ['bridge', 'Control room', 1]] });
export const sovereignPlan = (f) => row({ id: `${f}-A-ship4`, name: 'Sovereign', len: f === 'nmb' ? 1500 : 3000, wide: 300, n: 60, kg: 2.8e9, tonnes: 2800000, mods: [['bridge', 'Bridge', 40], ['reactor', 'Reactor', 30], ...many(2, 'folder', 'Folder engine', 24), ...many(12, 'gun', 'Gun', 2, 2), ...many(4, 'missiles', 'Missile cells', 44), ...many(4, 'tank', 'Tank', 32), ...many(6, 'drive', 'Drive', 54)] });
