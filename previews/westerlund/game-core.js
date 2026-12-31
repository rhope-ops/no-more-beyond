// The one world: plain data, one clock, one seed, one save. It knows no rule of any system. The contract: docs/tasks/westerlund-world.md
//   const g = new Game({ seed: 7, systems });   a new game. systems: the list of game-systems.js
//   g.days(30);                                 the clock. It ends early when a system calls x.stop(why). Gives { ran, why }
//   g.act('trade', 'buy', { good, kg });        an order of the player: { ok, why, … }. days: n in the answer makes the clock run
//   g.view();                                   what the player may know, one part for each system
//   g.save() gives a text, Game.load(text, { systems }) the same game again
// x: the only way to change what is shared. Each tool gives false and changes nothing when it is not possible
import { parse, point, hexAt, real, free, fieldOf, apart, centre, placesAt } from './game-hex.js';
export const VERSION = 2, LIMIT = 1000;                                     // LIMIT: events in one day. More is a loop, so an error
const hash = (a, b = 0) => { let t = (a >>> 0) + Math.imul(b + 1, 0x9E3779B9) >>> 0; t = Math.imul(t ^ (t >>> 16), 0x85EBCA6B); t = Math.imul(t ^ (t >>> 13), 0xC2B2AE35); return (t ^ (t >>> 16)) >>> 0; };
export const word = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const pair = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
// sample: the words for a standing, for the quests and for the wars
// size of a ship that a yard built: cls 0 to 2, t: tonnes without its load. A ship with a known hull needs neither
const size = ({ cls, t }) => (cls == null || [0, 1, 2].includes(cls)) && (t == null || Number.isFinite(t) && t > 0);
const homeOk = (h) => h == null || (typeof h === 'object' && !Array.isArray(h) && Object.getPrototypeOf(h) === Object.prototype && Object.keys(h).every((k) => ['weight', 'room', 'green', 'own'].includes(k) && h[k] !== undefined) && ['weight', 'green', 'own'].every((k) => h[k] == null || (Number.isFinite(h[k]) && h[k] >= 0 && h[k] <= 1)) && (h.room == null || (Number.isFinite(h.room) && h.room >= 0)));
const countOk = (n) => n == null || (Number.isInteger(n) && n >= 0), wasOk = (v) => v == null || (typeof v === 'string' && v.length > 0 && v.length <= 60);
export const SCARS = 80; // hexes that keep what a fight left there
export const RANK = [[-40, 'war'], [-10, 'cold'], [15, 'none'], [60, 'trade'], [Infinity, 'ally']];
export const rel = (w, a, b) => { if (!a || !b) return 'none'; if (a === b) return 'own'; const n = w.standing[a < b ? `${a}|${b}` : `${b}|${a}`] || 0; return n < -40 ? 'war' : n < -10 ? 'cold' : n < 15 ? 'none' : n < 60 ? 'trade' : 'ally'; };
const FREE = { ship: ['crew', 'hull', 'state', 'tags', 'gone', 'cls', 't', 'home', 'kills', 'robbed', 'was', 'mineSigns'], person: ['at', 'own', 'job'], me: ['ship', 'faction'] };
const good = (n) => Number.isFinite(n) && n >= 0, EPS = 1e-6;

// a: after whom. The order is the same for each game: first who waits for nobody, by name
export function order(list) { const left = [...list].sort((a, b) => (a.id < b.id ? -1 : 1)), ids = new Set(left.map((s) => s.id)), out = []; while (left.length) { const i = left.findIndex((s) => (s.after || []).every((a) => !ids.has(a) || out.some((q) => q.id === a))); if (i < 0) throw new Error(`These systems wait for each other: ${left.map((s) => s.id)}`); out.push(...left.splice(i, 1)); } return out; }
export function finite(o, path = 'w') { if (typeof o === 'number') { if (!Number.isFinite(o)) throw new Error(`${path} is ${o}`); } else if (o === undefined || typeof o === 'function' || typeof o === 'symbol' || typeof o === 'bigint') throw new Error(`${path} is ${typeof o}`); else if (o && typeof o === 'object') { const P = Object.getPrototypeOf(o); if (P !== Object.prototype && P !== Array.prototype) throw new Error(`${path} is not plain`); for (const k in o) finite(o[k], `${path}.${k}`); } }

