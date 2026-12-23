// Salvage: what is left of a ship, whose it is, who else wants it, and the work on it. Pure: no drawing. Tests: salvage.test.mjs. Numbers: rescue-data.js
//   const w = wreckOf(side, { site, day, winner })   a ledger: each kg of the ship is in one place of it, and total(w) never changes
//   claims(w, day) -> who says that it is theirs     racers(sky, w, P) -> who else comes, and on which day
//   ways(w, me) -> cut | tow | repair: can it be done, and why not
//   work(w, me, { days, racers }) -> what happened. It changes w and me: a kg that leaves the wreck is in me.goods or me.items
//   meet(w, me, P, racer, how)   share | pay | leave | fight        bodies(w, P, how)   home | left | robbed        opinion(P, w, act)
//   new Market()                 sells used parts and goods: the same thing at the same place brings less each time
// me: { people, cutters, room (kg), goods: {}, items: [], hurt: 0, careful }. careful: first make the reactor and the ammunition safe
import * as D from './rescue-data.js';
import { able } from './crew.js';
import { PARTS } from './parts.js';
import { priceOf } from './makers.js';
import { stand } from './rescue.js';
const { JOB, BACK, rnd } = D, sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const put = (o, g, kg) => { if (kg) o[g] = (o[g] || 0) + kg; };
const LOADS = { ore: 1, plate: 1, parts: 1, supplies: 1, food: 1, electronics: .1, rare: .02 }; // what a hold carries, and the share of the hold that it fills. Nobody sends a hold full of rare metals; the rest is supplies

