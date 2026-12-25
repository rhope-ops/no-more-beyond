// One hex from near: what floats in it, how the ship flies among it, what the others do meanwhile, and what the player can do with each thing. Pure: no drawing. Plan: docs/tasks/westerlund-union.md, step 2. Sensing: hex-sense.js
//   const s = new Scene({ kind: 'mission' | 'ambush', seed, sensor, skill })
//   s.fly(to, { near }) / s.wait(min) -> frames [{ t, p, others }]: time passes only here and in scan(). It stops early when something new shows or somebody comes too near
//   s.scan(), s.dark(on), s.sees() -> what the player may read now, s.choices(id) -> [{ id, text, why }], s.act(id, choice) -> { ok, text }
// km, minutes. Time stands still while the player only looks
import { SENSE, STEPS, away, know, read, between } from './hex-sense.js';
export const HEX = { wide: 20000, touch: 50, fight: 1000, cruise: 6, push: .01, step: 1 }; // sample. km, km at which choices open, km at which a fight starts, km/s, km/s2 (1 g), min
const rnd = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a, b) => { const d = away(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d]; };
// law: from rest to rest over d km with 1 g, never faster than the cruise. min
export const trip = (d) => { const v = Math.min(HEX.cruise, Math.sqrt(d * HEX.push)); return (v / HEX.push * 2 + Math.max(0, d - v * v / HEX.push) / v) / 60 || 0; };
// law: km flown after m min of such a flight
const flown = (d, m) => { const v = Math.min(HEX.cruise, Math.sqrt(d * HEX.push)), a = v / HEX.push, T = trip(d) * 60, t = Math.min(T, m * 60); return t < a ? HEX.push * t * t / 2 : t > T - a ? d - HEX.push * (T - t) ** 2 / 2 : v * v / HEX.push / 2 + v * (t - a); };
const SIDE = { exu: 'Extrasolar Union', spc: 'Spacers Guild' };

