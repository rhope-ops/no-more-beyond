// Where the camera stands and where each word goes, for the interface "In the place". Pure: no page, no three, so node can test it (one.test.mjs).
//   TUNE                     all values of the look in one place: slant, sizes, what a label shows, margins, speed of a flight
//   frame(points, o)         the nearest camera that has all points in the free part of the window: { x, y, d }
//   spread(words, o)         a place for each word: it touches no other word, no fixed part of the page and, when possible, no hull and no line
// All rectangles are [left, top, right, bottom] in px of the sheet (1920 x 1080). The window can be larger than the sheet, so numbers under 0 are normal
export const TUNE = {
  tilt: { label: [.55, .45], leaf: [.55, .45] },   // how far words lie in the plane of the world: along the line, and down. 0: they stand straight
  px: { name: 78, lead: 33, fact: 28, act: 42, two: 33, small: 26, label: 33, under: 27 }, // sizes on the sheet. 23 is 14 px on a window of 1280 x 720 with the bar of this page
  far: { val: true },                                                                       // a label far away: its name, and its one value too
  leaf: 570, edge: 52, air: 14,                                                             // width of the text of the chosen thing, margin of the window, free space round a word
  flight: 4.2, fade: 5, shade: .62,                                                         // speed of the eye, of the words after it, and the dark behind the text of the chosen thing
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// points: [{ x, y, z, r }] in the directions of the camera (right, up, to the eye), from the point it looks at. f: px of the sheet for one unit at distance one. free: the part of the window for them. mid: the middle of the sheet
// The camera moves by x and y and stands at distance d. With d a point lies at mid + f (p - x) / (d - z), so for one d each point allows a span of x and of y; the nearest d where all spans meet is the answer
export function frame(points, { f, free, near = 0, far = 1e6, mid = [960, 540], want = null }) {
  const span = (d) => { let a = -Infinity, b = Infinity, c = -Infinity, e = Infinity; for (const p of points) { const w = d - p.z; if (w <= p.r) return null; const k = w / f, r = p.r; a = Math.max(a, p.x + r - (free[2] - mid[0]) * k); b = Math.min(b, p.x - r - (free[0] - mid[0]) * k); c = Math.max(c, p.y + r - (mid[1] - free[1]) * k); e = Math.min(e, p.y - r + (free[3] - mid[1]) * k); } return a <= b + 1e-9 && c <= e + 1e-9 ? [a, b, c, e] : null; };
  let lo = near, hi = Math.max(near, 1); if (!span(hi)) { lo = hi; while (!span(hi) && hi < far) { lo = hi; hi *= 1.5; } for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (span(m)) hi = m; else lo = m; } }
  const s = span(hi) || [0, 0, 0, 0], x = (s[0] + s[1]) / 2, y = (s[2] + s[3]) / 2; return want ? { x: clamp(want[0], s[0], s[1]), y: clamp(want[1], s[2], s[3]), d: hi } : { x, y, d: hi };
}

export const over = (a, b, air = 0) => Math.max(0, Math.min(a[2], b[2]) + air - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) + air - Math.max(a[1], b[1]));
const inBall = (r, [x, y, q]) => { const dx = x - clamp(x, r[0], r[2]), dy = y - clamp(y, r[1], r[3]); return Math.max(0, q - Math.hypot(dx, dy)); };
// how much of a line lies in a rectangle, in px (each line is a list of points)
export const crossed = (r, l) => { let n = 0; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i]; if ((a < r[0] && c < r[0]) || (a > r[2] && c > r[2]) || (b < r[1] && d < r[1]) || (b > r[3] && d > r[3])) continue; /* all of it on one side */ let u = 0, v = 1; const dx = c - a, dy = d - b; let out = false; for (const [p, q] of [[-dx, a - r[0]], [dx, r[2] - a], [-dy, b - r[1]], [dy, r[3] - b]]) { if (Math.abs(p) < 1e-9) { if (q < 0) out = true; } else if (p < 0) u = Math.max(u, q / p); else v = Math.min(v, q / p); } if (!out && v > u) n += Math.hypot(dx, dy) * (v - u); } return n; };
const WAYS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].map((i) => i * Math.PI / 6);

