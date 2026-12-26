// The ship count test: does a count pass, and which count is the largest that passes. Pure: no page, no clock. Plan: docs/tasks/westerlund-ship-count.md
//   const line = marks(6.94)                     the two marks for a screen with this time between two pictures (ms)
//   judge(frames, line, late)                    frames: [{ t, ms }] t: s in the measured time. late: s in which the damage was more than LATE behind
//   await limits(probe, { start: 26, … })        probe(n) → { p60, p30 }. note: called after each count with what is known so far
export const SPAN = 13, WAVE = [1, 4], LATE = .5; // s that are measured · the seconds of the wave, judged alone · s that the damage may lag
export const sorted = (l) => [...l].sort((a, b) => a - b);
export const at = (l, x) => (l.length ? sorted(l)[Math.min(l.length - 1, Math.floor(l.length * x))] : 0);
// the time of a picture that `x` of the SECONDS stay under, not `x` of the pictures: a fast screen shows many quick pictures between two stops, and they must not hide the stops
export const over = (l, x) => { const s = sorted(l); let left = l.reduce((a, b) => a + b, 0) * (1 - x); for (let i = s.length - 1; i >= 0; i--) { left -= s[i]; if (left < 0) return s[i]; } return s[0] || 0; };
export const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

// A screen shows whole pictures only. So a picture is in time when it comes with the next refresh at or over the goal: 16.7 ms on a screen of 60 Hz, 20.8 ms (three refreshes) on one of 144 Hz. The mean of all pictures keeps the true goal
export function marks(screen) {
  const line = (goal, worst, fps) => ({ most: Math.ceil(goal / screen - .08) * screen + 2, worst, mean: 1000 / fps });
  return { p60: line(1000 / 60, 55, 57), p30: line(1000 / 30, 80, 28.5) };
}
export function judge(frames, line, late = 0) {
  const all = frames.map((f) => f.ms), wave = frames.filter((f) => f.t >= WAVE[0] && f.t < WAVE[1]).map((f) => f.ms), rest = frames.filter((f) => f.t < WAVE[0] || f.t >= WAVE[1]).map((f) => f.ms);
  const o = { mean: mean(all), mid: at(all, .5), p95: over(all, .95), p99: over(all, .99), worst: at(all, 1), wave95: over(wave, .95), rest95: over(rest, .95), late };
  for (const k of ['p60', 'p30']) { const m = line[k], picture = all.length > 20 && o.wave95 <= m.most && o.rest95 <= m.most && o.p99 <= m.worst && o.mean <= m.mean; o[k] = picture && late <= 1; o[`${k}why`] = o[k] ? '' : picture ? 'damage' : 'picture'; }
  return o;
}

// The largest count for each mark. Up by `up` until a count fails 30, or down through `low` when the first one fails; then the gap is halved until it is `gap` of the count.
// One slow moment must not end the search, so the first count that fails a mark runs a second time, and the better run counts
export async function limits(probe, { start = 26, up = 1.5, unit = 2, gap = .12, most = 800, low = [18, 12, 8, 4], want = ['p60', 'p30'], note = () => {} } = {}) {
  const seen = new Map(), round = (x) => Math.max(unit, Math.round(x / unit) * unit);
  const test = async (n) => { if (!seen.has(n)) { let r = await probe(n); if (want.some((k) => !r[k] && ![...seen].some(([m, q]) => m <= n && !q[k])) && !r.hopeless) { const s = await probe(n, true); r = { ...r, p60: r.p60 || s.p60, p30: r.p30 || s.p30 }; } seen.set(n, r); note(Object.fromEntries(want.flatMap((k) => { const [lo, hi] = bounds(k); return [[k, lo], [`${k}fail`, hi === Infinity ? null : hi]]; }))); } return seen.get(n); };
  const bounds = (k) => { const bad = Math.min(Infinity, ...[...seen].filter(([, r]) => !r[k]).map(([n]) => n)); return [Math.max(0, ...[...seen].filter(([n, r]) => r[k] && n < bad).map(([n]) => n)), bad]; }, last = want.at(-1);
  let n = start; while (n <= most && (await test(n))[last]) { if (n === most) break; n = Math.min(most, Math.max(n + unit, round(n * up))); }
  const out = { seen };
  for (const k of [...want].reverse()) { for (const m of low) { if (bounds(k)[0]) break; await test(m); } let [lo, hi] = bounds(k); while (lo && hi < Infinity && hi - lo > Math.max(unit, lo * gap)) { const mid = round((lo + hi) / 2); if (mid <= lo || mid >= hi) break; await test(mid); [lo, hi] = bounds(k); } out[k] = lo; out[`${k}fail`] = hi === Infinity ? null : hi; }
  return out;
}
// one battle in each picture, from the best to the cheapest: the first that holds each mark. It ends at the first one that holds all of them. A picture that fails a mark runs a second time, and the better run counts, as in limits()
export async function ladder(probe, steps, want = ['p60', 'p30'], note = () => {}) { const o = { l: [], p60: null, p30: null }; for (const [i, s] of steps.entries()) { let r = await probe(s); if (want.some((k) => !r[k]) && !r.hopeless) { const q = await probe(s); r = { ...(q.p60 > r.p60 || q.p30 > r.p30 ? q : r), p60: r.p60 || q.p60, p30: r.p30 || q.p30 }; } o.l.push({ ...s, p60: !!r.p60, p30: !!r.p30, mean: r.mean ?? null, p95: r.p95 ?? null }); for (const k of want) if (r[k]) o[k] ??= i; note(o); if (want.every((k) => o[k] != null)) break; } return o; }
// a limit once more on a warm computer. It goes down by a tenth until it holds, four times at most. n: the count that holds, null when none did. fail: the lowest count that did not
export async function confirm(probe, n, k, unit = 2) { let r = null, first = null, fail = null; for (let i = 0; i < 5 && n >= unit; i++) { r = await probe(n); first ??= r; if (r[k]) return { n, r, first, fail }; fail = n; n = Math.floor(n * .9 / unit) * unit; } return { n: null, r, first, fail }; }
