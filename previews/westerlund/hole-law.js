// The limit of a hole in space (the Administrator, 2026-12-24): a gravity mine and each weapon that people build to make a hole take a certain mass. Then the hole is full, and it is gone. The weapons of the Xenoforms have no limit. Pure: no drawing, no page. Test: hole-law.test.mjs
// The fight (battle.js) has no gravity weapon yet. When it gets one, it takes its limit from here. The films read it already (show-xeno-gravity.js)
//   eaten(tonnes, limit)         how many tonnes of a ship are gone
//   take(parts, limit)           parts: [{ t: tonnes, d: metres from the hole }] -> { gone: the parts that it takes, the nearest first, t, full }
//   reach(cells, tonnes, limit)  cells: metres from the hole of equal pieces of one ship -> how far the hole comes before it is full
// FULL: tonnes. The mass of one small ship (measured: every small hull of intel-data.js has 4,000 t). So a small ship dies. A cruiser of 60,000 t loses a fifteenth, about one part, and a large ship of 700,000 t loses less than a hundredth
export const FULL = 4000;
// COPY: tonnes. The weaker copies that other factions have later: a quarter. A small ship loses a quarter of its mass, a cruiser gets a deep wound and lives
export const COPY = 1000;
export const eaten = (tonnes, limit = FULL) => Math.min(Math.max(0, tonnes), limit);
export function take(parts, limit = FULL) { const gone = []; let t = 0; for (const p of [...parts].sort((a, b) => a.d - b.d)) { if (t + p.t > limit) return { gone, t, full: true }; gone.push(p); t += p.t; } return { gone, t, full: t >= limit }; }
export function reach(cells, tonnes, limit = FULL) { if (!cells.length || !(tonnes > 0)) return 0; const l = [...cells].sort((a, b) => a - b), n = Math.round(l.length * eaten(tonnes, limit) / tonnes); return n ? l[n - 1] : 0; }
