// The limit of a hole in space (the Maintainer, 2026-12-24): a gravity mine and each weapon that makes a hole take a certain mass. Then the hole is full, and it is gone. Pure: no drawing, no page. Test: hole-law.test.mjs
// The fight (battle.js) has no gravity weapon yet. When it gets one, it takes its limit from here. The films read it already (show-xeno-gravity.js)
//   eaten(tonnes, feeds)      how many tonnes of a ship are gone
//   take(parts, feeds)        parts: [{ t: tonnes, d: metres from the hole }] -> { gone: the parts that it takes, the nearest first, t, full }
//   reach(cells, tonnes, feeds)  cells: metres from the hole of equal pieces of one ship -> how far the hole comes before it is full
// FULL: tonnes. The mass of one small ship (measured: every small hull of intel-data.js has 4,000 t). So a small ship dies. A cruiser of 60,000 t loses a fifteenth, about one part, and a large ship of 700,000 t loses less than a hundredth
export const FULL = 4000;
// feeds: how many ships give their power to one hole. Each of them brings one limit
const most = (feeds) => FULL * Math.max(0, feeds);
export const eaten = (tonnes, feeds = 1) => Math.min(Math.max(0, tonnes), most(feeds));
export function take(parts, feeds = 1) { const gone = [], M = most(feeds); let t = 0; for (const p of [...parts].sort((a, b) => a.d - b.d)) { if (t + p.t > M) return { gone, t, full: true }; gone.push(p); t += p.t; } return { gone, t, full: t >= M }; }
export function reach(cells, tonnes, feeds = 1) { if (!cells.length || !(tonnes > 0)) return 0; const l = [...cells].sort((a, b) => a - b), n = Math.round(l.length * eaten(tonnes, feeds) / tonnes); return n ? l[n - 1] : 0; }
