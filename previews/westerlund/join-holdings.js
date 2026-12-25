// Holdings in the one world: places that the player founds, feeds, defends and can lose (contract: docs/tasks/westerlund-world.md, plan: docs/tasks/westerlund-holdings.md). Rules: holdings.js, numbers: hold-data.js
// my: { H: { place: holding }, ruins: { place: { what, day } }, band: { crew, f } or null: settlers on board of the ship of the player, home: [{ ship, port, f }] freighters on their last way, duel: the holding for which the player fights now, news: [] }
// A holding: { what, crew: text of Crew, hp, born, hit, paid, job: { what, need, left, work, done } or null, flag, watch: 'quiet' | 'open', arms, buyer, sends: day of the last try to get a freighter (0: none is wanted), charter: { ship, port, f, since } or null, ask: a question or null, claimed, cap: credits that the leader may still spend on goods this month, now, last: { in, out }, why }
// It says: holding.made { place, what } · holding.ask { place, what, by, credits } · holding.robbed { place, by, worth } · holding.lost { place, why }
import { Crew, DEPT, LEADER } from './people.js';
import { recruit } from './staff.js';
import { traitsOf } from './traits.js';
import { worked, payday, due, dock, payroll, pulse } from './mood.js';
import { STAFF } from './doctrine.js';
import { HULLS, STYLE, NAMES } from './intel-data.js';
import { might } from './intel.js';
import { BASE } from './eco-data.js';
import { gather as gatherFight } from './play-world.js';
import { rel } from './game-core.js';
import { plan } from './join-crew.js';
import { whole, plain, list, own as has } from './join-safe.js';
import { cls, way } from './game-map.js';
import { left as spaceFor } from './space.js';
import { pass } from './game-gates.js';
import { TANK, FIRST, room, welcome } from './game-me.js';
import { hexAt, apart, content, placesAt, fieldOf, parse } from './game-hex.js';
import * as D from './hold-data.js';
import { ground, labour, hands, toil, pace, part, smelt, eats, full, lasts, most, defence, demand, sum, clip, goods } from './holdings.js';
const { EVERY, KINDS, DANGER } = D, no = (why) => ({ ok: false, why }), mine = (w) => { const s = w.ships[w.me.ship]; return s?.own === 'me' && s.state === 'fit' ? s : null; }, at = (w) => mine(w)?.at ?? null, t = (kg) => `${Math.ceil(kg / 1000).toLocaleString('en-US')} t`, cash = (w) => Math.max(0, Math.floor(w.money.me || 0));
const read = (H) => Crew.load(H.crew), WORD = { plate: 'plate', parts: 'machine parts', supplies: 'supplies', food: 'food', electronics: 'electronics' };
const tell = (w, my, p, say) => { my.news.unshift({ day: w.day, place: p, say }); my.news.length = Math.min(my.news.length, 16); };
const price = (w, x, H, g) => (H?.buyer && x.ask('trade', 'price', { at: H.buyer, good: g })) || BASE[g] || 0, worth = (w, x, p, H) => sum(goods(w.places[p].store), ([g, kg]) => kg * price(w, x, H, g));
const spend = (w, x, H, to, cr, why) => { if (!(cr > 0) || !x.pay('me', to, cr, why)) return false; H.now.out += Math.round(cr); return true; };
const boss = (w, H) => H.flag || w.me.faction, nameOf = (f) => (f === 'pir' ? 'Pirates' : NAMES[f] || f);
// the person who leads: the head of the command, else the best that is there
const chief = (c) => { const l = [...c.id.keys()].filter((i) => c.fit(i)); return l.find((i) => c.role[i] === LEADER && DEPT[c.dept[i]] === 'command') ?? l.sort((a, b) => c.skill(b) - c.skill(a) || a - b)[0] ?? null; };
const limit = (x) => most(x.ask('crew', 'skill', { line: 'command' }));

// ---------- the end of things
// a freighter that has no work any more flies home. There the port takes its load and cuts it up, so no plate and no goods are gone
function free(w, my, H) { if (H.charter) my.home.push({ ship: H.charter.ship, port: H.charter.port, f: H.charter.f }); H.charter = null; }
function homeward(w, my, x) { my.home = my.home.filter(({ ship, port, f }) => { const S = w.ships[ship]; if (!S || S.own !== f || S.state === 'wreck' || !S.tags.includes('job:charter')) return false; if (S.at == null) return true; const d = S.at === port ? 0 : days(x, S.at, port); if (d) { x.go(ship, port, d); return true; } if (w.places[S.at]) for (const [g, kg] of goods(S.hold)) x.move(ship, S.at, g, kg); if (S.at === port) { x.make(S.at, 'plate', D.CHARTER.plate * D.CHARTER.back, 'a freighter is cut up'); } x.scrap(ship); return false; }); }
function fall(w, my, x, p, why) { const H = my.H[p]; free(w, my, H); for (const [g, kg] of goods(w.places[p].store)) x.use(p, g, kg * .5, 'lost with the holding'); my.ruins[p] = { what: H.what, day: w.day }; delete my.H[p]; tell(w, my, p, `${w.places[p].name} is lost: ${why}`); x.raze(p, why); x.say('holding.lost', { place: p, why }); x.stop('holding'); }