export class Game {
  constructor({ seed = 1, systems = [], w = null, options = {}, guard = false } = {}) {
    this.systems = order([...new Map(systems.map((s) => [s.id, s])).values()]); /* two with one id: the later one counts */ this.by = new Map(this.systems.map((s) => [s.id, s])); this.hourly = this.systems.filter((s) => typeof s.hour === 'function'); this.listeners = new Map(); for (const s of this.systems) if (s.on) for (const k in s.on) { if (typeof s.on[k] !== 'function') continue; let l = this.listeners.get(k); if (!l) this.listeners.set(k, l = []); l.push(s); } this.queue = []; this.why = null; this.guard = guard; this.log = []; this.tools = new Map(); this.busy = false; this.cost = {}; this.keeper = systems.find((s) => s.keeps === 'standing')?.id ?? null;
    const fresh = !w; this.w = w || { v: VERSION, seed, day: 0, hour: 0, n: 0, me: { ship: null, at: null, faction: 'nmb' }, systems: {}, hexes: {}, places: {}, ships: {}, people: {}, money: {}, standing: {}, dice: {}, book: {}, fight: null, options, sys: {}, parts: {} };
    if (this.w.hour == null) this.w.hour = 0;
    for (const s of this.systems) { const x = this.x(s.id), have = this.w.parts[s.id]; if (have == null) { this.w.sys[s.id] = {}; const my = s.start?.(this.see(s.id), x); if (my) this.w.sys[s.id] = my; } else for (let v = have; v < s.v; v++) { if (!s.up?.[v]) throw new Error(`${s.id}: no way from version ${v} to ${v + 1}`); this.w.sys[s.id] = s.up[v](this.w.sys[s.id], this.see(s.id)); } this.w.parts[s.id] = s.v; }
    if (fresh) this.drain();
  }
  // in a test each system gets a world that it cannot write to, except its own part
  // the guard: a view of the world that throws when a system writes outside its own part. One view for each object and each reader, so that w.places is w.places, as without the guard
  see(id) { if (!this.guard) return this.w; const all = (this.locks ??= new Map()); let seen = all.get(id); if (!seen) all.set(id, seen = new WeakMap());
    const lock = (o, up, key) => { let v = seen.get(o); if (v) return v; const at = () => (up ? `${up()}.${key}` : key); v = new Proxy(o, { get: (t, k) => { const q = t[k]; return q !== null && typeof q === 'object' && typeof k === 'string' ? (k === id && t === this.w.sys ? q : lock(q, at, k)) : q; }, set: (t, k) => { throw new Error(`${id} writes ${at()}.${String(k)}`); }, deleteProperty: (t, k) => { throw new Error(`${id} deletes ${at()}.${String(k)}`); }, defineProperty: (t, k) => { throw new Error(`${id} writes ${at()}.${String(k)}`); } }); seen.set(o, v); return v; }; return lock(this.w, null, 'w'); }
  my(id) { return this.w.sys[id]; }
  id(kind) { return `${kind}${++this.w.n}`; }
  // where goods can be: a place, a ship or null (outside)
  hold(id) { const { w } = this; return w.places[id]?.store || w.ships[id]?.hold || null; }
  // where a ship can be: a place, or a hex of a system
  spot(at) { return !!this.w.places[at] || real(this.w, at); }
  book(g, k, kg) { const b = (this.w.book[g] ??= { made: 0, used: 0 }); b[k] += kg; }
  put(H, g, kg) { const n = (H[g] || 0) + kg; if (n < EPS) { this.book(g, 'used', n); delete H[g]; } else H[g] = n; }

