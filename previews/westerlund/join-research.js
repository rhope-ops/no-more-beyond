// Research in the one world. The rules are in research.js, the contract in docs/tasks/westerlund-world.md. No drawing
// Each faction has a laboratory at its capital. It learns from reports, from wrecks (salvage) and from Xenoform pieces (xenotech); it shares, sells and steals. The player can rent a laboratory at a place that lets them in
// Asked by others: lead (1 to 1.05, for a fight), level (1 to 3, construction), days (share of the days of a yard), thrift (share of the nevenite of a hop), knows (ids of parts), mine (what a laboratory has done). q: { f }, f: a faction or 'me'
// Every number is a sample
import { Lab, World, improve, FIELDS, LABS, ALONE, SPREAD } from './research.js';
import { FINDS } from './xeno-lab.js';
import { PARTS } from './parts.js';
import { STRENGTH } from './strength.js';
import { HULLS } from './intel-data.js';
import { rel } from './game-core.js';
import { welcome } from './game-me.js';
import { whole, plain, list, num, own, economy } from './join-safe.js';
export const PIECE = 1000, WRECK = 2e-5, SHIP = .5;             // kg of one Xenoform piece. kg worth a study in a kg of wreck (STUDY in eco-data.js). a new ship teaches a yard as much as half a structure
export const COST = { open: 30000, person: 40, hire: 500, people: 20, most: 200 }; // credits: to open a laboratory, for a person and ten days, to hire one. people: with whom it opens
export const REWARD = { xenotech: 25000, salvage: 12, stand: 6 }; // what a faction pays for a piece, and for a kg of salvage; and how much it likes you for a piece
const finds = Object.keys(FINDS), good = new WeakSet(), fine = (o, f) => !!o && (good.has(o) || !Lab.wrong(o) && o.f === f && !!good.add(o)), /* a damaged laboratory counts as none until step() puts a new one there */ open = (my, f) => { const o = f === 'me' ? my.own?.lab : my.labs[f]; return fine(o, f === 'me' ? 'own' : f) ? Lab.of(o) : null; }, seat = (w, f) => Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === f) || null, lone = (w) => !economy(w) && !w.sys.salvage; // the economy (its id is trade) or the salvage system makes the salvage when it is there
const mine = (w) => { const s = w.ships[w.me.ship]; return s?.own === 'me' ? s : null; }, held = (w, f) => Object.values(w.places).filter((p) => p.own === f).length;
const asked = (my, f, what, none) => { const l = open(my, f); return l ? l[what]() : none; };
function learnt(my, x, f, e) { my.news.unshift({ day: e.day, f, say: e.say }); my.news.length = Math.min(my.news.length, 30); x.say('learned', { f, id: e.id, gives: e.gives }); }
function study(w, my, x, f, days) {
  const l = open(my, f); if (!l) return; l.dice = x.r; const was = l.level(), own = f === 'me', H = own ? null : seat(w, f);
  if (H && (w.places[H].store.xenotech || 0) >= PIECE && x.use(H, 'xenotech', PIECE, 'research')) l.sample(finds[Math.floor(x.r() * finds.length)], 'piece'); if (!own) l.proof.built = Math.max(0, held(w, f) - my.base[f]) + my.ships[f] * SHIP;
  const eat = (g, kg) => { if (own) { const n = Math.min(kg, my.own.kg); my.own.kg -= n; return kg ? n / kg : 1; } let left = kg; for (const p of [H, ...Object.keys(w.places).filter((q) => q !== H && w.places[q].own === f)]) { const n = Math.min(left, w.places[p]?.store[g] || 0); if (n > 0 && x.use(p, g, n, 'research')) left -= n; if (left <= 0) break; } return kg ? 1 - left / kg : 1; }; // all places of a faction are one store, as in the economy
  for (let i = 0; i < days; i++) { const e = l.step(eat, !own); if (e) learnt(my, x, f, { ...e, day: w.day }); } if (own) my.own.lab = l.state(); else my.labs[f] = l.state(); if (l.level() !== was) x.say('level', { f, level: l.level() });
}
// days of a topic with the salvage that is there now. When it is used up, people go on alone, much slower
const time = (l, t, kg) => { const need = l.price(t) * (1 - (l.part[t.id] || 0)) / l.rate(t), full = kg / Math.max(1e-9, LABS.own.kg * (l.people / 20) ** SPREAD); return Math.ceil(need <= full ? need : full + (need - full) / ALONE); };
const teach = (my, f, g) => { const l = open(my, f); if (l) { g(l); if (f === 'me') my.own.lab = l.state(); else my.labs[f] = l.state(); } };
// the complete part, put right: one sound laboratory for each faction that has a capital, and none for others
function repair(w, my) {
  const fs = [...new Set(Object.values(w.places).filter((p) => p.kind === 'capital' && p.own).map((p) => p.own))].filter((f) => LABS[f] && f !== 'own'), was = { labs: my.labs, base: my.base, ships: my.ships }, get = (k, f) => (plain(was[k]) ? own(was[k], f) : undefined), known = plain(was.labs) ? Object.keys(was.labs).filter((f) => LABS[f] && f !== 'own' && fine(was.labs[f], f)) : [];
  my.labs = {}; my.base = {}; my.ships = {}; for (const f of new Set([...known, ...fs])) { const l = get('labs', f); my.labs[f] = fine(l, f) ? l : new Lab(f, w.seed).state(); my.base[f] = num(get('base', f), 0, 1e4, held(w, f)); my.ships[f] = num(get('ships', f), 0, 1e6, 0); }
  delete my.hulls; my.news = list(my.news).filter((n) => typeof n.f === 'string' && typeof n.say === 'string').slice(0, 30); const o = my.own; if (!plain(o) || !own(w.places, o.at)) { my.own = null; return; }
  const people = Number.isInteger(o.people) ? num(o.people, 1, COST.most, COST.people) : COST.people, home = my.labs[w.me.faction] ? w.me.faction : undefined; my.own = { at: o.at, people, kg: num(o.kg, 0, 1e6, 0), paid: o.paid !== false, lab: fine(o.lab, 'own') ? { ...o.lab, people } : new Lab('own', w.seed, { home, people }).state() };
}
export default whole({
  id: 'research', v: 1, up: {}, after: ['war', 'trade', 'me', 'yard'], every: 1, // after the yard: before a fight it makes the parts better that the yard has put there
  start(w, x) { const fs = Object.values(w.places).filter((p) => p.kind === 'capital').map((p) => p.own), my = { labs: {}, own: null, base: {}, ships: {}, news: [] }; for (const f of fs) { my.labs[f] = new Lab(f, w.seed).state(); my.base[f] = held(w, f); my.ships[f] = 0; const H = seat(w, f); if (H && lone(w)) x.make(H, 'salvage', 600, 'first stock'); } return my; },
  step(w, my, x) {
    // each laboratory works in steps of 5 days, on its own day, so that no day is slow
    Object.keys(my.labs).forEach((f, i) => { if ((w.day + i) % 5 === 0) study(w, my, x, f, 5); });
    if (my.own) { if (w.day % 10 === 0) { const cr = Math.round(COST.person * my.own.people); my.own.paid = x.pay('me', w.places[my.own.at]?.own ?? null, cr, 'laboratory'); if (!my.own.paid) x.say('unpaid', { who: 'me', what: 'laboratory' }); } if (my.own.paid) { const was = my.own.lab.now; study(w, my, x, 'me', 1); if (was && !my.own.lab.now) x.stop('research'); } }
    if (w.day % 10 === 0) { const labs = Object.fromEntries(Object.keys(my.labs).map((f) => [f, open(my, f)])); if (my.own) labs.own = open(my, 'me'); const g = new World({ seed: w.seed, factions: Object.keys(my.labs), labs, dice: x.r, foes: (a, b) => rel(w, a === 'own' ? 'me' : a, b === 'own' ? 'me' : b) === 'war', pay: (a, b, cr) => x.pay(a === 'own' ? 'me' : a, b === 'own' ? 'me' : b, cr, 'knowledge') }); g.trade(); for (const f in my.labs) my.labs[f] = labs[f].state(); if (my.own) my.own.lab = labs.own.state(); for (const e of g.log) x.say('copied', { f: e.f === 'own' ? 'me' : e.f, from: e.from, id: e.id, how: e.kind, cr: e.cr }); }
  },
  on: {
    report(w, my, x, e) { teach(my, e.to, (l) => l.saw(e.about, e.src)); },
    'fight.end'(w, my, x, e) { if (!e.mine) return; const F = w.ships[e.sides[1]?.[0]], foe = my.labs[F?.own] || F?.own === 'xft' ? F.own : HULLS[F?.hull]?.fleet; /* a captured ship is ours already, and pirates fly the ships of others */ if (foe) for (const f of ['me', w.me.faction]) teach(my, f, (l) => l.saw(foe, f === 'me' ? 'fight' : 'you')); },
    'ship.made'(w, my, x, e) { if (w.day && my.ships[e.own] != null) my.ships[e.own]++; },
    // who beats a ship has the wreck. A Xenoform leaves one piece
    'ship.lost'(w, my, x, e) { const by = e.by === 'me' ? w.me.ship : seat(w, e.by); if (!by || !w.places[by] && !w.ships[by]?.at) return; const h = HULLS[e.hull], kg = (h?.tonnes ?? 4000) * 1000 * WRECK * (STRENGTH[h?.fleet]?.worth ?? 1); if (e.own === 'xft') x.make(by, 'xenotech', PIECE, 'wreck'); if (lone(w)) x.make(by, 'salvage', e.by === 'me' ? kg * .2 : kg, 'wreck'); },
    'demi.taken'(w, my, x, e) { const o = w.ships[e.ship]?.own ?? w.places[e.place]?.own; for (const f of [...Object.keys(my.labs), 'me']) teach(my, f, (l) => l.piece(e.id, f === o)); }, 'demi.gone'(w, my, x, e) { for (const f of [...Object.keys(my.labs), 'me']) teach(my, f, (l) => l.piece(e.id, false)); },
    'place.taken'(w, my, x, e) { if (my.own?.at === e.place && rel(w, 'me', e.own) === 'war') { x.say('lab.lost', { place: e.place }); my.own = null; x.stop('laboratory'); } }, 'place.lost'(w, my, x, e) { if (my.own?.at === e.place) { x.say('lab.lost', { place: e.place }); my.own = null; x.stop('laboratory'); } },
  },
  acts: {
    open(w, my, x) { const s = mine(w), P = w.places[s?.at]; if (!P || !welcome(w, s.at)) return { ok: false, why: 'Nobody gives you rooms here.' }; if (my.own) return { ok: false, why: `You have a laboratory at ${w.places[my.own.at].name}.` }; if (!x.pay('me', P.own, COST.open, 'laboratory')) return { ok: false, why: `A laboratory costs ${COST.open} credits.` }; my.own = { at: s.at, people: COST.people, kg: 0, paid: true, lab: new Lab('own', w.seed, { home: my.labs[P.own] ? P.own : w.me.faction, people: COST.people }).state() }; return { ok: true, credits: -COST.open }; },
    close(w, my) { if (!my.own) return { ok: false, why: 'You have no laboratory.' }; my.own = null; return { ok: true }; },
    hire(w, my, x, { people = 10 } = {}) { const n = Math.floor(people), o = my.own; if (!o) return { ok: false, why: 'You have no laboratory.' }; if (!(n > 0)) return { ok: false, why: 'Say how many people.' }; if (o.people + n > COST.most) return { ok: false, why: `The rooms hold ${COST.most} people.` }; if (!x.pay('me', w.places[o.at].own, n * COST.hire, 'laboratory')) return { ok: false, why: `That costs ${n * COST.hire} credits.` }; o.people += n; o.lab = { ...o.lab, people: o.people }; return { ok: true, credits: -n * COST.hire }; },
    pick(w, my, x, { topic } = {}) { if (!my.own) return { ok: false, why: 'You have no laboratory.' }; const l = open(my, 'me'), why = l.why(topic); if (why) return { ok: false, why }; l.pick(topic); my.own.lab = l.state(); return { ok: true }; },
    // goods from your hold go to your laboratory, or to the faction that owns this place. A faction pays, and it likes you for a Xenoform piece
    bring(w, my, x, { good = 'salvage', to = 'lab' } = {}) { const s = mine(w), P = w.places[s?.at]; if (!['salvage', 'xenotech'].includes(good)) return { ok: false, why: 'A laboratory cannot use this.' }; if (!P || !welcome(w, s.at)) return { ok: false, why: 'Nobody takes it here.' }; const has = s.hold[good] || 0, kg = good === 'xenotech' ? Math.floor(has / PIECE) * PIECE : Math.floor(has); if (!kg) return { ok: false, why: 'You have none of it.' };
      if (to === 'lab') { if (my.own?.at !== s.at) return { ok: false, why: 'Your laboratory is not here.' }; x.use(w.me.ship, good, kg, 'to the laboratory'); if (good === 'salvage') my.own.kg += kg; else { const l = open(my, 'me'); for (let i = 0; i < kg / PIECE; i++) l.sample(finds[Math.floor(x.r() * finds.length)], 'piece'); my.own.lab = l.state(); } return { ok: true, kg }; }
      const H = seat(w, P.own); if (!H) return { ok: false, why: 'They have no laboratory.' }; const cr = Math.round(good === 'xenotech' ? kg / PIECE * REWARD.xenotech : kg * REWARD.salvage); if (!x.pay(P.own, 'me', cr, 'research')) return { ok: false, why: 'They have no money now.' }; x.move(w.me.ship, H, good, kg); if (good === 'xenotech') x.stand('me', P.own, REWARD.stand * kg / PIECE, 'a Xenoform piece'); return { ok: true, kg, credits: cr }; },
  },
  asks: { lead: (w, my, { f }) => asked(my, f, 'lead', 1), level: (w, my, { f }) => asked(my, f, 'level', 1), days: (w, my, { f }) => asked(my, f, 'days', 1), thrift: (w, my, { f }) => asked(my, f, 'thrift', 1), knows: (w, my, { f }) => { const l = open(my, f); return l ? [...l.known] : []; }, counter: (w, my, { f, foe }) => open(my, f)?.fresh(`counter:${foe}`) ?? 0 },
  // before a fight: a faction ship is a little better, and each part of the ship of the player by what the own laboratory knows
  fight(w, my, x, setup) { for (const l of setup.sides) for (const q of l) { const own = w.ships[q.id].own, lab = open(my, own); if (!lab || !q.ship?.parts) continue; q.ship = own === 'me' ? improve(q.ship, lab) : { ...q.ship, level: (q.ship.level || 1) * lab.lead() }; } },
  view(w, my) {
    const o = { own: null, news: my.news.filter((n) => n.f === 'me' || n.f === w.me.faction || n.f === 'uic').slice(0, 12), fields: FIELDS, cost: COST, reward: REWARD }, l = open(my, 'me'), s = mine(w); if (l) { const row = (id) => { const t = l.topics[id]; return { id, field: t.field, say: t.say, kg: Math.round(l.price(t)), part: Math.min(1, l.part[id] || 0), days: time(l, t, my.own.kg), gives: (t.gives || []).map((p) => PARTS[p].name) }; }; o.own = { at: my.own.at, people: my.own.people, kg: Math.round(my.own.kg), paid: my.own.paid, now: l.now && row(l.now), open: l.open().map(row), done: Object.keys(l.done).map((id) => l.topics[id].say), lead: l.lead(), level: l.level(), hated: l.hated() }; } o.here = !!s?.at && !!w.places[s.at] && welcome(w, s.at); return o; // of other factions only what they tell: the own one, and the Combine that tells everybody
  },
}, repair);
