// What a trip crosses: the ships, echoes, hunters and layered finds near the player, as the sensors have them, and what the player does about each. Plan: docs/tasks/westerlund-room.md, steps 1 and 3
// Nothing is made here. Each contact is a true ship of the world at its true place (whereabouts in game-map.js), or a find of the seed (game-hex.js). A hunter is a true group of pirates that hears of a rich ship and flies to its way (join-pirates.js hears `prey`)
//   acts: choose { do } · watch { level } ('all', 'some', 'danger') · study { id } (reveal next layer of a find) · take { id } (take what is inside, once) · share { id, faction } (tell or sell location to a faction, once)
//   asks: near { hex } contacts · stops { hex } is there one that asks for an answer · open: does one wait for an answer · site { hex } layered find at hex (raw, for tests/systems)
//   says: prey { at, days, worth } · contact.aside { hex, days, back } and contact.meet { ship } to game-me.js · contact.end { how, ok } · find.layer { id, depth, hex }
// Signs of the war and of people near the player: the book, the ears and the question at a dock are here, the words and the rules in signs.js (plan: docs/tasks/westerlund-life.md)
// Every number is a sample
import { earned } from './backgrounds.js';
import { rel } from './game-core.js';
import { grid, apart, hexAt, fieldOf, seenAs, isHex, flat, round, real, parse, plan, deep, placesAt } from './game-hex.js';
import { whereabouts, cls } from './game-map.js';
import { room, TANK } from './game-me.js';
import { regionOf } from './game-regions.js';
import { GROUND, radius, share } from './game-stars.js';
import { NAMES, HULLS } from './intel-data.js';
import { BASE } from './eco-data.js';
import { demand } from './pirates-player.js';
import { SIGN, HEAR, note, forget, signs, offer, learned } from './signs.js';
export const SEE = { sure: 4, some: 9 }, REST = 20, AGAIN = 45, FOE_AGAIN = 18;  // hexes for a usual ship in usual space. REST: days between non-danger stops. AGAIN/FOE_AGAIN: days until the same ship is asked about again
const SIZE = [.8, 1.2, 1.7, 2.4], clip = (n, a, b) => Math.max(a, Math.min(b, n)), no = (why) => ({ ok: false, why }), pct = (n) => Math.round(n * 100) / 100, here = (w) => w.ships[w.me.ship]?.at ?? null;
const SHAPE = ['a small ship', 'a ship of middle size', 'a large ship', 'a very large ship'], ECHO = { wreck: 'something broken', cache: 'some small things, cold', signal: 'a weak call' };
export const SITE_KINDS = ['wreck', 'store', 'outpost', 'vein', 'den', 'ruin'];
export const LAYERS = {
  wreck: { name: 'An old wreck', sign: 'a faint metal echo', what: 'A broken hull from an older fight, drifting dark.', inside: 'Salvaged parts and maybe nevenite, plus an intact flight log.', reward: { good: 'parts', kg: 35000, nev: 40 }, sell: 4500, days: [1, 2, 1], risk: .15 },
  store: { name: 'Hidden stores', sign: 'a cold thermal shadow', what: 'Crates tethered to a dark rock with no beacon.', inside: 'Sealed supplies and spare rations.', reward: { good: 'supplies', kg: 45000, nev: 0 }, sell: 3500, days: [1, 1, 1], risk: 0 },
  outpost: { name: 'A silent outpost', sign: 'a weak regular pulse', what: 'A small station whose crew left in a hurry.', inside: 'Working electronics and station records.', reward: { good: 'electronics', kg: 6000, nev: 0 }, sell: 6000, days: [2, 2, 1], risk: .1 },
  vein: { name: 'A rich vein', sign: 'a dense mineral echo', what: 'A thick seam of rare metals untouched by any yard.', inside: 'High-grade rare metals and trace nevenite.', reward: { good: 'rare', kg: 14000, nev: 55 }, sell: 7500, days: [1, 2, 1], risk: 0 },
  den: { name: 'A pirate den', sign: 'cold drive marks', what: 'A hiding hole used by deserters between raids.', inside: 'Stolen parts and fuel; searching can draw fire.', reward: { good: 'parts', kg: 50000, nev: 25 }, sell: 8500, days: [1, 2, 2], risk: .35 },
  ruin: { name: 'A strange ruin', sign: 'an echo that does not fit', what: 'A cut structure older than the colonies here.', inside: 'Unknown shards worth study or a buyer.', reward: { good: 'xenotech', kg: 400, nev: 0 }, sell: 12000, days: [2, 3, 2], risk: .2 },
};
const BUYERS = Object.keys(NAMES).filter((f) => !['xft', 'mma', 'pir', 'free'].includes(f)).sort();
const hasLab = (w, x) => !!(x?.ask?.('yard', 'rooms', { ship: w.me.ship, kind: 'lab' })?.length);
const siteCache = new Map();
// pure layered finds in far hexes of one field: depends only on system seed, rank and body class (never on w.places changes or w.me)
export function sitesOf(w, f) {
  if (!f || f.endsWith('.o')) return [];
  const { y, b } = parse(`${f}:0,0`), S = w.systems?.[y], B = S?.bodies?.[b]; if (!S || !B) return [];
  const key = `${S.seed}/${S.rank}/${f}/${B.class}/${B.kind}/${B.moons}/${B.ring}`;
  const hit = siteCache.get(key); if (hit) return hit;
  if (siteCache.size > 60) siteCache.clear();
  const P = plan(w, f), farMin = Math.max(GROUND[B.class] + 1, Math.floor(radius(B) * .45));
  const pool = grid(w, f).filter((k) => deep(k) > farMin && !P.moons.has(k));
  const count = Math.min(pool.length, Math.min(5, Math.max(2, Math.floor((B.class + 2) / 2))));
  const baseIdx = Math.floor(share(`${P.id}/sites/off`) * SITE_KINDS.length);
  const out = [], picked = [];
  for (let i = 0; i < count; i++) {
    let pick = null;
    for (let t = 0; t < 24; t++) {
      const k = pool[Math.floor(share(`${P.id}/site/${i}/${t}`) * pool.length)];
      if (k && picked.every((q) => apart(q, k) >= 2)) { pick = k; break; }
    }
    if (!pick) continue;
    picked.push(pick);
    const kind = SITE_KINDS[(baseIdx + i) % SITE_KINDS.length];
    const id = `s${Math.floor(share(`${P.id}/sid/${pick}`) * 1e9).toString(36)}`;
    const knowN = Math.floor(share(`${id}/who/n`) * 3); // 0, 1, or 2 factions already know
    const who = [];
    for (let j = 0; j < knowN; j++) {
      const cand = BUYERS[Math.floor(share(`${id}/who/${j}`) * BUYERS.length)];
      if (cand && !who.includes(cand)) who.push(cand);
    }
    out.push({ id, hex: pick, kind, who });
  }
  siteCache.set(key, out);
  return out;
}
const siteAt = (w, hex) => (isHex(hex) ? sitesOf(w, fieldOf(hex)).find((s) => s.hex === hex) || null : null);
const siteById = (w, id, hexHint) => {
  if (hexHint) { const s = siteAt(w, hexHint); if (s?.id === id) return s; }
  for (const y in w.systems) for (const b in w.systems[y].bodies) { const s = sitesOf(w, `${y}.${b}`).find((q) => q.id === id); if (s) return s; }
  return null;
};
const studyDays = (site, depth, lab) => Math.max(1, (LAYERS[site.kind].days[depth] || 1) - (lab ? 1 : 0));
// how far others see the player: the region, the size, a wreck on the line
const seen = (w, x, hex) => { const R = regionOf(w, hex), S = w.ships[w.me.ship]; return (R?.seen ?? 1) * SIZE[cls(S)] * (x?.ask('salvage', 'line', {}) ? 1.6 : 1); };
// the contacts near a hex. The id says nothing about its source. area: where it can be; the better the sensors have it, the smaller
export function near(w, x, hex) {
  const R = regionOf(w, hex), f = fieldOf(hex), see = R?.see ?? 1, by = new Map(), out = [];
  for (const s in w.ships) { const S = w.ships[s]; if (s === w.me.ship || S.own === 'me' || S.state !== 'fit' || S.own !== 'xft' && S.at != null && w.places[S.at]?.own) continue; const k = whereabouts(w, s); if (!k || fieldOf(k) !== f) continue; const q = `${k}/${S.own}`; (by.get(q) || by.set(q, { k, own: S.own, l: [] }).get(q)).l.push(s); }
  for (const { k, own, l } of by.values()) { const d = apart(k, hex), big = Math.max(...l.map((s) => cls(w.ships[s]))), reach = see * (regionOf(w, k)?.seen ?? 1) * SIZE[big] * (1 + .15 * (l.length - 1)), sure0 = d <= 1 || d <= SEE.sure * reach * .6 ? 3 : d <= SEE.sure * reach ? 2 : d <= SEE.some * reach ? 1 : 0; if (!sure0) continue; const lead = [...l].sort((a, b) => cls(w.ships[b]) - cls(w.ships[a]) || (a < b ? -1 : 1))[0], S = w.ships[lead], pir = own === 'pir', xeno = own === 'xft';
    // a pirate flies the paint of the ship that was stolen. Only from close by it is clear that nobody of them flies here
    if (xeno) {
      const sure = Math.min(2, sure0); // nobody can read what it wants: the same flag for each motive. What it does shows it
      const sizeShow = (big + 1 + (lead.length % 2)) % 4;
      out.push({ src: lead, kind: 'ship', d, sure, n: l.length, size: sizeShow, own, foe: sure > 1, flag: null, moves: S.at == null, to: null, hex: k });
      continue;
    }
    const sure = sure0, flag = pir ? (sure === 3 ? null : S.hull.split('-')[0]) : own, foe = sure > 1 && (pir ? sure === 3 : rel(w, 'me', own) === 'war'); out.push({ src: lead, kind: 'ship', d, sure, n: l.length, size: big, own, foe, flag: sure > 1 ? flag : null, moves: S.at == null, to: S.at == null ? S.to : null, hex: k }); }
  if (!hex.includes('.o:')) {
    const r = Math.ceil(SEE.some * see), seenSites = new Set(w.sys.life?.sites ? Object.keys(w.sys.life.sites) : []);
    for (const k of grid(w, f)) { const d = apart(k, hex); if (d < 1 || d > r || w.hexes[k]?.seen != null) continue; const q = seenAs(w, k, hex), t = q.kind === 'something' ? 'echo' : ['wreck', 'cache', 'signal'].includes(q.kind) ? q.kind : null; if (t) out.push({ src: k, kind: 'echo', d, sure: t === 'echo' ? 1 : 2, n: 1, size: 0, own: null, foe: false, flag: null, moves: false, to: null, hex: k, what: t === 'echo' ? null : t }); }
    for (const s of sitesOf(w, f)) { const d = apart(s.hex, hex); if (d < 1 || d > r || seenSites.has(s.id) || placesAt(w, s.hex).some((p) => !w.places[p]?.tags?.includes('state:hidden'))) continue; out.push({ src: s.hex, kind: 'echo', d, sure: 1, n: 1, size: 0, own: null, foe: false, flag: null, moves: false, to: null, hex: s.hex, what: null, site: s.id, sign: LAYERS[s.kind].sign }); }
  }
  return out.map((c) => ({ ...c, id: `c${Math.floor(share(`${w.seed}/${c.src}/contact`) * 1e9).toString(36)}`, looks: looks(c) })).sort((a, b) => b.foe - a.foe || a.d - b.d || (a.id < b.id ? -1 : 1));
}
function looks(c) { if (c.kind === 'echo') return c.sign || (c.what ? ECHO[c.what] : 'an echo that does not move'); if (c.own === 'xft') return c.sure === 1 ? 'a cold distortion at sensor edge' : 'an unreadable silhouette without a flag, sensors drifting'; if (c.sure === 1) return c.moves ? 'something warm that moves' : 'something warm'; const many = c.n > 1 ? `${c.n} ships, the largest is ${SHAPE[c.size]}` : SHAPE[c.size]; return `${many}${c.flag ? `, painted as ${NAMES[c.flag] || 'nobody that you know'}` : ', without a flag'}${c.moves ? ', on its way' : ', at rest'}`; }
// where it can be, for the page: one hex, or a circle whose middle is not the truth
const area = (w, c) => { const r = c.sure === 3 ? 0 : c.sure === 2 ? 1 : 3; if (!r) return { hex: c.hex, r }; const [u, v] = flat(c.hex), a = share(`${c.id}/${w.day}/a`) * 6.283, d = share(`${c.id}/${w.day}/d`) * r, k = round(fieldOf(c.hex), u + Math.cos(a) * d, v + Math.sin(a) * d); return { hex: real(w, k) ? k : c.hex, r }; };
// which one asks for an answer now, or null. No dice of its own: the same question gives the same answer
function first(w, my, x, hex) {
  if (!isHex(hex) || !w.me.ship || my.ask) return null;
  for (const c of near(w, x, hex)) {
    const was = my.heard[c.id], hunts = my.prey && c.own === 'pir' && c.d <= SEE.some;
    if (was != null && w.day - was < AGAIN && !(c.foe && w.day - was >= FOE_AGAIN)) continue;
    if (c.foe || hunts) return { ...c, hunts };
    if (my.watch === 'danger' || w.day - my.last < REST) continue;
    const care = my.watch === 'all' ? 1 : x.r(`${c.id}/care`);
    if (c.kind === 'echo' ? c.d <= 6 && care > .85 : care > (c.sure > 1 ? .85 : .92)) return c;
  }
  return null;
}
// ---- three ways past a ship that is no friend. v: how well the own ship is seen, d: hexes, hunts: it looks for this ship. Tried on 342 cases with hide-grid.mjs: each way is the cheapest in a part of them
// hide: good for a dark ship, a day, and two when it looks for you, and then it often fails. round: as good for a ship that shines, but two days, and what lies near the way is passed by. on: costs nothing when they are far, but a hunter stays on your way
export const PAST = { hide: { base: .99, seen: .25, far: .08, hunted: .43, low: .05, days: 1, wait: 1 }, round: { base: .96, seen: 0, far: .09, hunted: .03, low: .39, days: 2, wait: 0 }, on: { base: .91, seen: .3, far: .06, hunted: .43, low: .18, days: 0, wait: 0 }, high: .95 }; // samples
export const ways = (v, d, hunts) => Object.fromEntries(['hide', 'round', 'on'].map((k) => { const q = PAST[k]; return [k, { days: q.days + (hunts ? q.wait : 0), chance: pct(clip(q.base - q.seen * v + q.far * d - (hunts ? q.hunted : 0), q.low, PAST.high)), find: k === 'round', waits: k === 'on' && !!hunts }]; }));
// the price that one can expect, in credits. day: a day with its stores. loss: what they want when they come. find: what a sign near the way is worth, 0 without one. A hunter that stays on the way tries it one time more
export const expected = (q, { day, loss, find = 0 }) => q.days * day + (1 - q.chance) * loss * (q.waits ? 1 + q.chance : 1) + (q.find ? find : 0);
// what the player can do, with its price and its chance, at most three
// a Xenoform turns on the ship. kg: nevenite to tear away, most: how much it burns. jump and slow: share of the hull that it costs, with and without the nevenite. drain: share of the nevenite that a harvest takes
export const PING = { kg: 15, most: 30, jump: [.12, .3], slow: [.45, .8], drain: .3 }, DOCK = { guards: 3, thanks: 5, hide: .85, launch: .7, hit: [.12, .3] }; // samples. DOCK: it strikes the port where the player lies
const pc = ([a, b]) => `${Math.round(a * 100)} to ${Math.round(b * 100)}%`, hurt = (w, x, [a, b]) => { const s = w.me.ship; x.harm(s, a + (b - a) * x.r()); if (!(w.ships[s]?.wear >= 1)) return false; x.lose(s, 'an unknown craft', { by: 'xft', pods: true }); return true; };
// one price for each way to be hit by it, and one check for the loss. It gives the words when the ship is lost or cannot tear away, else null
function rake(w, x) { const s = w.me.ship, nev = w.ships[s]?.hold?.nevenite || 0, jump = nev >= PING.kg; if (jump) x.use(s, 'nevenite', Math.min(PING.most, Math.floor(nev)), 'escape'); return hurt(w, x, jump ? PING.jump : PING.slow) ? 'The beam goes through the hull. Your ship breaks up, and you reach the pods.' : jump ? null : 'No answer comes back. Without jump fuel you cannot get away, and the unknown craft closes in silence.'; }
// it strikes the port where the player lies: a meeting, not only a line of news
function struck(w, my, x, e) {
  const s = w.me.ship, S = w.ships[s], M = w.sys.me, hex = S && hexAt(w, s); if (!S || S.state !== 'fit' || S.at !== e.place || w.me.at !== e.place || !hex || w.fight || M?.meet || M?.trip || w.ships[e.ship]?.state !== 'fit') return;
  const guards = (x.ask('war', 'guard', { at: e.place }) || []).filter((q) => w.ships[q]?.state === 'fit' && w.ships[q].at === e.place && cls(w.ships[q]) < 3).slice(0, DOCK.guards), own = !!HULLS[S.hull], side = own ? [s, ...guards] : guards, p = side.length ? x.ask('war', 'odds', { sides: [side, [e.ship]] }) : 0, name = w.places[e.place].name, o = (what, ok, say, more = {}) => ({ do: what, ok, say, ...more });
  my.last = w.day; my.ask = { id: `x${Math.floor(share(`${w.seed}/${e.ship}/dock`) * 1e9).toString(36)}`, src: e.ship, kind: 'dock', own: 'xft', foe: true, hunts: false, hex, at: hex, place: e.place, side, looks: `an unreadable silhouette over ${name}, sensors drifting. It cuts into the station`, d: 0, sure: 2, area: null, choices: [
    o('stand', own, own ? `Stay with ${name} and fight from the dock${guards.length ? `, with ${guards.length === 1 ? 'one ship' : `${guards.length} ships`} of the guard` : ', alone'}. If you lose, your ship can be lost.` : 'Your ship has no place in the line of the guard.', { chance: pct(p) }),
    o('launch', true, `Cut the lines and fly out. If it sees you, it costs ${pc(DOCK.hit)} of the hull.`, { chance: pct(clip(DOCK.launch - .08 * cls(S), .05, .95)), days: 1 }),
    o('hide', true, `Lie still with cold reactors. If it finds you, it costs ${pc(DOCK.hit)} of the hull.`, { chance: pct(clip(DOCK.hide - .08 * cls(S), .05, .95)), days: 1 }),
  ] }; x.stop('contact');
}
function docked(w, my, x, q, c, lucky, end) {
  const s = w.me.ship, P = w.places[q.place], name = P?.name || 'the station';
  if (c.do === 'stand') {
    const side = q.side.filter((k) => w.ships[k]?.state === 'fit' && w.ships[k].at === q.place), e = side.length ? x.clash([side, [q.src]], q.place) : null; if (!e) return end(true, 'It is gone.');
    if (P?.own && P.own !== 'me' && P.own !== 'free') x.stand('me', P.own, DOCK.thanks, 'you stood with them against a Xenoform');
    if (e.lost.includes(s)) return end(false, 'You fight from the dock until your ship breaks up. You reach the pods.');
    if (e.won === 0) x.ask('war', 'drive', { ship: q.src }); return end(e.won === 0, e.won === 0 ? `It breaks off. ${name} still stands, and they saw who stayed.` : 'It goes through your fire as if nobody were there. Then it stops, for no reason that you can see.', { days: 1 });
  }
  const gone = !lucky && hurt(w, x, DOCK.hit); if (gone) return end(false, 'A cold beam finds you. Your ship breaks up, and you reach the pods.');
  if (c.do === 'hide') return end(lucky, lucky ? 'You lie dark in the dock. It passes over you.' : 'It finds the warm spot that you are. A cold beam cuts through the dock and your hull.', { days: 1 });
  const to = grid(w, fieldOf(q.hex)).filter((k) => { const d = apart(k, q.hex); return d >= 1 && d <= 4 && !placesAt(w, k).length; }).sort((a, b) => apart(b, q.hex) - apart(a, q.hex) || (a < b ? -1 : 1))[0];
  if (to) x.say('contact.aside', { hex: to, days: 1, back: false }); return end(lucky, lucky ? 'You are out before it turns.' : 'You fly out through its beam. The hull is torn, but you are out.', { days: 1 });
}
function choices(w, x, c, hex) {
  const W = ways(seen(w, x, hex), c.d, c.hunts), kg = x.ask('supply', 'day', {})?.kg || 0, loss = usual(w.money.me || 0, worth(w)), signs = finds(w, x, hex).length, past = (k) => ({ ...(W[k].days && { days: W[k].days, kg: Math.round(W[k].days * kg) }), chance: W[k].chance, ...(W[k].find && signs && { find: signs }), ...(W[k].waits && { waits: true }) }), days = Math.max(1, Math.ceil(c.d / 6)), o = (what, ok, say, more = {}) => ({ do: what, ok, say, ...more });
  if (c.kind === 'echo') return [o('aside', true, 'Fly there and look.', { days: days * 2 }), o('on', true, 'It is not worth the time.')];
  if (c.own === 'xft') {
    const nev = w.ships[w.me.ship]?.hold?.nevenite || 0;
    return [
      o('hide', true, 'Cut power and drift silently.', past('hide')),
      o('on', true, 'Hold course and burn clear.', past('on')),
      o('call', true, `Ping it on active sensors. It always turns on you. ${nev >= PING.kg ? `To tear away costs up to ${PING.most} kg of nevenite and ${pc(PING.jump)} of the hull.` : `You have less than ${PING.kg} kg of nevenite, so you cannot tear away: it costs ${pc(PING.slow)} of the hull.`} A hull that is worn can break.`),
    ];
  }
  // the long way is worth its place when it is safer than to hide, or passes by a sign. Else there is room for the fight that a player can want
  const fight = c.foe && !c.hunts && !signs && W.hide.chance >= W.round.chance;
  if (c.foe || c.hunts) return [o('hide', true, 'Engines off, and wait until they are gone.', { ...past('hide'), loss }), fight ? o('call', true, 'Turn towards them. It can become a fight.') : o('round', true, 'A long way around them.', { ...past('round'), loss }), o('on', true, 'Fly on and hope.', { ...past('on'), loss })];
  if (c.sure === 1) return [o('wait', true, 'Watch it for a day.', { days: 1 }), o('round', true, 'A long way around it.', past('round')), o('on', true, 'Fly on.', { chance: pct(clip(W.on.chance + .2, 0, .98)) })];
  return [o('call', true, 'Talk to them. All who are near can hear you.'), ...(c.moves && c.to && fieldOf(hexAt(w, c.to) || '-:') === fieldOf(hex) ? [o('follow', true, 'See where they go.', { days: Math.max(1, Math.ceil(apart(hexAt(w, c.to), hex) / 10)) })] : []), o('on', true, 'Let them fly.')];
}
// what somebody without a flag usually wants from such a ship (demand() in pirates-player.js, for a leader without a special character)
export const usual = (cr, hold) => demand(null, null, { ships: [], caps: {}, knows: {} }, { power: 1, cr, hold }).cr;
// signs of a true find near here (LAYERS) that nobody asked the player about yet
const finds = (w, x, hex) => near(w, x, hex).filter((k) => k.site && w.sys.life?.heard?.[k.id] == null);
const worth = (w) => Object.entries(w.ships[w.me.ship]?.hold || {}).reduce((n, [g, kg]) => n + (['nevenite', 'supplies', 'gas', 'fuel'].includes(g) ? 0 : kg * (BASE[g] || 0)), 0);
// the nearest thing that the player does not know, as somebody tells it
const hint = (w, hex, r) => { if (hex.includes('.o:')) return null; let best = null, low = r + 1; for (const k of grid(w, fieldOf(hex))) { const d = apart(k, hex); if (d < 1 || d >= low || w.hexes[k]?.seen != null || !['wreck', 'cache', 'signal'].includes(seenAs(w, k).kind)) continue; best = k; low = d; } return best; };
// ---- signs. One question about the most urgent one that the player did not answer yet, another kind than the last one when there is any. now: the war is over this port, so no pause counts
function question(w, my, x, now = false) {
  const S = w.ships[w.me.ship], at = S?.at, M = w.sys.me; if (at == null || !w.places[at]?.own || w.places[at].kind === 'gate' || S.state !== 'fit' || my.ask || w.fight || M?.meet || M?.trip || M?.gate || w.sys.pirates?.talk) return false; const soon = w.day - (my.asked ?? -99) < HEAR.gap, bold = w.day - (my.bold ?? -99) >= HEAR.fight; if (!now && soon && !bold) return false;
  const hex = hexAt(w, at), l = signs(w, my, hex, at).filter((s) => SIGN[s.k].ask && my.told?.[s.id] == null && !(s.k === 'foe' && s.far == null) /* far away they are gone before you come: only a line */), s = now ? l.find((q) => q.k === 'raid' && q.foe) : bold && l.find((q) => q.k === 'foe') || (soon ? null : l.find((q) => q.k !== my.kind) || l[0]); if (!s) return false;
  const { l: choices, T } = offer(w, my, s, hex); my.asked = w.day; my.kind = s.k; if (s.k === 'foe') my.bold = w.day; (my.told ??= {})[s.id] = w.day; my.ask = { id: `g${Math.floor(share(`${w.seed}/${s.id}`) * 1e9).toString(36)}`, sign: s.k, ref: s.id, src: T, kind: 'sign', own: s.a, foe: s.foe, hunts: false, hex: s.hex, at: hex, looks: s.says, d: 0, sure: 0, area: null, choices }; return true;
}
function answered(w, my, x, q, c) {
  const end = (ok, said, more = {}) => { x.say('contact.end', { how: c.do, ok }); return { ok: true, said, ...more }; };
  if (c.do === 'on') return end(true, 'You leave it.');
  if (c.do !== 'wait' && w.ships[w.me.ship]?.state !== 'fit') { my.ask = q; return no('Your ship cannot fly now.'); }
  const s = signs(w, my, q.at, here(w)).find((k) => k.id === q.ref) || null;
  if (c.do === 'call') { if (w.ships[q.src]?.state !== 'fit' || hexAt(w, q.src) !== q.hex || !s) return end(true, 'It is gone.'); x.say('contact.meet', { ship: q.src }); return end(false, 'You leave the dock and turn towards them.'); }
  if (!s) return end(true, 'It is over. Nobody speaks of it any more.');
  if (c.do === 'wait') { (my.knew ??= {})[s.id] = w.day; tell(w, my, x, s); return end(true, learned(w, s), { days: c.days }); }
  if (c.burn && !x.use(w.me.ship, 'nevenite', c.burn, 'jump')) return end(false, 'You do not have the nevenite for this way.');
  my.goes = s.id; x.say('contact.aside', { hex: s.hex, days: c.days, back: false }); return end(true, 'You leave the port.', { days: c.days });
}
// true news in the hand of the player, one time for each sign. The people panel sells it
const tell = (w, my, x, s) => { const what = SIGN[s.k].news; if (what && s.a) x.say('news.new', { what, about: s.k === 'xeno' ? 'xft' : s.won || s.a, ref: `sign/${s.id}/${s.first ?? s.day}`, place: w.places[s.at] ? s.at : null, size: HEAR.size }); };

