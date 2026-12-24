// One structure in each state of its life, for a page that shows it (a structure view, an entry of a list). The states come from the simulation (build.js): nothing here is posed by hand. No drawing.
//   const l = life(plan, cells, { faction: 'exu', seed: 3 })     cells: from model(id) in build-view.js (m.C), or nothing for the stand-in
//   l.marks                                                     { beam: t, frame: t, ... } in seconds of the simulation
//   const { works, site, t } = l.at('half')                     a new simulation, stopped there. Give both to SiteView: new SiteView(stage, m, { works, site, at, fleet, glints }), then v.event() and v.step(t, clock, dt)
//   l.play(id)                                                  the same, and it goes on: call run(t) with a later t to see the work move, up to the next state and past it
import { Works, DAY } from './build.js';
import { START, kindOf } from './build-data.js';
export const LIFE = [
  ['beam', 'First beam', 'The first section stands. Everything else hangs on it.'], ['frame', 'Frame', 'A quarter of the mass stands.'], ['half', 'Half built', 'Sections fly in from several jigs.'], ['late', 'Closing', 'The last sections close the hull.'], ['whole', 'Complete', 'It works.'],
  ['hit', 'Under attack', 'Slugs break sections off.'], ['repair', 'Repair', 'Crews close the holes first. A cutter takes the wreck apart.'], ['dead', 'Lost', 'Too little is left. The hulk stays as wreck.'],
];
const DEAD = .25; // as in build-war.js: less than this share is given up
export function life(plan, cells = null, { faction = plan.fleet, seed = 3 } = {}) {
  let nudge = 0; const memo = new Map(), kg = plan.sec.reduce((s, q) => s + q.kg, 0), ship = kindOf(plan.id) === 'ship';
  // the same story each time: the same seed, the same orders at the same moments
  const story = () => { const w = new Works({ seed, faction, start: { ...START, plate: kg * .3, nevenite: 5e4 } }); w.memo = memo; const slip = ship ? { kind: 'yard', home: 1, slip: null, ver: 0, d: 2e5, store: w.base.store } : null, site = w.order({ plan, cells, at: slip }), marks = {}; let step = 0, shots = 0, left = 1;
    const on = (id) => { marks[id] ??= w.t; }; const watch = () => { const s = site.done ? 1 : w.share(site); if (site.secs.some((q) => q.s === 'stands' && !plan.sec[q.i].there)) on('beam'); if (s >= .25) on('frame'); if (s >= .5) on('half'); if (s >= .88) on('late'); if (site.done) on('whole'); if (marks.hit != null && marks.repair == null && site.secs.some((q) => q.s === 'repair' || q.s === 'hand' || q.s === 'fly')) on('repair'); };
    // decisions fall on full steps of ten minutes, so it does not matter how the time is cut
    const decide = () => { if (marks.whole != null && marks.hit == null && w.t > marks.whole + .2 * DAY) { for (let i = 0; i < nudge; i++) w.r(); w.attack(site, { hits: ship ? 1 : 5, joules: 6e8 * (kg / 2.3e7) ** .9 * [1, .3, .1, .03][nudge % 4] }); marks.hit = w.t; left = w.share(site); if (ship) w.dock(site, slip); } else if (marks.repair != null && marks.dead == null && w.t > marks.repair + .4 * DAY) { w.attack(site, { hits: 14, joules: 5e9 * Math.max(.2, kg / 2.3e7) * (1 + shots++) }); if (w.share(site) < DEAD || shots > 12) { w.cancel(site) || (site.shut = w.t); marks.dead = w.t; } } };
    return { works: w, site, marks, run(t) { while ((step + 1) * 600 <= t) { w.run(++step * 600, watch); decide(); } w.run(t, watch); return this; }, get t() { return w.t; }, get share() { return left; } }; };
  // the attack must hurt it and not end it. A small ship breaks at a joint from a small push, so other places and other energies are tried, always in the same order
  let first = null; const marks = () => { if (first) return first; const fits = () => { const s = story(); for (let d = 0; d < 3000 && s.marks.hit == null; d++) s.run((d + 1) * DAY / 4); s.run(s.marks.hit); return s.share; }; for (nudge = 0; nudge < 40; nudge++) { const x = fits(); if (x > .6 && x < .985) break; } const s = story(); for (let d = 0; d < 3000 && s.marks.dead == null; d++) s.run((d + 1) * DAY / 2); return (first = s.marks); };
  const play = (id) => { const m = marks()[id]; if (m == null) return null; return story().run(m + (id === 'hit' ? 5 : id === 'dead' ? 240 : id === 'repair' ? 1200 : 300)); };
  return { get marks() { return marks(); }, at: play, play };
}
