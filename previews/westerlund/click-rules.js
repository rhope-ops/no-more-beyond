// The click test of the kill chain: how fast, how small and how close can one hand still hit? (the Maintainer, 2026-12-29: "make a test artifact for me where it's just tuning the difficulty of the kill chain clicking")
// Pure rules, no picture. click-page.js shows them with the ring and the sounds of the fight.
//   const r = new Row(spec, rnd)   r.step(dt)   r.click()   r.c is the chain that Hud.chain() of lock-hud.js draws   r.log: one entry for each window   r.over
// Three rows change one thing at a time and follow the hits: a hit makes it harder, a miss three times as much easier, so a row settles where 3 of 4 clicks hit. One row counts plain clicks. Then come whole chains, built from what this hand did.
import { CHAIN, lineAt } from './lock.js';
export const TAU = Math.PI * 2, GRACE = .13 /* s after a window in which a late click still belongs to it. The fight has none yet: there a late click is one miss, and then a second one for the next window */, TWITCH = .06, LONG = 32 /* windows in a row that follows the hits */, TAPS = 14, NINE = 9;
export const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mid = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; }, mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());

// ---------- what the next window is like. A spec has next(c, r) → { turn: s for one round of the line, arc: degrees of the window, far: degrees from the line to its middle }, or { lead } in seconds in place of far
export class Stair {
  constructor(from, to) { this.from = from; this.to = to; this.v = from; this.slips = 0; this.path = []; }
  tell(hit) { this.path.push(this.v); if (!hit) this.slips++; const d = this.slips < 1 ? .14 : this.slips < 3 ? .09 : .06; this.v = clamp(this.v * Math.exp(hit ? -d : 3 * d), this.to, this.from); }
  // where it settled. It never left its easy end: nothing was found
  get found() { const l = this.path.slice(-18), v = Math.exp(mean(l.map(Math.log))); return { v, sure: v < this.from * .9, floor: v < this.to * 1.12 }; }
}
const jolt = (r, k = .12) => 1 + k * (2 * r() - 1); // so that nobody clicks a beat
export const EASY = { turn: 1.3, arc: 60, far: 180 };
export const limits = {
  speed: () => { const s = new Stair(1.6, .24); return { id: 'speed', name: 'Faster', says: 'The line speeds up.', stair: s, of: LONG, next: (c, r) => ({ turn: s.v, arc: 60, far: 180 * jolt(r) }) }; },
  size: () => { const s = new Stair(100, 5); return { id: 'size', name: 'Smaller', says: 'The window shrinks.', stair: s, of: LONG, next: (c, r) => ({ turn: 1, arc: s.v, far: 180 * jolt(r) }) }; },
  // the speed and the window stay as they are, only the way to it gets shorter
  near: () => { const s = new Stair(180, 40); return { id: 'near', name: 'Closer', says: 'The next window opens closer to the line.', stair: s, of: LONG, next: (c, r) => ({ turn: 1, arc: 60, far: Math.max(38, s.v * jolt(r)) }) }; },
};
export const warm = () => ({ id: 'warm', name: 'Warm-up', says: 'Click when the line is inside the gold window. This one doesn\'t count.', of: 6, next: (c, r) => ({ ...EASY, turn: 1.2, far: 180 * jolt(r) }) });
export const taps = () => ({ id: 'tempo', name: 'Fastest', says: 'No window this time. Click as fast as you can until the ring is full.', of: TAPS, taps: true });

