// The firing window: how much a volley can do, how long the moment for it lasts, and what the timing of the player makes of it. Pure.
// Facing and distance set `top` (the most that it can do; the great gun alone gives .8 to .95) and `half` (seconds of the player from the best moment to the edge). Timing gives a share of `top`.
//   place('port', 60) → { top, half }   share(.1, half) → 0 … 1   dt: seconds after the best moment, below 0: before it. The clock is that of the player, not that of the rules
const AT = [35, 80, 150], TABLE = {
  bow: [[1.05, .28], [.9, .36], [.75, .47]], // the great gun: far, sure, behind the front shield
  side: [[1.6, .2], [1.25, .26], [.25, .4]], // a whole side: the most when near, for a short moment, with no shield
  tips: [[1.25, .28], [1.1, .34], [.85, .42]], // a star of The Congress: every point fires, nose first
};
export const GUNNERS = .72; // the player lets the moment pass: the gunners fire a volley of average timing. A good hand beats it, a bad one does worse
export const LEAD = 1.2 /* seconds in which the crescents come together */, EARLY = .3, LATE = .5;
export function place(face, d, skill = 0) {
  const l = TABLE[face === 'port' || face === 'star' ? 'side' : face], i = d < AT[1] ? 0 : 1, k = Math.max(0, Math.min(1, (d - AT[i]) / (AT[i + 1] - AT[i]))), mix = (j) => l[i][j] + (l[i + 1][j] - l[i][j]) * k, fade = d > AT[2] ? Math.max(.3, 1 - (d - AT[2]) / 200) : 1; return { top: mix(0) * fade, half: mix(1) * (1 + .5 * Math.max(0, Math.min(1, skill))) };
}
// inside: 1 to .76, always better than the gunners. Before it: down to .4. After it the share falls fast to .1, and then the moment is gone (0)
export function share(dt, half) { const x = Math.abs(dt); if (x <= half) return 1 - .24 * (x / half) ** 2; if (dt < 0) return Math.max(.4, .76 - .36 * (x - half) / EARLY); const y = (dt - half) / LATE; return y >= 1 ? 0 : .76 - .66 * y; }
export const gone = (dt, half) => dt > half + LATE;
export const word = (dt, half) => { const s = share(dt, half); return s === 0 ? 'Too late' : dt < -half ? 'Too early' : dt > half ? 'Late' : s > .97 ? 'Perfect' : s > .85 ? 'Good' : 'Fair'; };
// ---- each weapon alone: the part of a volley that it can give at 35, 80 and 150 km (HARM in pass.js is 1), the heat that it makes, and how far (degrees) its aim may lie beside the target
export const WEAPON = {
  lance: { at: [.86, .74, .5], heat: 24, arc: 24 }, // the great railgun along the spine
  ray: { at: [.72, .6, .4], heat: 20, arc: 36 }, // a beam or a cutting laser at the nose of a small ship
  battery: { at: [1.32, 1.04, .2], heat: 25, arc: 46 }, // the heavy guns along one side
  flank: { at: [.95, .62, .06], heat: 13, arc: 50 }, // light guns along one side, on a small ship
  light: { at: [.28, .24, .1], heat: 4, arc: 180 }, // small guns that turn to every side
  tip: { at: [.44, .29, .2], heat: 8, arc: 60 }, // one point of a star of The Congress
};
export const might = (kind, d) => { const l = WEAPON[kind].at, i = d < AT[1] ? 0 : 1, k = Math.max(0, Math.min(1, (d - AT[i]) / (AT[i + 1] - AT[i]))); return (l[i] + (l[i + 1] - l[i]) * k) * (d > AT[2] ? Math.max(.3, 1 - (d - AT[2]) / 200) : 1); };
// the moment to raise the shield or to turn the armor away: longer with the shield in front. Pressed too early it is half lost; the crew alone does .4
export const guard = (face) => (face === 'bow' ? .36 : .26), CREW = .6, kept = (dt, half) => (dt == null || dt > half ? CREW : dt < -half ? CREW * .6 : share(dt, half)), SAVES = .45 /* share of a strike that a perfect moment takes away */;
// what a player gets on the average, whose hand is wrong by `err` seconds (one sigma) and who misses `lost` of all windows
export function mean(half, err, lost = 0) { let n = 0, w = 0; for (let i = -40; i <= 40; i++) { const g = Math.exp(-((i / 10) ** 2) / 2); w += g; n += g * share(i / 10 * err, half); } return n / w * (1 - lost); }
// when the volley of a ship comes: the best second of its way, once it lies as ordered. f: flight.js
export function moment(f, k, face, from, to) { let best = null; for (let t = from; t <= to; t += 1) { const q = place(face, f.d(t)).top - Math.abs(t - (from + to) / 2) * .002; if (!best || q > best.q) best = { t, q }; } return best.t; }
