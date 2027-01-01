// They lock on to you, and then they come faster and faster (the Maintainer, 2026-12-29: "I just want enemy ships to fire faster if they lock on the player. dodging can break it, but on higher difficulties it doesn't fully reset. ... having enemy ships recognize the player should be dangerous"). Their answer to the kill chain. Pure rules, no picture, no clock of its own: only while f.how.holds names a level
//   grabs(f, s): it has solved the player   again(f, s): its shot is away, hit or graze   loses(f, s, why): the lock is broken   gripping(f, s, dt, seen): does it keep hold of him
// s.grasp: it has a lock on the player. s.run: shots since then, that is how fast it is now. s.grip: 0 … 1, at 0 it slips off by itself. s.kept: what it still knows from a lock that was broken
// next: how much of the solution the second shot still needs, each one after that `quick` of it, never less than floor. The rest is done by the speed at which it solves him, and that hangs on the distance, on the side that he shows, on his heat, on weaving, on its sensors and on what it has learned. So no two locks have the same beat. Every shot keeps its warning (FLARE) and its distance to the others (PRESS.gap)
// firm: seen better than this (what it has learned doesn't count here) it holds on, seen worse it loses its grip, `slack` for each s and point. A bow is a small thing to aim at: whoever he turns to slips, whoever sees his side does not
// keeps: so much of a broken lock comes back with it, by level. tells: its friends get this much of a solution from a lock that breaks, so the threat goes on to the next one
export const HOLD = { next: .92, quick: .52, floor: .09, firm: 1, slack: 1.6, gains: 1, keeps: { normal: 0, hard: 1 / 2, elite: 1 / 2 }, solves: { elite: 1.345 } /* on this level they solve him so much faster. Counted, 60 fights with 3 and with 5 ships: Normal 52 and 33 won, Hard 46 and 23, Elite 47 and 17 */, tells: .25 };
export const needs = (run) => Math.max(HOLD.floor, HOLD.next * HOLD.quick ** Math.max(0, run - 1));
export function grabs(f, s) { if (!f.how.holds || s.grasp) return; s.grasp = true; s.run = s.kept || 0; s.kept = 0; s.grip = 1; s.had = f.t; f.say('locks', { k: s.k, run: s.run }); }
// a graze keeps the beat, a hit makes it faster
export function again(f, s, share = 1) { if (!s.grasp) return false; if (share === 1) s.run++; s.T = 1 - needs(Math.max(1, s.run)); s.rest = 0; f.say('again', { k: s.k, run: s.run }); return true; }
export function loses(f, s, why) {
  if (!s.grasp) return 0; const keep = why === 'dodged' ? HOLD.keeps[f.how.holds] || 0 : 0; s.grasp = false; s.kept = Math.round(s.run * keep); f.say('unlocks', { k: s.k, why, run: s.run, secs: f.t - s.had, keeps: s.kept }); s.run = 0;
  if (why !== 'burn' && why !== 'dark') /* a burn or a pulse is his own doing, nobody gains from it */ { const next = f.foes.filter((q) => q !== s && !q.grasp && !q.flare && q.phase !== 'off').sort((a, b) => b.T - a.T)[0]; if (next) next.T = Math.min(.95, next.T + HOLD.tells); } return keep;
}
// seen: how well it solves him now, 1 is a ship at the middle distance that sees half of his side
export function gripping(f, s, dt, seen) { if (!s.grasp) return; s.grip = Math.min(1, s.grip + (seen - HOLD.firm) * (seen < HOLD.firm ? HOLD.slack : HOLD.gains) * dt); if (s.grip > 0) return; loses(f, s, 'slipped'); if (!s.flare) { s.T = .25; s.rest = .6; } }
