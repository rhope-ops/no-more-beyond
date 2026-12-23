// What a trip crosses: the ships, echoes and hunters near the player, as the sensors have them, and what the player does about each. Plan: docs/tasks/westerlund-room.md, step 1
// Nothing is made here. Each contact is a true ship of the world at its true place (whereabouts in game-map.js), or a find of the seed (game-hex.js). A hunter is a true group of pirates that hears of a rich ship and flies to its way (join-pirates.js hears `prey`)
//   acts: choose { do }: the answer to the contact in front. watch { level }: when to stop: 'all', 'some' (what matters), 'danger'
//   asks: near { hex } contacts · stops { hex } is there one that asks for an answer · open: does one wait for an answer
//   says: prey { at, days, worth } · contact.aside { hex, days, back } and contact.meet { ship } to game-me.js · contact.end { how, ok }
// Every number is a sample
import { rel } from './game-core.js';
import { grid, apart, hexAt, fieldOf, seenAs, isHex, flat, round, real } from './game-hex.js';
import { whereabouts, cls } from './game-map.js';
import { regionOf } from './game-regions.js';
import { share } from './game-stars.js';
import { NAMES } from './intel-data.js';
import { BASE } from './eco-data.js';
export const SEE = { sure: 4, some: 9 }, REST = 7, AGAIN = 40;            // hexes for a usual ship in usual space. REST: days between two stops for things that are no danger. AGAIN: days until the same ship is asked about again
const SIZE = [.8, 1.2, 1.7, 2.4], clip = (n, a, b) => Math.max(a, Math.min(b, n)), no = (why) => ({ ok: false, why }), pct = (n) => Math.round(n * 100) / 100, here = (w) => w.ships[w.me.ship]?.at ?? null;
const SHAPE = ['a small ship', 'a ship of middle size', 'a large ship', 'a very large ship'], ECHO = { wreck: 'something broken', cache: 'some small things, cold', signal: 'a weak call' };
// how far others see the player: the region, the size, a wreck on the line
const seen = (w, x, hex) => { const R = regionOf(w, hex), S = w.ships[w.me.ship]; return (R?.seen ?? 1) * SIZE[cls(S)] * (x?.ask('salvage', 'line', {}) ? 1.6 : 1); };
// the contacts near a hex. The id says nothing about its source. area: where it can be; the better the sensors have it, the smaller
export function near(w, x, hex) {
  const R = regionOf(w, hex), f = fieldOf(hex), see = R?.see ?? 1, by = new Map(), out = [];
  for (const s in w.ships) { const S = w.ships[s]; if (s === w.me.ship || S.own === 'me' || S.state !== 'fit' || S.at != null && w.places[S.at]?.own) continue; const k = whereabouts(w, s); if (!k || fieldOf(k) !== f) continue; const q = `${k}/${S.own}`; (by.get(q) || by.set(q, { k, own: S.own, l: [] }).get(q)).l.push(s); }
  for (const { k, own, l } of by.values()) { const d = apart(k, hex), big = Math.max(...l.map((s) => cls(w.ships[s]))), reach = see * (regionOf(w, k)?.seen ?? 1) * SIZE[big] * (1 + .15 * (l.length - 1)), sure = d <= 1 || d <= SEE.sure * reach * .6 ? 3 : d <= SEE.sure * reach ? 2 : d <= SEE.some * reach ? 1 : 0; if (!sure) continue; const lead = [...l].sort((a, b) => cls(w.ships[b]) - cls(w.ships[a]) || (a < b ? -1 : 1))[0], S = w.ships[lead], pir = own === 'pir';
    // a pirate flies the paint of the ship that was stolen. Only from close by it is clear that nobody of them flies here
    const flag = pir ? (sure === 3 ? null : S.hull.split('-')[0]) : own, foe = sure > 1 && (pir ? sure === 3 : rel(w, 'me', own) === 'war'); out.push({ src: lead, kind: 'ship', d, sure, n: l.length, size: big, own, foe, flag: sure > 1 ? flag : null, moves: S.at == null, to: S.at == null ? S.to : null, hex: k }); }
  if (!hex.includes('.o:')) { const r = Math.ceil(SEE.some * see); for (const k of grid(w, f)) { const d = apart(k, hex); if (d < 1 || d > r || w.hexes[k]?.seen != null) continue; const q = seenAs(w, k, hex), t = q.kind === 'something' ? 'echo' : ['wreck', 'cache', 'signal'].includes(q.kind) ? q.kind : null; if (t) out.push({ src: k, kind: 'echo', d, sure: t === 'echo' ? 1 : 2, n: 1, size: 0, own: null, foe: false, flag: null, moves: false, to: null, hex: k, what: t === 'echo' ? null : t }); } }
  return out.map((c) => ({ ...c, id: `c${Math.floor(share(`${w.seed}/${c.src}/contact`) * 1e9).toString(36)}`, looks: looks(c) })).sort((a, b) => b.foe - a.foe || a.d - b.d || (a.id < b.id ? -1 : 1));
}
function looks(c) { if (c.kind === 'echo') return c.what ? ECHO[c.what] : 'an echo that does not move'; if (c.sure === 1) return c.moves ? 'something warm that moves' : 'something warm'; const many = c.n > 1 ? `${c.n} ships, the largest is ${SHAPE[c.size]}` : SHAPE[c.size]; return `${many}${c.flag ? `, painted as ${NAMES[c.flag] || 'nobody that you know'}` : ', without a flag'}${c.moves ? ', on its way' : ', at rest'}`; }
// where it can be, for the page: one hex, or a circle whose middle is not the truth
const area = (w, c) => { const r = c.sure === 3 ? 0 : c.sure === 2 ? 1 : 3; if (!r) return { hex: c.hex, r }; const [u, v] = flat(c.hex), a = share(`${c.id}/${w.day}/a`) * 6.283, d = share(`${c.id}/${w.day}/d`) * r, k = round(fieldOf(c.hex), u + Math.cos(a) * d, v + Math.sin(a) * d); return { hex: real(w, k) ? k : c.hex, r }; };
// which one asks for an answer now, or null. No dice of its own: the same question gives the same answer
function first(w, my, x, hex) {
  if (!isHex(hex) || !w.me.ship || my.ask) return null; for (const c of near(w, x, hex)) { const was = my.heard[c.id], hunts = my.prey && c.own === 'pir' && c.d <= SEE.some; if (was != null && w.day - was < AGAIN && !(c.foe && w.day - was >= 3)) continue; if (c.foe || hunts) return { ...c, hunts }; if (my.watch === 'danger' || w.day - my.last < REST) continue; const care = my.watch === 'all' ? 1 : x.r(`${c.id}/care`); if (c.kind === 'echo' ? c.d <= 6 && care > .6 : care > (c.sure > 1 ? .6 : .8)) return c; } return null;
}
// what the player can do, with its price and its chance, at most three
function choices(w, x, c, hex) {
  const v = seen(w, x, hex), hide = clip(1.05 - .45 * v - (c.hunts ? .15 : 0), .15, .95), pass = clip(.95 - .4 * v + .05 * c.d - (c.hunts ? .3 : 0), .1, .95), round = clip(.98 - .2 * v, .5, .95), days = Math.max(1, Math.ceil(c.d / 6)), o = (what, ok, say, more = {}) => ({ do: what, ok, say, ...more });
  if (c.kind === 'echo') return [o('aside', true, 'Fly there and look.', { days: days * 2 }), o('on', true, 'It is not worth the time.')];
  if (c.foe || c.hunts) return [o('hide', true, 'Engines off, and wait until they are gone.', { days: 1, chance: pct(hide) }), o('round', true, 'A long way around them.', { days: 2, chance: pct(round) }), o('on', true, 'Fly on and hope.', { chance: pct(pass) })];
  if (c.sure === 1) return [o('wait', true, 'Watch it for a day.', { days: 1 }), o('round', true, 'A long way around it.', { days: 2, chance: pct(round) }), o('on', true, 'Fly on.', { chance: pct(clip(pass + .2, 0, .98)) })];
  return [o('call', true, 'Talk to them. All who are near can hear you.'), ...(c.moves && c.to && fieldOf(hexAt(w, c.to) || '-:') === fieldOf(hex) ? [o('follow', true, 'See where they go.', { days: Math.max(1, Math.ceil(apart(hexAt(w, c.to), hex) / 10)) })] : []), o('on', true, 'Let them fly.')];
}
const worth = (w) => Object.entries(w.ships[w.me.ship]?.hold || {}).reduce((n, [g, kg]) => n + (['nevenite', 'supplies', 'gas', 'fuel'].includes(g) ? 0 : kg * (BASE[g] || 0)), 0);
// the nearest thing that the player does not know, as somebody tells it
const hint = (w, hex, r) => { if (hex.includes('.o:')) return null; let best = null, low = r + 1; for (const k of grid(w, fieldOf(hex))) { const d = apart(k, hex); if (d < 1 || d >= low || w.hexes[k]?.seen != null || !['wreck', 'cache', 'signal'].includes(seenAs(w, k).kind)) continue; best = k; low = d; } return best; };

