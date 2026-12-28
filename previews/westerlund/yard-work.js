// The work on one hole of a hull, from torn metal to a whole skin: who does what, when. Pure: no three.js, no picture. It takes any hole, so it does not matter which ship it is or where the hole sits
//   const w = plan(14, 4)  14: new plates, in the order in which they come. 4: torn pieces that go first
//   w.at(x)                the state at the share x of the work, 0 to 1:
//     off    [0 to 1]  for each torn piece how far it is on its way, 0 in the hole, 1 gone
//     on     [0 to 1]  the same for each new plate: 0 in the rack, 1 flush in the hull          hot   [0 to 1]  its rim: just welded
//     arms   [{ i, s, holds }, { s }]   the first crane takes piece i away: s 0 away, 1 at the piece. The second holds the rack with the plates: 0 out of the picture, 1 beside the hole
//     crew   [{ role: 'carry', e, i, was, does, y }]   two (e: -1, 1) on each plate, in LANES pairs. i: their plate. does: 'wait' before the first, 'fetch' on the way to the rack from plate `was` (null: from their first place), 'bring' with the plate, 'set' while the welder pins it, 'out'. y: the share of that
//            [{ role: 'weld', i, was, does, y }]       two with a torch. does: 'cut' at the torn piece i, 'go' to plate i, 'weld' along its rim, 'wait' beside it, 'out'
//     marks  1 to 0  the burnt metal round the hole        soot   1 to 0       whole   true: the hull itself stands where the plates lay
export const SECS = 20, LANES = 4, WELD = 2, CREW = LANES * 2 + WELD, FLY = .075, SET = .018, COOL = .08;
const clip = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clip(x); return x * x * (3 - 2 * x); };
const OFF = [.03, .28], ON = [.30, .785], RACK = [.17, .285, .865, .95], GO = .87, GAP = .022 /* from one plate to the next */, END = .955;
export function plan(n, m) {
  const a = m ? (OFF[1] - OFF[0]) / m : 0, d = n > 1 ? Math.min(.06, (ON[1] - ON[0]) / (n - 1)) : 0, off = Array.from({ length: m }, (_, i) => OFF[0] + a * i), on = Array.from({ length: n }, (_, i) => ON[0] + d * i), cut = .42 /* of its time a torn piece needs so much to come loose */;
  const last = (l, x) => l.findLastIndex((t) => t <= x);
  return { n, m, off, on, at(x) {
    const j = last(off, x), y = j < 0 ? 0 : (x - off[j]) / a;
    const carry = (lane, e) => { const mine = on.map((_, i) => i).filter((i) => i % LANES === lane); if (!mine.length) return { role: 'carry', e, i: 0, was: null, does: 'out', y: ease((x - OFF[1]) / .06) }; const q = last(mine.map((i) => on[i]), x); if (q < 0) { const t = on[mine[0]], from = OFF[1] - .05; return { role: 'carry', e, i: mine[0], was: null, does: x < from ? 'wait' : 'fetch', y: ease((x - from) / (t - from)) }; }
      const i = mine[q], z = x - on[i], next = mine[q + 1]; if (z < FLY) return { role: 'carry', e, i, was: null, does: 'bring', y: z / FLY }; if (z < FLY + SET) return { role: 'carry', e, i, was: null, does: 'set', y: (z - FLY) / SET }; const free = on[i] + FLY + SET; return next == null ? { role: 'carry', e, i, was: i, does: 'out', y: ease((x - free) / .07) } : { role: 'carry', e, i: next, was: i, does: 'fetch', y: ease((x - free) / (on[next] - free)) }; };
    const weld = (k) => { const mine = on.map((_, i) => i).filter((i) => i % WELD === k); if (x < OFF[1] && m) { const ends = off.map((t) => t + a * cut), i = Math.min(m - 1, last(ends, x) + 1), from = i ? ends[i - 1] : 0, f = clip((x - from) / (a * .5)); return x > ends[m - 1] ? { role: 'weld', i, was: i, does: 'go', y: 1, torn: true } : { role: 'weld', i, was: Math.max(0, i - 1), does: f < 1 && i ? 'go' : 'cut', y: i ? ease(f) : 1, torn: true }; } /* they cut at the next piece while the crane still carries the one before */
      if (!mine.length) return { role: 'weld', i: 0, was: 0, does: 'out', y: ease((x - OFF[1]) / .06), torn: !!m };
      const seat = mine.map((i) => on[i] + FLY), q = Math.max(0, last(seat, x + GAP)), i = mine[q], from = q ? seat[q] - GAP : OFF[1], z = x - seat[q], long = d ? Math.min(.075, d * WELD - GAP - .003) : .075; if (z < 0) return { role: 'weld', i, was: q ? mine[q - 1] : null, does: 'go', y: ease((x - from) / (seat[q] - from)), torn: !q && !!m }; if (z < long) return { role: 'weld', i, was: null, does: 'weld', y: z / long }; return q === mine.length - 1 && x > GO ? { role: 'weld', i, was: i, does: 'out', y: ease((x - Math.max(GO, seat[q] + long)) / .08) } : { role: 'weld', i, was: null, does: 'wait', y: 1 }; };
    return { off: off.map((t) => ease((x - t - a * cut) / (a * (1 - cut)))), on: on.map((t) => clip((x - t) / FLY + (x > t ? 1e-9 : 0))), hot: on.map((t) => { const z = x - t - FLY; return z < 0 ? 0 : z < .012 ? z / .012 : clip(1 - (z - .012) / COOL) ** 1.5; }),
      arms: [j < 0 || y > 1 ? { i: Math.max(0, j), s: 0, holds: false } : { i: j, s: y < cut - .08 ? ease(y / (cut - .08)) : y < cut ? 1 : 1 - ease((y - cut) / (1 - cut)), holds: y >= cut - .06 }, { s: ease((x - RACK[0]) / (RACK[1] - RACK[0])) - ease((x - RACK[2]) / (RACK[3] - RACK[2])) }],
      crew: [...Array.from({ length: LANES * 2 }, (_, i) => carry(i >> 1, i & 1 ? 1 : -1)), ...Array.from({ length: WELD }, (_, k) => weld(k))], marks: 1 - ease((x - .34) / .56), soot: 1 - ease((x - .34) / .56), whole: x >= END };
  } };
}
