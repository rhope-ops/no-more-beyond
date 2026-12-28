// The drydock of a port: what is on your ship, what goes in where, how a gun or a shield is set, what it does to the ship and what it costs. Pure: no drawing, no page. Plan: docs/plans/2026-12-28-westerlund-drydock.md
//   const D = new Dock(visit)          visit: guild-port.js (money, clock, who is hired, what is broken)
//   D.at(id)        what is at a place with the plan in it: { part, maker, works, set } or null (left empty).  D.now(id)  what is there today
//   D.goes(id)      what this port sells for a place: [{ i, ...stock, share, odd }]. odd: only the Guild would do that.  D.takes(i)  the places that take a piece of the stock
//   D.fit(id, i)  D.empty(id)  D.setting(id, 'wide')  D.back(id)  D.clear()     change the plan, never the ship
//   D.sum()         { cr, h, n, why }   money (less than 0: you get some), hours, changed places, and why it can't be done.  D.build()  does it
//   D.words(ship)   what the plan does to the ship: [{ key, say, good }]. good: 1 better than today, -1 worse, 0 the same
// The numbers of a module are those of parts.js, the sums are those of measure() in ship-rules.js (a test compares both). A place has room for so many tonnes; a part that is larger comes as a smaller one of its kind, as on all hulls of the fight (`share` in intel-hulls.js)
import { PARTS } from './parts.js'; import { MOUNT, SHIELD } from './duel-law.js'; import { RISE } from './yard-life.js';
const yes = (say, more) => ({ ok: true, say, ...more }), no = (say) => ({ ok: false, say }), sum = (l, f) => l.reduce((n, x) => n + f(x), 0), low = (t) => t[0].toLowerCase() + t.slice(1);
// ---- the ship: the Jackal as the fight knows her (exu-P-role1 in intel-hulls.js). room: t for each of its n things. life: a ship needs it, so it can't stay empty. turns: which settings the place allows. in: it sits inside, so the hull does not show it
export const SHIP = { len: 160, tonnes: 4000, lift: 3000, carry: 1.5, loop: 3, hands: 18 };
export const FIT = [
  { id: 'guns', name: 'Bow guns', n: 2, room: 120, has: 'rail', set: 'fixed', turns: ['fixed', 'narrow'], why: 'The barrels run through the bow, so they can’t turn all round.' }, { id: 'top', name: 'Top gun', n: 1, room: 60, has: 'rail', set: 'wide', turns: ['fixed', 'narrow', 'wide'] },
  { id: 'lasers', name: 'Starboard gun', n: 1, room: 60, has: 'laser', set: 'wide', turns: ['fixed', 'narrow', 'wide'] }, { id: 'beam', name: 'Port gun', n: 1, room: 120, has: 'beam', set: 'wide', turns: ['fixed', 'narrow', 'wide'] },
  { id: 'cells', name: 'Under the bow', n: 1, room: 98, has: 'cells' }, { id: 'guard', name: 'Guard guns', n: 5, room: 14, has: 'flak' }, { id: 'sensor', name: 'Sensor mast', n: 1, room: 20, has: 'sensor' }, { id: 'rads', name: 'Radiators', n: 2, room: 76.5, has: 'rad2', life: true }, { id: 'drive', name: 'Engines', n: 1, room: 610, has: 'drive2', life: true },
  { id: 'reactor', name: 'Reactor', n: 1, room: 900, has: 'reactor1', life: true, in: true }, { id: 'bank', name: 'Battery room', n: 1, room: 90, has: 'bank', in: true }, { id: 'shield', name: 'Shield coil', n: 1, room: 60, has: 'shield', set: 'arc', turns: ['arc', 'bubble'], in: true },
];
// what no yard touches here
const REST = [['folder1', 1], ['tank', 4], ['bridge1', 1]];
const WEAPON = new Set(['gun', 'missiles', 'tool']), SMALL = new Set(['flak', 'pd', 'sand', 'decoy', 'sensor', 'sink', 'shield', 'battery', 'radiator']); // SMALL: a thing that needs no barrel and no crew on the hull
const HOME = { guns: ['gun'], top: ['gun'], lasers: ['gun'], beam: ['gun'], cells: ['missiles'], guard: ['flak', 'pd', 'sand', 'decoy'], sensor: ['sensor'], rads: ['radiator'], drive: ['drive'], reactor: ['reactor'], bank: ['battery', 'sink'], shield: ['shield'] }, LEAST = .18; // a part under this share of its size does nothing
// ---- what this port sells. price: share of a new one. works: share of what a new one does. maker: whose engineers know it. Everything is a sample, but the parts
export const USED = { price: .4, works: .8 }, NEW = { price: 1.1, works: 1 }, SELL = { new: .5, used: .2 }, HOURS = { fit: 5, more: 1.5, set: 2 }, SETS = 350 /* cr for each thing that is set anew */, KNOWS = .5 /* what a foreign part gives while nobody on board knows it */;
export const STOCK = [
  ['rail', 'spc', 1, 'Two families shared it. Both say the other one bent the barrel.'], ['laser', 'spc', 1, 'A rock cutter once. It still likes rock better.'], ['beam', 'exu', 0, 'Fell off a Navy list. Don’t ask which navy.'], ['emp', 'spc', 1, 'Shuts machines up for half a minute.'], ['cells', 'exu', 1, 'The tubes are old. The missiles are yours to buy.'], ['cutter', 'spc', 1, 'For rock and ice, and for people who stand too near.'],
  ['flak', 'spc', 1, 'Fills a cone with steel. Good against missiles, useless far out.'], ['guard', 'exu', 0, 'Burns one missile at a time, and it never sleeps.'], ['decoy', 'spc', 1, 'Throws hot chaff. Missiles chase it, not you.'], ['sand', 'spc', 1, 'A cloud that eats most light. Yours too.'], ['sensor', 'exu', 1, 'Sees a warm ship at 90,000 km, on a good day.'],
  ['rad2', 'exu', 1, 'Straightened twice. It holds.'], ['sink', 'exu', 1, 'Swallows heat when the radiators can’t.'], ['drive4', 'spc', 1, 'Pulled a freighter for thirty years. More push, more heat.'], ['reactor2', 'exu', 1, 'Navy plans, built in a Union yard. It’s heavy, and it’s worth it.'], ['bank', 'spc', 1, 'Cells from six different ships.'], ['shield0', 'spc', 0, 'Small and cheap. It stops the first hit.'], ['shield', 'nmb', 0, 'Nobody here knows why it works. It works.'],
].map(([part, maker, used, say], i) => ({ i, part, maker, used: !!used, say })).filter((q) => !(PARTS[q.part].over >= SHIP.len));
export const KNOW = { exu: 'the Union', spc: 'the Guild', jsn: 'the Navy', nmb: 'No More Beyond' };
// what people call a part, one and more of them
export const NAME = { rail: ['railgun', 'railguns'], laser: ['laser', 'lasers'], beam: ['particle beam', 'particle beams'], emp: ['pulse antenna', 'pulse antennas'], cells: ['missile cells', 'missile cells'], cutter: ['mining laser', 'mining lasers'], flak: ['flak gun', 'flak guns'], guard: ['guard laser', 'guard lasers'], decoy: ['decoy launcher', 'decoy launchers'], sand: ['sand screen', 'sand screens'], sensor: ['sensor', 'sensors'], rad2: ['radiator', 'radiators'], sink: ['heat sink', 'heat sinks'], drive2: ['twin drive'], drive4: ['four-bell drive'], reactor1: ['120 MW reactor'], reactor2: ['260 MW reactor'], bank: ['battery', 'batteries'], shield0: ['small shield', 'small shields'], shield: ['shield coil', 'shield coils'] };
export const called = (part, n = 1) => { const t = NAME[part][n > 1 ? 1 : 0] || NAME[part][0]; return t[0].toUpperCase() + t.slice(1); };
export const place = (id) => FIT.find((p) => p.id === id), shareOf = (p, part) => Math.min(1, Math.round(p.room / PARTS[part].mass * 1000) / 1000);
const GOOD = ['out', 'hold', 'shed', 'store', 'cool', 'thrust', 'sink', 'beam']; // what a worn or a foreign part gives less of. What it eats and its waste stay
// ---- how it looks. Each fit that differs from the ship as she came has a name for its picture; null: it looks the same. A place inside, the radiators and the engines have words only
export const NEAR = ['guns', 'top', 'lasers', 'beam', 'cells', 'guard', 'sensor'], isGun = (part) => ['gun', 'tool'].includes(PARTS[part].kind);
export const lookOf = (id, q) => { const p = place(id); if (!NEAR.includes(id)) return null; if (!q) return 'empty'; if (id === 'guns' && q.part === 'rail') return null; const gun = isGun(q.part) && p.turns; return q.maker === 'exu' && q.part === p.has && (!gun || q.set === p.set) ? null : [q.part, q.maker, gun && (HOME[id].includes(PARTS[q.part].kind) ? q.set : p.turns[0])].filter(Boolean).join('-'); };
// every fit of a place that has its own picture: { key, q }
export function looks(id) { const p = place(id), l = new Map([['empty', null]]); for (const q of [{ part: p.has, maker: 'exu' }, ...STOCK.filter((x) => goesIn(p, x.part))]) for (const set of isGun(q.part) && p.turns || [null]) { const o = { part: q.part, maker: q.maker, set }, k = lookOf(id, o); if (k && !l.has(k)) l.set(k, k.endsWith(`-${set}`) || !set ? o : { ...o, set: p.turns[0] }); } return [...l].map(([key, q]) => ({ key, q })); }
const goesIn = (p, part) => { const { kind } = PARTS[part]; return shareOf(p, part) >= LEAST && (HOME[p.id].includes(kind) || !p.life && !p.in && (WEAPON.has(kind) || SMALL.has(kind))); };
export class Dock {
  constructor(visit) { this.G = visit; this.ship = Object.fromEntries(FIT.map((p) => [p.id, { part: p.has, maker: 'exu', used: false, set: p.set || null }])); this.plan = {}; }
  now(id) { return this.ship[id]; }
  at(id) { return id in this.plan ? this.plan[id] : this.ship[id]; }
  // ---- what goes where. A place takes its own kind; the Guild also welds a weapon or a small thing where another yard would laugh
  goes(id) { const p = place(id); return STOCK.filter((q) => goesIn(p, q.part)).map((q) => ({ ...q, share: shareOf(p, q.part), odd: !HOME[id].includes(PARTS[q.part].kind) })).sort((a, b) => a.odd - b.odd || (a.part === this.ship[id]?.part) - (b.part === this.ship[id]?.part)); }
  takes(i) { return FIT.filter((p) => this.goes(p.id).some((q) => q.i === i)).map((p) => p.id); }
  fit(id, i) { const q = this.goes(id).find((x) => x.i === i), p = place(id); if (!q) return no('That doesn’t go in there.'); const turns = this.turns(id, q.part), was = this.at(id)?.set; this.put(id, { part: q.part, maker: q.maker, used: q.used, i, set: turns.includes(was) ? was : turns.includes(p.set) ? p.set : turns[0] || null }); return yes(''); }
  empty(id) { if (place(id).life) return no(`She can’t live without ${low(place(id).name)}.`); this.put(id, null); return yes(''); }
  setting(id, set) { const q = this.at(id); if (!q || !this.turns(id, q.part).includes(set)) return no('It can’t be set like that.'); this.put(id, { ...q, set }); return yes(''); }
  put(id, q) { const a = this.ship[id]; if (q === a || q && a && q.i === a.i && q.part === a.part && q.maker === a.maker && q.used === a.used && q.set === a.set) delete this.plan[id]; else this.plan[id] = q; }
  back(id) { delete this.plan[id]; } clear() { this.plan = {}; }
  // the settings that a part has at a place
  turns(id, part = this.at(id)?.part) { const p = place(id), k = part && PARTS[part].kind; return k === 'gun' || k === 'tool' ? p.turns && k !== 'shield' && p.id !== 'shield' ? p.turns : ['wide'] : k === 'shield' ? ['arc', 'bubble'] : []; }

