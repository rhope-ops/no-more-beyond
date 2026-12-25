// Rescue in the one world (contract: docs/tasks/westerlund-world.md). The rules stay in rescue.js. No drawing. Tests: join-rescue.test.mjs
// my: { call: the drift of the player or null, debts: [{ to, cr }], losses, by: who took the last ship, group: who sat in the pods, calls: people of others in pods, signs: { hex: what the player looked for }, done }
// It says: employer { faction } · rescued { who, by, fee, end } · rescue.fact { do, of, to, who, site, seen } for the leaders · converted { faction, body } · pod.people { people } for the crew system · call.done { at } · confront { ship, at } when a call was a trap
import { earned } from './backgrounds.js';
import * as R from './rescue.js';
import * as D from './rescue-data.js';
import { rel } from './game-core.js';
import { point, hexAt, content, apart, parse, fieldOf, EDGE } from './game-hex.js';
import { way, burn, cls, mass } from './game-map.js';
import { newShip, START, TANK, CREW, welcome, FIRST } from './game-me.js';
import { called } from './ship-names.js';
import { HULLS, NAMES } from './intel-data.js';
export const FEE = 6000, DROP = 140, FUEL = 60, BUY = 120, CREDIT = 4e5, SCALE = 40, STEP = 1.2e9, NEAR = 5;       // samples. FEE: a tow, cr. DROP: for each kg of nevenite that somebody brings, more than any port pays. FUEL: for each kg in the tank of the ship on loan. BUY: cr for a kg, the most that a port asks. CREDIT: cr of debt at which no tug to a chosen place comes any more; the tow to the next port always does. SCALE: m of the map for one m of rescue.js, between two bodies. STEP: the same for one hex inside a field. NEAR: hexes, how far a trap waits
const KIND = { nmb: 'xeno', jsn: 'cyborg', cng: 'body', mma: 'tissue', asi: 'machine' }, sys = (w, at) => (hexAt(w, at) ? parse(hexAt(w, at)).y : null), here = (w, at) => { const y = sys(w, at); return Object.keys(w.places).filter((p) => w.places[p].system === y); };
const far = (w, a, b) => { const p = point(w, a) || [0, 0, 0], q = point(w, b) || p; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
// the nearest port of this star system that lets the player in. The employer always does. When there is none: any port of somebody here, because work and a way out are there too
// Not a place of the player: nobody there sends a tug or lends a ship
const harbourAll = (w, at) => here(w, at).filter((p) => w.places[p].own && !['pir', 'me'].includes(w.places[p].own) && w.places[p].kind !== 'gate').sort((a, b) => far(w, at, a) - far(w, at, b));
export const harbour = (w, at, test = () => true) => { const l = harbourAll(w, at).filter((p) => test(p)); return l.find((p) => welcome(w, p) || w.places[p].kind === 'capital' && w.places[p].own === w.me.faction); };
// the nearest port of people with whom this body can live
const fits = (w, my, at) => harbourAll(w, at).find((p) => D.lives(who(w, my), w.places[p].own));
const sells = (w, p) => (w.places[p]?.store.nevenite || 0) * .5; // kg that a port sells at one time (buy() in game-trade.js)
// who gets the money for a service at this place. At a place of the player, or in the open, somebody from the nearest port does it: a payment from the player to the player costs nothing
export const tugOf = (w, at) => { const f = w.places[at]?.own; if (f && f !== 'me' && f !== 'pir') return f; const p = harbour(w, at) || harbourAll(w, at)[0]; return w.places[p]?.own || (f === 'me' ? w.me.faction : 'spc'); };
// kg of nevenite that are missing for the shortest way out, after all that can be bought here. 0 or less: the ship can leave. Infinity: no way at all
// A way inside the field costs nothing, so the other ports of the field count for what they sell
export const lacks = (w, s) => { const f = fieldOf(hexAt(w, s.at)), have = s.hold.nevenite || 0, room = TANK[cls(s)] - have, l = here(w, s.at).filter((p) => p !== s.at).map((p) => [p, way(w, s, p)]).filter(([, q]) => !q.no), least = Math.min(...l.filter(([, q]) => q.kg > 0).map(([, q]) => q.kg)), ports = [s.at, ...l.filter(([p, q]) => !q.kg && fieldOf(w.places[p].hex) === f).map(([p]) => p)].filter((p) => welcome(w, p) && w.places[p].own !== 'me'); return least - have - Math.max(0, ...ports.map((p) => Math.floor(Math.min(room, sells(w, p))))); };
// the place and the ears for rescue.js, out of what is really there
export function skyOf(w, at, { by = null, day = w.day } = {}) {
  const y = sys(w, at), hex = hexAt(w, at), c = content(w, hex), P = point(w, at), d = (q) => { const h = hexAt(w, q); return Math.max(1e9, fieldOf(h) === fieldOf(hex) ? apart(h, hex) * STEP : far(w, at, q) / SCALE); }, hops = (a, b) => (a === b || !w.places[b] ? 0 : Math.max(1, Math.ceil(far(w, a, b) / EDGE / .4))), own = (f) => here(w, at).filter((p) => w.places[p].own === f && w.places[p].kind !== 'gate'), ears = [];
  for (const s in w.ships) { const S = w.ships[s]; if (S.at == null || S.state !== 'fit' || S.own === 'me' || S.own === 'xft' || sys(w, s) !== y) continue; const pirate = S.own === 'pir', f = pirate ? HULLS[S.hull]?.fleet : S.own; if (!D.FLEETS.includes(f)) continue; const near = S.at === at && S.own === by; ears.push({ id: s, f, what: 'ship', cls: cls(S), sees: cls(S) ? 1400000 : 90000, d: near ? 3e4 : d(s), pirate, ...(near && { winner: true }) }); }
  ears.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)); ears.length = Math.min(ears.length, 24); for (const p of here(w, at)) { const q = w.places[p]; if (D.FLEETS.includes(q.own) && q.kind !== 'gate') ears.push({ id: p, f: q.own, what: 'station', cls: 2, sees: 1400000, d: d(p) }); }
  const lord = w.places[at]?.own; return { seed: `${w.seed}/${day}/${at}`, at: { site: at, owner: lord === 'me' ? null : lord ?? null, rocks: c.kind === 'rocks' ? 6 : 0, dust: c.dust || 0, sun: 1361 / Math.max(.3, Math.hypot(...P) / 1.5e11) ** 2, fall: 0, climb: 0 }, ears, war: (a, b) => rel(w, a, b) === 'war', hops, bases: own, refuge: harbour(w, at) || here(w, at).find((p) => w.places[p].own && w.places[p].own !== 'me') || here(w, at)[0] };
}
// the body stays when the player serves somebody else. Only a conversion changes it
const KINDS = (w, my) => my.body || KIND[w.me.faction] || 'person';
export const who = (w, my) => R.player({ kind: KINDS(w, my), faction: w.me.faction, cr: Math.floor(w.money.me || 0), stand: Object.fromEntries(D.FLEETS.map((f) => [f, (w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0) / 100])), losses: my.losses, day: w.day });
const crowd = (w, my) => my.group || { fleet: w.me.faction, n: CREW, dead: [], boats: [0, 1, 2, 3, 4].map((k) => ({ ...R.pod(`pod${k}`, w.me.faction, 3, Array.from({ length: k < 4 ? 3 : 2 }, (_, i) => ({ i: k * 3 + i, kind: KINDS(w, my), hurt: false }))), me: k === 0 })) };
// the drift of this call: the same call and the same choices give the same drift
export function drift(w, my) { const c = my.call; return R.drift(c.sky ? { ...skyOf(w, c.at, { by: c.by, day: c.day }), ears: c.sky } : skyOf(w, c.at, { by: c.by, day: c.day }), structuredClone(crowd(w, my)), who(w, my), { plan: [{ day: 0, mode: c.quiet ? 'quiet' : 'call' }], choose: (o) => !c.no.includes(o.day) }); }
const plan = (w, my) => { const c = my.call, r = drift(w, my); c.r = JSON.parse(JSON.stringify({ ...r, log: undefined })); const o = r.asleep ? null : r.shown; c.to = o?.to ?? r.to; c.by_ = r.by; c.fee = o?.cr ?? r.cr; c.days = Math.max(1, Math.round(r.day + (o?.way ?? r.way))); };
const tells = (w, x, d) => x.say('rescue.fact', JSON.parse(JSON.stringify({ do: d.do, of: d.of, to: d.to, who: d.who, site: d.site ?? null, seen: d.seen })));
// the leaders keep the standing: then they get the fact, and nobody counts it two times
export const feel = (w, x, f, by, why, fact) => { if (!f || f === 'xft') return; if (fact) tells(w, x, fact); if (w.parts.leaders == null || !fact) x.stand('me', f, by, why); };
const owe = (my, to, cr) => { if (!(cr > 0)) return; const d = my.debts.find((q) => q.to === to); if (d) d.cr += Math.ceil(cr); else my.debts.push({ to, cr: Math.ceil(cr) }); }, debt = (my) => my.debts.reduce((n, d) => n + d.cr, 0);
// the ways on that the player has. A story keeps the faction of the player, so nobody is converted in a campaign
// a call or a debt out of a save of the first version has no drift and no name
const wake = (w, my) => { for (const d of my.debts) d.to ??= w.me.faction; const c = my.call; if (c && !c.r) { my.call = { at: c.at, day: w.day, by: null, quiet: false, no: [], sky: skyOf(w, c.at).ears }; plan(w, my); } return my; };
const ways = (w, my) => (my.call ? R.onward(who(w, my), my.call.r).filter((o) => o.id !== 'become' || !my.call.tale) : []);
const best = (w, l) => ['pay', 'thank', 'owe', 'favor', 'ransom', 'exchange', 'decline', 'walk', 'breakout', 'serve'].map((k) => l.find((o) => o.id === k)).find((o) => o && (o.id !== 'pay' || (w.money.me || 0) >= 2 * o.cr));

