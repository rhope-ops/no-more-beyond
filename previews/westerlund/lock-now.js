// The one key that pays now (the Maintainer, 2026-12-29: "my eyes are on the FS lock circle and i cant look away to count my missiles or check my hud or my distance or my angle"; he picked the drawing in which only the key shows that pays). It stands under the circle of the target. Pure rules, no picture, no clock: it all comes from the state of the fight
//   const n = new Now()   n.step(f) after each step   n.hear(kind, more): what the player did   n.shown: { id, key, why, saves, big, calm } or null
// First what saves him, then what does the most harm. A key goes when it is pressed, or when it no longer pays, and comes back only after its reason has been gone. held: the key stands there already, so it stays until the reason is clearly over: two keys never flicker
const side = (f, k) => f.guns.find((g) => g.id === k), low = (f) => (f.me.walls ? f.me.walls[f.me.side] : f.me.sh) / Math.max(1, f.me.top), target = (f) => f.s[f.cur], grips = (f) => f.foes.filter((s) => s.grasp).length;
// the side that he should show them: a loaded battery first, then the side with fewer wounds
const better = (f) => { const v = (k) => (side(f, k) && f.stock(side(f, k)) > 0 && side(f, k).ready <= f.u + .5 ? 1 : 0) - (f.wounds[k] || 0); return v('star') > v('port') ? 'star' : 'port'; }, KEY = { bow: 'W', port: 'A', star: 'D' };
const calm = (f) => !f.foes.some((s) => s.flare || s.grasp || s.T > .6), far = (f, held) => f.arms.filter((q) => !q.good && !q.spine && q.left !== 0 && q.reach >= target(f).far * .66 / f.reach * (held ? .92 : 1)).sort((a, b) => f.hard(b) - f.hard(a))[0];
export const TWICE = (f) => (f.how.twice ? 'Right click twice' : 'Hold X');
export const TELLS = [
  // the emergency burn, large (the Maintainer, 2026-12-29: "obvious when using it is important. i didnt know double-right clicking was even a thing"). Three ships have locked him, or two and his shield is nearly gone. Counted, 100 fights with a hand like his against five ships: it stands there about once in a fight, and it was there within the last 8 s of 38 of 52 lost ones (the old rule: 19). Only while it is free: the second one within a minute costs hull
  { id: 'burn', does: 'burn', saves: true, big: true, key: (f) => TWICE(f), why: () => 'they all lose you', when: (f, held) => f.t >= f.burnRest && f.free && (grips(f) >= (held ? 2 : 3) || grips(f) === 2 && low(f) < .3) },
  // the shield of a ship with one shield in front mends only while the bow is turned away. Nobody knew: in his first difficulty test it broke in every fight that he lost, and he never turned
  { id: 'mend', does: 'turn', saves: true, key: (f) => KEY[better(f)], why: () => 'turn, shield mends', when: (f, held) => !f.me.round && !f.me.walls && f.me.side === 'bow' && low(f) < (held ? .45 : .18) },
  { id: 'back', does: 'turn', saves: true, key: () => 'W', calm: true /* good news, so not red */, why: () => 'your shield is back', when: (f, held) => !f.me.round && !f.me.walls && f.me.side !== 'bow' && f.me.sh > f.me.top * (held ? .55 : .7) },
  { id: 'fresh', does: 'turn', saves: true, key: (f) => KEY[fresh(f)], why: () => 'show a fresh side', when: (f, held) => !!f.me.walls && low(f) < (held ? .3 : .08) && f.me.walls[fresh(f)] > f.me.top * (held ? .4 : .6) },
  { id: 'missiles', does: 'missiles', each: true /* again for the next ship */, key: () => 'R', why: () => 'shield down', when: (f) => { const s = target(f), m = f.kind; return !!m && m.id !== 'pulse' && !s.gone && s.sh <= 1 && s.far <= m.reach && !f.bars(m, s); } },
  { id: 'broadside', does: 'turn', key: (f) => KEY[better(f)], why: () => 'broadside ready', when: (f, held) => { const s = target(f), g = side(f, better(f)); return !!g && !(g.clock && f.guns.some((o) => o.clock === g.clock && f.turns(o, f.cur))) /* the same guns look ahead already */ && f.me.side === 'bow' && s.L > (held ? .5 : .75) && s.far <= g.reach && f.stock(g) > 0 && g.ready <= f.u && !f.turns(g, f.cur) && f.foes.length < 3 && calm(f); } },
  { id: 'closer', does: 'distance', key: () => 'Q', why: (f) => `${(far(f, true)?.tag || 'more guns').toLowerCase()} reach`, when: (f, held) => f.range !== 'near' && f.me.hull > f.me.full * .5 && low(f) > (held ? .3 : .5) && f.foes.length < 3 && !!far(f, held) },
];
const fresh = (f) => ['bow', 'port', 'star'].filter((k) => k !== f.me.side).sort((a, b) => f.me.walls[b] - f.me.walls[a])[0];
export class Now {
  constructor() { this.on = null; this.done = new Set(); }
  // while he aims, chains, chooses or pauses, nothing stands there. What he can do with the same eye counts more than a second gun: ready, primed or charged
  step(f) {
    const quiet = f.over || f.painting || f.paused || f.choosing || f.practice; if (quiet) return; const busy = f.opens || f.spun; let best = null; for (const r of TELLS) { const id = r.each ? r.id + f.cur : r.id, held = this.on?.id === r.id, yes = r.when(f, held); if (!yes) { this.done.delete(id); if (held) this.on = null; continue; } if (!best && !this.done.has(id) && (r.saves || !busy)) best = r; }
    const now = TELLS.find((r) => r.id === this.on?.id); if (now && !now.saves && busy) this.on = null; if (best && (!this.on || best.saves && !now?.saves)) { this.on = { id: best.id, does: best.does, key: best.key(f), why: best.why(f), saves: !!best.saves, big: !!best.big, calm: !!best.calm }; f.say('pays', { id: best.id, key: this.on.key }); }
  }
  // he pressed it, or another key that does the same: it did its work
  hear(kind, e, cur) { const does = e.self || e.by ? null : kind === 'face' ? 'turn' : kind === 'range' ? 'distance' : kind === 'burn' ? 'burn' : kind === 'volley' || kind === 'shot' && e.gun === 'tubes' && !e.k ? 'missiles' : null; if (!does) return null; for (const r of TELLS) if (r.does === does) this.done.add(r.each ? r.id + cur : r.id); if (this.on?.does !== does) return null; const { id } = this.on; this.on = null; return id; }
}