// ---------- whole chains. n: hits so far. They end as in the fight: two slips in a row, and after six hits a single one
export const today = () => ({ id: 'today', name: 'Chain', whole: true, of: NINE, next: (c, r) => { const n = Math.min(c.hits, CHAIN.turn.length - 1), turn = CHAIN.turn[n], a = CHAIN.arc[n], h = a * turn / 2; if (!c.i && !c.log) return { turn, arc: a * 360, lead: CHAIN.first }; const from = Math.max(c.was, c.clock > c.was + c.h ? c.clock : 0); return { turn, arc: a * 360, lead: Math.min(Math.max(from + CHAIN.gap[Math.max(1, c.hits)] * (1 + CHAIN.uneven * (2 * r() - 1)) - c.clock, CHAIN.sees + h), turn * (1 - a / 2 - .04)) }; } });
// his rule: the first window 180 degrees away, and with each hit the next one is closer, the line faster and the window a little smaller. s: 0 easy … 1 more than a hand can do
const way = (a, b, k) => a * (b / a) ** k;
export const steps = (s, n) => { const k = Math.min(1, n / (NINE - 1)); return { turn: way(1.2, way(1.05, .42, s), k), arc: way(72, way(66, 30, s), k), far: way(180, way(150, 55, s), k) }; };
export const closer = (s, id = 'closer') => ({ id, s, name: 'Chain', whole: true, of: NINE, next: (c, r) => { const q = steps(s, c.hits); return { ...q, far: c.hits ? Math.max(q.arc / 2 + 6, q.far * jolt(r, .08)) : 180 }; } });
// the same up to the sixth hit, and then three more in an even beat, a little slower than this hand clicks: can it end in a real rapid fire? s: as above, gap: s from one shot to the next
export const beat = (s, gap) => ({ id: 'beat', s, gap, name: 'Chain', whole: true, of: NINE, next: (c, r) => { const q = steps(s, Math.min(4, c.hits)); if (c.hits < 6) return { ...q, far: c.hits ? Math.max(q.arc / 2 + 6, q.far * jolt(r, .08)) : 180 }; const h = gap * .36; return { turn: q.turn, arc: 2 * h / q.turn * 360, lead: Math.max(h * 1.1, gap - (c.off || 0)), even: true }; } });

// ---------- one row of windows
export class Row {
  constructor(spec, r = Math.random) {
    this.spec = spec; this.r = r; this.log = []; this.over = false; this.news = []; this.c = { i: 0, of: spec.of, hits: 0, slips: 0, clock: 0, last: -9, zone: r() * TAU, dir: r() < .5 ? -1 : 1, done: null, marks: [], at: 0, h: 0, spin: 0, arc: 0, was: 0, off: 0, log: 0 }; if (spec.taps) { this.c.at = 1e9; this.c.spin = 0; } else this.open(0);
  }
  open(line) {
    const { c } = this, q = this.spec.next(c, this.r); c.turn = q.turn; c.arc = q.arc / 360; c.h = c.arc * c.turn / 2; c.spin = c.dir * TAU / c.turn; const lead = q.lead ?? q.far / 360 * c.turn; c.from = c.clock; c.at = c.clock + lead; c.lead = lead; c.even = !!q.even; if (this.log.length) c.zone = line + c.spin * lead;
  }
  // x: s that the click came late (less than 0: early), null: no click at all
  shut(x) {
    const { c, spec } = this, hit = x != null && Math.abs(x) <= c.h; this.log.push({ hit, x, h: c.h, arc: c.arc * 360, far: c.lead / c.turn * 360, lead: c.lead, turn: c.turn, n: c.hits, even: c.even }); if (hit) { c.hits++; c.slips = 0; } else c.slips++; c.marks.push(hit ? 1 : 0); spec.stair?.tell(hit); c.i++; c.log = 1; c.was = c.at; c.off = hit ? x : 0; c.last = c.clock;
    const full = spec.whole && c.hits >= spec.of, ends = spec.whole ? full || c.slips >= CHAIN.slips[c.hits >= CHAIN.steep ? 1 : 0] : this.log.length >= spec.of; this.news.push({ kind: hit ? 'strike' : 'slip', hits: spec.whole ? c.hits : (c.hits - 1) % NINE + 1, last: !!full }); if (ends) { c.done = c.clock + .02; this.over = true; return; } this.open(lineAt({ ...c, spin: c.spin }));
  }
  step(dt) { const { c } = this; if (this.over) { c.clock += dt; return; } let left = dt; while (left > 1e-9 && !this.over) { const h = Math.min(left, 1 / 240); left -= h; c.clock += h; if (!this.spec.taps && c.clock > c.at + c.h + GRACE) this.shut(null); } if (this.over) c.clock += Math.max(0, left); }
  click() {
    const { c } = this; if (this.over || c.clock - c.last < TWITCH) return; if (this.spec.taps) { this.log.push({ hit: true, x: 0, gap: c.last < 0 ? null : c.clock - c.last }); c.hits++; c.last = c.clock; this.news.push({ kind: 'strike', hits: (c.hits - 1) % NINE + 1 }); if (c.hits >= this.spec.of) { c.done = c.clock; this.over = true; } return; } this.shut(c.clock - c.at);
  }
}

