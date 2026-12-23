// The stores of the player's ship in the one world: water and air, food, reactor gas, fuel, spare parts, and ammunition (contract: docs/tasks/westerlund-world.md, plan: docs/tasks/westerlund-supply.md). They lie in the hold of the ship in kg, so they are bought, robbed and counted as all goods
//   acts: fill { ammo }: full tanks and full magazines from the stores of the owner of this port, as far as the money goes · unload { good, kg }: leaves something at a port, for no money · work { id, on }: a module that makes goods starts or stops · help { }: a tug brings stores for some days, dear, also as a debt
//   asks: makers { } [{ id, step, form, on, in, out, gas } or { …, why }]: what each module does in a day now
//         tank { ship } kg that the tanks hold · price { ammo } { credits, kg, lines } or null · state { ship } { share: { supplies, … } 0 to 1, empty: [goods], slow } slow: how many times longer a trip takes · ammo { ship } { missiles, slugs } in the hold, in shots
//   says: stores { ship, good, level }: 40, 20 or 0% are left · tug { ship, credits }
// An empty store makes everything worse, and nothing of it kills. Only the ship that the player flies uses its stores: another one lies in its port
import { STORES, NAME, DAYS, use, tanks, load, make, STEPS, MISSILE, HEAVY, ARMS } from './eco-supply.js';
import { BASE } from './eco-data.js';
import { cls } from './game-map.js';
import { HULLS } from './intel-data.js';
import { welcome, FIRST } from './game-me.js';
import { dataOf, designOf, LOAN } from './join-yard.js';
import { PARTS } from './parts.js';
import { whole, plain, num } from './join-safe.js';
export const TUG = { days: 20, times: 2, least: 300, debt: 20000, wait: 15 }; // sample. days of stores, times the usual price (and again for each more one before the next port), the most that can be a debt, days with an empty store until the crew calls it alone
export const WARN = [40, 20, 0], WORN = { each: 10, wear: .02, most: .6 }, SLOW = { fuel: 2, gas: 1.5 };
const PACE = { missiles: 5, slugs: 500 }, LAST = .25, DEAR = 6; // PACE: a port makes so many missiles, or kg of slugs, in a day. // a port that has nothing left: its people sell from their own cupboards, up to this share of a tank, for this many times the usual price. So a famine makes stores dear, and is no dead end
const clip = (n, a, b) => Math.max(a, Math.min(b, n)), ARMED = ['missiles', 'slugs'];
const memo = new Map(), arms = (S) => { const k = `${S.hull}|${S.mods?.[0]}|${S.hull.startsWith('yard:')}`; if (!memo.has(k)) { if (memo.size > 200) memo.clear(); const d = dataOf({ ...S, wear: 0, crew: null }); memo.set(k, { ...load(d), known: !!d, tonnes: d?.tonnes ?? HULLS[S.hull]?.tonnes ?? 4000 }); } return memo.get(k); };
const facts = (S) => ({ tonnes: arms(S).tonnes, cls: cls(S), crew: S.crew || 0 });
// kg that the tanks and magazines hold. Food for a ship without people: nothing
export const tank = (w, ship) => tankOf(w.ships[ship]);
export function tankOf(S) { if (!S) return {}; const a = arms(S), o = tanks(facts(S)); if (a.missiles) o.missiles = a.missiles * HEAVY * ARMS.fights; if (a.slugs) o.slugs = Math.ceil(a.slugs * a.slug * ARMS.fights); return o; }
const mine = (w) => { const S = w.ships[w.me.ship]; return S?.own === 'me' && S.state !== 'wreck' ? S : null; }, port = (w, S) => !!S?.at && !!w.places[S.at]?.own && w.places[S.at].kind !== 'gate' && welcome(w, S.at), no = (why) => ({ ok: false, why });
const day = (w, x, id, moves) => { const S = w.ships[id]; return use({ ...facts(S), food: x?.ask('crew', 'food', { ship: id }) ?? null, moves }); };
// the first ship, a loan and the ship of an old save get full tanks one time. A ship that is bought or taken comes empty: else each one would be free goods. The flag stays
function first(w, my, x, id, full = false) { if (my.ships[id]) return; my.ships[id] = 1; const T = tank(w, id), S = w.ships[id]; if (!full && w.day && !S.tags?.includes(LOAN)) return; for (const g in T) { const n = T[g] - (S.hold[g] || 0); if (n > 0) x.make(id, g, n, 'with the ship'); } }
const share = (S, T, g) => (T[g] ? Math.min(1, (S.hold[g] || 0) / T[g]) : 1);
export const empty = (w, id) => { const S = w.ships[id], T = tank(w, id); return S ? STORES.filter((g) => T[g] > 0 && !((S.hold[g] || 0) > 0)) : []; };

