// The one key that pays now (the Maintainer, 2026-12-29: "my eyes are on the FS lock circle and i cant look away to count my missiles or check my hud or my distance or my angle"; he picked the drawing in which only the key shows that pays). It stands under the circle of the target. Pure rules, no picture, no clock: it all comes from the state of the fight
//   const n = new Now()   n.step(f) after each step   n.hear(kind, more): what the player did   n.shown: { id, key, why, saves, big, calm } or null
// First what saves him, then what does the most harm. A key goes when it is pressed, or when it no longer pays, and comes back only after its reason has been gone. held: the key stands there already, so it stays until the reason is clearly over: two keys never flicker. Only the large one takes the place of another that saves him
const side = (f, k) => f.guns.find((g) => g.id === k), low = (f) => (f.me.walls ? f.me.walls[f.me.side] : f.me.sh) / Math.max(1, f.me.top), target = (f) => f.s[f.cur], grips = (f) => f.foes.filter((s) => s.grasp).length;
// the side that he should show them: a loaded battery first, then the side with fewer wounds
const better = (f) => { const v = (k) => (side(f, k) && f.stock(side(f, k)) > 0 && side(f, k).ready <= f.u + .5 ? 1 : 0) - (f.wounds[k] || 0); return v('star') > v('port') ? 'star' : 'port'; }, KEY = { bow: 'W', port: 'A', star: 'D' };
const calm = (f) => !f.foes.some((s) => s.flare || s.grasp || s.T > .6), far = (f, held) => f.arms.filter((q) => !q.good && !q.spine && q.left !== 0 && q.reach >= target(f).far * .66 / f.reach * (held ? .92 : 1)).sort((a, b) => f.hard(b) - f.hard(a))[0];
// what broke in the last seconds and is not yet in the hands of the crew
const torn = (f) => (f.crew && !f.crew.now ? ['engines', 'guns'].find((q) => f.crew.needs(q) && f.t - (f.me.since[q] ?? -99) < 8) : null);
export const TWICE = (f) => (f.how.twice ? 'Right click twice' : 'Hold X');
const moves = (f) => !!f.wings && !f.me.dead.includes('engines');
export const TELLS = [
  // the emergency burn, large (the Maintainer, 2026-12-29: "obvious when using it is important. i didnt know double-right clicking was even a thing"). Three ships have locked him, or two and his shield is nearly gone. Counted, 100 fights with a hand like his against five ships: it stands there about once in a fight, and it was there within the last 8 s of 38 of 52 lost ones (the old rule: 19). Only while it is free: the second one within a minute costs hull
  // in a battle of several types (lock-mix.js): the aim of a spinal gun stands, or missiles come in. Nothing else counts then. Without chaff on board no key stands there
  { id: 'spine', does: 'burn', saves: true, big: true, top: true, key: (f) => TWICE(f), why: () => 'evades the spinal gun', when: (f) => !!f.mix?.aimed },
  { id: 'chaff', does: 'chaff', saves: true, big: true, top: true /* the key for all locks can stand there already, and it does not stop a missile */, key: () => 'C', why: () => 'chaff draws off all missiles', when: (f) => !!f.mix?.wants },
  { id: 'burn', does: 'burn', saves: true, big: true, key: (f) => TWICE(f), why: () => 'breaks all locks', when: (f, held) => !f.mix?.siege /* he needs it for the great gun */ && f.t >= f.burnRest && f.free && (grips(f) >= (held ? 2 : 3) || grips(f) === 2 && low(f) < .3) && (!f.duo || f.doomed) /* the windows of a kill chain are open: then only when their next shots would end him */ },
  // a ship sits on his tail (lock-wings.js). Its solution is young, and it is too near to stop: S throws it past him. Only with a pilot who falls for it for certain, and while nobody else is about to fire: he stands almost still then
  { id: 'over', does: 'slow', saves: true, soon: true, key: () => 'Hold S', why: () => 'it flies past you', when: (f, held) => { const s = moves(f) && f.wings.trap; return !!s && s.post.pilot <= 5 && s.T < (held ? .6 : .5) && !f.foes.some((o) => o !== s && (o.flare || o.grasp || o.T > .5)); } },
  // it begins to solve him: the safe way out, early enough for his hand
  { id: 'chase', does: 'distance', key: () => 'Hold W', why: () => 'gets you into range', when: (f) => moves(f) && f.wings.beyond(target(f)) && f.wings.order !== 'push' && !f.wings.spent },
  { id: 'shake', does: 'break', saves: true, soon: true /* a repair can wait, this can not */, key: () => 'A or D', why: () => 'breaks away', when: (f, held) => moves(f) && f.t - f.me.broke >= 2.5 && !(f.crew?.turn < 1) && f.foes.some((s) => !s.flare && !s.past && s.T > (held ? .1 : .25) && f.wings.behind(s, f.me) > (held ? .15 : .3) && f.wings.sees(s, f.me).on > .5) },
  // a part broke that the crew can mend: once for each time that it breaks
  { id: 'repair', does: 'order', saves: true, key: () => 'Hold E', why: (f) => `repair ${torn(f)}`, when: (f) => !!torn(f) },
  // the shield of a ship with one shield in front mends only while the bow is turned away. Nobody knew: in his first difficulty test it broke in every fight that he lost, and he never turned
  { id: 'mend', does: 'turn', saves: true, key: (f) => KEY[better(f)], why: () => 'turn to restore shield', when: (f, held) => !f.me.round && !f.me.walls && f.me.side === 'bow' && low(f) < (held ? .45 : .18) },
  { id: 'back', does: 'turn', saves: true, key: () => 'W', calm: true /* good news, so not red */, why: () => 'shield restored', when: (f, held) => !f.me.round && !f.me.walls && f.me.side !== 'bow' && f.me.sh > f.me.top * (held ? .55 : .7) },
  { id: 'fresh', does: 'turn', saves: true, key: (f) => KEY[fresh(f)], why: () => 'turn an undamaged side', when: (f, held) => !!f.me.walls && low(f) < (held ? .3 : .08) && f.me.walls[fresh(f)] > f.me.top * (held ? .4 : .6) },
  { id: 'missiles', does: 'missiles', each: true /* again for the next ship */, key: () => 'R', why: () => 'shield down', when: (f) => { const s = target(f), m = f.kind; return !!m && m.id !== 'pulse' && !s.gone && s.sh <= 1 && s.far <= m.reach && !f.bars(m, s); } },
  { id: 'broadside', does: 'turn', key: (f) => KEY[better(f)], why: () => 'broadside ready', when: (f, held) => { const s = target(f), g = side(f, better(f)); return !!g && !f.silent?.(g) && !(g.clock && f.guns.some((o) => o.clock === g.clock && f.turns(o, f.cur))) /* the same guns look ahead already */ && f.me.side === 'bow' && s.L > (held ? .5 : .75) && s.far <= g.reach && f.stock(g) > 0 && g.ready <= f.u && !f.turns(g, f.cur) && f.foes.length < 3 && calm(f); } },
  { id: 'closer', does: 'distance', key: () => 'Hold W', why: (f) => `${(far(f, true)?.tag || 'more guns').toLowerCase()} reach`, when: (f, held) => !f.wings /* there his pilot keeps the distance */ && f.range !== 'near' && f.me.hull > f.me.full * .5 && low(f) > (held ? .3 : .5) && f.foes.length < 3 && !!far(f, held) },
];
// the first spinal shot waits for his two clicks: this stands there on every level, with its reason
export const spineSign = (f) => { const r = TELLS.find((q) => q.id === 'spine'); return { id: r.id, does: r.does, key: r.key(f), why: r.why(f), saves: true, big: true, calm: false }; };
// what comes that an ordinary dodge does not answer, as soon as it is there, on every level: the great weapon (great) or missiles. The word and the key: lock-alerts.js
export const danger = (f) => { if (f.over || f.painting || f.choosing || f.practice) return null; const C = f.mix?.comes, great = C?.what === 'great' || f.foes.some((s) => s.flare?.great); if (!great && !C) return null; return { great }; };
const fresh = (f) => ['bow', 'port', 'star'].filter((k) => k !== f.me.side).sort((a, b) => f.me.walls[b] - f.me.walls[a])[0];
export class Now {
  constructor() { this.on = null; this.done = new Set(); }
  // while he aims, chains, chooses or pauses, nothing stands there. What he can do with the same eye counts more than a second gun: ready, primed or charged
  step(f) {
    const quiet = f.over || f.painting || f.paused || f.choosing || f.practice; if (quiet) return; const busy = f.opens || f.spun; let best = null; for (const r of TELLS) { const id = r.each ? r.id + f.cur : r.id, held = this.on?.id === r.id, yes = r.when(f, held); if (!yes) { this.done.delete(id); if (held) this.on = null; continue; } if (!best && !this.done.has(id) && (r.saves || !busy)) best = r; }
    const now = TELLS.find((r) => r.id === this.on?.id); if (now && !now.saves && busy) this.on = null; if (best && (!this.on || best.saves && !now?.saves || best.top && !now?.top || best.soon && !now?.soon && !now?.big || best.big && !now?.big /* the shield broke first, so the key that mends it stands there: the burn takes its place */)) { this.on = { id: best.id, does: best.does, key: best.key(f), why: best.why(f), saves: !!best.saves, big: !!best.big, calm: !!best.calm }; f.say('pays', { id: best.id, key: this.on.key }); }
  }
  // he pressed it, or another key that does the same: it did its work
  hear(kind, e, cur) { const does = e.self || e.by ? null : kind === 'face' ? 'turn' : kind === 'range' ? 'distance' : kind === 'burn' ? 'burn' : kind === 'breaks' ? 'break' : kind === 'steers' && e.what === 'away' ? 'slow' : kind === 'order' ? 'order' : kind === 'volley' || kind === 'shot' && e.gun === 'tubes' && !e.k ? 'missiles' : null; if (!does) return null; for (const r of TELLS) if (r.does === does) this.done.add(r.each ? r.id + cur : r.id); if (this.on?.does !== does) return null; const { id } = this.on; this.on = null; return id; }
}
