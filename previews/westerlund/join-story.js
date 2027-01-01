// The campaigns and the backgrounds, joined to the one world (contract: docs/tasks/westerlund-world.md). No drawing. Tests: join-story.test.mjs
// The rules are in campaign.js. Here: money, crew, standing and the ship live in the world, so each result reads them there first and changes them only through the tools.
//   acts    begin { bg, family, save }   once, for a new game        end { ok, choice, moments, ship }   the result of the mission of now (as in finish())
//   events  story.begin { bg, faction, body, leaders } · story.mission { id, how } · story.war { a, b } · story.peace { a, b } · story.turn { to } · story.seat { faction, how, body, claim } · story.work { work, faction } · story.end { end }
import { begin, current, waiting, options, price, finish, show, holds, fight as gets, asPlay, LINKS, mission, pair, POWERS } from './campaign.js';
import { BACKGROUNDS, rigOf, lenderOf, promises, LEND } from './backgrounds.js';
import { BASE } from './eco-data.js';
import { searchLinks } from './campaign-search.js';
import { open } from './run.js';
import { fresh as freshRun, read as readSave, next as nextRun } from './runsave.js';
import { CONTENT } from './content.js';
import { HULLS } from './intel-data.js';
import { burn, way, cls } from './game-map.js';
import { TANK, FIRST } from './game-me.js';
import { SOLO, HANDS } from './join-crew.js';
import { put, save as saved } from './ship-rules.js';
import { HULL, size } from './join-yard.js';