export default {
  id: 'life', v: 1, up: {}, after: ['me', 'pirates'], every: 5, start: () => ({ ask: null, heard: {}, last: -9, watch: 'some', prey: null, tips: [] }),
  step(w, my) { for (const k in my.heard) if (w.day - my.heard[k] > 60) delete my.heard[k]; my.tips = my.tips.filter((t) => w.day - t.day < 200 && w.hexes[t.hex]?.seen == null).slice(-12); if (my.prey && my.prey.until < w.day) my.prey = null; },
  on: {
    // the player leaves: somebody can have seen what lies in the hold. The richer the load and the darker the way, the more
    leave(w, my, x, e) { my.ask = null; if (e.ship !== w.me.ship || my.prey || w.day < my.last + 1) return; const v = worth(w), to = hexAt(w, e.to), R = to && regionOf(w, to), S = w.ships[e.ship], wait = S.due - w.day; if (!to || wait < 1) return; const p = clip(.012 + v / 3e5, 0, .16) * (R && R.seen < .6 ? 1.6 : 1) * (w.places[e.at]?.own && w.places[e.at].own !== 'free' ? .7 : 1.4); if (x.r() < p) { my.prey = { hex: to, until: w.day + 30, worth: Math.round(v) }; x.say('prey', { at: to, days: wait, worth: Math.round(v) }); } },
    // game-me.js waits here: something asks for an answer
    'contact.now'(w, my, x, e) { const c = first(w, my, x, e.hex); if (!c) return; my.heard[c.id] = w.day; my.last = w.day; my.ask = { id: c.id, src: c.src, kind: c.kind, own: c.own, foe: c.foe || !!c.hunts, hunts: !!c.hunts, hex: c.hex, at: e.hex, looks: c.looks, d: c.d, sure: c.sure, area: area(w, c), choices: choices(w, x, c, e.hex) }; x.stop('contact'); },
    'ship.lost'(w, my, x, e) { if (e.ship === w.me.ship || e.own === 'me') { my.ask = null; my.prey = null; } }, meet(w, my, x, e) { my.ask = null; if (my.prey && w.ships[e.ship]?.own === 'pir') my.prey = null; },
  },
  acts: {
    watch(w, my, x, { level } = {}) { if (!['all', 'some', 'danger'].includes(level)) return no('All, some or danger.'); my.watch = level; return { ok: true }; },
    choose(w, my, x, { do: what } = {}) {
      const q = my.ask, c = q?.choices.find((k) => k.do === what); if (!q) return no('Nobody is there.'); if (!c?.ok) return no('This is not possible.'); if (here(w) == null) { my.ask = null; return no('It is gone.'); } my.ask = null; const lucky = c.chance == null || x.r() < c.chance, S = w.ships[q.src], alive = q.kind === 'echo' || S?.state === 'fit', end = (ok, said, more = {}) => { x.say('contact.end', { how: what, ok }); return { ok: true, said, ...more }; };
      if (!alive) return end(true, 'It is gone.'); if (what === 'aside') { x.say('contact.aside', { hex: q.hex, days: Math.ceil(c.days / 2), back: true }); return end(true, 'You turn to it.'); }
      if (what === 'follow') { const to = hexAt(w, S.to); if (!to) return end(false, 'They are too fast.', { days: 1 }); x.say('contact.aside', { hex: to, days: c.days, back: true }); return end(true, 'You follow them, far behind.'); }
      if (what === 'call') { const t = hint(w, q.at, 12), hears = near(w, x, q.at).find((k) => k.own === 'pir' && k.src !== q.src); if (q.own === 'pir') { x.say('contact.meet', { ship: q.src }); return end(false, 'It answers, and it turns towards you.'); } x.stand('me', q.own, .3, 'a friendly word'); if (hears) { my.prey ??= { hex: q.at, until: w.day + 20, worth: 0 }; return end(true, 'They say: somebody without a flag is near here. Be careful.'); } if (t && x.r() < .6) { my.tips.push({ hex: t, day: w.day, from: q.own }); x.mark(t, { hint: w.day }); return end(true, `They tell you of ${ECHO[seenAs(w, t).kind]}, ${apart(t, q.at)} hexes from here. It is on your map.`); } return end(true, 'They wish you a quiet way.'); }
      if (what === 'wait') { delete my.heard[q.id]; my.last = -9; my.closer = { id: q.id, day: w.day }; return end(true, 'You watch it.', { days: 1 }); }
      if (lucky) { if (q.hunts && what !== 'on') my.prey = null; return end(true, what === 'hide' ? 'They fly past. Nobody has seen you.' : what === 'round' ? 'You see them from far away. They do not see you.' : 'They do not come nearer.', { days: c.days || 0 }); }
      if (q.foe || q.own === 'pir') { x.say('contact.meet', { ship: q.src }); return end(false, 'They have seen you, and they come.'); } return end(false, 'They have seen you. They do not care.', { days: c.days || 0 });
    },
  },
  asks: { near: (w, my, { hex }, x) => (isHex(hex) ? near(w, x, hex) : []), stops: (w, my, { hex }, x) => !!first(w, my, x, hex), open: (w, my) => !!my.ask },
  view(w, my) { const at = here(w), hex = at && hexAt(w, w.me.ship), R = hex && regionOf(w, hex); return { region: R && { id: R.id, name: R.name, kind: R.kind, say: R.say }, watch: my.watch, ask: my.ask && (({ id, looks: l, d, sure, area: a, foe, hunts, choices: q }) => ({ id, looks: l, d: sure === 3 ? d : null, sure, area: a, foe, hunts, choices: q }))(my.ask), tips: my.tips.map((t) => ({ hex: t.hex, day: t.day, from: t.from })), near: hex && !w.places[at]?.own ? near(w, null, hex).slice(0, 12).map((c) => ({ id: c.id, looks: c.looks, sure: c.sure, foe: c.foe, area: area(w, c) })) : [] }; },
};