  // ---- money and hours. cost: of the part alone, for all things of the place
  cost(id, q) { const p = place(id); return Math.round(PARTS[q.part].cost * shareOf(p, q.part) * p.n * (q.used ? USED : NEW).price / 100) * 100; }
  // what they give for the old one. A broken part is worth what still works of it
  worth(id) { const p = place(id), q = this.ship[id], hurt = this.G.places.find((x) => x.id === id)?.hurt || 0; return q ? Math.round(PARTS[q.part].cost * shareOf(p, q.part) * p.n * (q.used ? SELL.used : SELL.new) * (1 - hurt) / 100) * 100 : 0; }
  changed(id) { const a = this.ship[id], b = this.at(id); return id in this.plan ? (a && b && a.part === b.part && a.i === b.i && a.used === b.used ? 'set' : 'fit') : null; }
  sum() {
    const l = FIT.filter((p) => p.id in this.plan), fits = l.filter((p) => this.changed(p.id) === 'fit'), cr = sum(fits, (p) => (this.plan[p.id] ? this.cost(p.id, this.plan[p.id]) : 0) - this.worth(p.id)) + sum(l, (p) => (this.changed(p.id) === 'set' ? SETS * p.n : 0)), h = fits.length ? HOURS.fit + HOURS.more * (l.length - 1) : l.length ? HOURS.set + (l.length - 1) : 0, m = this.measure(); let why = '';
    if (m.steady > m.out) why = 'The reactor can’t feed all of that, even with the guns silent.'; else if (m.tonnes > m.carry) why = `She’s ${num(m.tonnes - m.carry)} t too heavy to fold home.`; else if (m.restFor < Infinity) why = 'She’d cook even with the guns silent.'; else if (cr > this.G.credits) why = `You’re ${num(cr - this.G.credits)} credits short.`; return { cr, h: Math.ceil(h), n: l.length, why };
  }
  build() { const s = this.sum(); if (!s.n) return no('Nothing has changed.'); if (s.why) return no(s.why); this.G.credits -= s.cr; for (const id in this.plan) { const fit = this.changed(id) === 'fit', q = this.G.places.find((x) => x.id === id); if (fit && q) q.hurt = 0; } Object.assign(this.ship, this.plan); this.plan = {}; this.G.run(s.h * 60); return yes(`Done. It took ${s.h} hours.`, s); }

