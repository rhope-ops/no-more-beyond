// The work on one hole of a hull, from burnt plates to a whole ship: who does what, when. Pure: no three.js, no picture. It takes any hole, so it does not matter which ship it is or where the hole sits
//   const w = plan(4)      4: balls of the hole (balls() of guild-hurt.js), the large one last
//   w.at(x)                the state at the share x of the work, 0 to 1:
//     k      how large each ball still is, 1 to 0. The large one gets smaller with each plate, the others with their own         soot   0 to 1
//     off    [{ j, s }]  burnt plates: j the ball that it comes from, s the way, 0 in the hole, 1 gone            on    the same for new plates: 0 far, 1 in the hull. sinks: at the end the whole hull stands where they lay
//     arms   [{ j, s, holds }]  two cranes: the ball it works at, how far it has come, 0 away, 1 at the ball, and if something hangs on it. The first takes away, the second brings
//     crew   [{ from, to, f, does }]  where each one is: on the way f from ball `from` to ball `to`. does: 'weld', 'cut', 'wait', 'go' (1 on the way out of the picture: out)
//     hot    [0 to 1] for each ball: just welded
export const SECS = 12, CREW = 5;
const clip = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clip(x); return x * x * (3 - 2 * x); };
const OFF = [.06, .40], ON = [.42, .93]; // the shares of the time in which plates go and come
export function plan(n) {
  const a = (OFF[1] - OFF[0]) / (n + .5), b = (ON[1] - ON[0]) / n, off = Array.from({ length: n }, (_, j) => OFF[0] + a * j), on = Array.from({ length: n }, (_, j) => ON[0] + b * j);
  const jobs = [...off.map((t, j) => ({ t, end: t + a * 1.5, j, way: 'off' })), ...on.map((t, j) => ({ t, end: t + b, j, way: 'on' }))], LAND = .42; // of its time a new plate needs so much to come, the rest is welding
  const arm = (list, len, land) => (x) => { // one crane: it comes, holds, goes
    let best = { j: list[0].j, s: 0, holds: false }; for (const q of list) { const y = (x - q.t) / len; if (y < 0 || y > 1) continue; best = land ? { j: q.j, s: y < land ? ease(y / land) : y < land + .2 ? 1 : 1 - ease((y - land - .2) / (.8 - land)), holds: y < land + .06 } : { j: q.j, s: y < .3 ? ease(y / .3) : y < .42 ? 1 : 1 - ease((y - .42) / .58), holds: y > .36 }; } return best; };
  const first = arm(jobs.slice(0, n), a, 0), second = arm(jobs.slice(n), b, LAND);
  return { n, jobs, at(x) {
    const done = on.map((t) => ease((x - t - b * LAND) / (b * (1 - LAND) * .92))), k = done.map((y, j) => (j < n - 1 ? 1 - y : 1 - done.reduce((s, z, i) => s + z * (i < n - 1 ? .62 / (n - 1) : n > 1 ? .38 : 1), 0))), now = jobs.findLastIndex((q) => q.t <= x), late = x > ON[1];
    return { k, soot: 1 - ease((x - .45) / .47), hot: on.map((t) => { const y = (x - t - b * LAND) / b; return y < 0 ? 0 : clip(1 - (y - .5) / .45); }),
      off: off.map((t, j) => ({ j, s: ease((x - t - a * .4) / (a * .6)) })).filter((q) => q.s < 1), on: on.map((t, j) => ({ j, s: ease((x - t) / (b * LAND)), sinks: ease((x - ON[1] + .015) / .045) })).filter((q) => q.s > 0 && q.sinks < 1), arms: [first(x), second(x)],
      crew: Array.from({ length: CREW }, (_, i) => { const lead = i < 3 ? 0 : 1 /* two are always one job ahead */, q = Math.max(0, Math.min(jobs.length - 1, now + lead)), to = jobs[q], from = jobs[Math.max(0, q - 1)], f = now < 0 ? 1 : ease((x - jobs[now].t) / .035), y = now < 0 ? 0 : (x - jobs[now].t) / (jobs[now].way === 'on' ? b : a), busy = f > .95 && !late && now >= 0;
        return { from: from.j, to: to.j, f, out: late ? ease((x - ON[1]) / .06) : 0, does: !busy ? (now < 0 ? 'wait' : 'go') : lead ? (i % 2 ? 'cut' : 'wait') : jobs[now].way === 'on' ? (y > LAND ? 'weld' : 'wait') : y < .42 ? 'cut' : 'wait' }; }) };
  } };
}
