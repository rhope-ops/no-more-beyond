// What a fight that the player saw leaves on their ships: the damage of each part. The contract: docs/tasks/westerlund-world.md. The rules: play-world.js. Missiles and slugs: join-supply.js
// my: { ships: { id: { hull, mods, wear: at the end of that fight, parts: [[number, hurt]] } } }. Other ships keep only their wear
import { after, kept, more, fits, apply, fighter } from './play-world.js';
const drop = (w, my, x, e) => { delete my.ships[e.ship]; };
export default {
  id: 'damage' /* not fight: the view of the world has that word already */, v: 1, up: {}, after: ['me', 'yard', 'pirates', 'research', 'crew', 'demis', 'trade'], every: 0, start: () => ({ ships: {} }),
  on: {
    'fight.end'(w, my, x, e) { void x; for (const s in e.ships || {}) { const S = w.ships[s], q = e.ships[s].damage; if (S?.own !== 'me' || S.state === 'wreck') { delete my.ships[s]; continue; } if (!q) continue; if (q.parts.length) my.ships[s] = { hull: S.hull, mods: JSON.stringify(S.mods || []), wear: S.wear, parts: q.parts }; else delete my.ships[s]; } },
    'ship.hurt'(w, my, x, e) { const E = my.ships[e.ship], S = w.ships[e.ship]; if (E && S && fits(E, S)) my.ships[e.ship] = more(E, S); },
    'ship.fixed': drop, 'ship.lost': drop, 'ship.taken': drop,
  },
  fight(w, my, x, setup) { for (const l of setup.sides) for (const q of l) { const S = w.ships[q.id], E = my.ships[q.id]; if (!E || !q.ship?.parts) continue; if (fits(E, S)) q.ship = apply(q.ship, kept(E, S)); else delete my.ships[q.id]; } },
  look: (battle, side) => ({ parts: after(battle.sides[side].P) }),
  // for the screens: which parts of the own ship are damaged now
  view(w, my) { const s = w.me.ship, S = w.ships[s], E = my.ships[s]; if (!S || !E || !fits(E, S)) return { parts: [] }; const P = fighter(S).parts; return { parts: kept(E, S).map(([i, h]) => ({ i, name: P[i].name, hurt: h })) }; },
};