// ---------- five days of one holding
function build(w, my, x, p, H, c) {
  const J = H.job; if (!J) return ''; for (const [g, kg] of goods(J.left)) { const n = Math.min(kg, w.places[p].store[g] || 0); if (n > 0 && x.use(p, g, n, 'building')) J.left[g] = kg - n; } const all = sum(Object.values(J.need), (n) => n), miss = goods(J.left).filter(([, kg]) => kg >= 1), here = 1 - sum(miss, ([, kg]) => kg) / all;
  J.done = Math.min(J.work * here, J.done + hands(c) * pace(c.faction) * EVERY); if (!miss.length && J.done >= J.work - 1e-6) { H.what = J.what; H.job = null; x.say('holding.made', { place: p, what: H.what }); tell(w, my, p, `The ${KINDS[H.what].name.toLowerCase()} is ready.`); x.stop('holding'); return ''; }
  return miss.length && J.done >= J.work * here - 1e-6 ? `The building waits for ${miss.map(([g, kg]) => `${t(kg)} of ${WORD[g] || g}`).join(', ')}.` : '';
}
function work2(w, my, x, p, H, c) {
  const P = w.places[p], force = labour(c, KINDS[H.what].people) * (H.watch === 'quiet' ? D.QUIET : 1) * clip(H.hp * 1.4, 0, 1);
  if (H.what === 'farm') {
    if (full(H, P.store) >= .98) return 'The store is full.';
    x.make(p, 'food', Math.round(D.FARM.food * EVERY * force), 'farm');
    x.make(p, 'supplies', Math.round(D.FARM.supplies * EVERY * force), 'farm');
    return '';
  }
  if (H.what === 'refinery') {
    let any = false;
    for (const r of ['ore', 'ice']) {
      const kg = Math.min(P.store[r] || 0, Math.round(D.REFINE[r] * EVERY * force));
      if (kg > 1 && x.use(p, r, kg, 'refinery')) {
        any = true;
        for (const [g, n] of goods(smelt(r, kg))) x.make(p, g, Math.round(n / D.DIG.yield), 'refinery');
      }
    }
    return any ? '' : 'No ore or ice to refine.';
  }
  if (H.what === 'dock') {
    for (const id in w.ships) {
      const S = w.ships[id];
      if (S.own === 'me' && S.at === p && S.state === 'fit' && S.wear > .01) {
        if (x.use(p, 'plate', D.DOCK.plate, 'dock')) { x.use(p, 'parts', D.DOCK.parts, 'dock'); x.mend(id, D.DOCK.mend * force); }
      }
    }
    return '';
  }
  if (H.what === 'post' && w.day - (H.ping ?? -99) >= D.POST.rest) {
    const hex = P.hex, seen = Object.values(w.ships).filter((S) => S.own !== 'me' && S.state === 'fit' && S.at && (S.own === 'pir' || rel(w, 'me', S.own) === 'war') && apart(hexAt(w, S.at), hex) <= D.POST.range).length;
    if (seen) { H.ping = w.day; tell(w, my, p, `Sensors count ${seen} hostile or pirate ${seen === 1 ? 'ship' : 'ships'} near ${P.name}.`); }
    return '';
  }
  return '';
}
function dig(w, my, x, p, H, c) {
  if (['farm', 'refinery', 'dock', 'post'].includes(H.what)) return work2(w, my, x, p, H, c);
  const hand = H.what === 'camp'; if (hand && (H.job?.what === 'camp' || !('ore' in w.places[p].rock || 'ice' in w.places[p].rock))) return ''; const P = w.places[p], rock = ['ore', 'ice'].find((r) => (P.rock[r] || 0) > 1); if (!rock) { if (!H.dry) { H.dry = true; tell(w, my, p, 'The rock is used up. The people still get their pay: give the place up, or keep it as a home.'); x.stop('holding'); } return 'The rock here is used up.'; } const top = KINDS[H.what].store * (hand ? D.DIG.heap : 1); /* by hand they stop early, so that there is room for what a building needs */ if (hand && full(H, P.store) >= D.DIG.heap * .98) return ''; if (full(H, P.store) >= .98) return 'The store is full. No more goods leave than this.';
  const force = labour(c, KINDS.mine.people) * (hand ? D.DIG.hand : 1) * (H.watch === 'quiet' ? D.QUIET : 1) * clip(H.hp * 1.4, 0, 1), want = D.DIG.day[rock] * EVERY * force, spare = hand ? 0 : want * D.DIG.spare, ok = (P.store.parts || 0) >= spare, room = Math.max(0, top - sum(Object.values(P.store), (n) => n)), kg = x.dig(p, rock, Math.min(want * (ok ? 1 : .5), room)); if (ok) x.use(p, 'parts', spare, 'wear of the drills'); for (const [g, n] of goods(smelt(rock, kg))) x.make(p, g, n, 'mine'); return ok ? (!hand && labour(c, KINDS.mine.people) < .7 ? 'Too few people work here.' : '') : 'No spare parts: half speed.';
}
function live(w, my, x, p, H, c) {
  const P = w.places[p]; let why = '', hungry = false; for (const [g, kg] of Object.entries(eats(c.n, EVERY))) { const n = Math.min(kg, P.store[g] || 0); if (n > 0) x.use(p, g, n, 'people'); if (n < kg * .99) hungry = true; } if (hungry) { c.air = Math.max(-40, c.air - 6); why = 'People have too little food or water.'; }
  worked(c, { cls: 0, parts: [], crew: { length: Math.max(KINDS[H.what].least, c.n) }, home: D.HOME }, EVERY, {});
  if (w.day - H.paid >= 30) { H.paid = w.day; const all = due(c), cr = Math.min(all, cash(w)); if (cr > 0) spend(w, x, H, boss(w, H), cr, 'holding pay'); payday(c, cr); if (cr < all) why ||= 'There was not enough money for the pay.'; const q = dock(c); if (q.left.length) tell(w, my, p, `${q.left.length} left: ${hungry ? 'too little food' : cr < all ? 'no pay' : 'they do not like it here'}.`); H.last = H.now; H.now = { in: 0, out: 0 }; H.cap = Math.round(cash(w) * D.CHARTER.budget); }
  // the hull
  H.hp = Math.max(0, H.hp - D.WEAR * EVERY); const N = KINDS[H.what].need, k = Math.min(D.MEND, 1 - H.hp) * (c.n ? 1 : 0), plate = N.plate * k, parts = N.parts * k * .25; if (k > 0 && x.use(p, 'plate', plate, 'repair')) { H.hp = Math.min(1, H.hp + k * (x.use(p, 'parts', parts, 'repair') ? 1 : .5)); } else if (H.hp < .7) why ||= 'There is no plate to mend the hull.'; return why;
}