// parts, crew, ship: those of one ship in a joined group. boats: what boats() of rescue.js gave, so that nobody is in a pod and on the wreck. keep: what flyable() wrote into a ship that was a wreck before: its design, its real hull, load and dead parts
export function wreckOf(S, { site = null, day = 0, winner = null, seed = 1, crew = S.crew, parts = S.P, ship = S.ship, fleet = ship.fleet, boats = null, lent = !!ship.lent, demi = null } = {}) {
  const s = parts === S.P ? S.sim : null, r = rnd(seed, 'wreck', ship.id), odd = fleet === 'xft', keep = ship.keep, design = keep?.design || ship, tonnes = design.tonnes, goods = {}, mods = [], pieces = [], weight = (p) => (PARTS[p.part]?.mass || 0) * p.share * 1000, items = parts.map((p, i) => ({ p, i })).filter((q) => q.p.kind !== 'none' && q.p.kind !== 'plate'); /* the steel of an armor plate is in the hull */
  const frame = Math.max(tonnes * 1000 - sum(design.parts.filter((p) => p.kind !== 'none'), weight), tonnes * 200) /* as bill() in build-data.js: at least a fifth is hull */, had = keep ? keep.hull : frame; let main = 1, dust = 0;
  if (s) { const all = s.whole; main = s.main.m / all; for (const b of s.bodies) if (b !== s.main && b.chunks.size && b.m / all > .004) pieces.push({ kg: had * b.m / all, spin: Math.hypot(...b.o) }); dust = had * Math.max(0, 1 - main) - sum(pieces, (p) => p.kg); }
  else { const hurt = sum(items, ({ p }) => (p.ok ? p.hurt : 1)) / Math.max(1, items.length); dust = had * hurt * .15; main = 1 - hurt * .35; if (hurt > .1) pieces.push({ kg: had * hurt * .2, spin: r() }); else dust += had * hurt * .2; }
  let kept = 0, holds = 0; for (const { p, i } of items) { const kg = weight(p), u = p.sim && s ? s.units[p.sim[0]] : null, o = u ? u.own[u.mods[p.sim[1]].cell] : 0, at = u && o < 0 ? 'dust' : u && s.chunks[o].body !== s.main ? 'adrift' : 'main', m = { i, part: p.part, kind: p.kind, name: p.name, share: p.share, kg, hurt: at === 'dust' ? 1 : p.ok ? Math.round(p.hurt * 1000) / 1000 : Math.max(p.hurt, .6 + .4 * r()), at };
    if (p.kind === 'cargo') { holds++; if (keep) { m.kg = kg * .15; kept += at === 'dust' ? 0 : 1 - m.hurt * .5; } else if (at !== 'dust') { const load = kg * .85 * (1 - m.hurt * .5), g = Object.keys(LOADS)[Math.floor(r() * 7)]; m.kg = kg - load; put(goods, g, load * LOADS[g]); put(goods, 'supplies', load * (1 - LOADS[g])); } }
    if (p.patch > m.hurt) m.patch = p.patch; if (!p.ok && p.hurt < 1) m.off = true; mods.push(m); }
  if (keep) { const f = holds ? kept / holds : 1; for (const g in keep.goods) { put(goods, g, keep.goods[g] * f); dust += keep.goods[g] * (1 - f); } for (const m of keep.dead) mods.push({ ...m }); }
  const out = new Set((boats?.boats || []).filter((b) => b.kind === 'pod').flatMap((b) => b.who.map((q) => q.i))), gone = new Set(boats?.dead || []), live = crew.map((m, i) => ({ i, kind: m.kind, hurt: !able(m), state: m.state })).filter((q) => q.state !== 'dead' && !out.has(q.i) && !gone.has(q.i));
  const w = { id: `${ship.id}/${seed}`, ship: design, fleet, name: ship.name, cls: ship.cls, tonnes, site, day, winner, odd, lent, demi, rooms: !!keep?.rooms, hull: had * main, frame, pieces, goods, dust: Math.max(0, dust) + sum(mods, (m) => (m.at === 'dust' ? m.kg : 0)), slag: 0, in: 0, out: 0, people: live, bodies: crew.filter((m) => m.state === 'dead').length, fell: crew.filter((m) => m.state === 'dead').length, core: D.LAW[fleet].core && parts.some((p) => p.kind === 'bridge' && p.ok) && !live.some((q) => !q.hurt) ? 1 : 0, judged: [], paid: [],
    reactor: s?.breach ? 'open' : s?.reactor?.state === 'unstable' ? 'unstable' : parts.some((p) => p.kind === 'reactor' && p.ok) ? (s?.reactor?.state === 'off' ? 'off' : 'ok') : parts.some((p) => p.kind === 'reactor' && p.hurt < 1) ? 'unstable' : 'off', ammo: Math.round(sum(parts, (p) => p.stock || 0)), study: odd ? D.XENO.kg * tonnes / 60000 : 0, seen: [], sim: s ? hull(s) : null };
  if (w.sim) w.sim.kg = w.hull; w.mods = mods.filter((m) => m.at !== 'dust'); w.total = total(w); return w;
}
// the holes, for the next fight of this hull. flyable() in tow.js takes away or puts back cells when the hull has another mass than kg
const hull = (s) => ({ up: s.units.map((u) => Uint8Array.from(u.own, (o) => (o >= 0 && s.chunks[o].body === s.main && !s.chunks[o].bit ? 1 : 0))), dmg: s.units.map((u) => Float32Array.from(u.dmg, (d) => Math.min(.95, d))) });
export const total = (w) => w.hull + sum(w.pieces, (p) => p.kg) + sum(w.mods, (m) => m.kg) + sum(Object.values(w.goods), (x) => x) + w.dust + w.slag + w.out - w.in;
export const mass = (w) => w.hull + sum(w.mods, (m) => (m.at === 'main' ? m.kg : 0)) + sum(Object.values(w.goods), (x) => x); // kg that a tow has to pull