// ---------- a port. All stores of the owner count, not only this place
const stores = (w, at) => { const own = w.places[at].own; return own === 'free' ? [at] : Object.keys(w.places).filter((p) => w.places[p].own === own).sort((a, b) => (a !== at) - (b !== at)); }, there = (w, l, g) => l.reduce((n, p) => n + (w.places[p].store[g] || 0), 0);
const cost = (w, x, at, g, kg) => { if (w.places[at].own === 'me') return 0; const c = x.ask('trade', 'quote', { at, good: g, kg }); return c ?? Math.ceil((x.ask('trade', 'price', { at, good: g }) ?? BASE[g]) * kg * 1.03); };
const shot = (x, w, at, g) => (g === 'slugs' ? { goods: { plate: 1 }, one: arms(mine(w)).slug } : { goods: Object.fromEntries(Object.entries(MISSILE).map(([k, n]) => [k, n / HEAVY])), one: HEAVY });
// what a fill takes: [{ good, kg, credits, from: { good: kg } }], the store that is lowest first, as far as the money goes
function lines(w, x, ammo, purse) {
  const S = mine(w), at = S.at, l = stores(w, at), T = tank(w, w.me.ship), out = [], took = {}, home = w.places[at].own === 'me'; /* your own place: your own goods, for nothing */ let left = purse; const want = [...STORES, ...(ammo ? ARMED : [])].filter((g) => T[g] > 0).sort((a, b) => share(S, T, a) - share(S, T, b));
  for (const g of want) { let kg = T[g] - (S.hold[g] || 0); if (kg < 1e-3) continue; let from, price; if (ARMED.includes(g)) { const q = shot(x, w, at, g); if (!q.one) continue; const each = home ? 0 : Math.max(g === 'slugs' ? ARMS.slug : ARMS.missile, ARMS.times * Object.entries(q.goods).reduce((n, [k, m]) => n + m * q.one * (x.ask('trade', 'price', { at, good: k }) ?? BASE[k]), 0)); let n = Math.floor(kg / q.one + 1e-6); for (const k in q.goods) n = Math.min(n, Math.floor(Math.max(0, there(w, l, k) - (took[k] || 0)) / (q.goods[k] * q.one))); if (each) n = Math.min(n, Math.floor(left / each)); if (n < 1) continue; kg = n * q.one; from = Object.fromEntries(Object.entries(q.goods).map(([k, m]) => [k, m * kg])); price = Math.ceil(n * each); }
    else { const have = Math.max(0, there(w, l, g) - (took[g] || 0)), quarter = T[g] * LAST - (S.hold[g] || 0); if (have < Math.min(kg, quarter) && !home) { const each = Math.max(BASE[g] * DEAR, (x.ask('trade', 'price', { at, good: g }) ?? 0) * 1.2); kg = Math.min(quarter, left / each); if (kg > 1e-3) { price = Math.ceil(kg * each); if (price <= left) { left -= price; out.push({ good: g, kg, credits: price, from: null }); } } continue; } kg = Math.min(kg, have); price = cost(w, x, at, g, kg); for (let i = 0; i < 12 && price > left; i++) { kg *= Math.min(.9, left / price); price = cost(w, x, at, g, kg); } if (!(kg > 1e-3) || price > left) continue; from = { [g]: kg }; }
    for (const k in from) took[k] = (took[k] || 0) + from[k]; left -= price; out.push({ good: g, kg, credits: price, from }); }
  return out;
}
const take = (w, x, l, g, kg, to) => { for (const p of l) { const n = Math.min(kg, w.places[p].store[g] || 0); if (!(n > 0)) continue; if (to) x.move(p, to, g, n); else x.use(p, g, n, 'ammunition'); kg -= n; if (kg <= 1e-9) return; } };