// ---------- the charter: a real freighter of the port flies between the port and the holding
const ports = (w, x) => Object.keys(w.places).filter((p) => { const f = w.places[p].own; return f && f !== 'me' && STAFF[f] && w.places[p].kind !== 'gate' && w.places[p].system && welcome(w, p) && x.ask('trade', 'price', { at: p, good: 'plate' }) != null; });
const days = (x, a, b) => x.ask('map', 'days', { from: a, to: b }), keeps = (H, c) => { const o = eats(c.n, D.RESERVE), N = KINDS[H.what].need; o.plate = (o.plate || 0) + N.plate * .06; o.parts = (o.parts || 0) + N.parts * .02 + (H.what === 'mine' ? D.DIG.day.ore * D.DIG.spare * D.RESERVE : 0); for (const [g, kg] of goods(H.job?.left || {})) o[g] = (o[g] || 0) + kg; return o; };
const spareOf = (w, x, p, H, c) => { const k = keeps(H, c); return goods(w.places[p].store).map(([g, kg]) => [g, kg - Math.max(k[g] || 0, x.ask('pirates', 'hot', { ship: p, good: g })?.kg || 0)]) /* no freighter takes stolen goods to a port */.filter(([g, kg]) => kg > 1 && BASE[g] && (x.ask('trade', 'need', { f: H.charter?.f, good: g }) || 0) > 0); }, lacks = (w, p, H, c) => goods(keeps(H, c)).map(([g, kg]) => [g, kg - (w.places[p].store[g] || 0)]).filter(([, kg]) => kg > 1);
// kg that a port still deals today. The economy says it (ask lot, event dealt); an older one does not know it, then the days since the last sale count
const lotOf = (x, f, port, g, span) => x.ask('trade', 'lot', { at: port, good: g }) ?? (x.ask('trade', 'need', { f, good: g }) || 0) * D.CHARTER.lot * span;
function sale(w, my, x, p, H, S, id, port) { // everything on board that the port takes today
  const f = w.places[port].own, span = Math.min(EVERY, w.day - (H.sold ?? -99)); if (span < 1) return; H.sold = w.day; for (const [g, all] of goods(S.hold)) { const kg = Math.min(all, lotOf(x, f, port, g, span)); if (!(kg > 1)) continue; const cr = x.ask('trade', 'quote', { at: port, good: g, kg: -kg }), net = Math.floor((cr || 0) * (1 - D.CHARTER.share)); if (net < 1 || !x.pay(f, 'me', net, 'holding sale')) continue; x.move(id, port, g, kg); x.say('dealt', { at: port, good: g, kg }); H.now.in += net; H.year += net; if (H.flag && H.flag !== 'me') spend(w, x, H, H.flag, Math.round(cr * D.FLAG), 'flag'); }
  for (const e of new Set((x.ask('war', 'eyes', { at: port }) || []).map((q) => q.f))) if (e !== f && ['trade', 'ally'].includes(rel(w, 'me', e)) && rel(w, e, f) === 'war' && !(w.day - (H.fed?.[e] ?? -99) < 30)) { (H.fed ??= {})[e] = w.day; x.stand('me', e, -1.5, 'you feed their enemy'); tell(w, my, p, `${nameOf(e)} saw your goods at ${w.places[port].name}, with their enemy.`); }
}
// a freighter from this port, or from the nearest that sends one
function hire(w, x, p, H, port) { if (H.charter) return no(H.charter.ends ? 'The old freighter still makes its last trip.' : 'A freighter flies for you already.'); if (w.day - (H.hired ?? -99) < D.CHARTER.again) return no('No port sends a new freighter so soon.'); const l = ports(w, x).filter((q) => (w.places[q].store.plate || 0) >= D.CHARTER.plate).map((q) => [q, days(x, q, p)]).filter(([, d]) => d != null).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)), to = port === undefined ? l[0]?.[0] : l.find(([q]) => q === port)?.[0]; if (!to) return no('No port there sends a freighter to you.'); const f = w.places[to].own, hull = Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0]; if (!hull || !x.use(to, 'plate', D.CHARTER.plate, 'freighter')) return no('This port has no freighter for you now.'); const s = x.ship({ hull, own: f, at: to, crew: 12, name: 'Charter', tags: ['role:trader', 'can:carry', 'job:charter'] }); H.buyer = to; H.sends = H.hired = w.day; H.charter = { ship: s, port: to, f, since: w.day }; return { ok: true, port: to, way: l.find(([q]) => q === to)[1] }; }
function haul(w, my, x, p, H, c) {
  if (!H.charter && H.sends && w.day - H.sends >= D.CHARTER.again) { H.sends = w.day; const q = hire(w, x, p, H); if (q.ok) tell(w, my, p, `The leader found a new freighter at ${w.places[q.port].name}.`); } const C = H.charter; if (!C) return; if (C.ends && w.ships[C.ship]?.at === p) { for (const [g, kg] of goods(w.ships[C.ship].hold)) x.move(C.ship, p, g, kg); free(w, my, H); H.buyer = null; return; } const S = w.ships[C.ship], end = (why) => { tell(w, my, p, why); free(w, my, H); H.sends = C.ends ? 0 : w.day; x.stop('holding'); }; if (!S || S.state === 'wreck' || !S.tags.includes('job:charter') || S.own !== C.f) { H.charter = null; H.sends = C.ends ? 0 : w.day; tell(w, my, p, 'The freighter and its load are lost.'); x.stop('holding'); return; } if (S.at == null) return; const port = C.port, gone = !welcome(w, port) || w.places[port].own !== C.f;
  if (S.at === p) { for (const [g, kg] of goods(S.hold)) x.move(C.ship, p, g, kg); /* first what the player paid for */ if (gone) return end('The port does not work for you any more. Its freighter is gone.'); let left = D.CHARTER.load; for (const [g, kg] of spareOf(w, x, p, H, c).sort((a, b) => price(w, x, H, b[0]) - price(w, x, H, a[0]) || (a[0] < b[0] ? -1 : 1))) { const n = Math.min(left, kg); if (n > 0 && x.move(p, C.ship, g, n)) left -= n; } const d = days(x, p, port); if (d != null) x.go(C.ship, port, Math.max(1, d)); return; }
  if (S.at !== port) { const d = days(x, S.at, port); if (d == null) return end('The freighter found no way back.'); x.go(C.ship, port, Math.max(1, d)); return; } if (gone) return end('The port does not work for you any more. Its freighter is gone.');
  sale(w, my, x, p, H, S, C.ship, port); if (C.ends && (!goods(S.hold).some(([, kg]) => kg > 1) || w.day - C.since >= D.CHARTER.stay + 2 * (C.way || 0))) { free(w, my, H); H.buyer = null; return; } if (goods(S.hold).some(([, kg]) => kg > 1) && w.day - C.since < D.CHARTER.stay + 2 * (C.way || 0)) return; // it waits until the port has bought all, but not for ever: the rest goes back
  const wait = sum(spareOf(w, x, p, H, c), ([, kg]) => kg), miss = lacks(w, p, H, c), short = miss.some(([g, kg]) => kg > keeps(H, c)[g] * .5); if (!(wait >= D.CHARTER.least || short || w.day - C.since >= D.CHARTER.wait && wait > 1)) return; const d = days(x, port, p); if (d == null) return; // it brings what is missing there
  for (const [g, kg] of miss) { const purse = g === 'food' || g === 'supplies' ? cash(w) * D.CHARTER.budget : Math.min(H.cap || 0, cash(w) - D.CHARTER.floor), cost = (n) => (n > 1 ? x.ask('trade', 'quote', { at: port, good: g, kg: n }) : null); let n = Math.min(kg, D.CHARTER.load / 4, (w.places[port].store[g] || 0) * .5, lotOf(x, C.f, port, g, EVERY)), cr = cost(n); if (cr > purse) { n *= Math.max(0, purse) / cr * .9; cr = cost(n); } if (cr != null && cr <= purse && spend(w, x, H, C.f, cr, 'goods for a holding')) { x.move(port, C.ship, g, n); x.say('dealt', { at: port, good: g, kg: -n }); H.cap = Math.max(0, (H.cap || 0) - cr); } } C.way = Math.max(1, d); C.since = w.day; x.go(C.ship, p, Math.max(1, d));
}