// project one site strictly up to its revealed depth (never leak unrevealed layers!)
function siteView(w, id, rec, meHex, lab = false) {
  const s = siteById(w, id, rec.hex); if (!s) return null;
  const L = LAYERS[s.kind], depth = rec.depth || 0, atHere = !!meHex && meHex === s.hex;
  const out = { id, hex: s.hex, depth, sign: L.sign, here: atHere, studyDays: depth < 3 ? studyDays(s, depth, lab) : 0 };
  if (depth >= 1) { out.kind = s.kind; out.name = L.name; out.what = L.what; }
  if (depth >= 2) { out.inside = L.inside; out.reward = { ...L.reward }; out.risk = L.risk || 0; out.taken = !!rec.taken; out.sell = earned(w, L.sell); out.sold = !!rec.sold; out.told = [...(rec.told || [])]; }
  if (depth >= 3) { out.who = [...s.who]; }
  return out;
}
function noteSite(my, site) {
  if (!site) return;
  my.sites ??= {};
  if (!my.sites[site.id]) my.sites[site.id] = { hex: site.hex, depth: 0, taken: false, sold: false, told: [] };
}

export default {
  id: 'life', v: 2, up: { 1: (o) => ({ ...o, sites: {} }) }, after: ['me', 'pirates'], every: 5,
  start: () => ({ ask: null, heard: {}, last: -9, watch: 'some', prey: null, tips: [], sites: {} }),
  step(w, my) { forget(w, my); for (const k in my.heard) if (w.day - my.heard[k] > 60) delete my.heard[k]; my.tips = my.tips.filter((t) => w.day - t.day < 200 && w.hexes[t.hex]?.seen == null).slice(-12); if (my.prey && my.prey.until < w.day) my.prey = null; },
  on: {
    arrive(w, my, x, e) {
      if (e.ship !== w.me.ship) { const S = w.ships[e.ship]; if (S?.wear >= HEAR.burnt && S.state === 'fit' && S.own !== 'me' && S.own !== 'pir' && w.places[e.at]?.own === S.own && S.tags.includes('can:fight')) { const hit = Object.entries(w.sys.war?.hit?.[S.own] || {}).sort((a, b) => b[1] - a[1])[0]; note(w, my, 'hurt', e.at, { a: S.own, b: hit && w.day - hit[1] < 20 ? hit[0] : null }); } return; }
      const hex = hexAt(w, e.at); if (hex) noteSite(my, siteAt(w, hex)); if (my.goes) { const s = my.signs?.[my.goes]; if (s && s.hex === hex) { (my.knew ??= {})[my.goes] = w.day; tell(w, my, x, { ...s, id: my.goes }); } my.goes = null; }
    },
    dock(w, my, x, e) { if (e.ship === w.me.ship) question(w, my, x); },
    // what happens in the world goes into the book. No dice, and no word to anybody
    'fight.end'(w, my, x, e) { if (e.mine || !e.sides?.[0]?.length || !e.sides[1]?.length) return; const [a, b] = e.sides.map((l) => w.ships[l[0]]?.own ?? null), k = a === 'xft' || b === 'xft' ? 'xeno' : 'battle'; note(w, my, k, e.place, { a, b, won: e.won == null ? null : e.won ? b : a, lost: e.lost?.length || 0 }); },
    raid(w, my, x, e) { note(w, my, 'raid', e.place, { a: e.by, b: e.own }); if (w.ships[w.me.ship]?.at === e.place && question(w, my, x, true)) x.stop('sign'); },
    'place.taken'(w, my, x, e) { if (w.day && w.places[e.place] && e.own !== 'me') note(w, my, 'fall', e.place, { a: e.own, b: e.was }); },
    crime(w, my, x, e) { if (e.by === 'pir' && e.crime === 'robbery' && e.at != null) note(w, my, 'pirates', e.at, { a: 'pir', b: e.victim ?? null }); },
    'xeno.strike'(w, my, x, e) { if (e.place && e.place === w.me.at) struck(w, my, x, e); },
    visit(w, my, x, e) { note(w, my, 'xeno', e.place, { a: 'xft' }); },
    // the player leaves: somebody can have seen what lies in the hold. The richer the load and the darker the way, the more
    leave(w, my, x, e) { if (e.ship !== w.me.ship) return; my.ask = null; if (my.prey || w.day < my.last + 1) return; const v = worth(w), to = hexAt(w, e.to), R = to && regionOf(w, to), S = w.ships[e.ship], wait = S.due - w.day; if (!to || !(wait >= 1)) return; /* the trip can end before this word is heard: then there is no day of arrival */ const p = clip(.01 + v / 3.5e5, 0, .14) * (R && R.seen < .6 ? 1.5 : 1) * (w.places[e.at]?.own && w.places[e.at].own !== 'free' ? .7 : 1.35); if (x.r() < p) { my.prey = { hex: to, until: w.day + 30, worth: Math.round(v) }; x.say('prey', { at: to, days: wait, worth: Math.round(v) }); } },
    // game-me.js waits here: something asks for an answer
    'contact.now'(w, my, x, e) { noteSite(my, siteAt(w, e.hex)); const c = first(w, my, x, e.hex); if (!c) return; my.heard[c.id] = w.day; my.last = w.day; my.ask = { id: c.id, src: c.src, kind: c.kind, own: c.own, foe: c.foe || !!c.hunts, hunts: !!c.hunts, hex: c.hex, at: e.hex, looks: c.looks, d: c.d, sure: c.sure, area: area(w, c), choices: choices(w, x, c, e.hex), ...(c.site && { site: c.site }) }; x.stop('contact'); },
    'ship.lost'(w, my, x, e) { if (e.by === 'pir' && e.own !== 'me' && e.own !== 'pir' && e.at != null) note(w, my, 'pirates', e.at, { a: 'pir', b: e.own }); if (e.ship === w.me.ship || e.own === 'me') { my.ask = null; my.prey = null; } }, meet(w, my, x, e) { my.ask = null; if (my.prey && w.ships[e.ship]?.own === 'pir') my.prey = null; },
  },
  acts: {
    watch(w, my, x, { level } = {}) { if (!['all', 'some', 'danger'].includes(level)) return no('All, some or danger.'); my.watch = level; return { ok: true }; },
    choose(w, my, x, { do: what } = {}) {
      const q = my.ask, c = q?.choices.find((k) => k.do === what); if (!q) return no('Nobody is there.'); if (!c?.ok) return no('This is not possible.'); if (here(w) == null) { my.ask = null; return no('It is gone.'); } my.ask = null; if (q.sign) return answered(w, my, x, q, c); const lucky = c.chance == null || x.r() < c.chance, S = w.ships[q.src], alive = q.kind === 'echo' || S?.state === 'fit', end = (ok, said, more = {}) => { x.say('contact.end', { how: what, ok }); return { ok: true, said, ...more }; };
      if (!alive) return end(true, 'It is gone.');
      if (q.kind === 'dock') return docked(w, my, x, q, c, lucky, end);
      if (q.own === 'xft') {
        if (what === 'round') for (const k of finds(w, x, q.at)) my.heard[k.id] = w.day;
        const motive = x.ask('war', 'xenoIntent', { ship: q.src }), nev = S?.own === 'xft' ? w.ships[w.me.ship]?.hold?.nevenite || 0 : 0;
        if (what === 'call') { x.ask('war', 'provoke', { ship: q.src }); return end(false, rake(w, x) || 'Your sensors wash out. A cold beam rakes your hull before your drive tears clear.', { days: c.days || 1 }); }
        if (!lucky && motive === 'watch') return end(true, 'It turns with you for an hour, silent and near. Then it lets you go.', { days: c.days || 0 });
        if (!lucky && motive === 'harvest') { const kg = Math.floor(nev * PING.drain); if (kg) x.use(w.me.ship, 'nevenite', kg, 'xeno harvest'); return end(false, kg ? `It passes close by. ${kg} kg of your nevenite are gone, and no lock is broken.` : 'It passes close by. It finds nothing on board that it wants.', { days: c.days || 0 }); }
        if (!lucky) return end(false, rake(w, x) || 'It has seen you. A cold beam rakes your hull before you are clear.', { days: c.days || 1 });
        return end(true, what === 'hide' ? 'You drift dark until the distortion fades from sensors.' : what === 'on' ? 'You hold course and clear the distortion without incident.' : 'You give the distortion a wide berth and pass unseen.', { days: c.days || 0 });
      }
      if (what === 'aside') { if (q.site) noteSite(my, siteById(w, q.site, q.hex)); x.say('contact.aside', { hex: q.hex, days: Math.ceil(c.days / 2), back: true }); return end(true, 'You turn to it.'); }
      if (what === 'follow') { const to = hexAt(w, S.to); if (!to) return end(false, 'They are too fast.', { days: 1 }); x.say('contact.aside', { hex: to, days: c.days, back: true }); return end(true, 'You follow them, far behind.'); }
      if (what === 'call') { const t = hint(w, q.at, 12), hears = near(w, x, q.at).find((k) => k.own === 'pir' && k.src !== q.src); if (q.foe || q.own === 'pir') { x.say('contact.meet', { ship: q.src }); return end(false, q.foe ? 'They see you, and they turn towards you.' : 'It answers, and it turns towards you.'); } x.stand('me', q.own, .3, 'a friendly word'); if (hears) { my.prey ??= { hex: q.at, until: w.day + 20, worth: 0 }; return end(true, 'They say: somebody without a flag is near here. Be careful.'); } if (t && x.r() < .6) { my.tips.push({ hex: t, day: w.day, from: q.own }); x.mark(t, { hint: w.day }); return end(true, `They tell you of ${ECHO[seenAs(w, t).kind]}, ${apart(t, q.at)} hexes from here. It is on your map.`); } const un = sitesOf(w, fieldOf(q.at)).find((s) => !(my.sites || {})[s.id]); if (un && x.r() < .5) { noteSite(my, un); my.tips.push({ hex: un.hex, day: w.day, from: q.own }); return end(true, `They mention ${LAYERS[un.kind].sign}, ${apart(un.hex, q.at)} hexes from here.`); } return end(true, 'They wish you a quiet way.'); }
      if (what === 'wait') { delete my.heard[q.id]; my.last = -9; my.closer = { id: q.id, day: w.day }; return end(true, 'You watch it.', { days: 1 }); }
      if (what === 'round') for (const k of finds(w, x, q.at)) my.heard[k.id] = w.day; // the long way passes them by
      if (lucky) { if (q.hunts && what !== 'on') my.prey = null; return end(true, what === 'hide' ? 'They fly past. Nobody has seen you.' : what === 'round' ? 'You see them from far away. They do not see you.' : q.hunts ? 'They do not come nearer. But they stay on your way.' : 'They do not come nearer.', { days: c.days || 0 }); }
      if (q.foe || q.own === 'pir') { x.say('contact.meet', { ship: q.src }); return end(false, 'They have seen you, and they come.'); } return end(false, 'They have seen you. They do not care.', { days: c.days || 0 });
    },
    study(w, my, x, { id } = {}) {
      if (my.ask) return no('First answer what your sensors show.');
      const S = w.ships[w.me.ship]; if (!S?.at) return no('You are not stopped.');
      my.sites ??= {};
      const rec = my.sites[id], site = rec ? siteById(w, id, rec.hex) : null;
      if (!rec || !site) return no('You have not found that sign.');
      if (hexAt(w, w.me.ship) !== site.hex) return no('Fly to that hex first.');
      if (rec.depth >= 3) return no('You already know all there is to know here.');
      const days = studyDays(site, rec.depth, hasLab(w, x)), L = LAYERS[site.kind];
      rec.depth++;
      x.say('find.layer', { id, depth: rec.depth, hex: site.hex });
      const msg = rec.depth === 1 ? `${L.name}: ${L.what}` : rec.depth === 2 ? `Inside: ${L.inside}` : site.who.length ? `Others who know: ${site.who.map((f) => NAMES[f] || f).join(', ')}.` : 'Nobody else seems to know about this place.';
      return { ok: true, days, depth: rec.depth, said: msg };
    },
    take(w, my, x, { id } = {}) {
      if (my.ask) return no('First answer what your sensors show.');
      const S = w.ships[w.me.ship]; if (!S?.at) return no('You are not stopped.');
      my.sites ??= {};
      const rec = my.sites[id], site = rec ? siteById(w, id, rec.hex) : null;
      if (!rec || !site) return no('You have not found that sign.');
      if (rec.depth < 2) return no('Study it further before you take anything.');
      if (rec.taken) return no('There is nothing left to take here.');
      if (hexAt(w, w.me.ship) !== site.hex) return no('Fly to that hex first.');
      const L = LAYERS[site.kind], R = L.reward;
      const kg = Math.floor(Math.min(Math.max(0, room(S)), R.kg));
      const nev = Math.floor(Math.min(Math.max(0, TANK[cls(S)] - (S.hold.nevenite || 0)), R.nev || 0));
      if (kg <= 0 && nev <= 0) return no('You have no room in your hold.');
      rec.taken = true;
      if (kg > 0) x.make(w.me.ship, R.good, kg, 'find');
      if (nev > 0) x.make(w.me.ship, 'nevenite', nev, 'find');
      const hurt = L.risk > 0 && x.r(`${id}/risk`) < L.risk;
      if (hurt) x.harm(w.me.ship, .05 + .1 * x.r(`${id}/hurt`));
      return { ok: true, days: 1, good: R.good, kg, nev, said: hurt ? 'Something struck the hull while you cleared it.' : 'You brought what you could carry on board.' };
    },
    share(w, my, x, { id, faction } = {}) {
      if (!BUYERS.includes(faction)) return no('Choose a faction that buys news.');
      my.sites ??= {};
      const rec = my.sites[id], site = rec ? siteById(w, id, rec.hex) : null;
      if (!rec || !site) return no('You have not found that sign.');
      if (rec.depth < 1) return no('Study the sign first so you know what it is.');
      if (rec.taken) return no('This place has already been emptied.');
      if (rec.sold) return no('You already sold this location.');
      if (rec.told.includes(faction)) return no('You already told them.');
      rec.told.push(faction);
      if (site.who.includes(faction)) return { ok: true, credits: 0, said: 'They already knew of it.' };
      const L = LAYERS[site.kind], want = earned(w, L.sell * (rec.depth >= 2 ? 1 : .5));
      const paid = Math.min(want, Math.floor(w.money[faction] || 0));
      if (paid > 0 && x.pay(faction, 'me', paid, 'find')) {
        rec.sold = true;
        x.stand('me', faction, rec.depth >= 2 ? 3 : 1, 'shared a find');
        return { ok: true, credits: paid, said: `They pay ${paid} credits for the coordinates.` };
      }
      x.stand('me', faction, 1, 'shared a find');
      return { ok: true, credits: 0, said: 'They had no credits to spare, only thanks.' };
    },
  },
  asks: {
    near: (w, my, { hex }, x) => (isHex(hex) ? near(w, x, hex) : []),
    stops: (w, my, { hex }, x) => !!first(w, my, x, hex),
    open: (w, my) => !!my.ask,
    site: (w, my, { hex }) => siteAt(w, hex),
  },
  view(w, my, x) {
    const at = here(w), hex = at && hexAt(w, w.me.ship), R = hex && regionOf(w, hex), sites = [];
    for (const id in my.sites || {}) { const sv = siteView(w, id, my.sites[id], hex, false); if (sv) sites.push(sv); }
    const near0 = hex && !w.places[at]?.own ? near(w, x, hex).slice(0, 12).map((c) => ({ id: c.id, looks: c.looks, sure: c.sure, foe: c.foe, area: area(w, c) })) : [], S = hex ? signs(w, my, hex, w.places[at]?.own ? at : null) : [], seen0 = S.slice(0, 8).map((s) => ({ id: `g${Math.floor(share(`${w.seed}/${s.id}`) * 1e9).toString(36)}`, kind: s.k, says: s.says, place: s.place, day: s.day, far: s.far, foe: s.foe, here: s.hex === hex, days: s.days ?? null })), line = (s) => ({ id: s.id, looks: s.says, sure: 0, foe: s.foe, area: null });
    return {
      region: R && { id: R.id, name: R.name, kind: R.kind, say: R.say },
      watch: my.watch,
      ask: my.ask && (({ id, looks: l, d, sure, area: a, foe, hunts, choices: q, sign }) => ({ id, looks: l, d: sure === 3 ? d : null, sure, area: a, foe, hunts, choices: q, ...(sign && { sign }) }))(my.ask),
      tips: my.tips.map((t) => ({ hex: t.hex, day: t.day, from: t.from })),
      sites,
      // the page draws the first six: three signs at most stand behind the first three ships and echoes
      near: [...near0.slice(0, 3), ...seen0.slice(0, near0.length ? 3 : 5).map(line), ...near0.slice(3)],
      signs: seen0,
    };
  },
};