  // ---- what the ship can do. now: without the plan. The formulas are those of measure() in ship-rules.js; broken parts count as whole, because the plan is about the ship that you will have
  knows(maker) { return maker === 'exu' || this.G.hired.some((id) => ENGINEER[id] === maker); }
  gives(q) { return (q.used ? USED.works : 1) * (this.knows(q.maker) ? 1 : KNOWS); }
  measure(now = false) {
    const list = [...REST.map(([part, n]) => ({ T: PARTS[part], n })), ...FIT.flatMap((p) => { const q = now ? this.ship[p.id] : this.at(p.id); if (!q) return []; const k = this.gives(q), T = { ...PARTS[q.part] }; for (const f of GOOD) if (typeof T[f] === 'number') T[f] *= k; if (T.kind === 'shield' && q.set === 'bubble') T.mw *= BUBBLE; return [{ T, n: shareOf(p, q.part) * p.n }]; })], of = (...k) => list.filter((p) => k.includes(p.T.kind)), all = (l, f) => sum(l, (p) => (p.T[f] || 0) * p.n);
    const R = of('reactor'), rads = of('radiator'), guns = of('gun'), out = all(R, 'out'), waste = R[0] ? PARTS[partOf(R[0].T)].heat / PARTS[partOf(R[0].T)].out : 0, house = sum(list.filter((p) => !['gun', 'drive', 'folder'].includes(p.T.kind)), (p) => (p.T.mw || 0) * p.n), drive = all(of('drive'), 'mw'), arms = all(guns, 'mw'), steady = house + drive + all(of('folder'), 'mw');
    const base = out * .03 + all(of('shield', 'flak', 'belt'), 'mw') + drive, burn = all(of('drive'), 'heat'), light = sum(guns.filter((p) => p.T.arm !== 'rail'), (p) => (p.T.mw - p.T.beam) * p.n), rest = Math.min(out, base) * waste + base + burn, fight = Math.min(out, base + arms) * waste + base + light + burn, K = rads.length ? Math.max(...rads.map((p) => p.T.kelvin)) : 1200, shed = all(rads, 'shed'), loop = SHIP.loop + all(of('sink'), 'sink') / RISE;
    const until = (H) => { let T = K * .85, t = 0; for (; t < 600 && T < K * HOT; t += .5) T += (H - (T > K * .85 ? shed * (T / K) ** 4 : 0)) / loop * .5; return t < 600 ? t : Infinity; }, hold = all(of('battery'), 'hold');
    return { out, steady, arms, hold, last: steady + arms > out ? hold / (steady + arms - out) : Infinity, rest, fight, shed, restFor: until(rest), fightFor: until(fight), tonnes: SHIP.tonnes + all(list, 'mass') - BARE, carry: SHIP.lift * SHIP.carry, thrust: all(of('drive'), 'thrust'), store: all(of('shield'), 'store') };
  }
  // people at the modules: one hand at each that doesn't run alone, and all others of the crew (18 on this ship by the data of the fight)
  hands(now = false) { const of = (get) => sum(FIT, (p) => { const q = get(p.id), P = q && PARTS[q.part]; return P?.run === 'inter' ? (P.seats || 1) * p.n : 0; }); return SHIP.hands + of((id) => (now ? this.ship : { [id]: this.at(id) })[id]) - SEATED; }
  words() {
    const a = this.measure(true), b = this.measure(), sign = (x, y, by = .02) => (Math.abs(y - x) <= by * Math.max(Math.abs(x), Math.abs(y), 1e-9) || x === y ? 0 : y > x ? 1 : -1), last = (m) => (m.last === Infinity ? 1e6 : m.last), hot = (m) => (m.fightFor < Infinity ? m.fightFor - 1e4 : -m.fight / Math.max(1, m.shed)), left = b.carry - b.tonnes, warm = sign(hot(a), hot(b)), hands = this.hands() - Math.max(this.hands(true), this.G.crew);
    return [
      { key: 'power', good: sign(last(a), last(b)), say: b.steady > b.out ? 'The reactor can’t feed her.' : b.last === Infinity ? 'There’s power for everything at once.' : b.hold < 1 ? 'With all guns firing there isn’t enough power, so they load slower.' : `With all guns firing, the battery lasts ${mins(b.last)}.` },
      { key: 'heat', good: warm, say: b.fightFor < Infinity ? `She overheats ${mins(b.fightFor)} after all guns open up.` : b.fight / Math.max(1, b.shed) < .8 ? 'She stays cool, even in a long fight.' : warm < 0 ? 'She gets hotter in a fight, but she holds.' : warm > 0 ? 'She doesn’t get as hot in a fight.' : 'She gets hot in a fight, but she holds.' },
      { key: 'weight', good: sign(a.carry - a.tonnes, left), say: left < 0 ? `She’s ${num(-left)} t too heavy to fold home.` : `Her Folder engine can lift ${num(left)} t more.` },
      ...(sign(a.thrust, b.thrust) ? [{ key: 'thrust', good: sign(a.thrust, b.thrust), say: b.thrust > a.thrust ? 'She gets away faster.' : 'She’s slower to get away.' }] : []), ...(sign(a.store, b.store) ? [{ key: 'shield', good: sign(a.store, b.store), say: !b.store ? 'She has no shield any more.' : b.store > a.store ? 'Her shield stops more.' : 'Her shield stops less.' }] : []), ...(this.ship.sensor && !FIT.some((p) => this.at(p.id) && PARTS[this.at(p.id).part].kind === 'sensor') ? [{ key: 'eyes', good: -1, say: 'She can’t see far without a sensor.' }] : []), ...(hands > 0 ? [{ key: 'hands', good: -1, say: hands === 1 ? 'One gun has nobody to run it.' : `${WORD[hands]?.replace(/^./, (c) => c.toUpperCase()) || hands} guns have nobody to run them.` }] : []),
    ];
  }
}
export { HOT };
const ENGINEER = { ozzly: 'spc' }, BUBBLE = 1.5 /* a shield all round eats more: "needs more power" (the Maintainer, 2026-12-25). The factor is a sample */, HOT = 1.1 /* the number of battle.js, which is too large for this page (a test compares them) */, SEATED = sum(FIT, (p) => (PARTS[p.has].run === 'inter' ? (PARTS[p.has].seats || 1) * p.n : 0)), BARE = sum([...REST.map(([p, n]) => [p, n]), ...FIT.map((p) => [p.has, shareOf(p, p.has) * p.n])], ([p, n]) => PARTS[p].mass * n);
const partOf = (T) => Object.keys(PARTS).find((k) => PARTS[k].name === T.name), num = (n) => Math.round(n).toLocaleString('en-US');
export const mins = (s) => (s < 90 ? `${Math.round(s / 5) * 5} seconds` : `${WORD[Math.round(s / 60)] || Math.round(s / 60)} minutes`), WORD = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
// ---- the settings, in words and with the numbers of the fight (MOUNT and SHIELD in duel-law.js)
export const SETTING = {
  fixed: { name: 'Fixed', half: MOUNT.fixed.half, far: MOUNT.fixed.far, hard: MOUNT.fixed.hard, say: 'Only straight ahead, so you aim with the whole ship. Nothing reaches farther, and it’s hard to break.' }, narrow: { name: 'Turns a little', half: MOUNT.narrow.half, far: MOUNT.narrow.far, hard: MOUNT.narrow.hard, say: 'A third of the way to each side. It reaches a quarter less, and it breaks more easily.' }, wide: { name: 'Turns far', half: MOUNT.wide.half, far: MOUNT.wide.far, hard: MOUNT.wide.hard, say: 'To both sides, but not astern. It reaches only 60% as far, and it’s easily hit.' },
  arc: { name: 'In front', half: SHIELD.arc.half, say: 'It stops much more, but only ahead, and every hit heats your ship.' }, bubble: { name: 'All round', half: SHIELD.bubble.half, say: 'It covers every side, but it gives out sooner and eats more power.' },
};
