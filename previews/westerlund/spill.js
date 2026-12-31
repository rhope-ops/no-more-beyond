// Who goes out of a ship when a part with people is torn open (the Administrator, 2026-12-23). Pure: it reads the damage simulation (sim.js) and makes a list of people. No three.js.
//   const S = new Spill(sim, { fleet, len, seed });  after each sim step, before sim.changed is cleared:  const rows = S.scan(sim.changed)
// One row: { id, kind, fleet, unit, alive, suit, air (s), t (sim second), p [3], v [3], spin [3], rate (rad/s), phase, hole }
// p, v: in the space of the simulation (the ship). hole: the end of the line that a person holds, or null. It moves with v
// Every number here is a sample for the preview, not game balance.
import { FIT, cls } from './parts.js'; import { STAFF } from './doctrine.js';
export const SMALL = 60;                       // m: a ship below this is a fighter with one pilot
export const GAS = [3, 14];                    // m/s: the air takes a person out of a hole (sample)
const STREAM = 2.5;                            // s: so long it takes until the last one of a hole is out (sample)
const HELD = .2;                               // share of the living who are held by a line (sample)
const SUITED = { person: .35, xeno: .35, cyborg: .4, meta: .35, body: .6, machine: .8, tissue: .9 }; // share still alive: in a suit, or made to bear the vacuum
const MANNED = new Set(['bridge', 'reactor', 'gun', 'missiles']);
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len3 = (a) => Math.hypot(a[0], a[1], a[2]), unit3 = (a) => { const l = len3(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = (q, v) => { const t = cross(q, v).map((x) => x * 2); return add(add(v, t, q[3]), cross(q, t)); };
export const aboard = (len) => (len < SMALL ? 1 : FIT[cls(len)].crew);
// what kind the next person is. u: the unit, for the fleets that place a kind at a station
export function kindAt(fleet, u, r) {
  const W = STAFF[fleet]; if (fleet === 'asi' || fleet === 'xft' || !W) return null;
  if (W.at) for (const m of u.mods) if (W.at[m.kind]) return W.at[m.kind];
  let x = r(); for (const [k, share] of Object.entries(W.crew)) { x -= share; if (x <= 0) return fleet === 'uic' && k === 'tissue' ? 'meta' : k; }
  const k = Object.keys(W.crew)[0]; return fleet === 'uic' && k === 'tissue' ? 'meta' : k;
}
export class Spill {
  constructor(sim, { fleet = sim.spec.fleet, len = sim.spec.len, seed = 1, crew = null } = {}) {
    Object.assign(this, { sim, fleet, groups: new Map(), r: dice(seed * 104729 + 3), n: 0, owe: 0, seen: new Set(), out: new Set(), pods: sim.podsLeft || 1 });
    this.units = sim.units.filter((u) => u.crew); const cells = this.units.reduce((s, u) => s + u.n, 0);
    this.aboard = STAFF[fleet] && fleet !== 'asi' ? crew ?? aboard(len) : 0; this.share = cells ? this.aboard / cells : 0; this.done = new Map(sim.units.map((u) => [u.id, new Uint8Array(u.n)]));
  }
  // the share of the crew that is still on board: what left in pods is gone, and an empty ship gives nobody
  left() { const S = this.sim; return S.crew === 'gone' ? 0 : Math.max(0, Math.min(1, (S.podsLeft ?? this.pods) / this.pods)); }
  // changed: the chunks that changed since the last call (sim.changed). Gives the people who go out now
  scan(changed) {
    const rows = []; if (!this.aboard) return rows; const S = this.sim;
    for (const c of changed) { const u = c.u; if (!u.crew) continue; const done = this.done.get(u.id);
      for (const i of c.cells) { if (done[i]) continue; if (c.bit) this.vent(u, c, i, rows); else for (const n of u.near[i]) if (u.own[n] !== c.id) { this.vent(u, c, i, rows); if (u.own[n] < 0 && !done[n]) this.vent(u, c, n, rows, true); break; } } }
    // a junction that broke: the cells at it are open to space, although their own unit is whole
    for (const j of S.joints) { if (j.ok || this.seen.has(j) || j.u.kind === 'loose') continue; /* cargo that is let go opens nobody's room */ this.seen.add(j); for (const [u, l] of [[j.u, j.a], [j.P, j.b]]) if (u.crew) for (const i of l) { const o = u.own[i]; if (o >= 0 && !this.done.get(u.id)[i]) this.vent(u, S.chunks[o], i, rows); } }
    // a module that is manned and knocked out cracks: some of the people at it go out, also in a unit that is no crew unit
    for (const u of S.units) for (const m of u.mods) { if (!m.out || this.out.has(m) || !MANNED.has(m.kind)) continue; this.out.add(m); const o = u.own[m.cell]; if (o < 0) continue; this.owe += Math.min(this.aboard, Math.max(1, this.aboard * .06)) * this.left(); this.drain(u, S.chunks[o], m.cell, rows); }
    return rows;
  }
  // one cell gives its people, one time. gone: the cell itself is destroyed, so they start beside it
  vent(u, c, i, rows, gone = false) { this.done.get(u.id)[i] = 1; this.owe += this.share * this.left(); this.drain(u, c, i, rows, gone); }
  drain(u, c, i, rows, gone = false) {
    for (; this.owe >= 1 && this.n < this.aboard; this.owe--) { const kind = kindAt(this.fleet, u, this.r); if (!kind) { this.owe = 0; return; } rows.push(this.person(kind, u, c, i, gone)); this.n++; }
  }
  person(kind, u, c, i, gone) {
    const S = this.sim, r = this.r, b = c.body, e = u.cells[i], rnd = () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
    // out of the open side
    let o = [0, 0, 0]; for (const n of u.near[i]) if (u.own[n] !== c.id) o = add(o, sub(u.cells[n], e)); const open = len3(o) > .01; if (!open) o = sub(e, u.mid0 ??= u.cells.reduce((s, x) => add(s, x, 1 / u.n), [0, 0, 0])); // no open side: away from the middle, from outside the skin
    o = len3(o) > .01 ? unit3(turn(b.q, unit3(o))) : unit3(rnd());
    const at = add(S.place(c, e), o, u.s * (gone ? 1.2 : open ? .6 : 1.5)), rel = sub(at, b.p); let v = add(b.v, cross(b.o, rel)); // the speed of the wreck and of its spin
    if (c.live && u.w) v = add(v, cross(turn(b.q, u.axis.map((x) => x * u.w)), sub(at, add(turn(b.q, sub(u.at, b.com)), b.p)))); // a turning habitat throws along its tangent
    const wreck = v, suit = r() < SUITED[kind], alive = suit; // without a suit nobody lives out there
    const held = alive && kind !== 'tissue' && r() < HELD, hole = held ? add(at, o, -u.s * .3) : null; // some hold on to a line at the hole and go with the wreck
    const from = held ? add(at, o, 3 + r() * 6) : at; v = held ? wreck : add(wreck, unit3(add(o, rnd(), .5)), GAS[0] + r() * r() * (GAS[1] - GAS[0]));
    let late = held ? 0 : r() * STREAM, from2 = from, g; // they come out one after another, not all in one moment
    // the Reach stays together: those of one hole go out at one time and one way, so their threads hold
    if (kind === 'tissue') { const key = `${u.id}:${Math.floor(S.t)}`; let k = 0; g = key; while (this.groups.has(g) && len3(sub(from, this.groups.get(g).at)) > 20) g = `${key}:${++k}`; /* another hole of the same part */ const G = this.groups.get(g) ?? this.groups.set(g, { late, v, at: from }).get(g); late = G.late; v = add(G.v, rnd(), .25); from2 = add(G.at, rnd(), 4); }
    return { g, hole, w: wreck, id: `${this.fleet}-${this.n}`, kind, fleet: this.fleet, unit: u.id, suit, alive, air: alive ? Math.round(600 + r() * 3000) : 0, t: S.t + late, p: add(from2, wreck, late), v, spin: unit3(rnd()), rate: (.2 + r() * 1.4) * (kind === 'tissue' || held ? .2 : 1), phase: r() * 6.2832 };
  }
}
// where a person is at sim second t, and what is left of the air. rows: of Spill.scan. The list for the rescue
export const castaways = (rows, t) => rows.filter((q) => !(q.hook && t >= q.pull)) /* who is collected does not drift */.map((q) => { const a = Math.max(0, t - q.t), air = q.alive ? Math.max(0, q.air - a) : 0; return { who: q.id, kind: q.kind, fleet: q.fleet, where: add(q.p, q.v, a), alive: q.alive && air > 0, air }; });