// ---- whose it is. The one who holds the field, the fleet that built it, the owner of the place, the first line on it. A stolen ship still belongs to its old fleet (w.fleet)
export function claims(w, day = w.day) {
  const L = D.LAW[w.fleet], age = day - w.day, own = D.site(w.site)?.[3], l = []; if (L.holds > age && w.fleet !== 'xft') l.push({ f: w.fleet, why: L.holds === Infinity ? 'a warship keeps its flag' : 'their ship', until: w.day + L.holds });
  if (w.winner && w.winner !== w.fleet && age < D.FREE) l.push({ f: w.winner, why: 'they won the field', until: w.day + D.FREE }); if (own && own !== w.fleet && own !== w.winner) l.push({ f: own, why: 'it lies in their space', until: Infinity }); return l;
}
export function racers(sky, w, P) {
  const l = []; for (const ear of sky.ears) { const r = rnd(sky.seed, ear.id, 'race', w.id), k = ear.f === w.fleet ? 'own' : ear.winner ? 'winner' : ear.f; if (ear.what === 'station' && ear.f !== w.fleet && ear.f !== 'spc') continue; const want = clamp(D.RACE[k] * (w.odd ? 2.5 : 1) * (w.fleet === 'spc' && ear.f !== 'spc' ? .8 : 1), 0, 1); if (r() >= want) continue;
    l.push({ id: ear.id, f: ear.f, day: w.day + (ear.winner ? .5 + r() * 2 : .3 + r() * 4 + D.TRIP.far * ear.d / 1e11), cls: ear.cls, claim: claims(w).some((c) => c.f === ear.f), mood: stand(P, ear.f), pirate: !!ear.pirate }); }
  return l.sort((a, b) => a.day - b.day);
}
export const whole = (w, m) => m.share >= w.ship.parts[m.i].share * .999; // nobody has cut a piece out of it
const NEED = ['reactor', 'bridge', 'drive', 'folder'];
export function ways(w, me) {
  const gone = NEED.filter((k) => !w.mods.some((m) => m.kind === k && m.at === 'main' && whole(w, m))), dead = NEED.filter((k) => !gone.includes(k) && !w.mods.some((m) => m.kind === k && m.at === 'main' && whole(w, m) && m.hurt <= D.SPOT.most)), no = [...gone, ...dead];
  const bare = w.hull <= w.frame * D.LEAST;
  return { cut: { ok: me.people > 0 && !w.lent, why: w.lent ? 'a ship on loan belongs to its lender' : me.people > 0 ? '' : 'nobody can work' }, tow: { ok: w.reactor !== 'open' && !bare, why: w.reactor === 'open' ? 'the reactor is open' : bare ? 'too little hull hangs together' : '' }, repair: { ok: !no.length && !['open', 'unstable'].includes(w.reactor) && !w.odd && !bare, why: bare ? 'too little hull hangs together' : w.reactor === 'unstable' ? 'first the reactor must be safe' : w.odd ? 'nobody knows how it works' : no.length ? `no ${no.join(', no ')} that can work again` : w.reactor === 'open' ? 'the reactor is open' : '' } };
}