// ---------- own ships with an order. H.ships: { ship: 'guard' | 'haul' }, H.to: { ship: the other own place of a haul }
// guard: it flies to its station and stays there. haul: it brings what this place has to spare to the other place, and comes back with what is missing here. It really flies, and the jumps use nevenite of the ship or of the store
const WORTH = 2; // a haul through gates starts when its load is worth this many times the tolls, when the hold or the store at home is full, or when one of the two places is short of something that the other has
const tolls2 = (w, x, S, to) => { const q = way(w, S, to); return q.no ? 0 : sum(q.gates || [], ([a, b]) => pass(w, x, a, b).toll || 0) * 2; }; // there and back
const tanked = (w, x, s, to, from) => { const q = way(w, w.ships[s], to); if (q.no) return null; const need = Math.ceil(q.kg), own = w.ships[s].hold.nevenite || 0, more = need - own; if (more > 0 && !(w.places[from]?.own === 'me' && (w.places[from].store.nevenite || 0) >= more && x.use(from, 'nevenite', more, 'jump'))) return null; const kg = Math.min(own, need); if (kg > 0) x.use(s, 'nevenite', kg, 'jump'); return Math.max(1, Math.ceil(q.days)); };
// a ship with an order starts. Gives the days, or in words why it stays: then nothing is paid and nothing is burned
function starts(w, x, H, s, to) { const q = way(w, w.ships[s], to); if (q.no) return `there is no way. ${q.no}`;
  const tolls = (q.gates || []).map(([a, b]) => ({ a, ...pass(w, x, a, b) })), shut = tolls.find((k) => !k.ok), all = sum(tolls, (k) => k.toll); if (shut) return `the gate to ${w.places[shut.a]?.leads || 'another star'} is shut for you. ${shut.why}`; if (cash(w) < all) return `the gates on its way ask for ${all} credits.`; /* the same rule as for the ship of the player */
  const d = tanked(w, x, s, to, w.ships[s].at); if (d != null) for (const k of tolls) if (k.toll) spend(w, x, H, k.by, k.toll, 'gate toll'); return d ?? `the jumps need ${Math.ceil(q.kg)} kg of nevenite, and it has ${Math.floor(w.ships[s].hold.nevenite || 0)} kg.`; }
// why ships with an order stay where they are: { ship: reason }. One news for each, when it begins
const stays = (H) => (plain(H.stuck) ? H.stuck : (H.stuck = {})), calledOff = (H, s) => { delete H.ships?.[s]; delete H.to?.[s]; if (plain(H.stuck)) delete H.stuck[s]; };
const ordered = (w, H, what) => Object.keys(H.ships || {}).filter((s) => H.ships[s] === what && w.ships[s]?.own === 'me' && w.ships[s].state === 'fit' && s !== w.me.ship);
const onGuard = (w, p, H) => ordered(w, H, 'guard').filter((s) => w.ships[s].at === p);
function load2(w, x, s, a, b, all, dry = false) { // from the place a into the ship for the place b. all: also goods that b does not miss. dry: nothing moves; gives { cr: the usual price of the load, need: the place b has less than half of what it keeps of one of the goods, full: the hold is full, or the store here is and the other one has room }
  const S = w.ships[s], A = the(w.sys.holdings, a), B = the(w.sys.holdings, b), ca = read(A), cb = read(B), keep = keeps(A, ca), miss = Object.fromEntries(lacks(w, b, B, cb)); let free1 = Math.max(0, KINDS[B.what].store - sum(Object.values(w.places[b].store), (n) => n)), kg = 0;
  const l = goods(w.places[a].store).filter(([g]) => g !== 'nevenite' && BASE[g]).map(([g, n]) => [g, Math.min(n - (keep[g] || 0), all ? Infinity : miss[g] || 0)]).filter(([, n]) => n > 1).sort((q, r) => (miss[r[0]] ? 1 : 0) - (miss[q[0]] ? 1 : 0) || BASE[r[0]] - BASE[q[0]] || (q[0] < r[0] ? -1 : 1));
  if (dry) { const most = Math.max(0, room(S)), cram = sum(Object.values(w.places[a].store), (n) => n) > KINDS[A.what].store * .95 && free1 > KINDS[B.what].store * .05; let r = most, cr = 0, need = false; for (const [g, n] of l) { const m = Math.min(n, free1, r); if (m > 1) { free1 -= m; r -= m; cr += m * BASE[g]; need ||= miss[g] > keeps(B, cb)[g] * .5; } } return { cr, need, full: r < most * .1 || cram }; }
  for (const [g, n] of l) { const m = Math.min(n, free1, Math.max(0, room(S))); if (m > 1 && x.move(a, s, g, m)) { free1 -= m; kg += m; } } return kg;
}
function errand(w, my, x, p, H, s) {
  const S = w.ships[s], what = H.ships[s], to = H.to?.[s]; if (!S || S.own !== 'me' || S.state === 'wreck' || s === w.me.ship || x.ask('crew', 'captain', { ship: s })?.do || what === 'haul' && !the(my, to)) { calledOff(H, s); tell(w, my, p, `${S?.name || 'A ship'} has no order from here any more.`); return; }
  if (S.at == null || S.state !== 'fit') return; const fly2 = (b) => { const d = starts(w, x, H, s, b), l = stays(H); if (typeof d === 'string') { if (!l[s]) tell(w, my, p, `${S.name || 'A ship'} stays at ${w.places[S.at]?.name || 'its place'}: ${d}`); l[s] = d; return; } delete l[s]; x.go(s, b, d); };
  if (S.at !== p && S.at !== to) return fly2(p); if (what === 'guard') { delete stays(H)[s]; return; }
  const end = S.at === p ? to : p; for (const [g, kg] of goods(S.hold)) { if (g === 'nevenite') continue; const n = Math.min(kg - (x.ask('supply', 'tank', { ship: s })?.[g] || 0), KINDS[the(my, S.at).what].store - sum(Object.values(w.places[S.at].store), (q) => q)); if (n > 1) x.move(s, S.at, g, n); }
  if (S.at === p) { const l = load2(w, x, s, p, end, true, true), toll = tolls2(w, x, S, end);
    if (toll && l.cr > 0 && !l.need && !l.full && l.cr < toll * WORTH && !load2(w, x, s, end, p, false, true).need /* nothing to bring home either */) { const L = stays(H); if (!L[s]) tell(w, my, p, `${S.name || 'A ship'} waits for a better load: this one is worth ${Math.round(l.cr)} credits, and the gates ask for ${toll} credits there and back.`); L[s] = 'It waits for a better load.'; return; } }
  const kg = load2(w, x, s, S.at, end, S.at === p); if (kg > 1 || S.at !== p) fly2(end); // it waits here until there is something to bring
}