// ---------- help. The goods come from the smugglers of the free ports, who sell to everybody
const bill = (w, my, x) => { const S = mine(w), T = tank(w, w.me.ship), u = use({ ...facts(S), food: x.ask('crew', 'food', { ship: w.me.ship }) ?? null }), kg = {}; for (const g of STORES) { const n = Math.min(u[g] * TUG.days, T[g] - (S.hold[g] || 0)); if (n > 0) kg[g] = n; } return { kg, credits: Math.ceil(Math.max(TUG.least, TUG.times * Object.entries(kg).reduce((n, [g, k]) => n + k * BASE[g], 0)) * 2 ** my.tugs) }; };
function tug(w, my, x) {
  const S = mine(w); if (!S) return no('You have no ship.'); if (w.sys.me?.meet) return FIRST; if (port(w, S)) return no('This port has what you need.'); if (S.state !== 'fit') return no('Your ship is in the yard.'); const T = tank(w, w.me.ship); if (!STORES.some((g) => share(S, T, g) < .2)) return no('Your tanks are not low enough for a tug.');
  const b = bill(w, my, x), most = Math.floor(w.money.me || 0) + TUG.debt - my.debt, part = Math.min(1, most / b.credits), kg = Object.fromEntries(Object.entries(b.kg).map(([g, n]) => [g, n * part])), c = Math.ceil(b.credits * part); if (part < .02 || c < 1) return no('Nobody comes any more. Your debt to the tugs is too large.'); /* a large ship gets as much as the money and the debt allow */ const cash = Math.min(c, Math.floor(w.money.me || 0)); if (my.debt + c - cash > TUG.debt + 1) return no('Nobody comes any more. Your debt to the tugs is too large.'); if (cash > 0 && !x.pay('me', w.money.free == null ? null : 'free', cash, 'tug')) return no('Nobody comes.'); my.debt = Math.min(TUG.debt, my.debt + c - cash); my.tugs++; for (const g in kg) x.make(w.me.ship, g, kg[g], 'tug'); my.none = 0; my.warn = {}; x.say('tug', { ship: w.me.ship, credits: c }); return { ok: true, credits: -cash, debt: my.debt, kg };
}

// ---------- modules that make goods. join-yard.js says which ones have somebody at them. They take from the hold, and what they make goes there. They never take the last fifth of a tank, so a workshop does not starve its crew
export const KEEP = .2;
const rooms = (w, x) => (x.ask('yard', 'rooms', { ship: w.me.ship, kind: 'maker' }) || []).filter((r) => STEPS[r.step] && r.tonnes > 0).map((r) => ({ ...r, id: r.seat ?? r.id })), tech = (f) => (['uic', 'nmb'].includes(f) ? 'master' : 'usual');
const viewRooms = (w) => { const d = designOf(w.ships[w.me.ship]); return d ? d.parts.filter(([id, , , op]) => PARTS[id]?.civil && PARTS[id].kind === 'maker' && op).map(([id, x, t = 0, op]) => ({ id: `${id}.${x}.${t}`, name: PARTS[id].name, step: PARTS[id].makes ?? null, form: PARTS[id].form, tonnes: PARTS[id].mass, op })).filter((r) => STEPS[r.step] && r.tonnes > 0) : []; };
// what one module can do today: { in, out, gas } or { why }
function today(w, S, T, r) {
  const free = (g) => Math.max(0, (S.hold[g] || 0) - (T[g] || 0) * KEEP), m = { step: r.step, form: r.form || 0, tonnes: r.tonnes, tech: tech(w.me.faction) }, full = make(m); if (free('gas') < full.gas) return { why: 'Too little reactor gas.' }; let k = 1, low = null; for (const g in full.in) { const q = full.in[g] > 0 ? free(g) / full.in[g] : 1; if (q < k) { k = q; low = g; } } if (k < .01) return { why: `It needs ${low}.` };
  const all = Object.values(full.in).reduce((a, b) => a + b, 0), q = make({ ...m, kg: all * k / Object.values(STEPS[r.step].in).reduce((a, b) => a + b, 0) }); return q; // the goods that go in leave the hold, and less comes out, so it always fits
}
function works(w, my, x) { const S = mine(w), id = w.me.ship, T = tank(w, id); for (const r of rooms(w, x)) { if (!my.on.includes(r.id)) continue; const q = today(w, S, T, r); if (q.why) continue; for (const g in q.in) if (q.in[g] > 0) x.use(id, g, q.in[g], 'made on board'); x.use(id, 'gas', q.gas, 'made on board'); for (const g in q.out) if (g !== 'slag' && q.out[g] > 0) x.make(id, g, q.out[g], 'made on board'); } }

