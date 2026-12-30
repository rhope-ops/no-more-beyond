// Pirates, a stand-in: deserters with their own ship, a handful in the whole system. The session "Pirates and law" replaces this file
import { HULLS } from './intel-data.js';
import { cls } from './game-map.js';
import { around, content, real, hexAt, parse } from './game-hex.js';
export const MOST = 6; // sample. The Administrator: a handful of ships at most, mostly deserters
const lairs = (w) => Object.keys(w.places).filter((p) => !w.places[p].own && w.places[p].kind !== 'gate'), all = (w) => Object.keys(w.ships).filter((s) => w.ships[s].own === 'pir' && w.ships[s].state !== 'wreck');
export default {
  id: 'pirates', v: 1, up: {}, after: ['war'], every: 5,
  start(w, x) { const l = lairs(w), H = Object.keys(HULLS).filter((h) => HULLS[h].cls === 0 && !['xft', 'any', 'asi', 'mma'].includes(HULLS[h].fleet)); for (let i = 0; i < 3 && l.length; i++) x.ship({ hull: H[Math.floor(x.r() * H.length)], own: 'pir', at: l[Math.floor(x.r() * l.length)], crew: 12, wear: .2, tags: ['can:fight'] }); return { came: 3 }; },
  step(w, my, x) { const L = lairs(w), P = all(w); for (const s of P) { const y = parse(hexAt(w, s) || w.ships[s].to && hexAt(w, w.ships[s].to)).y, l = L.filter((p) => w.places[p].system === y); /* no way to another star without a gate */ x.mend(s, .02); if (w.ships[s].at && x.r() < .2 && l.length) { const P0 = Object.keys(w.places).filter((p) => w.places[p].kind !== 'capital' && w.places[p].system === y), near = w.places[P0[Math.floor(x.r() * P0.length)]].hex, wide = x.r() < .3 ? l : around(near, 5).filter((k) => real(w, k) && ['rocks', 'ice', 'dust', 'gas', 'ring', 'signal'].includes(content(w, k).kind)), to = wide[Math.floor(x.r() * wide.length)];
    /* they wait where it is hard to see */ if (to && to !== w.ships[s].at) x.go(s, to, 4); } } },
  on: { 'fight.end'(w, my, x, e) { if (e.mine) return; for (const s of e.fled) if (w.ships[s] && w.ships[s].at && cls(w.ships[s]) === 0 && !['xft', 'asi', 'mma', 'pir'].includes(w.ships[s].own) && x.r() < .06 && all(w).length < MOST) { x.give(s, 'pir'); my.came++; } } },
};
