// A small stand-in for the core of the one world (docs/tasks/westerlund-world.md), to test join-pirates.js until the real one is there. It keeps a second copy of the shared world that only the tools change: when the two differ, a system wrote where it may not.
import { dice, hash, might } from './intel.js'; import { HULLS } from './intel-data.js';
const F = ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi'], HULL = (f, c) => Object.values(HULLS).filter((h) => h.fleet === f && h.cls === c).map((h) => h.id), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
export class Core {
  // hard: 0 (rich and calm) to 1 (no money, no food, losses each week)
  constructor(sys, { seed = 1, hard = .5, save = null } = {}) {
    this.sys = sys; this.hard = hard; this.said = []; this.ms = []; this.stops = []; this.fights = []; this.made = 0; this.used = 0; if (save) { Object.assign(this, JSON.parse(save)); this.x = this.tools(); return; }
    const r = dice(seed * 31 + 1), w = this.w = { day: 0, seed, me: { ship: 's0', at: 'p1', faction: 'nmb' }, places: {}, ships: {}, people: {}, money: { me: 60000, pir: 0 }, standing: {}, sys: {} }; this.ids = 0; this.n = 0;
    for (let i = 0; i < 14; i++) w.places[`p${i}`] = { name: `Place ${i}`, kind: 'station', pos: [r() * 100, 0, r() * 100], own: F[i] ?? null, store: { food: 4e5 * (1 - hard * .9), ore: 9e5 }, tags: i % 3 ? [] : ['hide:place'] };
    for (const f of F) w.money[f] = Math.round(9 * 9000 * (1.4 - hard)); w.ships.s0 = this.hull('nmb-P-role1', 'me', 'p1'); for (const f of F) for (let k = 0; k < 9; k++) { const c = f === 'cng' || f === 'mma' ? 1 : k % 3 ? 0 : 1, l = HULL(f, c); w.ships[`s${++this.ids}`] = this.hull(l[k % l.length], f, `p${Math.floor(r() * 14)}`); } this.w0 = JSON.parse(JSON.stringify(w)); this.x = this.tools(); w.sys[sys.id] = this.call(() => sys.start(w, this.x));
  }
  hull = (hull, own, at) => ({ hull, own, at, crew: 40, mods: [], hold: {}, wear: 0, state: 'ok', tags: [] });
  call(f) { this.n = this.n || 0; return f(); }
  each(f) { f(this.w); f(this.w0); }
  tools() {
    const C = this, w = this.w, box = (q, id) => (q.places[id] ? q.places[id].store : q.ships[id]?.hold), ok = (n) => Number.isFinite(n) && n > 0;
    return { r: () => dice(hash(`${w.seed}/${w.day}/${C.n++}`))(), ask: () => null, rel: () => 'none',
      say: (kind, d = {}) => { C.said.push([kind, JSON.parse(JSON.stringify(d))]); }, stop: (why) => { C.stops.push(why); }, fight: (f) => { C.fights.push(f); return true; },
      move: (a, b, g, kg) => { if (!ok(kg) || !box(w, a) || !box(w, b) || (box(w, a)[g] || 0) < kg - 1e-9) return false; C.each((q) => { box(q, a)[g] = Math.max(0, box(q, a)[g] - kg); box(q, b)[g] = (box(q, b)[g] || 0) + kg; }); return true; },
      pay: (a, b, n) => { if (!ok(n) || (w.money[a] || 0) < n) return false; C.each((q) => { q.money[a] -= n; q.money[b] = (q.money[b] || 0) + n; }); return true; },
      give: (id, own) => { if (!w.ships[id] || w.ships[id].state === 'wreck') return false; C.each((q) => { q.ships[id].own = own; }); return true; },
      go: (id, to, days) => { if (!w.ships[id]?.at || !w.places[to]) return false; C.each((q) => Object.assign(q.ships[id], { at: null, to, due: q.day + days })); return true; },
      harm: (id, d) => { if (!w.ships[id] || !(d >= 0)) return false; C.each((q) => { q.ships[id].wear = Math.min(1, q.ships[id].wear + d); }); return true; }, mend: (id, d) => { C.each((q) => { q.ships[id].wear = Math.max(0, q.ships[id].wear - d); }); return true; },
      lose: (id, why) => { const s = w.ships[id]; if (!s || s.state === 'wreck') return false; const e = { ship: id, own: s.own, at: s.at, by: null, pods: 1, why }; C.each((q) => { q.ships[id].state = 'wreck'; }); C.x.say('ship.lost', e); return true; },
      scrap: (id) => { if (!w.ships[id]) return false; C.gone = (C.gone || 0) + 1; C.used += sum(Object.values(w.ships[id].hold), (n) => n); C.each((q) => { delete q.ships[id]; }); return true; },
      set: (id, o) => { if (!w.ships[id]) return false; C.each((q) => Object.assign(q.ships[id], o)); return true; },
      stand: (a, b, n) => { const k = [a, b].sort().join('|'); C.each((q) => { q.standing[k] = Math.max(-100, Math.min(100, (q.standing[k] || 0) + n)); }); return true; },
      clash: ([a, b], at) => { const p = [a, b].map((l) => sum(l, (id) => might(HULLS[w.ships[id].hull].fleet, w.ships[id]) || 1)), win = C.x.r() < p[0] / (p[0] + p[1]) ? 0 : 1; for (const id of [a, b][1 - win].filter((_, i) => i % 2 === 0)) C.x.lose(id, 'fight'); return { won: win, place: at }; } };
  }
  events() { for (let i = 0; this.said.length && i < 1000; i++) { const [k, d] = this.said.shift(); (this.heard ??= {})[k] = (this.heard[k] || 0) + 1; this.sys.on[k]?.(this.w, this.w.sys[this.sys.id], this.x, d); } }
  // the rest of the world, very simple: haulers load, fly and unload; wages and food; losses of a war
  rest() { const { w, x } = this, r = dice(hash(`${w.seed}/${w.day}/rest`)), P = Object.keys(w.places), S = Object.keys(w.ships); for (const id of S) { const s = w.ships[id]; if (!s.at && s.due <= w.day) this.each((q) => { q.ships[id].at = q.ships[id].to; }); if (!s.at || s.own === 'pir' || s.own === 'me' || s.state === 'wreck' || r() > .15) continue; const h = Object.entries(s.hold)[0]; if (h?.[1] > 0) x.move(id, s.at, h[0], h[1]); else if (r() < .6) x.move(s.at, id, r() < .3 * this.hard ? 'food' : 'ore', 3000 + r() * 20000); x.go(id, P[Math.floor(r() * P.length)], 3); }
    for (const p of P) if (w.places[p].own) { const kg = 900 * (1 - this.hard * .8); this.made += kg; this.each((q) => { q.places[p].store.food += kg; }); const eat = Math.min(w.places[p].store.food, 700); this.used += eat; this.each((q) => { q.places[p].store.food -= eat; }); } if (r() < this.hard * .15) { const l = S.filter((id) => F.includes(w.ships[id].own) && w.ships[id].state !== 'wreck'), id = l[Math.floor(r() * l.length)]; if (id && l.length > 40) x.lose(id, 'war'); } if (w.day % 12 === 0) { const f = F[Math.floor(r() * 9)], id = `s${++this.ids}`; if (S.filter((k) => w.ships[k].own === f && w.ships[k].state !== 'wreck').length < 12) { const l = HULL(f, f === 'cng' || f === 'mma' ? 1 : 0), s = this.hull(l[0], f, `p${F.indexOf(f)}`); this.each((q) => { q.ships[id] = JSON.parse(JSON.stringify(s)); }); this.built = (this.built || 0) + 1; } } }
  day() { this.each((q) => { q.day++; }); this.n = 0; this.rest(); this.events(); const t = performance.now(); this.sys.step(this.w, this.w.sys[this.sys.id], this.x); this.ms.push(performance.now() - t); this.events(); }
  act(k, o) { const r = this.sys.acts[k](this.w, this.w.sys[this.sys.id], this.x, o); this.events(); return r; }
  save() { return JSON.stringify({ w: this.w, w0: this.w0, ids: this.ids, n: this.n, made: this.made, used: this.used, built: this.built, gone: this.gone }); }
  clean() { const { sys: a, ...p } = this.w, { sys: b, ...q } = this.w0; void a; void b; return JSON.stringify(p) === JSON.stringify(q); }
  kg() { return sum([...Object.values(this.w.places).map((p) => p.store), ...Object.values(this.w.ships).map((s) => s.hold)], (h) => sum(Object.values(h), (n) => n)) - this.made + this.used; } cr() { return sum(Object.values(this.w.money), (n) => n); }
}