export class Scene {
  constructor({ kind = 'mission', seed = 7, sensor = 0, skill = .4 } = {}) {
    const r = rnd(seed * 977 + 13), W = [6200 + r() * 1500, (r() - .5) * 500, -1800 + r() * 1200], rocks = Array.from({ length: 14 }, (_, i) => { const a = r() * 6.283, d = i < 5 ? 110 + r() * 240 : 700 + r() * 5200, k = i < 5 ? 5 + r() * 9 : 3 + r() * 22; const at = [Math.cos(a) * d, (r() - .5) * d * .3, Math.sin(a) * d], p = [1, -1, .5, .2].map((f) => add(W, at, f)).find((q) => Math.hypot(q[0], q[2]) < HEX.wide * .43) /* inside the hex, also at its flat sides */ || add(W, at, .1); return { id: `r${i}`, kind: 'rock', p, r: k, len: k * 2000, drive: false, stuff: r() < .5 ? 'rock' : r() < .5 ? 'metal' : 'ice', seed: Math.floor(r() * 99) }; });
    for (const q of rocks) { q.rough = 'a rock'; q.name = q.stuff === 'metal' ? 'Rock with metal' : q.stuff === 'ice' ? 'Ice' : 'Bare rock'; q.facts = [`${(q.r * 2).toFixed(0)} km across`, q.stuff === 'metal' ? 'Rare metal in thin veins' : q.stuff === 'ice' ? 'Water ice and dust' : 'Nothing that sells']; }
    const wreck = { id: 'wreck', kind: 'wreck', p: W, len: 196, drive: false, stuff: 'metal', rough: 'a ship, broken in two', own: 'exu', model: ['exu', 'P', 'role3'], name: 'Union ship Long Patience', facts: ['One clean cut through the middle', 'No heat in the reactor', 'A small warm place behind a sealed door'] };
    const raider = { id: 'raider', kind: 'ship', p: add(W, [14, 2, 9]), len: 154, drive: false, stuff: 'metal', rough: 'a small ship', own: 'spc', foe: true, sensor: 0, skill: .2, model: ['spc', 'R', 'role1'], name: 'Not Today', facts: ['Raider, 4,000 t', 'One railgun, two beams, a few missiles', 'It cuts plate from the wreck'], mind: 'works' };
    const buoy = { id: 'buoy', kind: 'buoy', p: add([0, 0, 0], [1500 + r() * 500, 60, 1500 + r() * 500]), len: 12, drive: false, call: true, stuff: 'metal', rough: 'a buoy', own: 'exu', name: 'Mark of Relay Nine', facts: ['Union beacon, awake'] };
    Object.assign(this, { kind, seed, t: 0, r, rocks, things: [buoy, wreck, raider, ...rocks], me: { id: 'me', p: [-7600, 0, 1400], len: 160, drive: true, sensor, skill }, best: new Map(), log: [], over: null, loud: 0 });
    if (kind === 'ambush') { const q = rocks[5], from = unit(q.p, this.me.p); this.things.push({ id: 'hunter', kind: 'ship', p: add(q.p, [-from[2], 0, from[0]], q.r + 4), len: 184, drive: false, lurks: true, stuff: 'metal', rough: 'a small ship', own: 'spc', foe: true, sensor: 1, skill: .5, model: ['spc', 'R', 'role2'], name: 'Loud Uncle', facts: ['Raider, 4,000 t', 'It waits with cold engines'], mind: 'waits' }); }
    this.note();
  }
  get(id) { return id === 'me' ? this.me : this.things.find((q) => q.id === id); }
  // a buoy calls by radio, so everybody hears it at its full step 3
  knows(q, scan = false) { const n = know(this.me, q, { scan, rocks: this.rocks }); return q.call ? Math.max(n, 3) : n; }
  // the best step that the player ever had stays as a memory, with the place of that moment
  note(scan = false) { const news = []; for (const q of this.things) { const n = this.knows(q, scan), o = this.best.get(q.id); if (n && (!o || n >= o.step || n >= 2)) { const step = Math.max(n, o?.step || 0); if (!o || n > o.step) news.push({ id: q.id, step: n, was: o?.step || 0, foe: n >= 3 && !!q.foe }); this.best.set(q.id, { step, now: n, t: this.t, mark: o?.mark, p: n >= 2 ? [...q.p] : o?.p || null, way: unit(this.me.p, q.p) }); } else if (o) o.now = n; } for (const n of news) if (!this.get(n.id).r) this.say(this.word(n)); /* rocks stand in the list, not in the log */ return news; }
  word({ id, step }) { const q = this.get(id), w = { 1: 'A point shows at the edge of the sensors', 2: `Something of ${q.len >= 2000 ? `${(q.len / 1000).toFixed(0)} km` : `${Math.round(q.len / 10) * 10} m`}, made of ${q.stuff}`, 3: `It is ${q.rough}${q.own ? `, ${SIDE[q.own]}` : ''}`, 4: `${q.name}: ${(q.facts[0] || '').toLowerCase()}`, 5: `${q.name} lies in wait` }; return `${STEPS[step]}. ${w[step]}.`; }
  say(text, foe) { this.log.push({ t: this.t, text, foe: !!foe }); return text; }
  // what the page may show: only readings. now: false is a memory
  sees() { return this.things.map((q) => { const o = this.best.get(q.id); if (!o) return null; const a = read(q, o.step); if (o.step >= 2 || o.mark) a.p = o.now >= 2 ? [...q.p] : o.p; return { ...a, mark: !!o.mark, now: o.now >= Math.min(2, o.step), way: o.now ? unit(this.me.p, q.p) : o.way, age: this.t - o.t, foe: o.step >= 3 && !!q.foe, d: a.p ? away(this.me.p, a.p) : null, model: o.step >= 3 ? q.model : undefined, r: o.step >= 2 ? q.r : undefined, seed: q.seed, ...(a.drive != null && o.now < 4 && { drive: undefined }) /* a memory does not know it */ }; }).filter(Boolean); }
  // how much the others have of the player. seen: only those that the player has on a sensor, for the page
  known(seen = false) { let n = 0; for (const q of this.things) if (q.foe && !(seen && !(this.best.get(q.id)?.now >= 1))) n = Math.max(n, know(q, this.me, { rocks: this.rocks }), this.loud > this.t ? 3 : 0); return n; }