  x(id) {
    if (this.tools.has(id)) return this.tools.get(id); const { w } = this, me = this, seed = hash(word(id), w.seed), flies = (s) => w.ships[s]?.own === 'me' && w.ships[s].state !== 'wreck',
      // nevenite that comes to the ships of the player or leaves them, and why. From one own ship to another is neither. Who lent it to the player listens (join-story.js)
      tank = (kind, ship, kg, why) => { if (kg > 0) say(kind, { ship, kg, why }); }, say = (kind, data = {}) => { if ('kind' in data || 'day' in data) throw new Error(`${id} says ${kind} with a field kind or day. The core needs these names`); me.queue.push({ kind, day: w.day, ...data }); if (me.queue.length > LIMIT) throw new Error(`More than ${LIMIT} events wait. The last one: ${kind} from ${id}`); return true; };
    const x = {
      // r(): the next roll of today. r(key): a roll that depends only on the day and the key, so a roll more or less somewhere else does not move it
      r: (key) => { if (key != null) return hash(hash(seed, w.day), word(String(key))) / 4294967296; const n = w.dice[id] = (w.dice[id] || 0) + 1; return hash(hash(seed, w.day), n) / 4294967296; },
      say, stop: (why) => { me.why ??= why; return true; }, rel: (a, b) => rel(w, a, b),
      ask: (to, what, q) => me.by.get(to)?.asks?.[what]?.(me.see(null), w.sys[to], q, me.x(to)) ?? null,
      // ---- goods and money. null in from or to of pay(): the world outside this star
      move: (from, to, g, kg) => { const A = me.hold(from), B = me.hold(to); if (!A || !B || !good(kg) || (A[g] || 0) < kg - EPS) return false; if (from === to || !kg) return true; kg = Math.min(kg, A[g]); me.put(A, g, -kg); me.put(B, g, kg); if (g === 'nevenite' && flies(from) !== flies(to)) tank(flies(to) ? 'fuel.in' : 'fuel.out', flies(to) ? to : from, kg, 'moved'); if (w.sys.pirates?.deals?.hot?.[from]?.[g]) say('goods.out', { ship: from, good: g, kg, to }); return true; },
      make: (at, g, kg, why) => { const H = me.hold(at); if (!H || !good(kg)) return false; if (kg) { me.put(H, g, kg); me.book(g, 'made', kg); if (g === 'nevenite' && flies(at)) tank('fuel.in', at, kg, why || ''); if (why === 'demiurge') w.book[g].demiurge = (w.book[g].demiurge || 0) + kg; } return true; },
      use: (at, g, kg, why) => { const H = me.hold(at); if (!H || !good(kg) || (H[g] || 0) < kg - EPS) return false; if (kg) { kg = Math.min(kg, H[g] || 0); me.put(H, g, -kg); me.book(g, 'used', kg); if (g === 'nevenite' && flies(at)) tank('fuel.out', at, kg, why || ''); if (w.sys.pirates?.deals?.hot?.[at]?.[g]) say('goods.out', { ship: at, good: g, kg, ...(why && { why }) }); } return true; },
      dig: (at, g, kg) => { const p = w.places[at]; if (!p?.rock || !good(kg)) return 0; const n = Math.min(kg, p.rock[g] || 0); p.rock[g] = (p.rock[g] || 0) - n; return n; }, // kg that leave the rocks. What becomes of them: make()
      pay: (from, to, cr, why = '') => { if (!good(cr) || (from != null && (w.money[from] || 0) < cr)) return false; cr = Math.round(cr); if (from != null) w.money[from] -= cr; else me.book('credits', 'made', cr); if (to != null) w.money[to] = (w.money[to] || 0) + cr; else me.book('credits', 'used', cr); if (from === 'me' || to === 'me') say('pay', { from, to, credits: cr, why }); return true; },
      // ---- ships
      ship: ({ hull, own, at, crew = 0, mods = [], hold = {}, wear = 0, state = 'fit', tags = [], name, cls, t, home, kills, robbed, was }) => { if (!size({ cls, t }) || !homeOk(home) || !countOk(kills) || !countOk(robbed) || !wasOk(was) || !hull || !own || !me.spot(at) || !good(crew) || !good(wear) || !Array.isArray(mods) || Object.values(hold).some((n) => !good(n))) return false; const s = me.id('s'); w.ships[s] = { hull, own, at, crew, mods: [...mods], hold: {}, wear, state, tags: [...tags], ...(name && { name }), ...(cls != null && { cls }), ...(t != null && { t }), ...(home && { home: { ...home } }), ...(kills ? { kills } : {}), ...(robbed ? { robbed } : {}), ...(was && { was }) }; for (const g in hold) x.make(s, g, hold[g], 'with the ship'); say('ship.made', { ship: s, at, own }); return s; },
      go: (s, to, days) => { const S = w.ships[s]; if (!S || S.at == null || !me.spot(to) || S.state === 'wreck' || S.state === 'yard' || !good(days)) return false; say('leave', { ship: s, at: S.at, to }); const h0 = w.hour || 0, endH = w.day * 24 + h0 + Math.round(days * 24); S.from = S.at; S.at = null; S.to = to; S.since = w.day; S.due = Math.floor(endH / 24); if (h0) S.h0 = h0; else delete S.h0; if (endH % 24) S.h1 = endH % 24; else delete S.h1; if (w.me.ship === s) w.me.at = null; return true; },
      halt: (s, at = null) => { const S = w.ships[s]; if (!S) return false; const cur = S.at == null ? hexAt(w, s) : S.at, to = at && me.spot(at) ? at : (cur && me.spot(cur) ? cur : S.from); if (!to) return false; S.at = to; delete S.to; delete S.due; delete S.from; delete S.h0; delete S.h1; if (w.me.ship === s) w.me.at = to; return true; },
      fit: (s, mods) => { const S = w.ships[s]; if (!S || !Array.isArray(mods)) return false; S.mods = [...mods]; return true; },
      harm: (s, wear) => { const S = w.ships[s]; if (!S || !good(wear)) return false; S.wear = Math.min(1, S.wear + wear); say('ship.hurt', { ship: s, wear: S.wear }); return true; },
      mend: (s, wear) => { const S = w.ships[s]; if (!S || !good(wear)) return false; const was = S.wear; S.wear = Math.max(0, S.wear - wear); if (was > 0 && !S.wear) say('ship.fixed', { ship: s, at: S.at }); return true; },
      lose: (s, why, { by = null, pods = false } = {}) => { const S = w.ships[s]; if (!S || S.state === 'wreck') return false; const own = S.own; if (S.at == null) { const k = hexAt(w, s); S.at = k && me.spot(k) ? k : S.from; } if (own === 'me') tank('fuel.out', s, S.hold.nevenite || 0, 'wreck'); S.state = 'wreck'; S.crew = 0; S.since = w.day; delete S.to; delete S.due; delete S.from; delete S.h0; delete S.h1; say('ship.lost', { ship: s, hull: S.hull, own, at: S.at, by, pods: !!pods, why }); return true; },
      scrap: (s) => { const S = w.ships[s]; if (!S || w.me.ship === s) return false; /* the player's ship first has to be lost */ if (flies(s)) tank('fuel.out', s, S.hold.nevenite || 0, 'scrap'); for (const g in S.hold) me.book(g, 'used', S.hold[g]); delete w.ships[s]; return true; },
      // ---- places, people, owners
      system: ({ name, bodies = {}, ...more }) => { const y = `y${Object.keys(w.systems).length + 1}`; w.systems[y] = { name, near: [], bodies, ...more }; return y; },
      // a hex that somebody changed: seen (day), done (what lay there is taken)
      mark: (k, f) => { if (!real(w, k) || Object.keys(f).some((q) => !['seen', 'done', 'hint'].includes(q))) return false; Object.assign(w.hexes[k] ??= {}, f); return true; },
      // hex: exactly there. near: a place or a hex, then the next free hex of the same field. system, body and pos follow from the hex and are only read
      place: ({ name, kind, hex, near, pos, system, body, own = null, tags = [], rock = {}, ...more }) => { hex ??= near && hexAt(w, near) ? free(w, hexAt(w, near)) : null; if (pos || system || body || !hex || !real(w, hex) || placesAt(w, hex).length) return false; const p = me.id('p'), h = parse(hex); w.places[p] = { name, kind, hex, system: h.y, body: h.b, pos: centre(w, hex), own, store: {}, rock: { ...rock }, tags: [...tags], ...more }; if (w.day) say('place.made', { place: p, own, was: null }); return p; },
      // two gates become the two ends of one way between stars
      link: (a, b) => { const A = w.places[a], B = w.places[b]; if (!A || !B || A.kind !== 'gate' || B.kind !== 'gate' || A.link || B.link || A.system === B.system) return false; A.link = b; B.link = a; for (const [P, Q] of [[A, B], [B, A]]) { P.tags = [...P.tags.filter((t) => t !== 'state:shut'), 'state:open']; const l = w.systems[P.system].near; if (!l.includes(Q.system)) l.push(Q.system); } return true; },
      raze: (p, why) => { const P = w.places[p]; if (!P) return false; const own = P.own; P.own = null; say('place.lost', { place: p, own: null, was: own, why }); return true; }, // what people built is gone. The rocks stay, so the place stays
      give: (q, own, why = 'given') => { const T = w.places[q] || w.ships[q]; if (!T) return false; const was = T.own; if (was === own) return true; if (flies(q)) tank('fuel.out', q, T.hold.nevenite || 0, why); T.own = own; if (flies(q)) tank('fuel.in', q, T.hold.nevenite || 0, why); if (w.ships[q] && was) T.was = was; say(...(w.places[q] ? ['place.taken', { place: q, own, was }] : ['ship.taken', { ship: q, own, was }])); return true; },
      person: ({ name, kind = 'person', job, at = null, own = null, ...more }) => { const p = me.id('h'); w.people[p] = { name, kind, job, at, own, ...more }; say('person.joined', { person: p }); return p; },
      gone: (p, why) => { if (!w.people[p]) return false; delete w.people[p]; say('person.gone', { person: p, why }); return true; },
      set: (q, f) => { const T = q === 'me' ? w.me : w.ships[q] || w.people[q], ok = q === 'me' ? FREE.me : w.ships[q] ? FREE.ship : FREE.person; if (!T || Object.keys(f).some((k) => !ok.includes(k) || f[k] === undefined) || 'crew' in f && !good(f.crew) || !size(f) || ('home' in f && !homeOk(f.home)) || ('kills' in f && !countOk(f.kills)) || ('robbed' in f && !countOk(f.robbed)) || ('was' in f && !wasOk(f.was)) || ('mineSigns' in f && !Object.values(f.mineSigns || {}).every((q) => typeof q?.own === 'string' && Number.isFinite(q.until))) || (q === 'me' && f.faction === 'xft') || q === 'me' && f.ship != null && (w.ships[f.ship]?.own !== 'me' || w.ships[f.ship].state === 'wreck')) return false; Object.assign(T, 'home' in f && f.home ? { ...f, home: { ...f.home } } : f); if (q === 'me' && 'ship' in f) w.me.at = w.ships[f.ship]?.at ?? w.me.at; return true; },
      stand: (a, b, by, why = '') => { if (!a || !b || a === b || !Number.isFinite(by)) return false; const o = a === 'me' || b === 'me' ? me.keeper : null; if (o && o !== id) return say('deed', { a, b, change: by, why }); /* one system can keep the standing of the player (keeps: 'standing'): it hears the deeds of the others and decides */ const k = pair(a, b), was = rel(w, a, b), n = Math.max(-100, Math.min(100, (w.standing[k] || 0) + by)); w.standing[k] = Math.round(n * 100) / 100; if (rel(w, a, b) !== was || a === 'me' || b === 'me') say('standing', { a, b, change: by, why }); return true; },
      // ---- searches. at: a place, a ship or a hex. near(): in the same system, or in the one that you name
      near: (at, kind, test = () => true, { system = null } = {}) => { const from = hexAt(w, at), P = point(w, at); if (!P) return null; const y = system ?? parse(from).y; let best = null, low = Infinity; const L = kind === 'ship' ? w.ships : w.places; for (const q in L) { const T = L[q], h = hexAt(w, q); if (!h || parse(h).y !== y || q === at || kind === 'ship' && T.state === 'wreck' || !test(T, q)) continue; const p = point(w, q), d = fieldOf(h) === fieldOf(from) ? apart(h, from) : 1e9 + Math.hypot(p[0] - P[0], p[2] - P[2]); if (d < low) { low = d; best = q; } } return best; },
      things: () => things(w),
      // ---- fights. fight(): with the player, the page plays it. clash(): without, by the odds (the system that has asks.clash decides)
      fight: ({ sides, place, why = '', late = null, absent = null }) => { if (w.fight || sides?.length !== 2 || sides.some((l) => !l.length) || !sides.flat().every((s) => w.ships[s] && w.ships[s].state !== 'wreck') || !me.spot(place)) return false; const inSides = new Set(sides.flat()), keptLate = Array.isArray(late) ? late.filter((q) => q && w.ships[q.id] && w.ships[q.id].state !== 'wreck' && !inSides.has(q.id)).map((q) => ({ id: q.id, team: q.team ?? 0, ...(q.come && { come: { ...q.come } }) })) : []; w.fight = { sides, place, why, field: me.field?.(w, place) ?? null, seed: hash(seed, w.day * 97 + ++w.n) % 1e6, ...(keptLate.length && { late: keptLate }), ...(absent?.length && { absent: [...absent] }) }; say('fight.start', { place, sides }); me.why ??= why || 'A fight begins.'; return true; },
      clash: (sides, place) => { const f = me.clash; return f ? f(sides, place, x) : false; },
    };
    this.tools.set(id, x); return x;
  }