const repair = (w, my) => { my.on = (Array.isArray(my.on) ? my.on : []).filter((k) => typeof k === 'string').slice(0, 40); if (!plain(my.ships)) my.ships = {}; for (const s in my.ships) if (!w.ships[s]) delete my.ships[s]; if (!plain(my.warn)) my.warn = {}; my.debt = Math.round(num(my.debt, 0, TUG.debt, 0)); my.tugs = Math.floor(num(my.tugs, 0, 12, 0)); my.none = Math.floor(num(my.none, 0, 1e6, 0)); if (!['gate', 'way'].includes(my.fly)) my.fly = null; };
const SUPPLY = whole({
  id: 'supply', v: 1, up: {}, after: ['me', 'trade', 'yard'], every: 1, // after the yard: it makes the ship for the fight, and this part loads it
  start(w, x) { const my = { ships: {}, warn: {}, debt: 0, tugs: 0, none: 0, fly: null, on: [] }; if (mine(w)) first(w, my, x, w.me.ship, true); return my; },
  step(w, my, x) {
    for (const s in my.ships) if (!w.ships[s] || w.ships[s].state === 'wreck') delete my.ships[s]; const S = mine(w), id = w.me.ship; if (!S) { my.none = 0; my.warn = {}; return; } first(w, my, x, id); if (S.state === 'fit' && my.on.length) works(w, my, x); /* also in a port, and it uses its gas there */ const land = S.at != null && my.fly === 'way'; if (S.at != null) my.fly = null; if (land && port(w, S)) { const n = Math.min(day(w, x, id, true).fuel, S.hold.fuel || 0); if (n > 0) x.use(id, 'fuel', n, 'stores'); } /* the last day of a flight */ if (port(w, S) || S.state !== 'fit' && S.at != null) { my.none = 0; my.warn = {}; return; }
    const u = day(w, x, id, land || S.at == null && my.fly !== 'gate'), T = tank(w, id); for (const g of STORES) { const n = Math.min(u[g], S.hold[g] || 0); if (n > 0) x.use(id, g, n, 'stores'); }
    const gone = empty(w, id); my.none = gone.length ? my.none + 1 : 0; if (gone.includes('parts') && w.day % WORN.each === 0 && S.wear < WORN.most) x.harm(id, Math.min(WORN.wear, WORN.most - S.wear));
    let stop = false; for (const g of STORES) { if (!(T[g] > 0)) continue; const k = share(S, T, g) * 100, now = k <= 0 ? 0 : k <= 20 ? 20 : k <= 40 ? 40 : null; if (now == null) delete my.warn[g]; else if (!(my.warn[g] <= now)) { my.warn[g] = now; x.say('stores', { ship: id, good: g, level: now }); stop = true; } }
    if (stop && (S.at != null || w.sys.me?.trip)) x.stop('stores'); // never in a tow: there nobody could go on
    if (my.none >= TUG.wait && my.none % 5 === 0) tug(w, my, x); // it asks again every 5 days, and stops when nobody comes for that debt
  },
  on: {
    leave(w, my, x, e) { if (e.ship === w.me.ship) { const t = w.sys.me?.trip; my.fly = t?.stops?.[t.n]?.what === 'gate' ? 'gate' : 'way'; } }, // also a way of one day burns fuel, and a gate none
    dock(w, my, x, e) { if (e.ship !== w.me.ship || !port(w, w.ships[e.ship])) return; my.tugs = 0; const n = Math.floor(Math.min(my.debt, (w.money.me || 0) / 2)); if (n > 0 && x.pay('me', w.money.free == null ? null : 'free', n, 'tug')) my.debt -= n; },
    // what was fired is gone. A fight that nobody saw takes one load
    'fight.end'(w, my, x, e) { if (!e.mine) return; for (const id of e.sides.flat()) { const S = w.ships[id]; if (!my.ships[id] || !S || S.own !== 'me') continue; const a = arms(S), q = e.ships?.[id]?.supply, one = { missiles: HEAVY, slugs: a.slug }; for (const g of ARMED) { const n = Math.min((clip(q?.[g] ?? a[g], 0, a[g]) || 0) * one[g], S.hold[g] || 0); if (n > 0) x.use(id, g, n, 'fired'); } } },
  },
  acts: {
    fill(w, my, x, { ammo = true } = {}) { const S = mine(w); if (!S) return no('You have no ship.'); if (w.sys.me?.meet) return FIRST; if (!port(w, S)) return no('Nobody here fills your tanks.'); first(w, my, x, w.me.ship); const T = tank(w, w.me.ship), q = lines(w, x, ammo, Math.floor(w.money.me || 0)), at = S.at, l = stores(w, at); if (!q.length) return no([...STORES, ...(ammo ? ARMED : [])].every((g) => share(S, T, g) > .999) ? 'Your tanks are full.' : 'They have nothing for you, or you have no money.'); let all = 0; const kg = {}; for (const o of q) { if (o.credits && !x.pay('me', w.places[at].own, o.credits, 'stores')) break; all += o.credits; kg[o.good] = o.kg; if (ARMED.includes(o.good)) { for (const g in o.from) take(w, x, l, g, o.from[g], null); x.make(w.me.ship, o.good, o.kg, 'ammunition'); } else if (o.from) { take(w, x, l, o.good, o.kg, w.me.ship); if (w.places[at].own !== 'me') x.say('dealt', { at, good: o.good, kg: -o.kg }); /* the market counts it as a purchase */ } else x.make(w.me.ship, o.good, o.kg, 'private stores'); } my.warn = {}; my.none = 0; const days = Math.ceil((kg.missiles || 0) / HEAVY / PACE.missiles + (kg.slugs || 0) / PACE.slugs); return { ok: true, credits: -all, kg, ...(days && { days }), full: [...STORES, ...(ammo ? ARMED : [])].every((g) => share(S, T, g) > .999) }; },
    unload(w, my, x, { good, kg = Infinity } = {}) { const S = mine(w); if (!S) return no('You have no ship.'); if (w.sys.me?.meet) return FIRST; if (!port(w, S)) return no('Nobody here takes it.'); const n = Math.min(kg, S.hold[good] || 0); if (!(n > 0)) return no('You have none.'); if (ARMED.includes(good)) x.use(w.me.ship, good, n, 'unloaded'); else x.move(w.me.ship, S.at, good, n); return { ok: true, kg: n }; },
    work(w, my, x, { id, on = true } = {}) { if (!mine(w)) return no('You have no ship.'); if (!rooms(w, x).some((r) => r.id === id)) return no('Nobody works in this module.'); my.on = my.on.filter((k) => k !== id); if (on) my.on.push(id); return { ok: true }; },
    help: (w, my, x) => tug(w, my, x),
  },
  asks: {
    tank: (w, my, { ship = w.me.ship }) => tank(w, ship),
    state: (w, my, { ship = w.me.ship }) => { const S = w.ships[ship], T = tank(w, ship); if (!S) return null; const out = my.ships[ship] ? empty(w, ship) : []; return { share: Object.fromEntries(STORES.map((g) => [g, my.ships[ship] || !S.tags?.includes(LOAN) ? share(S, T, g) : 1])), empty: out, slow: Math.max(1, ...out.map((g) => SLOW[g] || 1)) }; },
    ammo: (w, my, { ship = w.me.ship }) => { const S = w.ships[ship]; return S && my.ships[ship] ? shots(S) : null; },
  },
  // only what is on board counts in a fight. ammo: what is loaded. No field: a full ship (battle.js)
  fight(w, my, x, setup) { if (mine(w)) first(w, my, x, w.me.ship); for (const l of setup.sides) for (const q of l) if (my.ships[q.id] && w.ships[q.id]?.own === 'me' && q.ship) { const S = w.ships[q.id], a = arms(S), n = shots(S), out = empty(w, q.id); q.ship = { ...q.ship, ...(a.known && { ammo: { missiles: Math.min(a.missiles, n.missiles), slugs: Math.min(a.slugs, n.slugs) } }), /* a hull that no builder knows is loaded as always */ ...(out.includes('gas') && { low: true }) }; } },
  // pieces that were fired, or lost with their magazine. slugs only when the fight counts them
  look: (battle, side, id, setup) => { const S = battle.sides?.[side], q = setup.sides[side].find((k) => k.id === id)?.ship; if (!S?.P || setup.sides[side].length > 1 || !q?.ammo) return null; return { missiles: Math.max(0, q.ammo.missiles - S.P.reduce((n, p) => n + (p.stock || 0), 0)), ...(Number.isFinite(S.slugs) && { slugs: Math.max(0, q.ammo.slugs - S.slugs) }) }; },
  view(w, my) { const S = mine(w); if (!S) return { stores: null, debt: my.debt, makers: [] }; const id = w.me.ship, T = tank(w, id), u = use({ ...facts(S) }), n = shots(S), a = arms(S), known = my.ships[id] || !S.tags?.includes(LOAN) /* a loan is full from its first day */, makers = viewRooms(w).map((r) => { const d = today(w, S, T, r); return { id: r.id, name: r.name, step: r.step, form: r.form || 0, on: my.on.includes(r.id), ...(d.why ? { why: d.why } : { in: d.in, out: d.out, gas: d.gas }) }; }); return { stores: STORES.filter((g) => T[g] > 0).map((g) => ({ id: g, name: NAME[g], kg: known ? S.hold[g] || 0 : T[g], tank: T[g], share: known ? share(S, T, g) : 1, days: known ? Math.floor((S.hold[g] || 0) / u[g]) : DAYS[cls(S)] })), ammo: { missiles: a.missiles ? { n: n.missiles, full: a.missiles * ARMS.fights } : null, slugs: a.slugs ? { n: n.slugs, full: a.slugs * ARMS.fights } : null }, empty: known ? empty(w, id) : [], port: port(w, S), debt: my.debt, tugs: my.tugs, makers }; },
}, repair);
// whole() gives a question no tools, and this one asks the economy
const price = (w, my, q, x) => { const S = mine(w); if (!plain(my) || !S || !port(w, S)) return null; const l = lines(w, x, q?.ammo ?? true, Infinity); return { credits: l.reduce((n, o) => n + o.credits, 0), kg: Object.fromEntries(l.map((o) => [o.good, o.kg])) }; };
const makers = (w, my, q, x) => { const S = mine(w); if (!plain(my) || !S) return []; const T = tank(w, w.me.ship); return rooms(w, x).map((r) => { const d = today(w, S, T, r); return { id: r.id, step: r.step, form: r.form || 0, on: my.on.includes(r.id), ...(d.why ? { why: d.why } : { in: d.in, out: d.out, gas: d.gas }) }; }); };
export default { ...SUPPLY, asks: { ...SUPPLY.asks, price, makers } };
const shots = (S) => ({ missiles: Math.floor((S.hold.missiles || 0) / HEAVY + 1e-6), slugs: arms(S).slug ? Math.floor((S.hold.slugs || 0) / arms(S).slug + 1e-6) : 0 });
