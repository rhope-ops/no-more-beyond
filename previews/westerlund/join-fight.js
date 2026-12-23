// What a fight that the player saw leaves on their ships: the damage of each part, and the missiles that are left. The contract: docs/tasks/westerlund-world.md. The rules: play-world.js
// my: { ships: { id: { hull, mods, wear: at the end of that fight, parts: [[number, hurt, missiles]] } } }. Other ships keep only their wear
import { after, kept, fits, apply, fighter } from './play-world.js';
import { welcome } from './game-me.js';
import { jump } from './play-choice.js';
export default {
  id: 'fight', v: 1, up: {}, after: ['me', 'yard', 'pirates', 'research', 'crew', 'demis', 'trade'], every: 0, start: () => ({ ships: {} }),
  on: {
    'fight.end'(w, my, x, e) { for (const s in e.ships || {}) { const S = w.ships[s], q = e.ships[s].fight, l = q?.parts; if (q?.kg && S?.own === 'me') x.use(s, 'nevenite', Math.min(q.kg, S.hold.nevenite || 0), 'escape'); if (!l || S?.own !== 'me' || S.state === 'wreck') { delete my.ships[s]; continue; } my.ships[s] = { hull: S.hull, mods: JSON.stringify(S.mods || []), wear: S.wear, parts: l }; } },
    // sample: a port that lets the ship in fills the magazines. The price comes with the goods of the economy
    arrive(w, my, x, e) { const E = my.ships[e.ship]; if (!E || !w.places[e.at] || !welcome(w, e.at)) return; E.parts = E.parts.map(([i, h]) => [i, h]).filter((q) => q[1] > 0); if (!E.parts.length) delete my.ships[e.ship]; },
    'ship.fixed'(w, my, x, e) { const E = my.ships[e.ship]; if (!E) return; E.parts = E.parts.filter((q) => q[2] != null).map(([i, , n]) => [i, 0, n]); if (!E.parts.length) delete my.ships[e.ship]; },
    'ship.lost'(w, my, x, e) { delete my.ships[e.ship]; }, 'ship.taken'(w, my, x, e) { delete my.ships[e.ship]; },
  },
  fight(w, my, x, setup) { for (const l of setup.sides) for (const q of l) { const S = w.ships[q.id], E = my.ships[q.id]; if (!q.ship?.parts) continue; if (E && !fits(E, S)) delete my.ships[q.id]; else if (E) q.ship = apply(q.ship, kept(E, S)); } },
  // kg: the nevenite of the jump out of the fight, as the screen said it
  look: (battle, side) => { const S = battle.sides[side], o = battle.over; return { parts: after(S.P), ...(side === 0 && S.flee && o?.how === 'leaves' && o.winner === 1 && { kg: jump(battle) }) }; },
  // for the screens: which parts of the own ship are damaged now, and its missiles
  view(w, my) { const s = w.me.ship, S = w.ships[s], E = my.ships[s]; if (!S || !E || !fits(E, S)) return { parts: [], left: null }; const P = fighter(S).parts, l = kept(E, S); return { parts: l.filter((q) => q[1] > 0).map(([i, h]) => ({ i, name: P[i].name, hurt: h })), left: l.some((q) => q[2] != null) ? l.reduce((n, q) => n + (q[2] || 0), 0) : null }; },
};