  // ---- the clock
  run(s, f, ...more) { if (!f) return; const t = this.time?.(), v = f(this.see(s.id), this.w.sys[s.id], this.x(s.id), ...more); if (t != null) { const c = (this.cost[s.id] ??= { n: 0, sum: 0, max: 0 }), d = this.time() - t; c.n++; c.sum += d; c.max = Math.max(c.max, d); } return v; }
  drain() { let n = 0; while (this.queue.length) { if (++n > LIMIT) throw new Error(`More than ${LIMIT} events on day ${this.w.day}: ${this.queue[0].kind}`); const e = this.queue.shift(); this.log.push(e); if (this.log.length > 400) this.log.splice(0, 200); this.hear?.(e); const list = this.listeners.get(e.kind); if (list) for (let i = 0; i < list.length; i++) { const s = list[i]; this.run(s, s.on[e.kind], e); } } }
  hour() {
    const { w } = this;
    w.hour = (w.hour || 0) + 1;
    let newDay = false;
    if (w.hour >= 24) { w.hour = 0; w.day++; w.dice = {}; newDay = true; }
    const nowH = w.day * 24 + w.hour;
    for (const id in w.ships) {
      const S = w.ships[id];
      if (S.at == null && S.due != null && (S.due * 24 + (S.h1 || 0)) <= nowH) {
        S.at = S.to; delete S.to; delete S.due; delete S.from; delete S.h0; delete S.h1;
        if (w.me.ship === id) w.me.at = S.at;
        this.queue.push({ kind: 'arrive', day: w.day, ship: id, at: S.at });
      }
    }
    if (newDay) {
      if (w.day % 365 === 0) this.queue.push({ kind: 'year', day: w.day });
      for (const s of this.systems) if (s.every && w.day % s.every === 0) this.run(s, s.step);
    }
    for (const s of this.hourly) this.run(s, s.hour);
    this.drain();
  }
  hours(n) { let ran = 0; this.why = null; while (ran < n && !this.why && !this.w.fight) { this.hour(); ran++; } return { ran, why: this.why }; }
  day() { let h = 0; this.why = null; while (h < 24 && !this.why && !this.w.fight) { this.hour(); h++; } }
  days(n) { let ran = 0; this.why = null; while (ran < n && !this.why && !this.w.fight) { this.day(); ran++; } return { ran, why: this.why }; }
  act(id, name, o = {}) { const s = this.by.get(id), f = s?.acts?.[name]; if (!f) return { ok: false, why: `Nobody here can do: ${name}.` }; if (this.w.fight) return { ok: false, why: 'First the fight.' }; this.why = null; const a = this.run(s, f, o) || { ok: true }; this.drain(); if (a.ok && a.days && !this.why) { const d = this.days(a.days); return { ...a, ran: d.ran, why: d.why }; } return { ...a, why: a.why ?? this.why }; }
  // the page asks for the ships of a fight, plays it and gives the result back
  ask(id, what, q) { return this.by.get(id)?.asks?.[what]?.(this.see(null), this.w.sys[id], q, this.x(id)) ?? null; }
  setup(make) { const F = this.w.fight; if (!F) return null; const S = { sides: F.sides.map((l) => l.map((id) => ({ id, ship: make(this.w.ships[id], id) }))), place: F.place, day: this.w.day, why: F.why, seed: F.seed, field: F.field ?? null, rules: {}, ...(F.late?.length && { late: F.late.filter((q) => this.w.ships[q.id] && this.w.ships[q.id].state !== 'wreck').map((q) => ({ ...q, ship: make(this.w.ships[q.id], q.id) })) }) }; for (const s of this.systems) this.run(s, s.fight, S); return S; }
  // what lies in a hex after a fight, as the field maker wrote it: one list for a hex, a new fight replaces it. The oldest lists go when there are more than SCARS
  keep(place, left) { const w = this.w, k = hexAt(w, place); if (!k || !Array.isArray(left)) return; finite(left); if (JSON.stringify(left).length > 6000) { const mine = (q) => q?.kind === 'mine'; left = [...left.filter((q) => !mine(q)).slice(0, 12), ...left.filter(mine).slice(-12)]; } /* wreckage may go, but a mine still kills */ (w.hexes[k] ??= {}).left = left; w.hexes[k].on = w.day; const l = Object.keys(w.hexes).filter((q) => w.hexes[q].left).sort((a, b) => w.hexes[a].on - w.hexes[b].on || (a < b ? -1 : 1)); for (const q of l.slice(0, Math.max(0, l.length - SCARS))) { delete w.hexes[q].left; delete w.hexes[q].on; } }
  end({ left, nevenite = 0, absent = [], ...o }) { const F = this.w.fight; if (!F) return false; const out = [...(F.absent || []), ...absent], sides = F.sides.map((l, k) => [...l, ...(F.late || []).filter((q) => (q.team === 0 ? 0 : 1) === k && !out.includes(q.id) && this.w.ships[q.id]).map((q) => q.id)]) /* who came late fought too. absent: who had no part in it */; this.keep(F.place, left); this.w.fight = null; this.why = null; const e = { kind: 'fight.end', day: this.w.day, mine: true, place: F.place, sides, ...(out.length && { absent: out }), won: null, lost: [], hurt: {}, fled: [], taken: [], dead: {}, ships: {}, ...o }, x = this.x('core'), side = (s) => sides.findIndex((l) => l.includes(s)), own = F.sides.map((l) => this.w.ships[l[0]].own); if (nevenite > 0 && this.w.ships[F.sides[0][0]]) x.use(F.sides[0][0], 'nevenite', Math.min(nevenite, this.w.ships[F.sides[0][0]].hold.nevenite || 0), 'escape'); this.queue.push(e); /* what the fight did to the ships is true before anybody hears of it */ for (const s in e.hurt) x.harm(s, e.hurt[s]); for (const s in e.dead) x.set(s, { crew: Math.max(0, this.w.ships[s].crew - e.dead[s]) }); for (const s of e.lost) x.lose(s, 'a fight', { by: own[1 - side(s)], pods: true }); for (const s of e.taken) x.give(s, own[1 - side(s)], 'taken'); this.drain(); return { why: this.why }; }

