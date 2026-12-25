// The player and the pirates: meet, pay, refuse, fight, trade, hire, join, lead, take in deserters, inform. And what the own crew thinks of it. Pure. Tests: pirates-player.test.mjs
//   const me = newMe({ power, ships, cr })       plain data. ships: how many the player brings. known: people know the face of the player (no false name)
//   choices(P, W, L, g, me) -> [{ do, ok, cost, why }]      what can be done with this group now, and the price of it BEFORE it is done
//   act(P, W, L, g, me, what, o) -> { ok, says, deeds, ... }   does it. deeds: [{ kind, to, site, size, near }] in the words of leaders-know.js; the caller gives each to deed(C, war, d), or to tellFor() below when there are no leaders yet
//   crewSays(people, kind, o)                    what each of the own people thinks: mood up or down, and why
// Money moves between me.cr and g.cr, never out of nothing. A group remembers the player in g.knows: -3 (enemy) to 3 (one of us)
import { MOST, FOOD, SUPPLY } from './pirates-data.js';
import { HULLS } from './intel-data.js';
import { lead, heads, strength, trait, looks, roll, say, part, split, end, fate, worthOf, cut, styleOf, fightShips } from './pirates.js';
import { tell, reward, settle } from './law.js';
import { LAW } from './law-data.js';
export const newMe = (o = {}) => ({ power: 1, ships: 1, cr: 20000, hold: 0, group: null, known: true, ...o });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), r100 = (x) => Math.round(x / 100) * 100, cls = (s) => HULLS[s.hull].cls;
const knows = (g, me) => g.knows?.[me.id || 'player'] || 0, learn = (g, me, n) => { (g.knows ??= {})[me.id || 'player'] = clamp(knows(g, me) + n, -3, 3); };
const ofWhom = (g) => [...g.hold].sort((a, b) => b.worth - a.worth)[0]?.f ?? null;
// what they want from the player before a fight, and whether they dare. They look at the ships of the player, not at the truth behind them
export function demand(P, W, g, me) { const own = strength(W, g), c = lead(g), dare = own > me.power * (1.1 - trait(c, 'dare')); return { dares: dare && knows(g, me) < 2 && !g.hired, cr: r100(clamp(.12 * (1 + trait(c, 'greed')) * (me.cr + me.hold), 500, 60000)), own }; }
const HIRE = 6, TRADE = .3; // times the supplies of a day; share of the worth at which they sell stolen goods to somebody who pays at once
// the player paid what they asked (the meeting is a thing of the joined game)
export const shot = (g, me) => learn(g, me, -1); // the player fired first
export function tolled(P, g, me, cr) { g.cr += cr; g.dry = P.day; learn(g, me, .5); say(P, 'player paid', { g: g.id, cr }); }
// who pays the most for this group, and what the player gets for it. W.pays(f, cr): what this faction pays the player for a reward of cr (join-pirates.js). The text and the claim both ask here
const PAYERS = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic', 'asi'], pays = (W, f, cr) => (W.pays ? W.pays(f, cr) : cr);
const best = (P, W, L, g) => PAYERS.map((f) => { const cr = reward(L, f, { looks: looks(g) }, P.day); return { f, cr, gets: pays(W, f, cr) }; }).sort((a, b) => b.gets - a.gets)[0];
export function choices(P, W, L, g, me) {
  if (g.over || !g.ships.length) return []; // it ended or joined another one
  const d = demand(P, W, g, me), c = lead(g), k = knows(g, me), mine = me.group === g.id, l = [], put = (what, ok, cost, why = '') => l.push({ do: what, ok, cost, why }); const day = g.ships.reduce((n, s) => n + SUPPLY[cls(s)], 0);
  if (!mine) { put('fight', true, 0, d.own > me.power ? 'They are stronger.' : 'You are stronger.'); put('pay', d.dares && me.cr >= d.cr, d.cr, d.dares ? 'They let you go for this.' : 'They ask for nothing.'); put('refuse', d.dares, 0, 'They may attack.'); }
  put('trade', worthOf(g) > 0 && k > -2 && me.cr > 0, r100(worthOf(g) * TRADE), `Goods that were taken from ${ofWhom(g) ?? 'nobody'}. The owner calls it robbery.`);
  put('hire', !mine && !g.hired && k > -2 && me.cr >= r100(day * HIRE * 10) && !(trait(c, 'home') < 0 && k < 0), r100(day * HIRE * 10), 'For 10 days, for one job. What they do is also yours.');
  put('join', !mine && !me.group && k >= 1 && heads(g) + me.ships <= MOST && !g.hired, 0, heads(g) + me.ships > MOST ? `A group has at most ${MOST} ships.` : k < 1 ? 'They do not trust you yet.' : 'You take a share and a part of the guilt.');
  put('lead', mine && g.boss !== 'player' && k >= 2, 0, 'The others vote. Who leads now will not forget it.'); put('leave', mine, 0, 'You keep your ship.');
  put('take in', !g.gave && k > -2 && (g.food < FOOD.low || trait(c, 'home') > 0) && !g.boss, 0, 'Deserters who want to serve on your ship. Their old faction wants them back.');
  const { gets } = best(P, W, L, g); put('inform', !mine && !g.told && gets > 0, 0, g.told ? 'You told it already.' : gets ? `You get ${gets} cr for them.` : 'Nobody pays for them.'); return l;
}
export function act(P, W, L, g, me, what, o = {}) {
  const c = choices(P, W, L, g, me).find((x) => x.do === what); if (!c) throw new Error(`No choice "${what}" here.`); if (!c.ok) return { ok: false, says: c.why, deeds: [] }; const r = roll(P, 'me', g.id, what), done = (says, x = {}) => ({ ok: true, says, deeds: [], ...x }), boss = lead(g);
  if (what === 'fight') return done('They turn towards you.', { fight: { ships: fightShips(g), style: styleOf(g), group: g.id } }); // then beaten() below, with what the fight left
  if (what === 'pay') { me.cr -= c.cost; tolled(P, g, me, c.cost); return done(`${boss.name} takes the money and goes.`); }
  if (what === 'refuse') { learn(g, me, -.5); const real = r() < .45 + trait(boss, 'dare') + trait(boss, 'harsh') * .2; return real ? done('They attack.', { fight: { ships: fightShips(g), style: styleOf(g), group: g.id } }) : done('They look at your ship for a long time, and go.'); }
  if (what === 'trade') { const f = ofWhom(g), all = worthOf(g), cost = Math.min(me.cr, c.cost), k = cost / c.cost, part = (q) => g.hold.map((h) => ({ f: h.f, worth: h.worth * q, ...(h.goods && { goods: cut(h.goods, q) }) })), hold = part(k); g.hold = k >= 1 ? [] : part(1 - k); me.cr -= cost; me.hold += all * k; g.cr += cost; learn(g, me, .75 * Math.min(1, cost / 6000)); return done('The goods change ships in the dark.', { goods: hold, cost, deeds: [{ kind: 'smuggle', to: f, site: g.at, size: clamp(all * k / 40000, .3, 2) }] }); }
  if (what === 'hire') { me.cr -= c.cost; g.cr += c.cost; g.hired = { by: 'player', until: P.day + 10 }; learn(g, me, .5); say(P, 'hired', { g: g.id }); return done(`${boss.name} works for you for 10 days.`); }
  if (what === 'join') { g.with = { ships: me.ships, power: me.power }; me.group = g.id; learn(g, me, .5); say(P, 'player joined', { g: g.id }); return done('You fly with them now.', { deeds: [] }); }
  if (what === 'lead') { const yes = r() < .4 + .15 * knows(g, me) + (me.power > strength(W, g) / 2 ? .2 : 0) - (trait(boss, 'home') < 0 ? .15 : 0); if (yes) { g.boss = 'player'; say(P, 'player leads', { g: g.id }); return done('They follow you.'); } learn(g, me, -.5); if (g.ships.length > 1 && r() < .5) split(P, W, g, g.ships.find((s) => s.id === g.lead)); return done('They do not follow you.', { lost: true }); }
  if (what === 'leave') { leave(P, g, me); return done('You go your own way.'); }
  if (what === 'take in') { const s = [...g.ships].sort((a, b) => trait(g.caps[b.id], 'home') - trait(g.caps[a.id], 'home'))[0], n = 1 + Math.floor(r() * 4), f = s.stolen.f; g.gave = P.day; learn(g, me, .5); return done('They bring one bag each.', { people: Array.from({ length: n }, (_, i) => ({ f, kind: boss.kind, seed: `${g.id}/${P.day}/${i}`, record: 'desertion', why: s.stolen.why })), deeds: [{ kind: 'serve', to: null, site: g.at, size: .3 }], from: s.id, hides: f }); } // once for each group. from: the ship that has so many people less, the caller counts them. hides: when this faction finds them on board, it is a desertion that the player covers
  if (what === 'inform') { const { f, cr } = best(P, W, L, g), went = !!W.send?.(f, g.at, cr); g.told = f; learn(g, me, -3); say(P, 'informed', { g: g.id, f }); return done(went ? 'Ships are on the way. The money comes when it is done.' : 'They write it down.', { claim: { f, cr, g: g.id } }); } // the money is paid when claimOf() says 'due'
}
export function leave(P, g, me) { g.with = null; if (g.boss === 'player') g.boss = null; g.order = null; me.group = null; }
// what the group did today while the player flies with it, leads it or pays it (g.did) is a deed of the player too
export const shareOf = (g, me, last = g.did, f = last?.f) => (!last || !['robbed', 'paid', 'beaten off'].includes(last.how) ? { deeds: [], cr: 0 } : { cr: 0, deeds: [{ kind: last.how === 'robbed' ? 'rob' : 'attack', to: f, site: g.at, size: clamp((last.worth || last.cr || 5000) / 40000, .3, 2.5), hid: !me.known }, ...(last.dead ? [{ kind: 'kill', to: f, site: g.at, size: 1, hid: !me.known }] : [])] });
// the share of a leader or a member: by ships, one time in SHARE days. The rest stays with the group
export const SHARE = 30;
export function takeShare(g, me, day) { const x = Math.max(0, g.cr - 4000) * me.ships / heads(g); if (me.group !== g.id || x < 100 || day - (g.shared ?? -SHARE) < SHARE) return 0; g.shared = day; g.cr -= x; me.cr += x; return x; }
// after a fight by hand. lost: ids of the ships of the group that are out. taken: the player keeps the ship, so the caller owns it from now on. spared: the people went into the boats
export function beaten(P, W, L, g, me, { lost = [], taken = [], spared = true } = {}) { const out = { ships: [], deeds: [], cr: 0 }; for (const id of lost) { const s = g.ships.find((x) => x.id === id); if (!s) continue; for (const f of Object.keys(LAW)) { const cr = reward(L, f, { looks: [s.stolen.look] }, P.day); if (cr) { out.claims = [...(out.claims || []), { f, cr }]; settle(L, f, { looks: [s.stolen.look] }); } } const from = s.stolen.f; if (taken.includes(id)) { g.ships = g.ships.filter((x) => x !== s); delete g.caps[id]; out.ships.push(Object.assign(s, { stolen: null, wasOf: from })); if (g.lead === id) g.lead = g.ships[0]?.id ?? null; } else part(P, W, g, s, 'wreck', { end: 'destroyed' }); out.deeds.push({ kind: spared ? 'help' : 'destroy', to: from, site: g.at, size: .6 }); } if (!g.ships.length) { if (!g.over) end(P, g, 'destroyed'); } else learn(g, me, -2); return out; }
// what a promise of a reward is worth now: 'open', 'due' (the group was caught or destroyed) or 'void' (it ended in another way). A group that joined another one is followed
export const claimOf = (P, c) => { const { how } = fate(P, c.g); return !how ? 'open' : how === 'caught' || how === 'destroyed' ? 'due' : 'void'; };
// without leaders-know.js: the deed goes to the law under the name of the player
const CRIME = { rob: 'robbery', attack: 'attack', kill: 'killing', destroy: 'killing', smuggle: 'smuggling' };
export const tellFor = (P, W, L, me, d) => (CRIME[d.kind] && d.to ? tell(L, W, { id: `me${++P.ids}`, crime: CRIME[d.kind], victim: d.to, site: d.site, look: me.look ?? null, name: d.hid ? null : 'player', worth: 0, quiet: d.kind === 'smuggle', left: d.kind === 'smuggle' ? false : undefined }) : 0);

