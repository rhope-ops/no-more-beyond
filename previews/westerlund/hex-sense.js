// What a ship knows of the things in a hex: five steps of sensing, listening and scanning. Pure: no drawing, no world. The scene that uses it: hex-scene.js. The numbers: docs/tasks/westerlund-union.md, section 3.
//   know(me, thing, { scan, rocks }) -> 0 to 5     reach(me, thing, step, { scan, rocks }) -> km at which this step begins
// me: { p, sensor: 0 basic, 1 good, 2 advanced, 3 super advanced, skill: 0 to 1 }. thing: { p, len (m), drive: is it on, lurks: does it hide }. p: [x, y, z] in km
// sample: all numbers. law: a thing behind a rock is seen only by what goes round the rock
export const SENSE = { km: [20000, 5000, 2000, 500], hidden: 3000, grade: [1, 2, 4, 8], scan: 3, off: .1, behind: .2, skill: .2, len: 160 };
export const STEPS = ['Nothing', 'Something is there', 'Size and material', 'What it is', 'All of it', 'Hidden threats'], GRADES = ['Basic', 'Good', 'Advanced', 'Super advanced'];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// the rock that stands between two points, or null. rocks: [{ id, p, r (km) }]
export function between(a, b, rocks = [], but = null) { const d = sub(b, a), n = dot(d, d); if (!n) return null; for (const q of rocks) { if (q.id === but) continue; const t = dot(sub(q.p, a), d) / n; if (t <= 0 || t >= 1) continue; if (away(q.p, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]) < q.r) return q; } return null; }
// how plain a thing is against the sky: 1 is the usual small ship with its drive on. sample: a larger thing shows by the root of its length
export const sign = (q) => Math.sqrt(Math.max(10, q.len) / SENSE.len) * (q.drive ? 1 : SENSE.off);
export const gain = (me) => SENSE.grade[me.sensor || 0] * (1 + SENSE.skill * Math.min(1, Math.max(0, me.skill || 0))) * (me.gain || 1); // gain: what the past of the captain adds
export function reach(me, q, step, { scan = false, rocks = [] } = {}) {
  const wall = !!between(me.p, q.p, rocks, q.id), hid = wall || q.lurks && !q.drive && !scan /* it lies close to a rock, in its shade: a scan with a free line finds it all the same */; if (step === 5) return me.sensor === 3 && !wall ? SENSE.hidden : 0; // a scan and the best sensors do not go through a rock
  return SENSE.km[step - 1] * gain(me) * sign(q) * (hid ? SENSE.behind : scan ? SENSE.scan * (me.far || 1) : 1);
}
export function know(me, q, o = {}) { const d = away(me.p, q.p); let n = 0; while (n < 4 && d <= reach(me, q, n + 1, o)) n++; if (d <= reach(me, q, 5, o)) return q.lurks ? 5 : Math.max(n, 4); return n; }
// what the player may read of a thing at each step. Nothing of a later step is in the answer
export function read(q, step) {
  if (!step) return null; const o = { id: q.id, step, p: step === 1 ? null : [...q.p] }; if (step >= 2) Object.assign(o, { size: q.len, stuff: q.stuff }); if (step >= 3) Object.assign(o, { kind: q.kind, rough: q.rough ?? q.kind, own: q.own ?? null }); if (step >= 4) Object.assign(o, { name: q.name, facts: q.facts || [], drive: !!q.drive }); if (step === 5) o.lurks = true; return o;
}