const F = POWERS, TEN = 10, CREW = { tiny: 2, small: 14, large: 60, capital: 200, sovereign: 600 }; // CREW: sample, for a hull that the fights do not know
const TAGS = new Map(CONTENT.map(([id, name, t]) => [id.replaceAll('/', '-'), { model: id, name, tags: t.replaceAll('?', '').split(' ') }])), hull = (model) => model.replaceAll('/', '-');
const STOCK = { nevenite: 2000, parts: 2e6, plate: 2e6, fuel: 1e6, food: 2e6 }; // sample: kg in a port that the story makes, so that nobody is stuck there. Nevenite: the economy session asked for 2,000, more would halve the price
const key = (f) => [f, 'me'].sort().join('|'), mine = (w) => w.ships[w.me.ship], stands = (w, f) => w.standing[key(f)] ?? 0;
// the state with the numbers that the world holds now
const START = 'start:', craft = (w, s) => { const S = mine(w), h = S?.hull; return !h || h === hull(s.ship) ? s.ship : S.tags?.find((t) => t.startsWith(START))?.slice(START.length) || TAGS.get(h)?.model || h; }; // after a rescue the ship can be another one
const fresh = (w, s) => ({ ...s, ship: craft(w, s), money: Math.max(0, Math.floor(w.money.me ?? 0)), crew: mine(w)?.crew ?? 0, hull: Math.max(5, Math.round(100 * (1 - (mine(w)?.wear ?? 0)))), standing: Object.fromEntries(F.map((f) => [f, Math.max(-10, Math.min(10, Math.round(stands(w, f) / TEN)))])) });
const search = (w) => ({ ...LINKS, ...(w.sys.run?.run && searchLinks(w.sys.run.run, () => w.sys.run.state)) });
const links = (w, x) => ({ ...search(w), seat: (q) => x.ask('leaders', 'seat', q) ?? { ok: true } });
const purse = (w, f) => (w.money[f] == null ? null : f), bank = (s) => s.of || 'spc'; // who pays a player and who is paid. Without a faction: the Guild, which trades with all
const must = (ok, what) => { if (!ok) throw new Error(`The world refused: ${what}.`); return ok; }; // state and world must never disagree in silence
// the first ship of a background is a design of the yard (RIGS in backgrounds.js). It keeps the name of the hull, not its look: the picture of a yard ship comes from its design. The tag start:<model> says which hull it stands for
function rig(s) { const { n, parts } = rigOf(s.bg, s.family), name = TAGS.get(hull(s.ship))?.name || 'First Ship'; let d = { v: 1, name, n, parts: [], armor: [] }; for (const [id, op] of parts) d = must(put(d, id, op && 'person'), `${id} on the start ship`); return { hull: HULL, name, mods: [saved(d)], ...size(d) }; }
const named = (s) => ({ hull: hull(s.ship), name: TAGS.get(hull(s.ship))?.name || 'Your ship' });
function newShip(w, my, x, s, at, first = false) { const old = w.me.ship, id = must(x.ship({ ...(first ? rig(s) : named(s)), own: 'me', at, crew: s.crew, tags: ['can:fight', 'can:carry', ...(first ? [START + s.ship] : []), ...(s.crew <= HANDS ? [SOLO] : [])] }), `ship ${s.ship}`); if (old && w.ships[old]) { for (const [g, kg] of Object.entries({ ...w.ships[old].hold })) x.move(old, id, g, kg); if (w.ships[old].state !== 'wreck') x.give(old, bank(s)); } if (first) x.make(id, 'nevenite', Math.max(0, TANK[cls(w.ships[id])] - (w.ships[id].hold.nevenite || 0)), 'first tank'); else credit(w, my, x, id, Math.ceil(burn(w.ships[id]) * 3)); must(x.set('me', { ship: id }), 'your ship'); }
// what changed in the state goes to the world. A faction that cannot pay now pays later (step)
function apply(w, my, x, a, b, ship, how) {
  if (b.money > a.money) { if (!x.pay(bank(a), 'me', b.money - a.money, 'story')) my.owed.push([bank(a), b.money - a.money]); } else if (b.money < a.money) must(x.pay('me', w.money[bank(a)] == null ? null : bank(a), a.money - b.money, 'story'), 'your payment');
  for (const f of F) if (b.standing[f] !== a.standing[f]) x.stand(f, 'me', (b.standing[f] - a.standing[f]) * TEN, 'story'); // where the leaders keep the standing, they hear it as a deed and decide
  if (ship) newShip(w, my, x, b, w.me.at); else { if (b.crew !== a.crew) x.set(w.me.ship, { crew: b.crew }); if (b.hull < a.hull) x.harm(w.me.ship, (a.hull - b.hull) / 100); }
  for (const [k, v] of Object.entries(b.pairs)) if (a.pairs[k] !== v) { const [p, q] = k.split('|'); x.say(`story.${v}`, { a: p, b: q }); }
  if (b.of !== a.of) { x.set('me', { faction: b.of }); x.say('story.turn', { to: b.of }); } if (b.leads && !a.leads) x.say('story.seat', { faction: b.leads, how, body: b.body, claim: b.claim });
  if (b.work !== a.work) x.say('story.work', { work: b.work, faction: bank(b) }); if (b.end) x.say('story.end', { end: b.end });
}
// the things of the world with the words that the missions search for. Not the own ship, no pirate, and nothing that is in open space
function scene(w, my, x) {
  const model = Object.fromEntries(Object.entries(my.people).map(([m, id]) => [id, m])), standing = {}; for (const a of F) for (const b of F) if (a < b) { const r = x.rel(a, b); standing[`${a}|${b}`] = r === 'ally' ? 'trade' : r === 'cold' ? 'none' : r; }
  const kind = (id) => (!w.places[id]?.own ? [] : w.places[id].kind === 'capital' ? ['kind:station', 'kind:colony'] : w.places[id]?.kind === 'station' ? ['kind:station'] : []);
  const things = x.things().filter((t) => t.id !== w.me.ship && w.places[t.place] && (w.places[t.id] || F.includes(t.faction))).map((t) => { const C = t.model && TAGS.get(t.model); return { ...t, ...(C && { model: C.model, name: t.name === t.model ? C.name : t.name }), ...(model[t.id] && { model: model[t.id] }), tags: [...new Set([...t.tags.filter((y) => !w.places[t.id] || w.places[t.id].own || !/^kind:(station|colony)$/.test(y)), ...(C?.tags || []), ...kind(t.id)])] }; }); // a port that is lost is only a place
  return { seed: w.seed, standing, things };
}
// everybody that the mission of now needs, at a place of the world. my.cast: { role: { id, name, at } }. A named person who is gone is only a voice on the line
function cast(w, my, x) {
  const s = my.state, m = current(s); my.cast = null; if (!m || waiting(s, links(w, x))) return;
  const world = scene(w, my, x), q = show(s, m, world); if (!q.ok) throw new Error(q.why); const have = new Set(world.things.map((t) => t.id)), made = {}, there = (id) => (id in made ? made[id] : id), tag = (t, g) => t.tags.find((y) => y.startsWith(`${g}:`))?.slice(g.length + 1);
  const put = (t) => {
    if (have.has(t.id)) return t.id; const own = t.faction || null, k = tag(t, 'kind'), at = there(t.place);
    if (k === 'person') { if (my.gone.includes(t.model)) return null; return my.people[t.model] = must(x.person({ name: t.name, job: tag(t, 'job'), at, own }), t.name); }
    if (k === 'ship' || k === 'suit') { const h = hull(t.model); return must(x.ship({ hull: h, name: t.name, own, at, crew: HULLS[h]?.crew?.length || CREW[tag(t, 'size')] || 0, tags: t.tags, state: t.live?.add.includes('state:wreck') ? 'wreck' : 'fit' }), t.name); }
    const near = w.places[at] ? at : Object.keys(w.places)[0], p = must(x.place({ name: t.name, kind: k === 'place' ? 'field' : k, near, own, dust: 0, tags: [...new Set([...t.tags, 'kind:place'])] }), t.name); if (k !== 'place') for (const [g, kg] of Object.entries(STOCK)) x.make(p, g, kg, 'stores of a port'); return p; };
  const all = Object.entries(q.cast), first = (t) => (t.tags.includes('kind:place') ? 0 : /^(station|colony)$/.test(tag(t, 'kind')) ? 1 : 2);
  const home = m.act === 'home' && w.sys.run?.at?.home; if (home && w.places[home]) { made[q.cast.world.id] = home; have.add(q.cast.world.id); q.cast.world.name = w.places[home].name; } // the home world is the place that the search found
  for (const t of q.world.things.filter((y) => !have.has(y.id) && first(y) < 2).sort((a, b) => first(a) - first(b))) made[t.id] = put(t);
  my.cast = Object.fromEntries(all.map(([k, t]) => { const id = t.id in made ? made[t.id] : put(t); return [k, { id, name: t.name, at: first(t) < 2 ? id : there(t.place), lost: false }]; }));
}
// The first tank belongs to the player, as the ship does: it is given one time (newShip). All later fuel of the employer is on credit: for the way to a mission and to each thing to find, one time for each, and for a new ship. Not more than that way needs, and not more than the vault holds
// The price of that day is a sum in credits, which the employer takes back when the mission ends, well or badly. Is it still open after LEND.fuel days, then it is a part of the debt like any other
//   my.fuel  [{ cr, until, due: it is in the debt now, kg: what is not burnt yet, each: credits for a kilogram of it }]
//   my.free  [{ kg, each }]  the mission ended, nobody asks for this fuel again while it is on board
//   my.own   the own fuel: kg that were bought and are not burnt, or below 0 the kg that were sold and not bought again
// A sum is forgiven only for fuel that was burnt or is on board. What the player sells or gives away is own fuel first. After that it is fuel of a mission: its price joins the debt. New fuel that only fills up what the player sold is a debt at once
const BURNT = new Set(['jump', 'escort jump', 'escape', 'tow', 'strike', 'xeno harvest', 'wreck', 'taken']); // all other ways out are a sale or a gift
const LITTLE = 1e-6, vault = (w) => mine(w)?.hold.nevenite || 0, tanks = (w) => Object.values(w.ships).reduce((n, S) => n + (S.own === 'me' && S.state !== 'wreck' ? S.hold.nevenite || 0 : 0), 0);
const owe = (my, cr) => { my.state = { ...my.state, debt: my.state.debt + cr }; }, whole = (n) => Math.ceil(n - LITTLE);
// kg leave the entries of the lists, in this order. Gives the kg that are not in them
function draw(my, lists, kg, each = () => {}) { for (const q of lists.flat()) { const n = Math.min(kg, q.kg); if (!(n > 0)) continue; q.kg = q.kg - n < LITTLE ? 0 : q.kg - n; kg -= n; each(q, n); } my.free = my.free.filter((q) => q.kg > 0); my.fuel = my.fuel.filter((q) => q.kg > 0 || q.cr > 0); return kg; }
function burnt(my, kg) { const own = draw(my, [my.fuel, my.free], kg); if (my.own > 0) my.own = Math.max(0, my.own - own); }
function sold(w, my, kg) {
  const lent = [...my.fuel, ...my.free].reduce((n, q) => n + q.kg, 0), short = Math.min(kg, Math.max(0, lent - tanks(w))); my.own -= kg - short; if (short < LITTLE) return;
  draw(my, [my.free, my.fuel], short, (q, n) => { let cr = whole(n * q.each); if (q.cr != null) { cr = Math.min(q.cr, cr); q.cr -= cr; } if (!q.due) owe(my, cr); });
}
function credit(w, my, x, ship, kg) {
  const S = w.ships[ship], n = Math.floor(Math.min(kg, TANK[cls(S)] - (S.hold.nevenite || 0))); if (!(n > 0) || !x.make(ship, 'nevenite', n, 'orders')) return;
  const all = worth(x, S.at, n), again = Math.min(n, Math.max(0, -my.own)), now = Math.min(all, whole(all * again / n)); if (again) { my.own += again; owe(my, now); }
  if (n > again) my.fuel.push({ cr: all - now, until: w.day + LEND.fuel, due: false, kg: n - again, each: all / n });
}
const worth = (x, at, kg) => x.ask('trade', 'quote', { at, good: 'nevenite', kg }) ?? usual(kg), usual = (kg) => Math.ceil(BASE.nevenite * kg * 1.03);
function cancel(my) { const off = my.fuel.reduce((k, q) => k + (q.due ? q.cr : 0), 0); my.free.push(...my.fuel.filter((q) => q.kg > 0).map(({ kg, each }) => ({ kg, each }))); my.fuel = []; return off; } // gives what leaves the debt
// a save of version 1. loan: from when the kilograms were counted. Until the first mission ended they were the first tank, which is the player's now. After it they were fuel for a mission. When the story had ended they were owed to nobody
function upgrade(my, w) {
  const { loan, ...rest } = my, fuel = (my.fuel || []).map((q) => ({ kg: q.cr / usual(1), each: usual(1), ...q })); if (loan?.kg >= 1 && my.state?.log?.length && !my.state.end) fuel.push({ cr: usual(loan.kg), until: w.day + LEND.fuel, due: false, kg: loan.kg, each: usual(loan.kg) / loan.kg });
  let room = tanks(w); for (const q of fuel) { q.kg = Math.min(q.kg, room); room -= q.kg; } return { ...rest, fuel, free: [], own: 0 }; // what is not on board was burnt
}
function lend(w, my, x, what, to) {
  const s = mine(w); if (!s?.at || s.state === 'wreck' || my.given.includes(what)) return; const q = s.at !== to ? way(w, s, to) : null; if (q?.no) return; // no way now: later, when there is one
  my.given.push(what); const need = q ? q.kg * 1.1 : 0, kg = Math.ceil(Math.min(TANK[cls(s)], need) - vault(w)); if (kg > 0) credit(w, my, x, w.me.ship, kg);
}
function provide(w, my, x) {
  const s = my.state; if (!s || s.end) return; if (my.cast) return lend(w, my, x, s.at, site(w, my, current(s))); const t = waiting(s, search(w)); if (!t) return;
  const step = open(w.sys.run.run, w.sys.run.state).find((q) => t === 'arrive' || q.thread === t); if (step) lend(w, my, x, `find ${step.id}`, w.sys.run.at[step.id]); // the search is a part of the campaign
}
const words = (w, my, t) => t?.replace(/\{(\w+)(\.at)?\}/g, (_, k, at) => (at ? w.places[my.cast[k].at]?.name || 'open space' : my.cast[k].name));
// the player flies to the first thing of the mission that is not only a voice
const site = (w, my, m) => { const c = my.cast[m.steps.find((s) => !m.needs[s.role].startsWith('model:@'))?.role]; return c && w.places[c.at] ? c.at : null; };
// somebody of the mission is gone. Who is there already goes on without them: often it was the player who did it. Else the mission gets another one
function lost(w, my, x, id) {
  for (const [model, p] of Object.entries(my.people)) if (p === id) { my.gone.push(model); delete my.people[model]; }
  const c = my.cast && Object.values(my.cast).filter((q) => q.id === id); if (!c?.length) return; const at = site(w, my, current(my.state)); if (at && (w.me.at === at || mine(w)?.at === at)) for (const q of c) q.lost = true; else cast(w, my, x);
}