  // a fight that the page cannot show: the odds that the fights of the page have (about 3 of 10 for a new captain and crew, 5 of 10 for masters)
  auto() { const F = this.w.fight; if (!F) return false; const n = hash(F.seed, 5) / 4294967296, [a, b] = F.sides.map((l) => l[0]); const absent = (F.late || []).map((q) => q.id); /* the odds know only the first two */ const win = .3 + .22 * (this.ask('crew', 'lead', { ship: a }) || 0); return this.end({ absent, ...(n < win ? { won: 0, lost: [b], hurt: { [a]: .2 } } : n < win + .25 ? { won: 1, fled: [a], hurt: { [a]: .3 } } : { won: 1, lost: [a] }) }); }

  view() { const { w } = this, o = { day: w.day, hour: w.hour || 0, seed: w.seed, fight: w.fight }; for (const s of this.systems) if (s.view) o[s.id] = s.view(this.see(s.id), w.sys[s.id], this.x(s.id)); return o; }
  save() { finite(this.w); return JSON.stringify(this.w); }
  static load(text, o) { const w = JSON.parse(text); if (w.v !== VERSION) throw new Error(`This save has version ${w.v}. The game reads version ${VERSION}.`); if (w.hour == null) w.hour = 0; for (const p in w.places) w.places[p].pos = centre(w, w.places[p].hex); /* it follows from the hex, also when a new version gives a hex another width */ return new Game({ ...o, w }); }
  // kg and credits: all that was made is in a store or was used. Gives the largest error, as a share
  balance() { const { w } = this, has = {}; for (const H of [...Object.values(w.places).map((p) => p.store), ...Object.values(w.ships).map((s) => s.hold)]) for (const g in H) has[g] = (has[g] || 0) + H[g]; has.credits = Object.values(w.money).reduce((a, b) => a + b, 0); let bad = 0; for (const g of new Set([...Object.keys(has), ...Object.keys(w.book)])) { const b = w.book[g] || { made: 0, used: 0 }; bad = Math.max(bad, Math.abs(b.made - b.used - (has[g] || 0)) / Math.max(1, b.made)); } return bad; }
}
// after a fight on the page: each system reads the finished battle with its own look(). ids: { ship: side }
export function looks(systems, battle, setup) { const out = {}; setup.sides.forEach((l, k) => l.forEach(({ id }) => { const o = out[id] = {}; for (const s of systems) { const v = s.look?.(battle, k, id, setup); if (v != null) o[s.id] = v; } })); return out; }
// the list for the quests (tags.js): what is there, with words
export function things(w) {
  const l = []; for (const [id, p] of Object.entries(w.places)) l.push({ id, name: p.name, place: id, ...(p.own && { faction: p.own }), tags: [...p.tags, ...(p.own ? [`faction:${p.own}`] : [])] });
  for (const [id, s] of Object.entries(w.ships)) if (s.at) l.push({ id, name: s.name || s.hull, model: s.hull, faction: s.own, place: s.at, tags: ['kind:ship', ...s.tags, ...(s.state === 'wreck' ? ['state:wreck'] : s.wear > .3 ? ['state:damaged'] : [])] });
  for (const [id, h] of Object.entries(w.people)) l.push({ id, name: h.name, ...(h.own && { faction: h.own }), place: w.ships[h.at]?.at || h.at, tags: ['kind:person', ...(h.job ? [`job:${h.job}`] : []), ...(h.own ? [`faction:${h.own}`] : [])] }); return l;
}