// ---- a call that lies in this hex: of people whose ship was lost here, or one that the seed put there. A trap needs a ship near that closes it; without one it is only an empty call
const wolf = (w, k, wants = () => true) => Object.keys(w.ships).filter((s) => { const S = w.ships[s]; return S.at != null && S.state === 'fit' && (S.own === 'pir' || S.own === 'mma' && rel(w, 'me', 'mma') === 'war') && apart(hexAt(w, s), k) <= NEAR && wants(s); }).sort((a, b) => apart(hexAt(w, a), k) - apart(hexAt(w, b), k))[0];
export function signal(w, my) {
  const s = w.ships[w.me.ship], k = s?.at != null ? hexAt(w, s.at) : null; if (!k) return null; const real = my.calls.find((c) => c.hex === k), lies = content(w, k).find === 'signal'; if (!real && !lies) return null; const day = real ? real.day : 0;
  let c, i = 0; do [c] = R.calls({ seed: `${w.seed}/${k}/${i}`, at: { site: k, sun: 50, fall: 0, climb: 0, dust: 0, rocks: 0 } }, { n: 1, day }); while (!real && c.f === 'mma' && i++ < 20); /* the Reach does not call for help */ const near = wolf(w, k); if (real) c = { ...c, f: real.f, people: Math.min(c.people, real.n), trap: false, by: null, pirates: false, until: real.until, boat: { ...c.boat, fleet: real.f, who: c.boat.who.slice(0, real.n) } }; else c.until = w.day; /* the signs belong to the call, not to who is near now */ c.d = 1e9;
  for (const q of my.signs[k] || []) c = q === 'scan' ? R.scan(c) : R.listen(c); return { call: c, hex: k, near, real };
}

