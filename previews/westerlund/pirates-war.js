// The world of pirates.js on the real war of intel-run.js. The war file does not change: this reads it and moves ships by the same steps that the war uses itself. Tests: pirates-war.test.mjs
//   const w = new War({ seed }), W = new Sea(w);   each day: w.step(); step(P, W, L)
// Real: fleets, ships, damage, wars, scouts, fights, the way home. Derived until other sessions bring the true thing: mood (crew), loads and buyers (economy). Food: a stand-in. A hauler is not a ship here: what flies is the metal that a place sends home, and what is robbed is missing in the purse of its owner
import { dice, hash, dress, clash, spot, might, offers, fuel } from './intel.js';
import { HULLS, STYLE, HOPDAYS, COST } from './intel-data.js';
import { Battle } from './battle.js';
import { PARTS } from './parts.js';
import { STRENGTH } from './strength.js';
import { moodOf, FENCE } from './pirates-data.js';
export const METAL = 1500; // cr for one metal of the war
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x) => Math.min(1, Math.max(0, x)), builder = (s) => HULLS[s.hull].fleet;
// clash() counts all ships of a side as built by one faction. For a mixed group: the faction that comes nearest to the true sum
export const nearest = (ships) => { const all = sum(ships, (s) => might(builder(s), s)); return Object.keys(STRENGTH).filter((f) => f !== 'xft').reduce((a, b) => (Math.abs(sum(ships, (s) => might(b, s)) - all) < Math.abs(sum(ships, (s) => might(a, s)) - all) ? b : a)); };
const whole = (ship) => { const d = dress(ship.hull, ship.packs), S = new Battle([d, d], { seed: 1, sims: false }).sides[0]; return { parts: S.P.map((p) => (p.kind === 'none' ? [true, 0, p.stock] : [p.ok, p.hurt, p.stock, p.tiles && [...p.tiles]])), crew: S.crew.map(() => 0), pods: d.fit.pods, foe: null }; }; // the form of `wear` in intel.js
export class Sea {
  // food: share of the food that does not arrive, until the economy knows it
  constructor(war, { food = .4 } = {}) { this.w = war; this.food = food; this.wrecks = []; this.scrapped = []; this.gone = {}; this.calmed = {}; this.lost = {}; this.left = {}; this.read = 0; this.robbed = 0; this.paid = 0; this.sites = war.sites.map((s) => ({ i: s.i, name: s.name, own: s.own, hide: Math.min(1, s.rocks.bodies.length / 12 + s.dust * .6) })); this.near = war.near; }
  get day() { return this.w.day; }
  // what the war did today: which fleets lost a fight, which are away
  look() { if (this.seen === this.day) return; this.seen = this.day; const L = this.w.log; for (; this.read < L.length; this.read++) { const e = L[this.read]; if (e.kind === 'fight') e.fleets.forEach((id, k) => { if (e.lost[k]) this.beat(id); }); } for (const m of this.w.fleets) if (m.task === 'home') delete this.left[m.id]; else this.left[m.id] ??= this.day; }
  beat(id) { this.lost[id] = { v: Math.min(1, this.sad(id) + .6), d: this.day }; }
  sad = (id) => (this.lost[id] ? Math.max(0, this.lost[id].v - (this.day - this.lost[id].d) / 100) : 0);
  fleets() { this.look(); return this.w.fleets.filter((m) => m.f !== 'xft'); }
  way(i, f) { const P = this.w.F[f]; if (!P) return HOPDAYS * 3; const h = this.w.hops(i, P.home); return h ? HOPDAYS * (h - 1) + 1 : 0; }
  mood(m, s) { const P = this.w.F[m.f], q = { pay: clamp(1 - P.metal / (12 * sum(this.w.fleets.filter((x) => x.f === m.f), (x) => x.ships.length))), food: clamp(this.food + .25 * Math.sin(this.day / 60 + hash(`${this.w.seed}/${m.f}`))), lost: clamp(this.sad(m.id) + this.worn(s) * .4), away: clamp((this.day - (this.left[m.id] ?? this.day)) / 40) }; // no pay: the purse of the faction is empty. 12 metal for each ship is enough for all wages (a sample)
    return { low: this.calmed[s.id] > this.day ? 0 : moodOf(q), backer: !s.yard && hash(`${this.w.seed}/${s.id}/${Math.floor(this.day / 90)}`) % 100 < 35, forced: m.f === 'mma' && hash(`${s.id}/${this.w.seed}/taken`) % 100 < 20, why: m.f === 'mma' ? 'conversion' : ['pay', 'food', 'lost'].reduce((a, b) => (q[b] > q[a] ? b : a)) }; }
  take(fid, sid) { const m = this.w.fleets.find((q) => q.id === fid), s = m?.ships.find((q) => q.id === sid); if (!s || s.yard) return null; const was = m.ships.map((q) => ({ id: q.id, hull: q.hull, packs: [...q.packs], hurt: false })); m.ships = m.ships.filter((q) => q !== s); if (!m.ships.length) this.miss(m, was); s.heal = 0; return s; }
  // a fleet that is not there any more: its owner waits for it, then writes it off, as after a lost fight (quiet() in intel-run.js)
  miss(m, ships) { this.w.fleets = this.w.fleets.filter((q) => q !== m); const O = this.w.F[m.f].out; if (O.has(m.id)) O.get(m.id).end = this.day + 6; else O.set(m.id, { at: m.at, task: m.task, goal: m.goal ?? null, ships, end: this.day + 6, fights: [], metal: 0, held: [] }); }
  calm(fid, sid) { this.calmed[sid] = this.day + 120; }
  loads(i) { const l = [i, ...this.near[i]].filter((k) => this.sites[k].own).map((k) => ({ k, id: `${k}:${Math.floor((this.day + k) / 5)}` })).filter(({ k, id }) => { const h = hash(`${this.w.seed}/${id}`), way = [k, ...this.near[k]]; return h % 100 < 55 && way[(h >>> 8) % way.length] === i; }); return l.map(({ k, id }) => { const f = this.sites[k].own, r = dice(hash(`${this.w.seed}/${id}/g`)), full = this.w.sites[k].metal * .22 * 5 * METAL; return { id, f, worth: Math.max(0, Math.min(full - (this.gone[id] || 0), this.w.F[f].metal * METAL)), guard: .08 + r() * r() * 2.2 }; }).filter((x) => x.worth > 0); }
  flow = (i) => (this.sites[i].own ? .5 : 0) + this.near[i].filter((n) => this.sites[n].own).length * .08;
  rob(id, x) { const f = this.sites[+id.split(':')[0]].own, n = Math.max(0, Math.min(x, this.w.F[f].metal * METAL)); this.w.F[f].metal -= n / METAL; this.gone[id] = (this.gone[id] || 0) + n; this.robbed += n; return n; }
  pay(id, x) { return this.ransom(this.sites[+id.split(':')[0]].own, x); }
  ransom(f, x) { const P = this.w.F[f], n = P ? Math.max(0, Math.min(x, P.metal * METAL)) : 0; if (P) P.metal -= n / METAL; this.paid += n; return n; }
  sells(i, f) { const o = this.sites[i].own; return o && o === f ? 0 : FENCE[o ?? 'none'] || 0; }
  // the same eyes as in the war. A group that hides lies behind a rock, and the fleet sees it only from the right side
  sees(m, g, hidden) { const s = this.w.sites[g.at], r = dice(hash(`${this.w.seed}/${this.day}/see/${m.id}/${g.id}`)), l = s.rocks.bodies, a = r() * 6.283, d = 5000 + r() * 65000; let at = [Math.cos(a) * d, Math.sin(a) * d]; if (hidden && l.length) { const b = l[Math.floor(r() * l.length)].balls[0], h = Math.hypot(b.c[0], b.c[2]), k = (h + b.r + 800) / h; at = [b.c[0] * k, b.c[2] * k]; } const near = [r() * 40000 - 20000, r() * 40000 - 20000]; return !!spot(s, { ships: g.ships }, { sees: PARTS.sensor.sees, at: near }, at, r); }
  worn = (s) => (s.wear ? sum(s.wear.parts, (p) => (p[0] ? p[1] : 1)) / s.wear.parts.length : 0);
  harm(s, x) { s.wear ??= whole(s); const r = dice(hash(`${s.id}/${this.day}/harm`)); for (const p of s.wear.parts) if (p[0]) p[1] = Math.min(.95, p[1] + x * 2 * r()); }
  mend(s, x, floor) { if (!s.wear) return; const k = Math.max(floor, this.worn(s) - x) / (this.worn(s) || 1); for (const p of s.wear.parts) if (p[0]) p[1] *= k; } // a part that is gone stays gone: that is work for a yard
  // guns that were bought. The ship gets heavier and needs more hands (dress() in intel.js)
  arm(s) { if (s.packs.length) return null; const l = offers(builder(s), s.hull); if (!l.length) return null; const p = l[hash(`${s.id}/gun`) % l.length]; if (s.wear) { const w = whole({ hull: s.hull, packs: [p] }); if (w.parts.length !== s.wear.parts.length) return null; s.wear.crew = w.crew.map((_, i) => s.wear.crew[i] ?? 0); } s.packs = [p]; return p; }
  // a real fight. Lost ships of the fleet leave it, and an empty fleet is missed at home
  fight(g, m, seed) {
    const dock = m.ships.filter((s) => s.yard), F = m.ships.filter((s) => !s.yard), was = m.ships.map((q) => ({ id: q.id, hull: q.hull, packs: [...q.packs], hurt: false })); if (!F.length) return { won: false, lost: [], none: true }; const A = { f: nearest(g.ships), ships: g.ships }, B = { f: m.f, ships: F }, R = clash(A, B, seed), lost = g.ships.filter((s) => R.fate(s) !== 'free').map((s) => s.id), gone = F.filter((s) => R.fate(s) !== 'free');
    for (const s of gone) this.wreck(m.at, s, 'lost to pirates'); m.ships = [...F.filter((s) => !gone.includes(s)), ...dock]; if (gone.length) this.beat(m.id); if (!m.ships.length) this.miss(m, was); return { won: R.hold === 0, lost };
  }
  give(f, s) { const w = this.w, P = w.F[f]; if (!P || builder(s) !== f) return false; this.calmed[s.id] = this.day + 200; s.heal = 0; const m = w.fleets.find((q) => q.f === f && q.task === 'home' && q.ships.length < STYLE[f].fleet[1]); if (m) m.ships.push(s); else { const n = w.fleet(f, [s]); n.at = P.home; w.fleets.push(n); } return true; }
  scrap(i, s, f = null) { this.scrapped.push(s); const metal = COST.ship * might(builder(s), s) * .15 * (1 - this.worn(s)); if (f && this.w.F[f]) { this.w.F[f].metal += metal; return 0; } return metal * METAL; }
  wreck(i, s, why) { this.wrecks.push(s); s.why = why; s.site = i; }
  short(f) { const [a, b] = STYLE[f].fleet; return clamp(1 - sum(this.w.fleets.filter((m) => m.f === f), (m) => m.ships.length) / (a + b)); }
  send(f, i) { const w = this.w, m = w.idle(f)[0]; if (!m || m.at === i) return false; const h = w.hops(m.at, i); if (!h || h > 3 || fuel(m, h * 2) > w.F[f].nev) return false; w.F[f].rest = this.day + 7; w.send(m, i, 'patrol', { met: false, p: null }); w.say('leave', { f, fleet: m.id, site: i, task: 'patrol', n: m.ships.length }); return true; }
}