// ---------- a hand. sd: how much its clicks scatter, react: s that it needs from the moment it sees a window until it can click it, late: s that it is late on average, tempo: s between two clicks as fast as it can
// how late does its click come for a window that opens lead seconds ahead? In an even beat it knows when the next one comes
export const plan = (hand, lead, even = false) => (even ? Math.max(0, hand.tempo - lead) : Math.max(0, hand.react - lead)) + (hand.late || 0);
// plays a row to its end
export function play(row, hand, r, dt = 1 / 240) {
  let n = -1, go = 0; for (let i = 0; i < 60 / dt && !row.over; i++) { const { c } = row; if (n !== row.log.length) { n = row.log.length; go = hand.wild ? c.clock + .15 + r() * .8 : row.spec.taps ? c.clock + hand.tempo * (1 + .08 * gauss(r)) : c.at + plan(hand, c.lead, c.even) + hand.sd * gauss(r); } if (c.clock >= go) { row.click(); if (row.log.length === n) go = c.clock + .02; } else row.step(dt); } return row;
}
// what a hand gets out of a chain: the share of each number of hits, and the mean. The same luck for each spec, so that two of them can be compared
export function guess(spec, hand, n = 300, seed = 5) { const l = new Array(NINE + 1).fill(0); for (let i = 0; i < n; i++) { const r = rng(seed + i * 7919); l[play(new Row(spec, r), hand, r, 1 / 120).c.hits]++; } return { l: l.map((x) => x / n), mean: l.reduce((a, x, i) => a + x * i, 0) / n }; }
// the hand behind the clicks: the one that makes them most likely. A click here and there is a slip of the mind and says nothing, so each one may be that. A window without a click says little too
const LAPSE = .04;
export function fit(rows, tempo = null) {
  const l = rows.flatMap((q) => q.log.slice(3)).filter((q) => q.x != null && !q.even && Math.abs(q.x) < .4), far = l.filter((q) => q.lead >= .42), late0 = clamp(mid((far.length > 7 ? far : l).map((q) => q.x)), -.06, .1); let best = null; if (l.length < 12) return null;
  for (let react = .1; react < .62; react += .01) for (let sd = .008; sd < .14; sd *= 1.08) { let sum = 0; for (const q of l) { const z = (q.x - late0 - Math.max(0, react - q.lead)) / sd; sum += Math.log((1 - LAPSE) * Math.exp(-z * z / 2) / (sd * 2.5066) + LAPSE / .5); } if (!best || sum > best.sum) best = { sum, react, sd }; } return { sd: best.sd, react: best.react, late: late0, tempo: tempo ?? .17 };
}
export const tempoOf = (row) => mid(row.log.slice(3).map((q) => q.gap).filter((x) => x)) || .17;
// how hard must his rule be, so that this hand hits so many of nine on average?
export function hardness(hand, want, make = closer) { let a = 0, b = 1; for (let i = 0; i < 7; i++) { const s = (a + b) / 2; if (guess(make(s), hand, 160).mean > want) a = s; else b = s; } return (a + b) / 2; }
// was that a hand that follows the windows at all? A blind click hits one window in six
export const follows = (rows) => { const l = rows.flatMap((q) => q.log.slice(0, 6)); return rows.length > 0 && l.filter((q) => q.hit).length / l.length >= .55; };