// ---- the work, in steps of three hours. me.want: 'parts' (first what sells best for each kg), 'hull', 'study', 'keep' (whole modules: me.keep, a list of their places)
export const savable = (w, m) => !w.odd && m.at === 'main' && m.hurt < 1 && m.kind !== 'cargo' && whole(w, m), risk = (m, careful = true) => Math.min(.9, D.KEEP.fail + D.KEEP.hurt * Math.max(m.hurt, m.patch || 0) + (careful ? 0 : D.KEEP.rash)), effort = (m, people) => m.kg / Math.max(1e-9, people / JOB.gang * JOB.move * D.KEEP.slow); // effort: days for one try
const held = (me) => sum(Object.values(me.goods), (x) => x) + sum(me.items, (m) => m.kg);
export const crewOf = (o = {}) => ({ people: 12, cutters: 1, room: 5e5, goods: {}, items: [], hurt: 0, dead: 0, careful: true, want: 'parts', day: null, ...o });
export function work(w, me, { days = 1, racers: R = [], seed = 1 } = {}) {
  if (w.lent) return { log: [], stop: 'lent', days: 0 };
  const log = [], t0 = me.day = Math.max(me.day ?? w.day, w.day); let left = days; const say = (kind, o = {}) => log.push({ day: Math.round(me.day * 100) / 100, kind, ...o });
  while (left > 1e-9) { const dt = Math.min(left, JOB.hours), r = rnd(seed, w.id, 'work', Math.round(me.day * 1000)), next = R.find((x) => !x.met && x.day <= me.day); if (next) { next.met = true; say('racer', { racer: next }); return { log, stop: 'racer', racer: next, days: me.day - t0 }; }
    left -= dt; me.day += dt; const gangs = me.people / JOB.gang; if (gangs <= 0) { say('nobody'); return { log, stop: 'nobody', days: me.day - t0 }; }
    // people who still live on it fight, if they are not of our side
    const foe = w.people.filter((q) => !q.hurt).length; if (foe && !me.peace) { const lose = Math.min(me.people, Math.round(foe * JOB.fight * 8 * r())); me.people -= lose; me.dead += lose; for (const q of w.people) if (!q.hurt && r() < Math.min(.9, me.people / (foe * 3 + 1))) q.hurt = true; say('fight', { lose, foe }); continue; }
    // what can still go off
    if (w.reactor === 'unstable' || w.ammo > 0) { const what = w.reactor === 'unstable' ? 'reactor' : 'ammo'; if (me.careful) { w.safe = (w.safe || 0) + dt * Math.min(2, gangs); if (w.safe >= JOB.safe[what]) { w.safe = 0; if (what === 'reactor') w.reactor = 'off'; else { w.ammo = 0; } say('safe', { what }); } }
      if (r() < 1 - (1 - JOB.blow[what] * (me.careful ? .12 : 1)) ** dt) { blow(w, me, what, r); say('blast', { what }); return { log, stop: 'blast', days: me.day - t0 }; } if (me.careful) continue; }
    if (w.odd && r() < 1 - (1 - D.XENO.wakes) ** dt) { const lose = Math.min(me.people, 1 + Math.floor(r() * 4)); me.people -= lose; me.dead += lose; say('moves', { lose }); }
    if (w.demi) { (me.demi ||= []).push(w.demi); say('demiurge', { thing: w.demi }); w.demi = null; } // the caller gives it to hold() of hunt.js
    const hot = w.reactor === 'open' ? JOB.hot : 1; const fast = me.careful ? 1 : JOB.rough.fast, good = me.careful ? 1 : JOB.rough.back, knock = (m) => (me.careful ? m : { ...m, hurt: Math.min(.95, m.hurt + JOB.rough.hurt[0] + r() * (JOB.rough.hurt[1] - JOB.rough.hurt[0])) }); /* quick and rough, or slow and complete */ let hands = gangs * JOB.move * dt * hot * fast; const room = () => me.room - held(me);
    if (w.study > 0 && me.want === 'study') { const kg = Math.min(w.study, D.XENO.day * gangs * dt * hot, room()), from = Math.min(kg, w.hull); w.study -= kg; w.hull -= from; w.out += from; put(me.goods, 'salvage', from); if (kg <= 0) { say('done'); break; } continue; }
    // whole modules that the crew wants to keep, one after the other. A try can fail and hurt the module; a dead one stays in the wreck
    if (me.want === 'keep') { const m = w.mods.find((q) => me.keep?.includes(q.i) && savable(w, q)); if (!m) { say('done'); return { log, stop: 'done', days: me.day - t0 }; } if (m.kg > room()) { say('full'); return { log, stop: 'full', days: me.day - t0 }; } w.lift = (w.lift || 0) + hands * D.KEEP.slow; if (w.lift < m.kg) continue; w.lift = 0; if (r() < risk(m, me.careful)) { m.hurt = Math.min(1, m.hurt + D.KEEP.more[0] + r() * (D.KEEP.more[1] - D.KEEP.more[0])); say(m.hurt >= 1 ? 'broken' : 'slipped', { part: m.part, i: m.i, hurt: m.hurt }); continue; } w.mods.splice(w.mods.indexOf(m), 1); w.out += m.kg; me.items.push({ ...m, from: w.id, fleet: w.fleet }); say('part', { part: m.part, name: m.name, hurt: m.hurt }); continue; }
    for (const g in w.goods) { const kg = Math.min(w.goods[g], hands, room()); if (kg <= 0) continue; w.goods[g] -= kg; w.out += kg; put(me.goods, g, kg); hands -= kg; if (w.goods[g] < 1e-6) delete w.goods[g]; }
    // whole parts, the best price for each kg first. What does not fit in the hold stays; what is broken is cut
    if (me.want !== 'hull') { const l = w.mods.filter((m) => m.hurt < .9 && !w.odd && m.kg <= room() && (m.at === 'main' || me.day - w.day < 1 / D.STRAY.days)).sort((a, b) => value(b) / b.kg - value(a) / a.kg); w.lift = (w.lift || 0) + hands; let any = false; while (l.length && w.lift >= l[0].kg && l[0].kg <= room()) { const m = l.shift(); w.lift -= m.kg; w.mods.splice(w.mods.indexOf(m), 1); w.out += m.kg; me.items.push({ ...knock(m), from: w.id, fleet: w.fleet }); any = true; say('part', { part: m.part, name: m.name, hurt: m.hurt }); } if (l.length && !(l[0].kg > room())) continue; if (!any && !w.mods.some((m) => m.kg <= room())) w.lift = 0; }
    // the cutter: hull, then loose pieces, then broken parts
    const cut = (me.cutters * PARTS.cutter.beam * 1e6 * JOB.eff / JOB.seam * D.DAY + gangs * JOB.hand) * dt * hot * fast, back = BACK.plate * good; let kg = Math.min(cut, room() / back); const from = w.hull > 1 ? 'hull' : w.pieces.some((p) => p.kg > 1) ? 'pieces' : w.mods.length ? 'mods' : null; if (!from) { say('done'); break; } if (kg <= 1e-6) { say('full'); return { log, stop: 'full', days: me.day - t0 }; }
    if (from === 'hull') { kg = Math.min(kg, w.hull); w.hull -= kg; split(w, me, { plate: kg * back }, kg); } else if (from === 'pieces') { const p = w.pieces.find((q) => q.kg > 1), catchable = clamp(1 - D.STRAY.days * (me.day - w.day), 0, 1) * D.STRAY.share; kg = Math.min(kg, p.kg); p.kg -= kg; split(w, me, { plate: kg * back * catchable }, kg); } else { const m = w.mods[0]; kg = Math.min(kg, m.kg); const f = kg / m.kg, g = D.scrap(m.part, kg); m.kg -= kg; m.share *= 1 - f; split(w, me, { parts: g.parts * (1 - m.hurt * .5) * good, nevenite: g.nevenite * (1 - m.hurt * .5) * good }, kg); if (m.kg < 1e-6) { w.mods.shift(); } } }
  return { log, stop: left > 1e-9 ? 'done' : 'time', days: me.day - t0 };
}
const split = (w, me, goods, kg) => { let got = 0; for (const g in goods) { put(me.goods, g, goods[g]); got += goods[g]; } w.out += got; w.slag += kg - got; };
function blow(w, me, what, r) { const f = what === 'reactor' ? .3 + r() * .4 : .08 + r() * .2, gone = w.hull * f; w.hull -= gone; w.dust += gone; for (const m of [...w.mods]) { m.hurt = Math.min(1, m.hurt + f * r() * 1.6); if (m.hurt >= 1) { w.mods.splice(w.mods.indexOf(m), 1); w.dust += m.kg; } } if (what === 'reactor') w.reactor = 'open'; w.ammo = 0; w.safe = 0; const lose = Math.round(me.people * f * r()); me.people -= lose; me.dead += lose; me.hurt = Math.min(1, me.hurt + f * r() * .6); }