// ---- the own crew. people: [{ name, f: faction it comes from, traits: words of TRAITS or of the crew session }]. to: whom it was done to. at: the faction of the player, whose law the crew grew up with
const DEEDS = { pay: { proud: -.3, careful: .2, says: 'We paid pirates.' }, hire: { honest: -.1, greedy: .1, stubborn: .1, crime: 'demand', says: 'Pirates work for us.' }, trade: { greedy: .3, honest: -.2, crime: 'smuggling', says: 'We bought what others were robbed of.' }, join: { greedy: .2, bold: .2, homesick: -.4, kind: -.3, crime: 'robbery', says: 'We are pirates now.' }, rob: { greedy: .4, bold: .1, kind: -.4, honest: -.2, crime: 'robbery', says: 'We robbed a crew like ourselves.' }, kill: { kind: -.6, cold: .1, crime: 'killing', says: 'They could not fight back.' }, enslave: { kind: -.9, honest: -.4, cold: .1, crime: 'slavery', says: 'There are people in the hold.' }, 'take in': { homesick: .2, kind: .3, proud: -.2, stubborn: .2, crime: 'desertion', says: 'Deserters eat at our table.' }, fight: { bold: .2, kind: .1, careful: -.1, says: 'One pirate less.' }, spare: { kind: .3, cold: -.2, says: 'We let them go into the boats.' }, inform: { proud: -.2, honest: .1, stubborn: -.2, says: 'We sold them.' } };
// mood: -1 to 1, to add to the mood of the crew session. Law of the home faction, own traits, and whether it hit the own people
export function crewSays(people, kind, { to = null } = {}) { const D = DEEDS[kind]; if (!D) throw new Error(`No opinion about "${kind}".`); return people.map((p) => { const law = D.crime ? -(LAW[p.f]?.grave[D.crime] || 0) * .12 : 0, own = to === p.f ? -.35 : 0, self = (p.traits || []).reduce((n, t) => n + (D[t] || 0), 0), was = p.record === 'desertion' && kind === 'take in' ? .3 : 0, mood = clamp(law + own + self + was + (kind === 'fight' || kind === 'spare' ? .1 : 0), -1, 1); return { name: p.name, mood: Math.round(mood * 100) / 100, why: own ? 'They were our own people.' : Math.abs(self) >= Math.abs(law) ? D.says : D.crime ? `At home this is a crime. ${D.says}` : D.says, leaves: mood < -.6 }; }); }