// the cast is not true any more: a lost ship took keys of the search back, or the search moved the home world
const stale = (w, my) => { const m = current(my.state), home = w.sys.run?.at?.home; return !!my.cast && (!!waiting(my.state, search(w)) || (m?.act === 'home' && !!home && !!w.places[home] && my.cast.world.id !== home)); };

// ---------- the debt of the background. my.lender: { to, month: day of the next interest, next: day of the next request, ask: credits that they want now, until, missed, ship: the hunter, asks: what it wants }
const fresh0 = (w, bg) => ({ to: lenderOf(bg), month: w.day + LEND.month, next: w.day + LEND.month, ask: 0, until: 0, missed: 0, ship: null, asks: 0 }), dock = (w) => { const P = w.places[mine(w)?.at]; return P?.own && P.kind !== 'gate' ? P : null; };
const lowers = (my, n) => { const D = my.lender; my.state = { ...my.state, debt: Math.max(0, my.state.debt - n) }; if (D.ask > 0 && (D.ask = Math.max(0, D.ask - n)) === 0) D.missed = 0; };
function lender(w, my, x) {
  for (const q of my.fuel) if (!q.due && w.day >= q.until) { q.due = true; owe(my, q.cr); }
  const D = my.lender ??= fresh0(w, my.state.bg), H = D.ship && w.ships[D.ship]; if (D.ship && !w.sys.me?.meet && !w.fight) { if (H?.own === D.to && H.state === 'fit') x.scrap(D.ship); D.ship = null; } // the hunter flies home when it has met the player
  if (!(my.state.debt > 0)) { D.ask = D.missed = 0; D.month = D.next = w.day + LEND.month; return; }
  while (w.day >= D.month) { D.month += LEND.month; my.state = { ...my.state, debt: Math.round(my.state.debt * (1 + LEND.interest)) }; }
  if (D.ask > 0 && w.day >= D.until) { D.ask = 0; D.missed++; x.stand('me', D.to, LEND.standing, 'a payment is late'); x.say('debt.missed', { f: D.to, n: D.missed, most: LEND.missed }); }
  if (!D.ask && w.day >= D.next && dock(w)) { D.ask = Math.min(my.state.debt, Math.max(LEND.least, Math.ceil(my.state.debt * LEND.part))); D.until = D.next = w.day + LEND.month; x.say('debt.ask', { f: D.to, credits: D.ask, until: D.until }); }
  if (D.missed >= LEND.missed && !D.ship && !w.sys.me?.meet && !w.sys.me?.trip && !w.fight && mine(w)?.at != null && mine(w).state === 'fit') { const h = Object.keys(HULLS).filter((k) => HULLS[k].fleet === D.to && HULLS[k].cls === 0).sort()[0]; if (!h) return; D.ship = x.ship({ hull: h, own: D.to, at: mine(w).at, crew: HULLS[h].crew.length, name: 'Debt collector', tags: ['can:fight'] }) || null; D.asks = Math.min(my.state.debt, LEND.missed * Math.max(LEND.least, Math.ceil(my.state.debt * LEND.part))); if (D.ship) x.say('confront', { ship: D.ship, at: mine(w).at, asks: D.asks, foe: true }); }
}