  // ---- time
  dark(on) { this.me.drive = !on; return this.say(on ? 'The drive is off. You are ten times harder to see.' : 'The drive runs again.'); }
  scan() { if (this.over) return []; this.loud = this.t + 31; const n = this.note(true); this.pass(1, null); if (this.over) return n; n.push(...this.note(true)); this.say(n.length ? 'The scan is out. Every ship in this hex knows where you are.' : 'The scan shows nothing new, and every ship in this hex knows where you are.'); for (const q of this.things) if (q.foe) this.think(q); return n; }
  // a raider at work looks up when it knows what the player is. Then it comes, because a wreck is worth a fight. One that waits stays cold until the player is near
  think(q) { if (this.over) return; const n = this.loud > this.t ? 3 : know(q, this.me, { rocks: this.rocks }), d = away(q.p, this.me.p); if (q.mind === 'works' && n >= 3) { q.mind = 'comes'; q.drive = true; if (this.knows(q) >= 1) this.say(`${this.best.get(q.id)?.step >= 3 ? 'The raider' : 'Something'} lights its drive.`, true); } if (q.mind === 'waits' && n >= 1 && d < HEX.fight) this.meet(q, this.t - (this.best.get(q.id)?.t ?? -999) <= 30 ? null : 'they' /* no ambush by one that you had on a sensor in the last half hour */); }
  meet(q, first = null) { if (this.over) return; const mine = know(q, this.me, { rocks: this.rocks }) === 0 && !(this.loud > this.t); this.over = { how: 'fight', with: q.id, name: this.best.get(q.id)?.step >= 4 ? q.name : 'a raider', hull: q.model.join('-'), ambush: first === 'they' ? 'me' : mine ? 'him' : 'none' }; this.say(first === 'they' ? 'Shots from behind a rock! They were hidden from you.' : mine ? 'The raider is in range, and it does not know that you are here.' : 'The raider is at 1,000 km. It is a fight.', true); }
  pass(min, move) {
    const out = []; for (let m = 0; m < min && !this.over; m += HEX.step) { const dt = Math.min(HEX.step, min - m); this.t += dt; if (move) move(m + dt); for (const q of this.things) if (q.foe && q.mind === 'comes') { const d = away(q.p, this.me.p); q.v = Math.min(HEX.cruise, (q.v || 0) + HEX.push * 60 * dt); q.p = add(q.p, unit(q.p, this.me.p), Math.min(q.v * 60 * dt, Math.max(0, d - HEX.fight * .99))); }
      for (const q of this.things) if (q.foe) { this.think(q); if (!this.over && q.mind !== 'waits' && away(q.p, this.me.p) <= HEX.fight) this.meet(q); } const news = this.note(); out.push({ t: this.t, p: [...this.me.p], others: this.things.filter((q) => q.v).map((q) => [q.id, [...q.p]]), news }); if (news.some((n) => n.was < 1 && !this.get(n.id).r || n.was < 3 && n.foe)) break; } return out;
  }
  fly(to, { near = 0 } = {}) { if (this.over) return []; const from = [...this.me.p], D = Math.max(0, away(from, to) - near), u = unit(from, to); if (D < .5) return []; if (!this.me.drive) this.dark(false); const cut = this.rocks.find((q) => away(to, q.p) > q.r + 1 && between(from, add(from, u, D), [q])); /* the pilot flies round a rock: it costs nothing worth to tell */ return this.pass(trip(D), (m) => { this.me.p = add(from, u, flown(D, m)); if (cut && away(this.me.p, cut.p) < cut.r + 2) this.me.p[1] += cut.r + 2; }); }
  wait(min = 30) { return this.over ? [] : this.pass(min, null); }

  // the crew works elsewhere for min minutes, and the others move all the same. It ends early when somebody comes too near
  spend(min) { const end = this.t + min; while (this.t < end && !this.over) this.pass(end - this.t, null); }

  // after the fight: won true, false, or null when both live. gone: the player got away
  settle({ won = null, gone = false, min = 20 } = {}) {
    const q = this.over && this.get(this.over.with); if (!q) return; this.over = null; this.t += min; this.loud = 0; if (won) { Object.assign(q, { kind: 'wreck', foe: false, mind: null, v: 0, drive: false, hulk: true, rough: 'a ship, broken', facts: ['Beaten by you', 'Its people wait in a boat'] }); this.best.set(q.id, { step: 4, now: 4, t: this.t, p: [...q.p], way: unit(this.me.p, q.p) }); this.say(`${q.name} is a wreck now.`); }
    else if (won === false) { this.things = this.things.filter((x) => x !== q); this.best.delete(q.id); this.say('The raider takes your cargo and goes. The wreck is still here.', true); } else { Object.assign(q, { mind: 'gone', v: 0, drive: true }); this.things = this.things.filter((x) => x !== q); this.best.delete(q.id); if (gone) this.me.p = add(this.me.p, unit(q.p, this.me.p), 2000); this.say(gone ? 'You got away. The raider had enough and leaves the hex.' : 'The raider breaks off and leaves the hex.'); } this.note();
  }