// ---------- the whole test, one part after the other. d.rows: what is done
export class Test {
  constructor(r = Math.random) { this.r = r; this.rows = []; this.calls = {}; this.hand = null; this.parts = [warm(), limits.speed(), limits.size(), limits.near(), taps()]; this.i = 0; }
  get spec() { return this.parts[this.i] || null; }
  row() { return new Row(this.spec, this.r); }
  // the part is played. After the plain clicks the chains are made
  done(row) { this.rows.push(row); this.i++; if (row.spec.taps) this.chains(); }
  // a part that was left in the middle starts again from its beginning
  again() { const f = { speed: limits.speed, size: limits.size, near: limits.near }[this.spec?.id]; if (f) this.parts[this.i] = f(); }
  chains() {
    const l = this.rows.filter((q) => q.spec.stair); this.follows = follows(l); const tempo = tempoOf(this.rows.at(-1)); this.tempo = tempo; this.hand = this.follows ? fit(l, tempo) : null; const H = this.hand, s = H ? [hardness(H, 6), hardness(H, 4.5)] : [.4, .6], gap = clamp(tempo * 1.25, .15, .4);
    const kinds = [today(), closer(s[0], 'mild'), closer(s[0], 'mild'), closer(s[1], 'hard'), closer(s[1], 'hard'), beat(s[0], gap), beat(s[0], gap)]; for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } if (kinds[0].id === 'today') kinds.push(kinds.shift()); this.first = this.i; this.parts.push(...kinds); if (H) this.thought = Object.fromEntries([['today', today()], ['mild', closer(s[0])], ['hard', closer(s[1])], ['beat', beat(s[0], gap)]].map(([k, q]) => [k, +guess(q, H).mean.toFixed(1)]));
  }
  call(word) { this.calls[this.i - 1] = word; } // too easy, right, too hard
  found(id) { return this.rows.find((q) => q.spec.id === id)?.spec.stair?.found || null; }
  // his numbers in plain words. Only what was played
  words() {
    const l = [], say = (id, f, none) => { const q = this.found(id); if (q) l.push([limits[id]().name, !q.sure ? none : f(q)]); }; say('speed', (q) => `You keep up until the line needs ${q.v.toFixed(2)} s for a round${q.floor ? ', and maybe faster' : ''}.`, 'No limit found, too few hits.'); say('size', (q) => `You still hit a window of ${Math.round(q.v)}°, that's open for ${Math.round(q.v / 360 * 1000)} ms.`, 'No limit found, too few hits.'); say('near', (q) => `You still hit a window ${Math.round(q.v)}° away, ${(q.v / 360).toFixed(2)} s after the last click.`, 'No limit found, too few hits.');
    if (this.tempo) l.push(['Fastest', `${(1 / this.tempo).toFixed(1)} clicks a second.`]); const NAME = { today: 'Today\'s chain', mild: 'Closer and faster', hard: 'Closer and faster, harder', beat: 'Even beat at the end' }; for (const [id, name] of Object.entries(NAME)) { const q = this.rows.map((x, i) => [x, this.calls[i]]).filter(([x]) => x.spec.id === id); if (q.length) l.push([name, q.map(([x, w]) => `${x.c.hits} of 9${w ? `, ${w}` : ''}`).join('. ') + '.']); } return l;
  }
  // everything, short, for the ones who build the chain
  data(more = {}) { const n = (x, k = 3) => (x == null ? null : +x.toFixed(k)); return { v: 1, ...more, follows: this.follows ?? null, hand: this.hand && Object.fromEntries(Object.entries(this.hand).map(([k, x]) => [k, n(x)])), tempo: n(this.tempo), thought: this.thought || null, limits: Object.fromEntries(['speed', 'size', 'near'].map((id) => [id, this.found(id)]).filter(([, q]) => q).map(([id, q]) => [id, { v: n(q.v), sure: q.sure }])), form: 'per click: hit, ms late (null: no click), ms from the middle to the edge, degrees of the window, degrees away, ms away, s for a round, hits before', rows: this.rows.map((q, i) => ({ id: q.spec.id, s: n(q.spec.s), gap: n(q.spec.gap), hits: q.c.hits, call: this.calls[i] || null, l: q.spec.taps ? q.log.map((k) => k.gap && Math.round(k.gap * 1000)).join(' ') : q.log.map((k) => [+k.hit, k.x == null ? '-' : Math.round(k.x * 1000), Math.round(k.h * 1000), Math.round(k.arc), Math.round(k.far), Math.round(k.lead * 1000), k.turn.toFixed(2), k.n].join(',')).join(' ') })) }; }
}