// where the line from a thing meets its word
export const tie = (R, x, y, big) => { const side = R[0] > x ? R[0] : R[2] < x ? R[2] : null; return big ? (side != null ? [side, R[1] + Math.min(60, (R[3] - R[1]) / 2)] : [clamp(x, R[0] + 20, R[2] - 20), y > R[3] ? R[3] : R[1]]) : [side ?? x, clamp(y, R[1], R[3])]; };
// a mark at the edge does not lie on a fixed part of the page: it goes to the nearest side of it
const ARROW = 34, aside = (x, y, walls, f) => { for (const b of walls) if (x > b[0] - 16 && x < b[2] + 16 && y > b[1] - 16 && y < b[3] + 16) return [[b[0] - 24, y], [b[2] + 24, y], [x, b[1] - 24], [x, b[3] + 24]].filter(([a, c]) => a >= f[0] && a <= f[2] && c >= f[1] && c <= f[3]).sort((a, c) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(c[0] - x, c[1] - y))[0] || [x, y]; return [x, y]; };
// words: [{ id, x, y: its thing, r: size of the thing, box: the rectangle of the word when its first corner stands at 0 0, must, big, first: before the big one, home: [x, y] a good place, fast: it stays there, rank }]. Important ones first: must, then rank
// o: { free: the window without its margin, walls: fixed parts of the page, balls: [[x, y, r, how bad it is to cover it with the big text, 1 when it is not there]] hulls and worlds, lines: [{ l: points, w: how bad }], air, rim: so far outside of free a thing still is in the window }
// gives a Map: id -> { x, y: first corner of the word, rect, hide: no free place, so only its mark stays, edge: the thing is outside, and x, y is at the edge }
export function spread(words, { free, walls = [], balls = [], lines = [], air = TUNE.air, rim = 1 }) {
  const out = new Map(), taken = [], list = [...words].sort((a, b) => !!b.fast - !!a.fast || !!b.first - !!a.first || !!b.must - !!a.must || !!b.big - !!a.big || (a.rank || 0) - (b.rank || 0));
  for (const q of list) {
    const cx = clamp(q.x, free[0], free[2]), cy = clamp(q.y, free[1], free[3]), gone = Math.max(Math.abs(cx - q.x), Math.abs(cy - q.y)) > rim, [ax, ay] = gone ? aside(cx, cy, walls, free) : [cx, cy], t0 = Math.atan2(q.y - ay, q.x - ax), box = gone && !q.big ? [q.box[0] - (Math.cos(t0) < 0 ? ARROW : 0), q.box[1], q.box[2] + (Math.cos(t0) < 0 ? 0 : ARROW), q.box[3]] : q.box, w = box[2] - box[0], h = box[3] - box[1]; let best = null, low = Infinity;
    const r = gone ? 8 : q.r, tries = []; for (const step of q.big ? [40, 90, 170, 280, 420] : [12, 34, 66, 110, 170, 240, 330]) for (const a of WAYS) { const c = Math.cos(a), s = Math.sin(a), px = ax + c * (r + step), py = ay + s * (r + step); /* the word hangs on its near side */ tries.push([px - w * (1 - c) / 2, py - h * (1 - s) / 2, step, a]); }
    if (q.big) for (const x of [free[2] - w, free[0], (free[0] + free[2] - w) / 2]) for (let i = 0; i <= 6; i++) tries.push([x, free[1] + (free[3] - free[1] - h) * i / 6, 460, 0]);
    if (q.home) tries.push([...q.home, q.fast ? -4000 : 240, 0]); /* a word with a home of its own stays there */
    for (const [x0, y0, step, a] of tries) {
      const x = clamp(x0, free[0], free[2] - w), y = clamp(y0, free[1], free[3] - h), R = [x, y, x + w, y + h]; let bad = 0, cost = step + Math.abs(a) * 14 + (a < 0 ? 4 : 0) + Math.hypot(x - x0, y - y0) * 1.5;
      for (const b of walls) bad += over(R, b, air); for (const b of taken) bad += over(R, b, air); if (bad && !q.must) continue; if (bad) cost += 1e5 + bad * 10;
      for (const b of balls) { const k = inBall(R, b); if (k) cost += (q.big ? 500 + k * 14 : 700 + k * 14) * (q.big ? b[3] ?? 1 : 1); } if (!gone) { const k = inBall(R, [ax, ay, q.r + 6]); if (k) cost += 1500 + k * 30; } for (const { l, w: k } of lines) { const n = crossed(R, l); if (n) cost += (14 * k + n * k * .35) * (q.big ? 3 : 1); }
      const t = tie(R, ax, ay, q.big); for (const b of taken) { const n = crossed(b, [[ax, ay], t]); if (n) cost += 900 + n * 6; } if (q.big) for (const b of words) if (b !== q && b.x > R[0] && b.x < R[2] && b.y > R[1] && b.y < R[3]) cost += 700; /* it does not hide other things */
      if (cost < low) { low = cost; best = { x: x - box[0], y: y - box[1], rect: R }; }
    }
    if (!q.must && low > 4200) best = null; /* better a mark than a word on a hull */
    if (best) { taken.push(best.rect); const t = tie(best.rect, ax, ay, q.big); if (Math.hypot(t[0] - ax, t[1] - ay) > r + 30) lines = [...lines, { l: [[ax, ay], t], w: 30 }]; /* the next words keep off the line that ties this one to its thing */ }
    out.set(q.id, best ? { ...best, hide: false, edge: gone && [ax, ay, t0] } : { x: ax, y: ay, rect: null, hide: true, edge: gone && [ax, ay, t0] });
  }
  return out;
}