  // ---- what the player can do with a thing. why: the reason when it is not possible now
  choices(id) {
    const q = this.get(id), o = this.best.get(id); if (!q || !o || this.over) return []; const d = away(this.me.p, o.now >= 2 || q.kind === 'rock' ? q.p : o.p || q.p), l = [], far = d > HEX.touch + (q.r || 0) ? `Fly nearer: ${HEX.touch} km` : null, say = (i, text, why = null) => l.push({ id: i, text, why });
    if (o.step >= 2 || o.mark) say('go', q.r ? 'Fly to it' : q.foe && o.step >= 3 ? 'Fly to it: it is a raider' : 'Fly to it', d <= (q.r || 0) + 12 ? 'You are there' : null); if (q.foe && o.now && d <= HEX.fight * 1.2) say('attack', 'Attack it', null); if (o.step < 3) return l; if (q.kind === 'ship') say('hail', 'Call it', q.hailed ? 'It gave its answer' : null); if (q.kind === 'buoy') say('log', 'Read its log', far || (q.done ? 'You have it' : null));
    if (q.kind === 'rock') { say('hide', 'Hide behind it with a cold drive', far); say('sample', 'Take a sample', far || (q.done ? 'You have it' : null)); } if (q.kind === 'wreck' && !q.hulk) { const busy = this.things.find((f) => f.foe && f.mind !== 'waits' && away(f.p, q.p) < 300); say('look', 'Look at the cut', far || (q.looked ? 'You did' : null)); say('call', 'Knock on the sealed door', far || (busy ? 'Not while the raider is here' : q.done ? 'They answered' : null)); say('board', q.worked ? 'Go over again' : 'Put your people over and work', far || (busy ? 'Not while the raider is here' : q.cold ? 'Something without heat lies beside it' : null)); } return l;
  }
  act(id, what) {
    const c = this.choices(id).find((q) => q.id === what), q = this.get(id); if (!c) return { ok: false, text: 'That is not possible.' }; if (c.why) return { ok: false, text: c.why }; const say = (text, foe) => ({ ok: true, text: this.say(text, foe) }), after = (m) => { this.pass(m, null); };
    switch (what) {
      case 'go': return { ok: true, frames: this.fly(this.best.get(id).now >= 2 || q.kind === 'rock' ? q.p : this.best.get(id).p || q.p, { near: (q.r || 0) + 10 }) };
      case 'log': { q.done = true; after(2); const w = this.get('wreck'); if (w) this.best.set('wreck', { step: 1, now: 0, way: unit(this.me.p, w.p), t: this.t, ...this.best.get('wreck'), p: [...w.p], mark: true }); return say('The log of the buoy: "Long Patience to Relay Nine. We go in to look at a light that has no heat." It is 19 hours old. The buoy gives you the place.'); }
      case 'hail': q.hailed = true; this.loud = this.t + 30; after(1); return say(q.mind === 'comes' || q.mind === 'works' ? '"Finders keepers, Union. Turn round." It knows where you are now.' : 'Nobody answers.', true);
      case 'attack': this.meet(q); return { ok: true, text: '' };
      case 'sample': after(20); if (this.over) return say('Your people drop the drill and come back.'); q.done = true; return say(q.stuff === 'metal' ? 'Rare metal, in veins as thin as a hand. A miner would stay here.' : q.stuff === 'ice' ? 'Water ice, clean enough to drink.' : 'Bare rock. Nobody buys it.');
      case 'hide': { const f = this.things.find((x) => x.foe && this.best.get(x.id)?.step >= 1), from = f ? f.p : [0, 0, 0]; this.me.p = add(q.p, unit(from, q.p), q.r + 3); after(3); this.me.drive = false; return say(`You lie behind the rock with a cold drive. ${this.known(true) ? 'They still have you on their sensors.' : 'Nobody that you see has you on a sensor.'}`); }
      case 'look': q.looked = true; after(5); return say('One cut, through plate and frames, and as smooth as glass. No raider has a tool that does this.');
      case 'board': q.worked = true; this.say('Your people go over.'); return { ok: true, open: 'wreck' };
      case 'call': q.done = true; after(2); return say('Somebody knocks back. Nine times.');
    } return { ok: false, text: 'That is not possible.' };
  }
}