// ---- the others at the wreck. share: half of what is left goes to them. pay: their part in money. fight: the page makes it a real fight
export function meet(w, me, P, R, how) {
  const worth = wreckWorth(w), own = R.f === w.fleet; if (how === 'leave') return { P, over: true }; if (how === 'fight') return { P: note(P, w, { do: 'fought-for-wreck', of: R.f }), fight: { by: R.f, cls: R.cls, pirates: R.pirate } };
  if (how === 'pay') { const cr = Math.ceil(worth * (own ? .5 : R.claim ? .3 : .15)); if (P.cr >= cr) w.paid.push(R.f); return P.cr < cr ? { P, no: 'not enough credits' } : { P: note({ ...P, cr: P.cr - cr }, w, { do: 'paid-claim', of: R.f }), cr }; }
  if (w.lent) return { P, no: 'a ship on loan is not yours to share' }; if (how !== 'share') throw new Error(`No answer "${how}".`); if (R.mood <= D.STAND.foe || (own && R.f !== 'spc') || R.f === 'mma') return { P, no: 'they do not share' };
  const l = [...w.mods].sort((a, b) => value(b) - value(a)); let kg = 0; l.forEach((m, k) => { if (k % 2) return; w.mods.splice(w.mods.indexOf(m), 1); kg += m.kg; }); const half = w.hull / 2; w.hull -= half; w.out += kg + half; return { P: note(P, w, { do: 'shared-wreck', of: R.f }), gave: kg + half };
}
const note = (P, w, d) => ({ ...P, deeds: [...P.deeds, { day: P.day, site: w.site, seen: w.seen, ...d }] });
// what the builder's people think. seen: they know it. act: cut | tow | take | home | left | robbed | back | core | sold
export const opinion = (P, w, act) => { const x = D.MIND[w.fleet][act] ?? 0, n = ['home', 'left', 'robbed'].includes(act) ? Math.min(2, w.fell / 10) : 1; return x * n * (w.fleet === P.faction && x < 0 ? 1.5 : 1); };
// each act counts once for a wreck. A mind can be given back or sold only when there is one. Who else says that the wreck is theirs does not like it either
export function judge(P, w, act, seen = true) { const key = seen ? act : `${act}?`, late = seen && w.judged.includes(`${act}?`); /* news that comes later still counts */ if (w.judged.includes(key) || w.judged.includes(act) || (['core', 'sold'].includes(act) && !w.core && !late)) return P; w.judged.push(key); if (['core', 'sold'].includes(act)) w.core = 0; const x = opinion(P, w, act) * (act === 'back' ? Math.min(1, w.hull / w.frame) ** 2 * (w.judged.includes('cut') ? .5 : 1) : 1) /* thanks for a ship, not for its bones */, also = seen && ['cut', 'tow', 'take'].includes(act) && !w.judged.includes('claim') ? claims(w, P.day).filter((c) => c.f !== w.fleet && c.f !== P.faction && !w.paid.includes(c.f)) : []; if (also.length) w.judged.push('claim'); const Q = note(P, { ...w, seen: seen ? [w.fleet] : [] }, { do: { cut: 'stripped-wreck', tow: 'towed-wreck', take: 'took-ship', home: 'bodies-home', left: 'bodies-left', robbed: 'bodies-robbed', back: 'gave-ship-back', core: 'core-returned', sold: 'core-sold' }[act], of: w.fleet, who: w.bodies }); const S = { ...Q.stand }; for (const c of also) S[c.f] = clamp(stand(P, c.f) + D.CLAIM, -1, 1); if (seen && w.fleet !== 'xft') S[w.fleet] = clamp(stand(P, w.fleet) + x, -1, 1); return { ...Q, stand: S }; }
export function bodies(w, P, how, seen = how === 'home' ? true : rnd(w.id, 'witness')() < .4) { if (!w.bodies) return P; const Q = judge(P, w, how, seen), cr = how === 'robbed' ? w.bodies * 60 : 0; w.bodies = how === 'left' ? w.bodies : 0; return { ...Q, cr: Q.cr + cr }; }