// ---------- danger: only ships that are really there
function foes(w, x, p, H) {
  const hex = w.places[p].hex, f = H.flag || 'me', out = []; for (const s in w.ships) { const S = w.ships[s]; if (S.own === 'pir' && S.at && S.state === 'fit' && apart(hexAt(w, s), hex) <= DANGER.near && !x.ask('pirates', 'rests', { ship: s }) && !x.ask('pirates', 'lets', { ship: s })) /* they rob everybody, except who is a friend of the group */ out.push({ f: 'pir', ships: [s], chance: DANGER.pirates }); } let cover = false;
  for (const q in w.places) { if (q === p || fieldOf(w.places[q].hex) !== fieldOf(hex)) continue; for (const m of x.ask('war', 'fleets', { at: q }) || []) { if (H.flag && m.f === H.flag) cover = true; if (m.f !== 'xft' && !STYLE[m.f]?.peace && m.f !== 'spc' && rel(w, m.f, f) === 'war') { const l = m.ships.filter((s) => w.ships[s]?.state === 'fit' && w.ships[s].at === q).slice(0, 3); if (l.length) out.push({ f: m.f, ships: l, chance: DANGER.fleet }); } } } return cover ? out.map((o) => ({ ...o, chance: o.chance * DANGER.cover })) : out;
}
const strong = (w, l) => sum(l, (s) => (HULLS[w.ships[s].hull] ? might(HULLS[w.ships[s].hull].fleet, { hull: w.ships[s].hull }) : .5) * (1 - w.ships[s].wear * .6)), still = (w, x, p, H) => { const A = H.ask; return A.ships.filter((s) => w.ships[s]?.state === 'fit' && w.ships[s].at && w.ships[s].own === A.by && !(A.by === 'pir' && x.ask('pirates', 'lets', { ship: s })) && (A.by === 'pir' ? apart(hexAt(w, s), w.places[p].hex) <= DANGER.near : fieldOf(hexAt(w, s)) === fieldOf(w.places[p].hex))); };
// who sees guards comes less: in the same way as with guns and people, by strength
const wary = (w, them, us) => { const B = strong(w, them), G = strong(w, us); return G > 0 ? B / (B + G) : 1; };
function threat(w, my, x, p, H, c) {
  if (H.ask) { if (w.day >= H.ask.due) decide(w, my, x, p, H, c); return; } if (w.day - H.born < DANGER.young) return;
  if (w.day - H.hit >= DANGER.rest) for (const o of foes(w, x, p, H)) { const rich = worth(w, x, p, H); if (x.r() >= o.chance * DANGER[H.watch] * (H.arms ? DANGER.armed : 1) * clip(.3 + rich / 30000, .3, 1) * wary(w, o.ships, onGuard(w, p, H))) continue; return put(w, my, x, p, H, { what: 'demand', by: o.f, ships: o.ships, credits: demand(rich, cash(w)), why: `${nameOf(o.f)} want money, or they take it.` }); }
  // who holds a place in this field wants a part from a neighbour without a flag
  if (!H.flag && H.year > 0 && w.day - H.claimed >= D.CLAIM.days) { H.claimed = w.day; const n = H.year; H.year = 0; const q = x.near(p, 'place', (P) => !!STYLE[P.own] && P.kind !== 'gate' && rel(w, 'me', P.own) !== 'war' && P.own !== 'spc'); if (q && fieldOf(w.places[q].hex) === fieldOf(w.places[p].hex)) put(w, my, x, p, H, { what: 'claim', by: w.places[q].own, ships: [], credits: Math.max(D.CLAIM.least, Math.round(n * D.CLAIM.share)), why: `${nameOf(w.places[q].own)} hold ${w.places[q].name} and want a tax from their neighbour.` }); }
}
function put(w, my, x, p, H, A) { H.ask = { ...A, day: w.day, due: w.day + EVERY }; tell(w, my, p, A.why); x.say('holding.ask', { place: p, what: A.what, by: A.by, credits: A.credits }); x.stop('holding'); }
// nobody answered: the leader does, by character
function decide(w, my, x, p, H, c) { const i = chief(c), T = i == null ? [] : traitsOf(c.id[i]).all, bold = T.some((q) => ['bold', 'hot', 'stubborn'].includes(q)), A = H.ask, pays = !bold && cash(w) >= A.credits * 2.5; tell(w, my, p, `${i == null ? 'Nobody' : c.name(i)} decided: ${pays ? 'they get the money' : 'they get nothing'}.`); settle(w, my, x, p, H, c, pays ? 'pay' : 'refuse'); }
function settle(w, my, x, p, H, c, how) {
  const A = H.ask, l = still(w, x, p, H); H.ask = null; if (A.what === 'claim') { if (how === 'pay') { spend(w, x, H, A.by, A.credits, 'tax'); return 'They are content for a year.'; } if (how === 'flag') { fly(w, x, H, A.by); return 'You fly their flag now.'; } x.stand('me', A.by, -4, 'you pay no tax'); return 'They do not forget that.'; }
  H.hit = w.day; if (l.length && how === 'pay' && spend(w, x, H, A.by, A.credits, 'demand')) return 'They take the money and go.'; if (!l.length) { tell(w, my, p, 'They are gone. They did not wait for an answer.'); return 'They are gone.'; }
  const guard = Object.keys(w.ships).filter((s) => s !== w.me.ship && w.ships[s].own === 'me' && w.ships[s].at === p && w.ships[s].state === 'fit' && HULLS[w.ships[s].hull]); let left = l; if (guard.length) { const e = x.clash([guard, l], p); if (e?.won === 0) { tell(w, my, p, 'Your ships drove them away.'); return 'Your ships drove them away.'; } left = l.filter((s) => w.ships[s]?.state === 'fit'); if (!left.length) return 'Nobody is left to attack.'; }
  const B = strong(w, left), Q = defence(H, c) + strong(w, onGuard(w, p, H).filter((s) => !HULLS[w.ships[s].hull])) /* a ship from the builder does not fight in a clash, but it is there */; if (x.r() < Q / (Q + B)) { tell(w, my, p, 'They looked at the guns and the people, and went away.'); return 'They did not dare.'; } return rob(w, my, x, p, H, c, A.by, left, B / (B + Q));
}
function rob(w, my, x, p, H, c, by, ships, k) {
  let v = 0; for (const [g, kg] of goods(w.places[p].store).sort((a, b) => (BASE[b[0]] || 0) - (BASE[a[0]] || 0))) { let left = kg * D.ROB.store * k; for (const s of ships) { const S = w.ships[s], n = Math.min(left, g === 'nevenite' ? Math.max(0, TANK[cls(S)] - (S.hold.nevenite || 0)) : spaceFor(S, g)); if (n > 0 && x.move(p, s, g, n)) { left -= n; v += n * price(w, x, H, g); } } } const hurt = D.ROB.hull[0] + (D.ROB.hull[1] - D.ROB.hull[0]) * k * x.r(); H.hp -= hurt; const l = [...c.id.keys()].filter((i) => c.fit(i)); if (l.length > 2) c.out[l[Math.floor(x.r() * l.length)]] = 10 + Math.floor(30 * x.r()); c.air = Math.max(-40, c.air - 5);
  x.say('holding.robbed', { place: p, by, worth: Math.round(v) }); tell(w, my, p, v < 1 ? `${nameOf(by)} shot at the place, but they had no room for goods.` : `${nameOf(by)} took goods for ${Math.round(v).toLocaleString('en-US')} credits. The hull is at ${Math.round(Math.max(0, H.hp) * 100)}%.`); x.stop('holding'); if (H.hp < D.DEAD) { H.crew = c.save(); fall(w, my, x, p, `${nameOf(by)} broke it.`); return 'They broke it. The people got away.'; } return 'They took a part of the store.';
}
function fly(w, x, H, f) { const was = H.flag; if (was === f) return; H.flag = f; if (f && H.ask?.what === 'claim' && H.ask.by === f) H.ask = null; if (was) x.stand('me', was, -5, 'you took their flag down'); if (f) x.stand('me', f, 3, 'their flag flies on your station'); }