export default {
  id: 'story', v: 2, up: { 1: upgrade }, after: ['map', 'war', 'me', 'run', 'leaders'], every: 1,
  start: () => ({ state: null, cast: null, people: {}, gone: [], owed: [], given: [], fuel: [], free: [], own: 0 }),
  step(w, my, x) { if (!my.state) return; lender(w, my, x);
    const S = w.sys.run?.state; if (!my.state.end && my.state.mode === 'campaign' && (S?.ended || S?.stayed)) { const end = S.ended ? 'leave' : 'stay'; my.state = { ...my.state, end, at: null, mode: end === 'stay' ? 'sandbox' : 'ended' }; my.cast = null; x.say('story.end', { end }); } // somebody ended the run without the last mission: then the story is over too
    my.owed = my.owed.filter(([f, n]) => !x.pay(f, 'me', n, 'story')); if (stale(w, my)) my.cast = null; if (!my.cast && !my.state.end) cast(w, my, x); provide(w, my, x); },
  on: { 'run.found'(w, my, x) { provide(w, my, x); },
    meet(w, my, x, e) { if (my.lender?.ship && e.ship === my.lender.ship) my.lender.missed = 0; }, // it comes one time. Three more payments must be missed before the next one
    pay(w, my, x, e) {
      if (!my.state) return; const D = my.lender; if (D?.ship && e.from === 'me' && e.to === D.to && e.why === 'toll' && e.credits === D.asks) { lowers(my, e.credits); D.asks = 0; return; } // the hunter was paid
    },
    'fuel.in'(w, my, x, e) { if (my.state && !['orders', 'first tank'].includes(e.why)) my.own += e.kg; }, 'fuel.out'(w, my, x, e) { if (!my.state) return; if (BURNT.has(e.why)) burnt(my, e.kg); else sold(w, my, e.kg); },
    'place.lost'(w, my, x, e) { lost(w, my, x, e.place); },
    // the leaders took the office away: from now on no text speaks to a leader
    'office.lost'(w, my, x, e) { if (my.state?.leads === e.f) my.state = { ...my.state, leads: null, set: { ...my.state.set, 'office-lost': true } }; },
    'ship.lost'(w, my, x, e) { lost(w, my, x, e.ship); }, 'person.gone'(w, my, x, e) { lost(w, my, x, e.person); } },
  acts: {
    begin(w, my, x, q) {
      const { bg, family, save, sandbox = false, faction = null, wakeAtFactionPort = false } = q || {};
      if (my.state) return { ok: false, why: 'This game has begun already.' }; if (w.sys.me?.trip || !w.me.at) return { ok: false, why: 'Finish your trip first.' }; if (!Object.hasOwn(BACKGROUNDS, bg ?? '')) return { ok: false, why: 'Choose a background.' }; if (family && !Object.hasOwn(BACKGROUNDS[bg].families || {}, family)) return { ok: false, why: 'Choose one of the four families.' }; const old = save == null ? null : readSave(JSON.stringify(save)); if (old && !old.ok) return { ok: false, why: old.why };
      const s = my.state = begin({ bg, family, save: old?.save, seed: w.seed }); if (sandbox) { s.mode = 'sandbox'; s.at = null; }
      const portFac = wakeAtFactionPort && faction ? faction : s.own;
      const at = Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === portFac) || Object.keys(w.places).find((p) => w.places[p].own === portFac) || Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === s.own) || w.me.at || Object.keys(w.places)[0], had = w.money.me ?? 0;
      x.set('me', { faction: s.own }); my.lender = fresh0(w, bg); newShip(w, my, x, s, at, true); if (s.money !== had) must(s.money > had ? x.pay(null, 'me', s.money - had, 'start') : x.pay('me', null, had - s.money, 'start'), 'your first money');
      for (const f of F) { const d = w.sys.leaders?.C ? s.standing[f] * TEN : s.standing[f] * TEN - stands(w, f); if (d) x.stand(f, 'me', d, 'start'); } x.say('story.begin', { bg, faction: s.own, body: s.body, leaders: s.leaders, maker: s.ship.includes('/') ? s.ship.slice(0, 3) : null }); cast(w, my, x); provide(w, my, x); return { ok: true };
    },
    // any part of the debt, at each port
    repay(w, my, x, { credits = Infinity } = {}) {
      const debt = my.state?.debt || 0, D = my.lender; if (!debt || !D) return { ok: false, why: 'You have no debt.' }; if (w.sys.me?.meet) return FIRST; if (w.sys.me?.trip || !dock(w)) return { ok: false, why: 'You can pay in a port.' }; if (typeof credits !== 'number' || !(credits >= 1)) return { ok: false, why: 'How much?' };
      const n = Math.floor(Math.min(credits, debt, w.money.me || 0)); if (!(n > 0) || !x.pay('me', purse(w, D.to), n, 'debt')) return { ok: false, why: 'You have no money.' }; lowers(my, n); if (!my.state.debt) x.stand('me', D.to, 2, 'a debt was paid'); return { ok: true, credits: -n, debt: my.state.debt };
    },
    end(w, my, x, r) {
      r ??= {};
      const m = my.state && current(my.state), l = links(w, x); if (!m) return { ok: false, why: 'There is no mission now.' }; if (waiting(my.state, l)) return { ok: false, why: 'First follow the traces to the end.' };
      if (!mine(w)) return { ok: false, why: 'You have no ship.' }; if (!w.me.at) return { ok: false, why: 'You are on your way.' }; if (w.sys.me?.meet) return { ok: false, why: 'First answer the ship in front of you.' }; if (!my.cast || stale(w, my)) cast(w, my, x);
      const to = site(w, my, m); if (to && w.me.at !== to) return { ok: false, why: `Fly to ${w.places[to].name} first.` };
      const a = fresh(w, my.state), b = finish(a, r, l); if (b === a) return { ok: false, why: options(a)[r.choice]?.why || 'Choose one of the options.' }; if (b.refused !== a.refused) { my.state = { ...my.state, refused: b.refused }; return { ok: false, why: options(b)[r.choice].why }; }
      const o = r?.ok !== false ? m.steps.find((q) => q.options)?.options[r.choice] : null, off = cancel(my), was = my.state.debt; apply(w, my, x, a, b, !!m.moments || b.ship !== a.ship || !!o?.ship, typeof o?.seat === 'string' ? o.seat : 'campaign'); my.state = { ...b, debt: Math.max(0, b.debt - off) + my.state.debt - was }; /* a new ship can bring fuel that is a debt at once */ if (my.lender) my.lender.ask = Math.min(my.lender.ask, my.state.debt); if (b.end) cancel(my); /* the last mission: nobody is left to take a sum back */ my.cast = null; const how = b.log.at(-1).ok; x.say('story.mission', { id: m.id, how }); x.say('quest.done', { quest: m.id, how: how ? 'done' : 'failed', reward: Math.max(0, b.money - a.money) }); if (!b.end) cast(w, my, x); // the next mission is there at once
      provide(w, my, x);
      return { ok: true, ...(b.days > a.days && { days: b.days - a.days }), ...(r.ok !== false && r.choice !== undefined && { mission: m.id, choice: r.choice }) };
    },
  },
  // my?: another system can ask before this one has started
  // mode: for the run (join-run.js). After a leave it is still 'campaign', because that end is New Game+
  asks: {
    mode: (w, my) => (!my?.state ? w.options?.mode || 'sandbox' : my.state.mode === 'campaign' || my.state.end === 'leave' ? 'campaign' : 'sandbox'), state: (w, my) => my?.state && { bg: my.state.bg, of: my.state.of, own: my.state.own, body: my.state.body, leads: my.state.leads, skills: my.state.skills, mode: my.state.mode, debt: my.state.debt }, peace: (w, my, { a, b }) => my?.state?.pairs[pair(a, b)] === 'peace',
    runSave: (w, my, q = {}, x) => { const raw = q?.save == null ? null : readSave(typeof q.save === 'string' ? q.save : JSON.stringify(q.save)), base = raw?.ok ? raw.save : freshRun(), ended = !!x?.ask('run', 'ended', {}) || my?.state?.end === 'leave'; if (!ended) return base; const campaign = !!x?.ask('run', 'campaign', {}) || my?.state?.end === 'leave', pts = Number.isFinite(q?.points) ? q.points : (x?.ask('crew', 'points', {}) ?? 0) + Math.max(my?.state?.points || 0, base.points || 0); return nextRun(base, { points: pts, unlocked: Array.isArray(q?.unlocked) ? q.unlocked : [], campaign }); } },
  fight(w, my, x, setup) { if (my.state) setup.story = gets(fresh(w, my.state)); }, // { wit, orders, hull, crew, strength }: for the side of the player
  view(w, my) {
    const s = my.state; if (!s) return { begin: Object.entries(BACKGROUNDS).map(([id, b]) => ({ id, faction: b.faction, name: b.name, who: b.who, reason: b.reason, strength: b.strength, burden: b.burden, families: b.families ? Object.keys(b.families) : null })) };
    const m = current(s), lent = my.fuel.filter((q) => !q.due), base = { bg: s.bg, name: BACKGROUNDS[s.bg]?.name || s.bg, mode: s.mode, faction: s.of, leads: s.leads, claim: s.claim, debt: s.debt, terms: promises(s.bg), lender: s.debt > 0 && my.lender ? { who: my.lender.to, ask: my.lender.ask, until: my.lender.until, missed: my.lender.missed, most: LEND.missed } : null, end: s.end, fuel: lent.length ? { credits: lent.reduce((n, q) => n + q.cr, 0), until: Math.min(...lent.map((q) => q.until)) }: null }; const waits = waiting(s, search(w)); if (!m || waits || !my.cast) return { ...base, mission: null, waits }; const f = fresh(w, s), t = (y) => words(w, my, y);
    return { ...base, mission: { id: m.id, title: t(m.title), place: m.place, at: site(w, my, m), goal: m.goal || null, lost: Object.keys(my.cast).filter((k) => my.cast[k].lost), also: (m.also || []).filter(([c]) => holds(f, c)).map(([, y]) => t(y)), steps: m.steps.map((q) => ({ do: q.do, text: t(q.text), who: m.needs[q.role].startsWith('model:@') ? my.cast[q.role].name : null })), options: options(f).map((o) => { const c = price(f, o.i); return { ...o, text: t(o.text), why: t(o.why), cost: { ...c, ...(c.bond && { bond: my.cast[c.bond].name }) } }; }), battle: m.moments ? m.moments.filter((q) => !q.only || q.only === s.bg).map((q) => q.moment) : null, play: asPlay(m, f) } };
  },
};
// the words after a choice, for the screen: act end gives { mission, choice }. Before the act, because then the names are still there: after(w, my, i)
export const after = (w, my, i) => words(w, my, mission(my.state.at).steps.find((q) => q.options).options[i].then);