// ---- money. value: what a used part brings when nobody has sold one here
export const value = (m) => (PARTS[m.part]?.cost || 0) * (m.maker || m.grade > 1 ? priceOf(m) : 1) * m.share * D.USED.part * (1 - Math.max(m.hurt, m.patch || 0)); // patch: the damage under a repair on the spot
export const wreckWorth = (w) => sum(w.mods, value) + (w.hull + sum(w.pieces, (p) => p.kg * .3)) * BACK.plate * D.BASE.plate + sum(Object.keys(w.goods), (g) => w.goods[g] * D.BASE[g]) + w.study * D.BASE.salvage;
export class Market {
  constructor() { this.sold = {}; }
  old(key, day) { const q = this.sold[key]; return q ? q.n * .5 ** (Math.max(0, day - q.day) / D.USED.half) : 0; }
  add(key, day, n) { this.sold[key] = { n: this.old(key, day) + n, day }; }
  // all that came out of wrecks looks for the same few buyers. x: cr at the full price. glut: what is really paid for it
  glut(x, day) { const G = D.USED.glut, a = this.old('all', day), F = (z) => -G / (1 + z / G); return F(a + x) - F(a); }
  quote(m, site, day) { return this.glut(this.full(m, site, day), day); }
  full(m, site, day) { return value(m) * D.USED.again ** this.old(`${site}|${m.part}`, day) * D.USED.all ** this.old(m.part, day); }
  part(m, site, day) { if (m.lent) return 0; const x = this.full(m, site, day), cr = this.glut(x, day); this.add('all', day, x); this.add(`${site}|${m.part}`, day, m.share); this.add(m.part, day, m.share); return cr; }
  good(g, kg, site, day) { const W = D.USED.want[g] || 1e6, key = `${site}|${g}`, x = this.old(key, day) / W, y = x + kg / W, F = (z) => { const e = 1 - D.USED.k, z1 = D.USED.least ** (-1 / D.USED.k) - 1; return z <= z1 ? ((1 + z) ** e - 1) / e : ((1 + z1) ** e - 1) / e + D.USED.least * (z - z1); }; this.add(key, day, kg); const v = (D.BASE[g] || 0) * W * (F(y) - F(x)), cr = this.glut(v, day); this.add('all', day, v); return cr; } // the price falls along the way, so many small sales bring the same as one large one
  sell(me, site, day) { let cr = 0; for (const m of me.items) cr += this.part(m, site, day); for (const g in me.goods) cr += this.good(g, me.goods[g], site, day); me.items = me.items.filter((m) => m.lent); me.goods = {}; return cr; }
}
