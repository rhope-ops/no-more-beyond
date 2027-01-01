// The alerts of the fight: one word under his own ring, the key that answers it right below, and never two at once. The most urgent wins. Pure rules, no picture
//   alarm(f) → { id, rank, word, key, dim, calm } or null: what counts now   new Stay().step(q, dt) → what is on the screen: { …, on: how bright, keyOn: how bright its key is } or null
// A key stays long enough to be read, also when its reason is gone or he pressed it. Then it is dim, because it would be wrong to press it now, and goes slowly. Something more urgent takes the place at once
import { danger } from './lock-now.js';
export const STAY = 2.5 /* s that a key is there at least, by the clock of the hand */, DIM = .38, FADE = .6 /* s until it is gone */;
// moment: it is the time for one of his strong missiles (lock-few.js). The word is its name, in his own color, and it goes with its moment: a key that stays longer would cost him the missile
// word: what stands there. tips: the keys of lock-now.js that belong to it, so they stand nowhere else
export const ALERTS = [{ id: 'great', word: 'EVADE', tips: ['spine'] }, { id: 'missiles', word: 'MISSILES', tips: ['chaff'] }, { id: 'locked', word: 'EVADE', tips: ['burn'] }, { id: 'behind', word: 'BEHIND', tips: ['over', 'shake'] }, { id: 'moment', tips: [], own: true }, { id: 'range', word: 'RANGE', tips: ['chase'], calm: true }];
export const OURS = new Set(ALERTS.flatMap((a) => a.tips)), short = (key) => (key === 'Right click twice' ? '2× right click' : key.replace(/^Hold/, 'hold'));
export const beyond = (f) => !f.over && !f.painting && !f.choosing && !f.practice && !f.s[f.cur].gone && !!f.wings?.beyond(f.s[f.cur]);
export function alarm(f) {
  const D = danger(f), tip = f.tip, has = { great: D?.great, missiles: D && !D.great && !f.mix?.air?.chaff /* the chaff is out: this one is answered */, moment: !!f.few?.tip && !f.choosing && !f.paused, range: beyond(f) }, rank = ALERTS.findIndex((a) => has[a.id] || a.tips.includes(tip?.id)), a = ALERTS[rank]; if (!a) return f.mix?.pass ? { clear: true } : null;
  const m = has.moment && (a.id === 'moment' || a.id === 'great' && f.few.tip.great && f.mix?.siege?.hit == null /* the spinal gun still charges: a Pulse stops it, an evade is lost on it */) ? f.few.tip : null; if (m) return { id: a.id, rank, word: m.word, calm: false, own: true, quick: a.id === 'moment', key: m.key, dim: false };
  return { id: a.id, rank, own: false, word: a.id === 'missiles' && f.few ? 'MISSILE' : a.word, calm: !!a.calm, key: a.tips.includes(tip?.id) ? short(tip.key) : '', dim: a.id === 'great' && f.mix?.comes?.what === 'great' && f.mix.siege?.hit == null && tip?.id !== 'spine' /* the gun still charges, and an evade is lost on it: not yet */ };
}
// ---------- what his own ship says, over the ring: the newest in front, the one before it over it, smaller and dim, never more than two
//   states(f) → [{ id, word, sub, tone }]: what holds now   new Notes().step(l, dt) → [{ …, place: 0 in front and 1 behind it, on, flash, slide }]
export const NOTES = { ring: 'lock' /* where all of it stands, the notes, the alerts, his hull, shield, rounds and missiles: 'lock' round the ring on his target, where his eye is, or 'own' round his ship */, most: 2, slides: .2 /* s */, comes: .08, flash: .45, fades: .7, moves: 11.9 /* so fast one goes to its place, in a second */ };
// lean: the ring says only what he can't know without it. A gun stands there only when it counts rounds and is the strongest that fires, or runs low, a small missile mark stands for the word, and SHIELD DOWN goes after its time, because the red 0 stays. false: every gun and missile by its name, and the word as long as it is true
export const GAUGE = { lean: true };
export const PARTS = [['engines', 'ENGINES'], ['guns', 'GUNS'], ['sensors', 'SENSORS'], ['radiators', 'RADIATORS']];
export const RAIL = { space: 'Space', face: 'face target', hot: 'guns are hot' };
export function states(f) {
  const M = f.me, l = []; if (f.over || f.practice) return l; if (f.few?.held > f.t) l.push({ id: 'held', word: 'SYSTEMS OFF', tone: 'harm' }); if (f.hotLock) l.push({ id: 'hot', word: 'OVERHEATED', tone: 'heat' }); if (f.wings?.spent) l.push({ id: 'spent', word: 'ENGINES HOT', tone: 'heat' });
  for (const [id, word] of f.how.scars ? PARTS : PARTS.slice(0, 2)) if (M.hurt.includes(id)) { const dead = M.dead.includes(id); l.push({ id: dead ? `${id}0` : id, word: `${word} ${dead ? 'DESTROYED' : 'DAMAGED'}`, tone: 'harm', brief: !!f.how.scars /* it stays true for the rest of the battle, so a mark at the ring stays and the word goes */ }); } if (M.top > 0 && !(M.sh > 0)) l.push({ id: 'shield', word: 'SHIELD DOWN', tone: 'harm', brief: GAUGE.lean }); if (f.rail && !f.law?.lines /* there the sign under his ship says it */ && !(f.few?.held > f.t) /* no turn helps then */) l.push({ id: 'rail', word: 'RAILGUN READY', sub: RAIL[f.rail], tone: 'fact' }); return l;
}
export class Notes {
  constructor() { this.l = []; this.told = new Set(); /* the brief ones that are over, and still true */ }
  step(all, dt) {
    const N = NOTES; for (const id of this.told) if (!all.some((q) => q.id === id)) this.told.delete(id); for (const n of this.l) if (n.brief && n.age >= STAY && n.live) this.told.add(n.id); const now = all.filter((q) => !this.told.has(q.id)); for (const q of now) { const had = this.l.find((n) => n.id === q.id); if (had && had.live) Object.assign(had, q); else { this.l = this.l.filter((n) => n !== had); this.l.unshift({ ...q, live: true, age: 0, place: 0, gone: 0 }); } }
    for (const n of this.l) { n.age += dt; n.live = now.some((q) => q.id === n.id); if (!n.live) n.sub = ''; /* no key that does nothing any more */ n.gone = n.live || n.age < STAY ? 0 : n.gone + dt; } this.l = this.l.filter((n) => n.gone < N.fades);
    const shown = this.l.slice(0, N.most); this.l.forEach((n, i) => { const seen = i < N.most; if (seen && !n.seen) n.place = i; n.seen = seen; n.place += (i - n.place) * (1 - Math.exp(-dt * N.moves)); n.in = seen ? Math.min(1, (n.in || 0) + dt / N.comes) : 0; });
    for (const n of shown) { n.on = n.in * (1 - n.gone / N.fades) * (1 - .55 * Math.min(1, n.place)); n.flash = Math.max(0, 1 - n.age / N.flash); n.slide = Math.max(0, 1 - n.age / N.slides); } return shown;
  }
}
export class Stay {
  constructor() { this.now = null; }
  step(q, dt) {
    if (q?.clear) { if (this.now?.id === 'great') this.now = null; q = null; }
    let n = this.now; const go = (a, to) => (to > a ? Math.min(to, a + dt / .1) : Math.max(to, a - dt * (a > DIM ? 1 / .15 : DIM / FADE))) /* first dim, and that fast, then slowly out */;
    if (n?.quick && q?.id !== n.id) n.age = n.keyAge = STAY; /* its moment is over */ if (q && (!n || q.id !== n.id && (q.rank < n.rank || n.age >= STAY || q.quick && n.live === false))) n = this.now = { ...q, age: 0, on: n?.on > .5 ? .5 : 0, keyOn: 0, keyAge: 0 }; if (!n) return null; const live = q?.id === n.id; n.age += dt; if (live && !q.own !== !n.own) n.key = '', n.keyOn = 0; /* the key of the other word is wrong beside this one */ if (live) Object.assign(n, { word: q.word, why: q.why, calm: q.calm, dim: q.dim, own: q.own });
    const key = live && q.key; if (key) { if (key !== n.key || !n.keyLive && n.keyOn <= 0) n.keyAge = 0; n.key = key; } n.keyLive = !!key; n.keyAge += dt; n.live = live;
    n.on = go(n.on, live ? (n.dim ? DIM : 1) : n.age < STAY ? DIM : 0); n.keyOn = go(n.keyOn, key ? 1 : n.key && n.keyAge < STAY ? DIM : 0); if (!live && n.on <= 0) this.now = null; return this.now;
  }
}