// ---------- orders
const the = (my, p) => has(my.H, p), near = (w, p) => at(w) === p && !w.sys.me?.meet;
function repair(w, my) { const ok = (T) => { try { return Crew.load(T).n >= 0; } catch { return false; } }; if (!plain(my.H)) my.H = {}; if (!plain(my.ruins)) my.ruins = {}; if (!Array.isArray(my.news)) my.news = []; my.home = list(my.home); if (my.band && !ok(my.band.crew)) my.band = null; for (const p in my.H) { const H = my.H[p]; if (!w.places[p] || !plain(H) || !KINDS[H.what] || !ok(H.crew) || !Number.isFinite(H.hp)) { delete my.H[p]; continue; } if (!plain(H.now)) H.now = { in: 0, out: 0 }; if (!plain(H.last)) H.last = null; } for (const p in my.ruins) if (!w.places[p]) delete my.ruins[p]; }
export default whole({
  id: 'holdings', v: 1, up: {}, after: ['me', 'war', 'trade', 'crew', 'pirates'], every: EVERY,
  start: () => ({ H: {}, ruins: {}, band: null, news: [], home: [], duel: null }),
  step(w, my, x) {
    homeward(w, my, x);
    if (my.band) { const c = Crew.load(my.band.crew); worked(c, { cls: 0, parts: [], crew: { length: c.n }, home: null }, EVERY, {}); my.band.crew = c.save(); }
    for (const p of Object.keys(my.H)) { const H = my.H[p]; if (w.places[p]?.own !== 'me') { free(w, my, H); delete my.H[p]; if (w.places[p] && !w.places[p].own) my.ruins[p] = { what: H.what, day: w.day }; tell(w, my, p, `${w.places[p]?.name || 'A place'} is not yours any more.`); x.stop('holding'); continue; } if (H.flag) { const lives = Object.values(w.places).some((q) => q.own === H.flag); if (!lives || H.flag !== w.me.faction && ['war', 'cold'].includes(rel(w, 'me', H.flag))) { tell(w, my, p, `${nameOf(H.flag)} ${lives ? 'took their flag back.' : 'is gone.'}`); H.flag = null; x.stop('holding'); } } const c = read(H), b = build(w, my, x, p, H, c) /* first the building takes its goods, then the repair */, a = live(w, my, x, p, H, c), d = dig(w, my, x, p, H, c); H.why = a || b || d; if (c.n) delete H.empty; else if (!H.empty) { H.empty = true; tell(w, my, p, 'Nobody lives here any more.'); x.stop('holding'); } haul(w, my, x, p, H, c); for (const s of Object.keys(H.ships || {})) errand(w, my, x, p, H, s); if (H.hp < D.DEAD) { fall(w, my, x, p, 'Nobody mended the hull.'); continue; } threat(w, my, x, p, H, c); if (my.H[p]) H.crew = c.save(); }
  },
  on: {
    // you flew out to them: a demand ends only when all demanding ships are driven away
    'fight.end'(w, my, x, e) { const p = my.duel, H = p && my.H[p]; if (!e.mine || !p) return; my.duel = null; if (!H?.ask) return; if (e.won === 0) { const beat = new Set(e.sides[1] || []); H.ask.ships = (H.ask.ships || []).filter((s) => !beat.has(s)); if (!H.ask.ships.length) { H.ask = null; H.hit = w.day; tell(w, my, p, 'You drove them away.'); } else tell(w, my, p, `You beat one ship. ${H.ask.ships.length} left.`); return; } const c = read(H); settle(w, my, x, p, H, c, 'refuse'); if (my.H[p]) H.crew = c.save(); },
    arrive(w, my, x, e) { for (const p in my.H) if (my.H[p].ships?.[e.ship]) { errand(w, my, x, p, my.H[p], e.ship); return; } for (const p in my.H) if (my.H[p].charter?.ship === e.ship) { const H = my.H[p]; haul(w, my, x, p, H, read(H)); return; } },
    'ship.lost'(w, my, x, e) { if (my.band && e.own === 'me' && (!w.me.ship || w.me.ship === e.ship)) { my.band = null; tell(w, my, null, 'The settlers were on that ship. They do not come back to you.'); } }, 'ship.taken'(w, my, x, e) { if (my.band && e.was === 'me' && (!w.me.ship || w.me.ship === e.ship)) { my.band = null; tell(w, my, null, 'The settlers were taken with the ship.'); } },
    'xeno.strike'(w, my, x, e) { const H = e.place && my.H[e.place]; if (!H) return; H.hp = Math.max(.26, H.hp - .25); H.hit = w.day; tell(w, my, e.place, 'An unknown craft struck the station in silence and vanished.'); x.stop('holding'); },
  },
  acts: {
    // people who want to build something of their own. They keep the faction they come from
    gather(w, my, x, { n = 12 } = {}) { if (w.sys.me?.meet) return FIRST; const p = at(w), f = w.places[p]?.own; if (!f || !STAFF[f] || !welcome(w, p) || w.places[p].kind === 'gate') return no('Nobody here looks for new land.'); if (my.band) return no('You have settlers on board already.'); if (!Number.isInteger(n) || n < KINDS.camp.least || n > D.MOST) return no(`From ${KINDS.camp.least} to ${D.MOST} people.`); if (room(mine(w)) < n * 1000) return no('They need one tonne of room each.'); const c = recruit(plan({ hull: '', crew: n }, f), Math.floor(x.r() * 4e9)); c.own = true; const cr = Math.round(payroll(c) * D.HIRE); if (!x.pay('me', f, cr, 'settlers')) return no(`They want ${cr.toLocaleString('en-US')} credits first.`); my.band = { crew: c.save(), f }; return { ok: true, credits: -cr, people: c.n }; },
    // changes nothing: what could stand in this hex
    look(w, my) { const s = mine(w), k = s?.at && hexAt(w, s.at); if (!k) return no('Not here.'); const q = can(w, my, k); return q.why ? no(q.why) : { ok: true, ground: q.G && { rock: q.G.rock, kg: q.G.kg }, ruin: !!q.ruin, need: part(KINDS.camp.need, q.ruin ? D.AGAIN : 1), people: KINDS.camp.least }; },
    found(w, my, x, { name } = {}) {
      if (w.sys.me?.meet) return FIRST; const s = mine(w), k = s?.at && hexAt(w, s.at); if (!k) return no('Not here.'); const q = can(w, my, k); if (q.why) return no(q.why); if (Object.keys(my.H).length >= limit(x)) return no('You cannot look after more places yet. You need more Command.'); if (!my.band) return no('You need settlers. Ports that like you have some.'); const need = part(KINDS.camp.need, q.ruin ? D.AGAIN : 1), tank = x.ask('supply', 'tank', { ship: w.me.ship }) || {}, free1 = (g) => Math.max(0, (s.hold[g] || 0) - (tank[g] || 0) * D.OWN), miss = goods(need).filter(([g, kg]) => free1(g) < kg - 1e-6); if (miss.length) return no(`Your ship needs ${miss.map(([g, kg]) => `${t(kg - free1(g))} more of ${WORD[g]}`).join(', ')}${Object.keys(tank).length ? ', beside its own stores' : ''}.`);
      const title = typeof name === 'string' && name.trim() ? name.trim().slice(0, 24) : `Camp ${Object.keys(my.H).length + Object.keys(my.ruins).length + 1}`, p = q.ruin || x.place({ name: title, kind: 'holding', hex: k, own: 'me', dust: content(w, k).dust, tags: ['kind:place', 'kind:holding'], rock: q.G ? { [q.G.rock]: q.G.kg } : {} }); if (!p) return no('Nothing can stand here.'); if (q.ruin) { x.give(p, 'me'); delete my.ruins[p]; } for (const [g, kg] of goods(need)) x.move(w.me.ship, p, g, kg);
      const eaten = Object.fromEntries(goods(need).filter(([g]) => g === 'plate' || g === 'parts')), c = Crew.load(my.band.crew); my.H[p] = { what: 'camp', crew: c.save(), hp: 1, born: w.day, hit: w.day, paid: w.day, job: { what: 'camp', need: eaten, left: { ...eaten }, work: toil(eaten), done: 0 }, flag: null, watch: 'open', arms: false, buyer: null, sends: 0, charter: null, ask: null, claimed: w.day, year: 0, cap: Math.round(cash(w) * D.CHARTER.budget), now: { in: 0, out: 0 }, last: null, why: '' }; my.band = null; if (s.at !== p) x.go(w.me.ship, p, 1); return { ok: true, place: p, days: 1 }; },
    // at a port the settlers can go ashore again. They get what they earned
    dismiss(w, my, x) { const p = at(w); if (!my.band) return no('You have no settlers on board.'); if (!w.places[p]?.own || w.places[p].own === 'me' || !welcome(w, p)) return no('Only in a port that lets you in.'); const cr = Math.min(cash(w), due(Crew.load(my.band.crew))); if (cr > 0) x.pay('me', w.places[p].own, cr, 'settlers'); my.band = null; return { ok: true, credits: -cr }; },
    settle(w, my, x, { place } = {}) { const H = the(my, place); if (!H || !near(w, place)) return no('You are not there.'); if (!my.band) return no('You have no settlers on board.'); const c = read(H), b = Crew.load(my.band.crew), beds = KINDS[H.job?.what || H.what].beds; if (c.n + b.n > beds) return no(`There are beds for ${beds} people.`); c.debt += due(b); while (b.n) b.move(0, c); H.crew = c.save(); my.band = null; return { ok: true, people: c.n }; },
    build(w, my, x, { place, what } = {}) { const H = the(my, place), K = has(KINDS, what); if (!H) return no('That is not your place.'); if (!K?.from) return no('Nobody can build that here.'); if (H.job) return no('Your people build something already.'); if (H.what !== K.from) return no(`Only a ${K.from} can become that.`); if (K.ground && !K.ground.some((r) => (w.places[place].rock[r] || 0) > 1)) return no('There is no rock in this place.'); H.job = { what, need: { ...K.need }, left: { ...K.need }, work: toil(K.need), done: 0 }; return { ok: true, need: { ...K.need } }; },
    // kg over 0: from your ship to the store. Under 0: from the store to your ship
    move(w, my, x, { place, good, kg } = {}) { const H = the(my, place), s = mine(w); if (!H || !near(w, place)) return no('You are not there.'); if (!has(BASE, good) || !Number.isFinite(kg) || !kg) return no('What, and how much?'); const P = w.places[place], n = kg > 0 ? Math.min(kg, s.hold[good] || 0, KINDS[H.what].store - sum(Object.values(P.store), (q) => q)) : Math.min(-kg, P.store[good] || 0, good === 'nevenite' ? TANK[cls(s)] - (s.hold.nevenite || 0) : room(s)); if (!(n > 0)) return no(kg > 0 ? 'Nothing can be stored.' : 'Nothing can be loaded.'); if (kg > 0) x.move(w.me.ship, place, good, n); else x.move(place, w.me.ship, good, n); return { ok: true, kg: n }; },
    // rules that stay until you change them
    flag(w, my, x, { place, f = null } = {}) { const H = the(my, place); if (!H) return no('That is not your place.'); if (H.flag === f) return no('Nothing changes.'); if (f !== null && (!has(STYLE, f) || f !== w.me.faction && !['trade', 'ally'].includes(rel(w, 'me', f)))) return no('They do not give you their flag.'); fly(w, x, H, f); return { ok: true }; },
    watch(w, my, x, { place, how } = {}) { const H = the(my, place); if (!H) return no('That is not your place.'); if (how === 'armed') { if (H.arms) return no('It has guns.'); const P = w.places[place]; if (Object.entries(D.ARMS).some(([g, kg]) => (P.store[g] || 0) < kg)) return no(`The guns need ${goods(D.ARMS).map(([g, kg]) => `${t(kg)} of ${WORD[g]}`).join(' and ')} in the store.`); for (const g in D.ARMS) x.use(place, g, D.ARMS[g], 'guns'); H.arms = true; return { ok: true }; } if (how !== 'quiet' && how !== 'open') return no('Quiet, open or armed.'); H.watch = how; return { ok: true }; },
    // a freighter of a port comes by itself. port: null ends it. The port gets a quarter of each sale
    charter(w, my, x, { place, port } = {}) { const H = the(my, place); if (!H) return no('That is not your place.'); if (port === null) { if (!H.charter && !H.sends) return no('No freighter flies for you.'); H.sends = 0; if (H.charter) H.charter.ends = true; /* it sells what is on board first */ else H.buyer = null; return { ok: true }; } return hire(w, x, place, H, port); },
    answer(w, my, x, { place, how } = {}) { const H = the(my, place), A = H?.ask; if (!A) return no('Nobody asks for anything there.'); const ways = A.what === 'claim' ? ['pay', 'flag', 'refuse'] : ['pay', 'refuse', 'fight']; if (!ways.includes(how)) return no(`You can say: ${ways.join(', ')}.`); if (how === 'pay' && cash(w) < A.credits) return no(`They want ${A.credits.toLocaleString('en-US')} credits.`); if (how === 'fight') { if (!near(w, place)) return no('Your ship is not there.'); const l = still(w, x, place, H); if (!l.length) { H.ask = null; H.hit = w.day; return { ok: true, said: 'They are gone.' }; } if (!x.fight({ ...gatherFight(w, [[w.me.ship], [l[0]]], place), why: 'fight' })) return no('No fight is possible now.'); my.duel = place; return { ok: true, said: 'You fly out to them.' }; } const c = read(H), said = settle(w, my, x, place, H, c, how); if (my.H[place]) H.crew = c.save(); return { ok: true, said }; },
    leave(w, my, x, { place } = {}) { if (!the(my, place)) return no('That is not your place.'); fly(w, x, my.H[place], null); fall(w, my, x, place, 'You gave it up.'); return { ok: true }; },
    order(w, my, x, { place, ship, what = null, to } = {}) {
      const H = the(my, place); if (!H) return no('That is not your place.');
      const S = w.ships[ship]; if (!S || S.own !== 'me' || S.state !== 'fit' || ship === w.me.ship) return no('Choose another fit ship that you own.');
      if (what !== null && what !== 'guard' && what !== 'haul') return no('Choose guard, haul, or none.');
      if (what !== null) { const cap = x.ask('crew', 'captain', { ship }); if (cap?.do) return no('This ship already has an order from its captain.'); }
      const b = what === 'haul' ? (to || Object.keys(my.H).filter((q) => q !== place)[0]) : null; if (what === 'haul' && (!the(my, b) || b === place)) return no('Choose a second place that is yours. The ship flies between the two.');
      for (const q in my.H) calledOff(my.H[q], ship);
      if (what === null) return { ok: true, ship, what, said: 'It has no order from this place.' };
      if (S.at != null && S.at !== place && way(w, S, place).no) return no('There is no way from the ship to this place.');
      (H.ships ??= {})[ship] = what; if (b) (H.to ??= {})[ship] = b; const fee = b ? tolls2(w, x, { ...S, at: place }, b) : 0; errand(w, my, x, place, H, ship); const there = w.ships[ship].at === place, why = stays(H)[ship];
      return { ok: true, ship, what, said: why ? `It has the order, but it stays for now: ${why}` : what === 'guard' ? (there ? 'It guards this place. Fewer raiders come.' : 'It flies there. Then it guards the place.') : `It flies between ${w.places[place].name} and ${w.places[b].name}, when there is something to bring.${fee ? ` The gates on the way ask for ${fee} credits there and back.` : ''}` };
    },
  },
  asks: { mine: (w, my) => Object.keys(my.H), what: (w, my, { place }) => { const H = the(my, place); return H ? { what: H.what, hp: H.hp, flag: H.flag, people: read(H).n } : null; }, loud: (w, my) => Object.entries(my.H).filter(([, H]) => H.watch !== 'quiet').map(([p]) => ({ place: p, hex: w.places[p]?.hex || null })) },
  view: (w, my) => ({ band: my.band && { n: Crew.load(my.band.crew).n, f: my.band.f }, news: my.news.map((q) => ({ ...q })), ruins: Object.keys(my.ruins).map((p) => ({ place: p, name: w.places[p].name })), list: Object.entries(my.H).map(([p, H]) => { const c = read(H), i = chief(c), P = w.places[p], rock = ['ore', 'ice'].find((r) => P.rock[r] > 1); return { place: p, name: P.name, hex: P.hex, what: H.what, hull: H.hp, people: c.n, beds: KINDS[H.what].beds, full: KINDS[H.what].people, mood: Math.round(pulse(c).mood * 100), leader: i == null ? null : c.name(i), leaderMood: i == null ? null : Math.round(c.mood[i]), ships: H.ships ? { ...H.ships } : {}, to: H.to ? { ...H.to } : {}, stays: plain(H.stuck) ? { ...H.stuck } : {}, guards: onGuard(w, p, H).length, store: { ...P.store }, fill: full(H, P.store), lasts: lasts(c.n, P.store), rock: rock ? { good: rock, kg: P.rock[rock] } : null, job: H.job && { what: H.job.what, done: H.job.work ? H.job.done / H.job.work : 1, left: Object.fromEntries(goods(H.job.left)) }, flag: H.flag, watch: H.watch, arms: H.arms, port: H.charter?.port ?? null, ends: !!H.charter?.ends, month: H.last && { in: H.last.in, out: H.last.out }, why: H.why, ask: H.ask && { what: H.ask.what, by: H.ask.by, credits: H.ask.credits, why: H.ask.why, due: H.ask.due } }; }) }),
}, repair);
function can(w, my, k) { if (parse(k).b === 'o') return { why: 'In open space there is nothing to hold on to.' }; const l = placesAt(w, k), ruin = l.find((p) => has(my.ruins, p) && !w.places[p].own); if (l.length && !ruin) return { why: 'Something stands here already.' }; if (content(w, k).kind === 'body') return { why: 'Nothing can stand here.' }; if (ruin) { const r = ['ore', 'ice'].find((q) => w.places[ruin].rock[q] > 1); return { ruin, G: r ? { rock: r, kg: w.places[ruin].rock[r] } : null }; } return { G: ground(w, k) }; }
