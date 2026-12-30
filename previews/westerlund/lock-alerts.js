// The alerts of the fight: one word under his own ring, the key that answers it right below, and never two at once. The most urgent wins. Pure rules, no picture
//   alarm(f) → { id, rank, word, key, dim, calm } or null: what counts now   new Stay().step(q, dt) → what is on the screen: { …, on: how bright, keyOn: how bright its key is } or null
// A key stays long enough to be read, also when its reason is gone or he pressed it. Then it is dim, because it would be wrong to press it now, and goes slowly. Something more urgent takes the place at once
import { danger } from './lock-now.js';
export const STAY = 2.5 /* s that a key is there at least, by the clock of the hand */, DIM = .38, FADE = .6 /* s until it is gone */;
// word: what stands there. tips: the keys of lock-now.js that belong to it, so they stand nowhere else
export const ALERTS = [{ id: 'great', word: 'EVADE', tips: ['spine'] }, { id: 'missiles', word: 'MISSILES', tips: ['decoys'] }, { id: 'locked', word: 'EVADE', tips: ['burn'] }, { id: 'behind', word: 'BEHIND', tips: ['over', 'shake'] }, { id: 'range', word: 'RANGE', tips: ['chase'], calm: true }];
export const OURS = new Set(ALERTS.flatMap((a) => a.tips)), short = (key) => (key === 'Right click twice' ? '2× right click' : key.replace(/^Hold/, 'hold'));
export const beyond = (f) => !f.over && !f.painting && !f.choosing && !f.practice && !f.s[f.cur].gone && !!f.wings?.beyond(f.s[f.cur]);
export function alarm(f) {
  const D = danger(f), tip = f.tip, has = { great: D?.great, missiles: D && !D.great, range: beyond(f) }, rank = ALERTS.findIndex((a) => has[a.id] || a.tips.includes(tip?.id)), a = ALERTS[rank]; if (!a) return null;
  return { id: a.id, rank, word: a.word, calm: !!a.calm, key: a.tips.includes(tip?.id) ? short(tip.key) : '', dim: a.id === 'great' && f.mix?.comes?.what === 'great' && f.mix.siege?.hit == null && tip?.id !== 'spine' /* the gun still charges, and an evade is lost on it: not yet */ };
}
export class Stay {
  constructor() { this.now = null; }
  step(q, dt) {
    let n = this.now; const go = (a, to) => (to > a ? Math.min(to, a + dt / .1) : Math.max(to, a - dt * (a > DIM ? 1 / .15 : DIM / FADE))) /* first dim, and that fast, then slowly out */;
    if (q && (!n || q.id !== n.id && (q.rank < n.rank || n.age >= STAY))) n = this.now = { ...q, age: 0, on: n?.on > .5 ? .5 : 0, keyOn: 0, keyAge: 0 }; if (!n) return null; const live = q?.id === n.id; n.age += dt; if (live) Object.assign(n, { word: q.word, why: q.why, calm: q.calm, dim: q.dim });
    const key = live && q.key; if (key) { if (key !== n.key || !n.keyLive && n.keyOn <= 0) n.keyAge = 0; n.key = key; } n.keyLive = !!key; n.keyAge += dt; n.live = live;
    n.on = go(n.on, live ? (n.dim ? DIM : 1) : n.age < STAY ? DIM : 0); n.keyOn = go(n.keyOn, key ? 1 : n.key && n.keyAge < STAY ? DIM : 0); if (!live && n.on <= 0) this.now = null; return this.now;
  }
}