// words of the parts of one hull: one row over it and one under it, in the order of the parts from left to right, so no two lines cross. words as for spread()
// o: { left, right: the span for the words, top, bottom: the edges of the hull, gap }. A row that is too full gives its last ranks away: they are only marks
export function rows(words, { left, right, top, bottom, gap = 22, off = 44 }) {
  const out = new Map(), l = [...words].sort((a, b) => a.x - b.x), wide = (q) => q.box[2] - q.box[0]; for (const [k, list] of [l.filter((_, i) => i % 2 === 0), l.filter((_, i) => i % 2)].entries()) {
    const r = [...list], full = () => r.reduce((n, q) => n + wide(q) + gap, -gap) > right - left; while (r.length && full()) { const q = r.reduce((a, b) => ((b.rank || 0) >= (a.rank || 0) ? b : a)); r.splice(r.indexOf(q), 1); out.set(q.id, { x: q.x, y: q.y, rect: null, hide: true, edge: false }); }
    const at = []; let x = left; for (const q of r) { x = Math.max(x, q.x - wide(q) / 2); at.push(x); x += wide(q) + gap; } let end = right; for (let i = r.length - 1; i >= 0; i--) { at[i] = Math.min(at[i], end - wide(r[i])); end = at[i] - gap; }
    r.forEach((q, i) => { const h = q.box[3] - q.box[1], y = k ? bottom + off : top - off - h, R = [at[i], y, at[i] + wide(q), y + h]; out.set(q.id, { x: R[0] - q.box[0], y: R[1] - q.box[1], rect: R, hide: false, edge: false }); });
  } return out;
}

// who answers "Speak with them" at a place: the people that hold it, when they have a talk and their door is not always shut
export const SHUT = new Set(['mma']);
export const speaks = (p, people) => (p?.own && people[p.own] && !SHUT.has(p.own) ? p.own : null);