const fresh = () => ({ call: null, debts: [], losses: 0, by: null, group: null, calls: [], signs: {}, done: 0, body: null, lent: [] });
export default {
  id: 'rescue', v: 2, up: { 1: ({ debt: cr = 0, ...old }) => ({ ...fresh(), ...(cr > 0 && { debts: [{ to: null, cr }] }), ...old }) }, after: ['me', 'crew', 'leaders'], every: 1, // version 1: { call, debt, done } of the stand-in, or the present form
  start: () => fresh(),
  step(w, my, x) {
    wake(w, my);
    if (my.settling) {
      const q = my.settling, s = w.ships[q.ship];
      if (!s || w.me.ship !== q.ship || s.at !== q.port) delete my.settling;
      else {
        if (!welcome(w, s.at)) {
          const alt = harbour(w, s.at, (p) => p !== s.at) || harbourAll(w, s.at).find((p) => p !== s.at && D.lives(who(w, my), w.places[p].own)) || harbourAll(w, s.at).find((p) => p !== s.at);
          if (alt) {
            x.halt(q.ship, alt);
            q.port = alt;
            if (!welcome(w, alt)) {
              const f = w.places[alt]?.own;
              if (f) feel(w, x, f, Math.max(0, -5 - (w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0)), 'your work for them', { do: 'favor', of: f, seen: [f] });
            }
          }
        }
        if (w.day >= q.until) delete my.settling;
      }
    }
    for (const c of my.calls.filter((q) => w.day > q.until)) { const s = skyOf(w, c.hex, { day: c.day }), r = R.fate(s, { boat: R.pod('call', c.f, Math.max(2, c.n), Array.from({ length: c.n }, (_, i) => ({ i, kind: KIND[c.f] || 'person', hurt: false }))), f: c.f, people: c.n, id: c.hex, trap: false }); if (r.by && r.end !== 'dead') x.say('rescued', { who: c.f, by: r.by, fee: r.cr || 0, end: r.end }); if (my.signs[c.hex]) x.say('call.passed', { at: c.hex, ship: c.ship || null, f: c.f }); }
    my.lent = my.lent.filter((s) => w.ships[s]); my.calls = my.calls.filter((q) => w.day <= q.until); for (const k in my.signs) if (!my.calls.some((c) => c.hex === k) && hexAt(w, w.me.ship) !== k) delete my.signs[k];
  },
  on: {
    'fight.end'(w, my, x, e) {
      my.group = null;
      if (e.mine && w.me.ship) {
        const q = e.ships?.[w.me.ship]?.rescue?.boats;
        if (q && (e.lost.includes(w.me.ship) || e.taken.includes(w.me.ship))) my.group = q;
        const left = (e.after?.adrift || []).map((p) => ({ ...p, fleet: p.fleet === 'pir' ? p.built : p.fleet })).filter((p) => p.state === 'left' && p.fleet && D.FLEETS.includes(p.fleet) && p.fleet !== 'me');
        if (left.length && my.calls.length < 12) {
          const hex = hexAt(w, e.place);
          if (hex && !my.calls.some((c) => c.hex === hex)) {
            my.calls.push({ hex, f: left[0].fleet, ship: null, n: left.length, day: w.day, until: w.day + 3 + Math.floor(x.r() * 9) });
          }
        }
      }
    }, // who sat in which pod, from the fight that the player saw, plus adrift people left behind
    'ship.lost'(w, my, x, e) { if (e.own === 'me') { my.by = e.by; return; } if (!e.pods || e.own === 'pir' || !D.FLEETS.includes(e.own) || e.at == null || my.calls.length >= 12) return; const hex = hexAt(w, e.at); if (hex && !w.places[e.at] && !my.calls.some((c) => c.hex === hex)) my.calls.push({ hex, f: e.own, ship: e.ship || null, n: 1 + Math.floor(x.r() * 5), day: w.day, until: w.day + 3 + Math.floor(x.r() * 9) }); },
    'ship.taken'(w, my, x, e) { if (e.was === 'me') my.by = e.own; },
    call(w, my, x, e) { if (e.who !== 'me') return; my.call = { at: e.at, day: w.day, by: my.by, quiet: false, no: [] }; my.call.sky = skyOf(w, e.at, { by: my.by }).ears; my.by = null; if (x.ask('story', 'mode', {}) === 'campaign') my.call.tale = true; plan(w, my); }, // the ears of this day: later the ships are elsewhere, and the player can still choose
    year(w, my, x) { for (const d of my.debts) { d.cr = Math.ceil(d.cr * (1 + D.FEE.year)); feel(w, x, d.to, -2, 'an open debt', { do: 'debt-broken', of: d.to, seen: [d.to] }); } },
  },
  acts: {
    // go with the ones who come, and take one of the ways on. Without a name: the usual one
    wait(w, my, x, { way: id } = {}) {
      const c = wake(w, my).call; if (!c) return { ok: false, why: 'You are not in a pod.' }; const l = ways(w, my), o = id && !c.r.pirate /* whatever the player says to a thief */ ? l.find((q) => q.id === id) : best(w, l) || l.find((q) => q.sure && !q.cr); if (!o) return { ok: false, why: 'This way is not open.' }; let boss = null; const P = who(w, my), r = c.r, Q = R.take(P, r, o.id, { seed: `${w.seed}/${c.day}` }), paid = P.cr - Q.cr, to = r.pirate ? 'pir' : r.by;
      if (paid > 0) x.pay('me', to, paid, 'rescue'); for (const d of Q.debts) owe(my, d.to, d.cr); for (const f in Q.stand) if (Q.stand[f] !== P.stand[f]) feel(w, x, f, Math.round((Q.stand[f] - P.stand[f]) * 100), 'after a rescue', Q.deeds.at(-1)); if (Q.faction !== P.faction) { my.body = Q.kind; x.set('me', { faction: Q.faction }); x.say('converted', { faction: Q.faction, body: Q.kind }); }
      const port = w.places[Q.site]?.own !== 'me' && (welcome(w, Q.site) || w.places[Q.site]?.own === w.me.faction) ? Q.site : harbour(w, Q.site) || harbour(w, c.at) || fits(w, my, c.at) || r.refuge, work = Q.faction !== P.faction ? 0 : R.start({ ...Q, ship: null })[0].id === 'work' ? R.start({ ...Q, ship: null })[0].days : R.start({ ...Q, ship: null }).find((q) => q.id === 'work').days, days = Math.round(Q.day - P.day + work), s = newShip(x, port, undefined, called(w.seed, `s${w.n + 1}`, w.me.faction)); if (!welcome(w, port)) { const f = w.places[port]?.own; if (f) { feel(w, x, f, Math.max(0, -5 - (w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0)), 'your work for them', { do: 'favor', of: f, seen: [f] }); if (!c.tale && Q.faction === P.faction && D.lives(P, f)) { my.body = P.kind; x.set('me', { faction: f }); x.say('employer', { faction: f }); boss = f; } } } /* no port in this star system takes the player: then those who took them in are the new employer */ x.make(s, 'nevenite', START.nevenite / 2, 'loan'); if (work) my.lent.push(s); if (work) owe(my, w.places[port].own, START.nevenite / 2 * FUEL); /* the ship is on loan and paid with work, what is in its tank is owed */ x.set('me', { ship: s });
      const n = (f) => r.fates.filter((q) => q === f).length; x.say('rescued', { who: 'me', by: r.by, fee: paid, end: r.end }); my.losses = Q.losses; my.done++; my.call = null; my.group = null; if (days > 0) my.settling = { ship: s, port, until: w.day + days }; return { ok: true, days, end: r.end, home: n('home'), dead: n('dead'), taken: n('taken'), said: `${r.pirate ? 'The ship was stolen, and so are your credits.' : paid ? `They took ${paid} credits.` : 'They took nothing.'} ${o.says}. ${work ? `You work ${work} days, and then you fly a small ship on loan.` : 'Your new people give you a ship.'}${boss ? ` You work for ${NAMES[boss]} from now on.` : ''}` };
    },
    // no to this offer. Somebody else comes, or the last finder at the end of the air
    refuse(w, my, x) { const c = wake(w, my).call; if (!c) return { ok: false, why: 'You are not in a pod.' }; if (!c.r.ask || c.r.asleep) return { ok: false, why: 'They do not ask you.' }; void x; c.no.push(c.r.day); plan(w, my); return { ok: true, said: 'They go on. You wait.' }; },
    silent(w, my) { const c = wake(w, my).call; if (!c) return { ok: false, why: 'You are not in a pod.' }; if (c.quiet || c.no.length) return { ok: false, why: 'The call is out already.' }; c.quiet = true; plan(w, my); return { ok: true, said: 'You switch the beacon off. Only the heat of the pod can be seen now.' }; },
    // a ship that cannot fly any more is towed to the next port that takes it, also from a port that has no nevenite to sell. Where no other port takes it, somebody brings the nevenite for one jump. It costs, also as a debt
    // to: the player names the place. A tug pulls the ship there when it cannot come there itself with what it has and what it can buy here now. The price goes with mass and way
    tow(w, my, x, { to: goal } = {}) {
      const s = w.ships[w.me.ship]; if (w.sys.me.meet) return FIRST; if (w.sys.me.trip) return { ok: false, why: 'The jumps of your trip are paid. Fly on, or stay here first.' }; if (s && s.state !== 'fit') return { ok: false, why: 'Your ship is in the yard.' }; const q = goal != null && goal !== s?.at ? pull(w, my, goal, x.ask('story', 'mode', {}) === 'campaign') : tug(w); if (q.no) return { ok: false, why: q.no };
      if (q.to) { const own = tugOf(w, q.to), cr = q.credits ?? FEE; if (!x.pay('me', own, cr, 'tow')) owe(my, own, cr); x.go(w.me.ship, q.to, q.days); return { ok: true, days: q.days, credits: -cr }; }
      const own = tugOf(w, s.at); x.make(w.me.ship, 'nevenite', q.kg, 'loan'); owe(my, own, q.credits); return { ok: true, days: q.days, kg: q.kg, said: `Somebody brings you ${q.kg} kg of nevenite. You owe for it.` };
    },
    // the last way out of everything: leave the ship. Then the usual call begins
    abandon(w, my, x) { const s = w.ships[w.me.ship]; if (w.sys.me.meet) return FIRST; if (!s || s.at == null) return { ok: false, why: 'Not now.' }; x.lose(w.me.ship, 'abandoned', { pods: true }); return { ok: true, said: 'You are in the pod, and it calls.' }; },
    repay(w, my, x, { credits = Infinity } = {}) { wake(w, my); let left = Math.floor(Math.min(credits, debt(my), w.money.me || 0)), all = 0; if (!(left > 0)) return { ok: false, why: debt(my) ? 'You have no money.' : 'You have no debt.' }; for (const d of my.debts) { const n = Math.min(left, d.cr); if (n <= 0 || !x.pay('me', d.to, n, 'debt')) continue; d.cr -= n; left -= n; all += n; if (d.cr <= 0) feel(w, x, d.to, 2, 'a debt was paid', { do: 'debt-paid', of: d.to, seen: [d.to] }); } my.debts = my.debts.filter((d) => d.cr > 0); return { ok: true, credits: -all }; },
    // ---- the calls of others
    listen: (w, my) => sign(w, my, 'listen', 0), scan: (w, my) => sign(w, my, 'scan', 1),
    answer(w, my, x, { how = 'free' }) {
      if (w.sys.me.meet) return FIRST; const q = signal(w, my); if (!q) return { ok: false, why: 'Nobody calls.' }; if (!['free', 'fee', 'rob', 'leave'].includes(how) && !(/^hand:/.test(how) && D.FLEETS.includes(how.slice(5)) && how.slice(5) !== q.call.f)) return { ok: false, why: 'This is not possible.' }; const c = q.call, P = { ...who(w, my), day: Math.min(w.day, c.until) }, a = R.answer(P, c, how), got = how === 'rob' ? a.cr : earned(w, a.cr), near = a.trap ? wolf(w, q.hex, (s) => w.ships[s].own !== 'pir' || x.ask('pirates', 'toll', { ship: s }) !== 0) : null; /* pirates who want nothing from the player lay no trap */
      if (q.real) my.calls = my.calls.filter((k) => k !== q.real); else x.mark(q.hex, { done: true }); delete my.signs[q.hex]; x.say('call.done', { at: q.hex, ship: q.real?.ship || null, f: c.f, how }); if (a.trap && !near) return { ok: true, days: 1, saved: 0, said: 'Nobody is there. The call came from a machine.' }; if (a.trap) { x.say('confront', { ship: near, at: q.hex }); return { ok: true, trap: true, said: 'It was a trap.' }; }
      if (a.cr > 0) { const f = how.startsWith('hand:') ? how.slice(5) : c.f; if (how === 'rob' || !x.pay(f, 'me', got, 'thanks')) x.pay(null, 'me', got, how === 'rob' ? 'from the pod' : 'thanks'); } for (const f in a.P.stand) if (a.P.stand[f] !== P.stand[f]) feel(w, x, f, Math.round((a.P.stand[f] - P.stand[f]) * 100), 'people in a pod', { ...a.P.deeds.at(-1), site: q.hex, seen: [f] });
      if (a.saved) x.say('rescued', { who: c.f, by: 'me', fee: got, end: how }); if (a.hire.length) x.say('pod.people', { people: a.hire }); return { ok: true, days: how === 'leave' ? 0 : 1, f: c.f, credits: got, saved: a.saved, said: how === 'leave' ? 'You fly on.' : a.saved ? `${a.saved} of ${c.people} people are on board.` : 'Nobody is alive there.' };
    },
  },
  asks: { lent: (w, my, { ship }) => my.lent.includes(ship), tow: (w, my, { to }) => pull(w, my, to), days: (w, my) => my.call?.days ?? null, debt: (w, my) => debt(my), signal: (w, my) => !!signal(w, my) },
  // after a fight that the player saw: who gets into which pod, and what the crew system needs: home or dead for each place in the crew. Who does not get out of a lost ship is dead
  look(battle, side, id, setup) { void setup; const S = battle.sides[side], o = battle.over; if (!o || o.winner == null || o.winner === side || /leaves|breaks off/.test(o.how)) return null; const g = R.boats(S, { seed: id }), out = new Set(g.boats.filter((b) => b.kind === 'pod').flatMap((b) => b.who.map((q) => q.i))), J = (v) => (Number.isFinite(v) ? v : 1e12); return { fate: S.crew.map((_, i) => (out.has(i) ? 'home' : 'dead')), boats: { fleet: g.fleet, n: g.n, dead: S.crew.map((_, i) => i).filter((i) => !out.has(i)), boats: g.boats.filter((b) => b.kind === 'pod').map((b) => ({ ...b, me: !!b.me, o2: J(b.o2), J: J(b.J), ice: J(b.ice) })) } }; },
  view(w, now) {
    const my = now.call && !now.call.r ? wake(w, structuredClone(now)) : now, c = my.call, s = w.ships[w.me.ship], q = s && !w.sys.me.trip ? tug(w) : { no: '' }, g = s ? signal(w, my) : null;
    return { debt: debt(my), debts: my.debts, tow: q.no != null ? null : { days: q.days, credits: q.to ? FEE : q.credits, kg: q.kg || 0, to: q.to || null },
      call: c && { at: c.at, to: c.to, by: c.by_, fee: c.fee, days: c.days, silent: c.quiet, asks: !!c.r.ask && !c.r.asleep, asleep: !!c.r.asleep, end: c.r.asleep ? c.r.end : c.r.shown.end, says: c.r.says, ways: c.r.pirate ? R.onward(who(w, my), { ...c.r, end: c.r.shown.end, cr: c.r.shown.cr }).filter((o) => o.id !== 'become' || !c.tale).map(way0) : ways(w, my).map(way0) },
      signal: g && { f: g.call.f, people: g.call.people, odds: Math.round(g.call.odds * 100) / 100, signs: g.call.signs.map(({ text, yes }) => ({ text, yes })), listened: (my.signs[g.hex] || []).includes('listen'), scanned: (my.signs[g.hex] || []).includes('scan') } };
  },
};
const way0 = (o) => ({ id: o.id, says: o.says, days: o.days, cr: o.cr, sure: o.sure, debt: o.debt || 0 });
const sign = (w, my, what, days) => { if (w.sys.me.meet) return FIRST; const q = signal(w, my); if (!q) return { ok: false, why: 'Nobody calls.' }; const l = my.signs[q.hex] ??= []; if (l.includes(what)) return { ok: false, why: 'You know that already.' }; l.push(what); return { ok: true, days }; };
// a tug to a place that the player names: { to, days, credits } or { no }
function pull(w, my, to, tale = false) { // tale: a campaign can give a large ship to a player without money, so there the credit has no end
  const s = w.ships[w.me.ship], P = w.places[to]; if (s?.at == null) return { no: 'You need no tow here.' }; if (!P || P.system !== sys(w, s.at)) return { no: 'No tug goes there.' }; if (P.own && rel(w, 'me', P.own) === 'war') return { no: 'No tug goes to your enemies.' }; if (!tale && debt(my) >= CREDIT) return { no: 'You owe too much. First pay a part of it.' };
  const q = way(w, s, to), have = s.hold.nevenite || 0, price = w.places[s.at] && welcome(w, s.at) ? BUY : Infinity, more = q.no ? Infinity : q.kg - have; if (!q.no && (more <= 0 || (more <= Math.min(sells(w, s.at), TANK[cls(s)] - have) && more * price <= (w.money.me || 0)))) return { no: 'You can fly there yourself.' };
  const n = Math.max(1, Math.ceil(far(w, s.at, to) / EDGE / .4)); return { to, days: 6 + 6 * n, credits: Math.round(D.TOW.tug * n * (mass(s) / 1e4) ** .8 / 100) * 100 };
}
// what a tug can do here: { to, days } or { kg, days, credits } or { no }
function tug(w) {
  const s = w.ships[w.me.ship]; if (s?.at == null) return { no: 'You need no tow here.' }; const port = welcome(w, s.at), need = lacks(w, s); if (port && !(need > 0)) return { no: 'You need no tow here.' }; const other = (p) => p !== s.at, to = harbour(w, s.at, (p) => other(p) && sells(w, p) >= 2 * burn(s)) || harbour(w, s.at, (p) => other(p) && !port); // a port without nevenite only when the ship lies in the open
  if (to) return { to, days: 12 }; const kg = Number.isFinite(need) ? Math.ceil(need) + 1 : 0; return kg > 0 ? { kg, days: 12, credits: FEE + kg * DROP } : { no: 'Nobody answers.' };
}
