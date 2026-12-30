// A ship without its shield swings back behind its friends, recovers and comes again (the Maintainer, 2026-12-29: "maybe ships could swing back and try to recover while their allies take point"). Pure rules, only while f.how.falls. No clock: it is back when its shield is, and a hit out there stops the mending
//   leaves(f, s): its shield just broke. Does it fall back?   falling(f, s, dt): one step of it, true while it is away
// Never more than a third of them at once, twice for each ship, never the last one, never without engines or while a Disruptor holds it. Not one on one, not in the squad fight (its captains decide), and not a ship whose shield has four sides or comes back by itself
export const FALL = { far: 1.7 /* of its usual distance */, calm: 1.5 /* s without a hit until the shield starts to mend */, mends: .13 /* of the full shield in a second */, back: .7 /* so full, and it comes again */, most: 2 /* times for each ship */, share: 3 /* one of so many at once */, lock: .35 /* so much of his solution is left when its engines push it away: he can follow it, or take the next one */ };
export function falls(f, s) {
  if (!f.how.falls || f.duels || f.practice || f.over || s.fall || s.gone || s.walls || s.ace || (s.falls || 0) >= FALL.most || s.hurt.includes('engines') || s.held0 > f.t) return false;
  const l = f.foes, away = l.filter((q) => q.fall).length; if (away + 1 > Math.floor(l.length / FALL.share)) return false;
  s.fall = true; s.falls = (s.falls || 0) + 1; s.L = Math.min(s.L, FALL.lock); s.solid = 0; s.T = 0; if (s.phase === 'off') s.phase = 'line'; f.say('fallsback', { k: s.k }); return true;
}
export function falling(f, s, dt) {
  if (!s.fall) return false; if (f.foes.every((q) => q.fall) /* nobody is left to cover it */ || s.hurt.includes('engines') || s.held0 > f.t || s.sh >= s.top * FALL.back) { s.fall = false; s.T = 0; s.rest = 0; if (s.sh >= s.top * FALL.back) s.down = Math.min(s.down, f.t); f.say('again0', { k: s.k, full: s.sh >= s.top * FALL.back }); return false; }
  s.T = Math.max(0, s.T - dt); s.weaves = f.t + .1; /* it swings out of his sight: his solution grows at half the speed */ if (f.t - s.hit > FALL.calm) s.sh = Math.min(s.top, s.sh + s.top * FALL.mends * dt); return true;
}
