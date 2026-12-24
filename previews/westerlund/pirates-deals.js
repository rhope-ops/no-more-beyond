// Piracy as three trades (victim, hunter, pirate): pure rules for stolen-goods ledger, dens, protection, bait & trap, escort, ransom, amnesty, deserter wishes, and player-group policy.
// Plan: docs/tasks/westerlund-piracy.md. No drawing, no Math.random, no Date. Every number is a sample.
import { hexAt, apart, parse } from './game-hex.js';
import { BASE } from './eco-data.js';
import { LAW } from './law-data.js';
import { NAMES, HULLS } from './intel-data.js';
import { rel } from './game-core.js';
import { gather } from './play-world.js';
import { end, HELD, split, fate } from './pirates.js';
import { way } from './game-map.js';
import { left } from './space.js';

export const DEALS = {
  denAge: 60, maxDensPerSystem: 3, findShare: .3, fenceMin: .42, fenceMax: .6,
  protectDays: 60, protectCost: 4000, baitRange: 6, baitDays: 10,
  badRobberies: 3, badChanceMin: .2, badChanceMax: .6, quietChance: .02,
  escortCost: 1500, escortWarnRate: .85, escortTurnBase: .15,
  wishReward: 3500, sellDenBase: 6000,
};
const FS = Object.keys(LAW), no = (why) => ({ ok: false, why }), clip = (n, a, b) => Math.max(a, Math.min(b, n));
const whoName = (f) => NAMES[f] || (f === 'pir' ? 'Pirates' : f === 'free' ? 'Free port' : f);
export const freshDeals = () => ({
  hot: {},       // hot[ship][good][owner] = kg. ship: also a place of the player
  dens: {},      // dens[groupId] = { ship, hex, known: false, sold: false, day }. The store ship is one of the ships of the group. It is a group of its own with one ship ({ store: groupId }) that hides in the hex, so nothing is made out of nothing and it is no part of the ships that fly
  protect: {},   // protect[groupId] = { until, informed }
  bait: null,    // { hex, good, kg, day, until, by, group: who flies there }
  escort: null,  // { group, until, warn, turned, days }
  ransoms: [],   // [{ id, group, faction, people, cr, until: the last day on which they are held, own: the own group of the player took them, carried, force }]
  amnesties: [], // [{ id, group, faction, offered }]
  wishes: [],    // [{ id, group, kind, resolved }]
  policy: { prey: 'any', captives: 'ransom', rep: 0, witnesses: 0 }, // player pirate group
  robLog: [],    // [{ hex, day }] last 100 days for bad-place detection
  claimed: [],   // ["robId|owner"] prevents finder's share pumping
});
export const ensureDeals = (my) => {
  if (!my.deals) my.deals = freshDeals();
  const D = my.deals;
  D.hot ??= {}; D.dens ??= {}; D.protect ??= {}; D.ransoms ??= []; D.amnesties ??= []; D.wishes ??= [];
  D.policy ??= { prey: 'any', captives: 'ransom', rep: 0, witnesses: 0 };
  D.robLog ??= []; D.claimed ??= [];
  return D;
};
// all ships of a group that are somewhere else fly to this place. Gives the days until the last one is there
export function rally(w, x, g, at) {
  const hex = hexAt(w, at); let most = 0;
  for (const s of g.ships) { const S = w.ships[s.id]; if (!S || S.state !== 'fit') continue; if (S.at == null) { most = Math.max(most, S.due - w.day); continue; } if (hexAt(w, s.id) === hex) continue; const q = way(w, S, at); if (q.no) continue; const days = Math.max(1, q.days); if (x.go(s.id, at, days)) { most = Math.max(most, days); if (s.id === g.lead) { g.to = at; g.until = w.day + days; } } }
  return most;
}
// record stolen cargo on a ship by its true owner
export function markHot(D, ship, good, owner, kg) {
  if (!ship || !good || !owner || !(kg > 0)) return;
  const s = (D.hot[ship] ??= {});
  const g = (s[good] ??= {});
  g[owner] = (g[owner] || 0) + Math.floor(kg);
}
export function hotOf(D, ship, good) {
  const g = D?.hot?.[ship]?.[good];
  if (!g) return null;
  const owners = {};
  let kg = 0;
  for (const [o, n] of Object.entries(g)) if (n > 0) { owners[o] = n; kg += n; }
  return kg > 0 ? { kg, owners } : null;
}
export function drainHot(D, ship, good, kg) {
  const h = hotOf(D, ship, good);
  if (!h || !(kg > 0)) return {};
  const take = Math.min(kg, h.kg), out = {};
  for (const [o, n] of Object.entries(h.owners)) {
    const share = Math.min(n, Math.round((take * n) / h.kg));
    if (share > 0) {
      out[o] = share;
      D.hot[ship][good][o] -= share;
      if (D.hot[ship][good][o] <= 0) delete D.hot[ship][good][o];
    }
  }
  if (!Object.keys(D.hot[ship][good]).length) delete D.hot[ship][good];
  if (!Object.keys(D.hot[ship]).length) delete D.hot[ship];
  return out;
}
export function recentRobberies(D, w, hex, range = DEALS.baitRange) {
  if (!hex) return 0;
  return (D.robLog || []).filter((r) => w.day - r.day <= 100 && apart(r.hex, hex) <= range).length;
}
// sync real pirate captives (g.held from pirates.js:91) into deals.ransoms so players can pay, carry, or free them by force
export function syncRansoms(w, my) {
  const D = ensureDeals(my);
  const live = new Set();
  for (const g of my.P?.groups || []) {
    if (g.over || !g.held?.length) continue;
    for (const h of g.held) {
      if (!h || !(h.n > 0) || !FS.includes(h.f)) continue;
      const id = `rs_${g.id}_${h.day}_${h.f}`;
      live.add(id);
      if (D.ransoms.some((q) => q.id === id)) continue;
      D.ransoms.push({ id, group: g.id, faction: h.f, people: h.n, cr: h.n * 1500, until: h.day + HELD - 1, carried: false, own: my.me?.group === g.id });
      if (D.ransoms.length > 40) D.ransoms.shift();
    }
  }
  D.ransoms = D.ransoms.filter((r) => w.day <= r.until && (!String(r.id).startsWith('rs_') || live.has(r.id)));
}
// the people of a ransom are free: they leave the group. Nobody thanks the player for people whom the own group of the player took
export const RANSOM_THANKS = { pay: 5, carry: 4, force: 4 };
const holder = (my, r) => my.P.groups.find((q) => q.id === r.group && !q.over);
function release(my, x, r, how) {
  const D = ensureDeals(my), g = holder(my, r), i = g?.held?.findIndex((h) => h.f === r.faction && h.n === r.people && (!String(r.id).startsWith('rs_') || r.id === `rs_${g.id}_${h.day}_${h.f}`)) ?? -1;
  if (i >= 0) g.held.splice(i, 1); D.ransoms = D.ransoms.filter((q) => q.id !== r.id);
  if (!r.own && my.me.group !== r.group) x.stand('me', r.faction, RANSOM_THANKS[how], `${how === 'pay' ? 'paid a ransom' : how === 'carry' ? 'brought a ransom' : 'freed captives by force'}`);
}
const beside = (w, g) => { const at = w.ships[w.me.ship]?.at, hx = at && hexAt(w, w.me.ship); return !hx || !g ? [] : g.ships.map((s) => s.id).filter((s) => w.ships[s]?.state === 'fit' && w.ships[s].at != null && hexAt(w, s) === hx); };
// the player carries the money of a faction: it changes hands where the group is, on the day when the player is there too
export function deliver(w, my, x) {
  const D = my.deals; let n = 0; if (!D) return n;
  for (const r of D.ransoms.filter((q) => q.carried && w.day <= q.until)) { const g = holder(my, r); if (!beside(w, g).length || !x.pay(r.faction, 'pir', r.cr, 'ransom')) continue; g.cr += r.cr; release(my, x, r, 'carry'); x.stop('ransom'); n++; }
  return n;
}
// the end of a fight by hand: who won against the group that holds the people has them
export function rescued(w, my, x, won) { const D = my.deals; if (!D) return; for (const r of D.ransoms.filter((q) => q.force)) { delete r.force; if (won) release(my, x, r, 'force'); } }
// the store ship is without its group (or its place is sold): it is an ordinary ship of pirates again
const loose = (w, q) => { delete q.store; q.hired = null; q.order = null; q.empty = 0; q.born = w.day; };
// dens that are still there. A group that joined another one brings its den along, when the other has none. When a group ends, its store ship goes its own way
export function keepDens(w, my) {
  const D = ensureDeals(my);
  for (const gid of Object.keys(D.dens)) {
    const d = D.dens[gid], q = my.P.groups.find((k) => !k.over && k.store === gid && k.ships.some((s) => s.id === d.ship)); if (!q || w.ships[d.ship]?.own !== 'pir') { delete D.dens[gid]; continue; }
    if (my.P.groups.some((k) => k.id === gid && !k.over)) continue; const to = fate(my.P, gid), into = to.how ? null : my.P.groups.find((k) => k.id === to.id && !k.over); delete D.dens[gid];
    if (into && !into.den && !D.dens[into.id]) { into.den = d.ship; q.store = into.id; q.hired = { by: into.id, until: 1e9 }; D.dens[into.id] = d; } else loose(w, q);
  }
  for (const q of my.P.groups) if (q.store && D.dens[q.store]?.ship !== q.ships[0]?.id) loose(w, q);
}
// the player hears that the escort broke its word
export function escortNews(my, x) { const e = my.deals?.escort; if (!e?.turned) return false; x.say('escort.left', { on: e.turned }); my.deals.escort = null; return true; }
// step dens, protection, bait, escort, ransoms (called every 5 days or on demand)
export function stepDeals(w, my, x, W = null) {
  const D = ensureDeals(my);
  D.robLog = D.robLog.filter((r) => w.day - r.day <= 100).slice(-60);
  for (const gid in D.protect) if (D.protect[gid].until < w.day) delete D.protect[gid];
  syncRansoms(w, my);
  keepDens(w, my);
  // a group that lives long leaves its worst ship in a hiding place that is free: one time
  const perSys = {}; for (const gid in D.dens) { const y = parse(D.dens[gid].hex).y; perSys[y] = (perSys[y] || 0) + 1; }
  for (const g of W ? [...my.P.groups] : []) {
    if (g.over || g.den || g.store || g.hired || g.boss || g.talk || g.to != null || g.ships.length < 2 || w.day - (g.born ?? 0) < DEALS.denAge) continue;
    const hx = hexAt(w, g.at); if (!hx) continue; const y = parse(hx).y; if ((perSys[y] || 0) >= DEALS.maxDensPerSystem) continue;
    const worst = [...g.ships].filter((s) => w.ships[s.id]?.state === 'fit' && w.ships[s.id].at === g.at).sort((a, b) => (w.ships[b.id].wear || 0) - (w.ships[a.id].wear || 0) || (a.id < b.id ? -1 : 1))[0]; if (!worst) continue;
    const used = new Set(Object.values(D.dens).map((d) => d.hex)), l = my.lairs.filter((k) => parse(k).y === y && !used.has(k)).map((k) => [apart(k, hx), k]).sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1)).map(([, k]) => k); let hit = null; for (const k of l) { const q = k === hx ? { days: 1 } : way(w, w.ships[worst.id], k); if (!q.no) { hit = [k, q]; break; } } /* the near ones first: a way costs time to find */ if (!hit) continue;
    const [lair, road] = hit, q = split(my.P, W, g, worst); q.store = g.id; q.hired = { by: g.id, until: 1e9 }; q.order = { do: 'hide', site: lair }; q.to = lair; q.until = w.day + Math.max(1, road.days); g.den = worst.id;
    D.dens[g.id] = { ship: worst.id, hex: lair, known: false, sold: false, day: w.day }; perSys[y] = (perSys[y] || 0) + 1;
  }
  // escort check: warn sign before turning
  if (D.escort) {
    const e = D.escort, g = my.P.groups.find((q) => q.id === e.group && !q.over);
    if (!g || w.day >= e.until) { if (g?.hired?.escort) g.hired = null; if (!escortNews(my, x)) D.escort = null; }
    else if (!e.turned && e.turnAt != null && w.day >= e.turnAt) {
      const l = beside(w, g); if (l.length && w.sys.me?.meet) return; // somebody else stands in front of the player: they wait for their time
      e.turned = w.day;
      if (g.hired?.escort) g.hired = null;
      if (l.length) { x.say('confront', { ship: l.includes(g.lead) ? g.lead : l[0], at: hexAt(w, w.me.ship), asks: DEALS.protectCost }); D.escort = null; } // else they only go away. The player hears of it in the next port, or on the last day of the contract
    }
  }
}
// the bait, each day. On each fifth day somebody may hear of the open hold: then the nearest group that can be here in time flies to the player. It is a true group on a true way
export function stepBait(w, my, x) {
  const D = my.deals, B = D?.bait; if (!B) return; if (w.day > B.until || !w.me.ship || hexAt(w, w.me.ship) !== B.hex) { D.bait = null; return; }
  if (B.group) { const g = my.P.groups.find((q) => q.id === B.group && !q.over), l = beside(w, g); if (!g) { delete B.group; return; } if (!l.length) return; const ship = l.includes(g.lead) ? g.lead : l[0]; g.rests = 0; D.bait = null; x.say('confront', { ship, at: B.hex, asks: Math.round((B.kg || 1e4) * (BASE[B.good] || .1) * .3) }); return; }
  if ((w.day - (B.day ?? w.day)) % 5 !== 1 || x.r('bait') >= baitChance(D, w, B.hex)) return;
  const far = (g) => { if (g.at === B.hex || hexAt(w, g.at) === B.hex) return 1; const q = way(w, w.ships[g.lead], B.hex); return q.no ? Infinity : Math.max(1, q.days); }, l = my.P.groups.filter((g) => !g.over && !g.store && !g.hired && !g.boss && g.id !== my.me.group && g.to == null && !g.talk && w.ships[g.lead]?.at != null && !(D.protect[g.id]?.until >= w.day)).map((g) => [far(g), g]).filter(([d]) => w.day + d <= B.until).sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1));
  if (!l.length) return; const [d, g] = l[0]; B.group = g.id; g.to = B.hex; g.until = w.day + d;
}
const baitChance = (D, w, hex) => { const robs = recentRobberies(D, w, hex); return robs >= DEALS.badRobberies ? clip(DEALS.badChanceMin + robs * .05, DEALS.badChanceMin, DEALS.badChanceMax) : DEALS.quietChance; };
// deal acts: all refuse gracefully on bad input, close books via x.pay/x.move, and prevent pumping
export const dealActs = {
  dispose(w, my, x, { good, kg = Infinity, how = 'fence' } = {}) {
    const D = ensureDeals(my), ship = w.me.ship, S = w.ships[ship];
    if (!S || S.at == null) return no('Dock or stop before disposing of cargo.');
    if (!['return', 'fence', 'market'].includes(how)) return no('Choose return, fence, or market.');
    const h = hotOf(D, ship, good);
    if (!h) return no('That cargo is not marked as stolen.');
    const n = Math.floor(Math.min(kg, h.kg, S.hold[good] || 0));
    if (!(n > 0)) return no('You have none of that good on board.');
    const baseVal = n * (BASE[good] || .1);
    const portOwn = w.places[S.at]?.own;
    if (how === 'return') {
      const owner = Object.keys(h.owners)[0];
      if (!owner || owner === 'me') return no('Cannot return goods to yourself.');
      if (my.me.group) return no('Pirates cannot claim a finder share.');
      const key = `${owner}|${good}`;
      if (D.claimed.includes(key)) return no('Finder share already claimed for this lot.');
      drainHot(D, ship, good, n);
      D.claimed.push(key); if (D.claimed.length > 40) D.claimed.shift();
      const share = Math.round(Math.min(baseVal * DEALS.findShare, Math.floor(w.money[owner] || 0)));
      if (share > 0) x.pay(owner, 'me', share, 'finder share');
      x.use(ship, good, n, 'returned');
      if (n >= 1000) x.stand('me', owner, 4, 'returned stolen goods');
      return { ok: true, credits: share, kg: n, said: `Returned ${n} kg to ${whoName(owner)} for ${share} credits.` };
    }
    if (how === 'fence') {
      drainHot(D, ship, good, n);
      const rate = DEALS.fenceMin + (DEALS.fenceMax - DEALS.fenceMin) * x.r('fence');
      const paid = Math.round(Math.min(baseVal * rate, Math.floor(w.money.pir || w.money.free || 0)));
      const src = (w.money.pir || 0) >= paid ? 'pir' : 'free';
      if (paid > 0) x.pay(src, 'me', paid, 'fence');
      x.use(ship, good, n, 'fenced');
      return { ok: true, credits: paid, kg: n, said: `Fenced ${n} kg safely for ${paid} credits.` };
    }
    // market: require a real port with an owner; full value if clean, else seized and crime logged
    if (!portOwn) return no('Dock at a port before selling on the open market.');
    const taken = drainHot(D, ship, good, n);
    const victim = Object.keys(taken)[0];
    const risk = portOwn && taken[portOwn] ? clip(.25 + n / 2e5, .25, .85) : FS.includes(portOwn) && rel(w, portOwn, victim) === 'ally' ? .35 : .1;
    if (x.r('market') < risk) {
      x.use(ship, good, n, 'seized');
      x.say('crime', { crime: 'robbery', by: 'me', victim, at: S.at, worth: Math.round(baseVal) });
      return { ok: true, credits: 0, seized: true, said: 'Port inspectors seized the stolen cargo.' };
    }
    const paid = Math.round(Math.min(baseVal, Math.floor(w.money[portOwn] || 0)));
    if (paid > 0) x.pay(portOwn, 'me', paid, 'market sale');
    x.use(ship, good, n, 'market sale');
    return { ok: true, credits: paid, kg: n, said: `Sold ${n} kg on the open market for ${paid} credits.` };
  },
  den(w, my, x, { group, how = 'trade' } = {}) {
    const D = ensureDeals(my), d = D.dens[group];
    if (!d || !d.known) return no('No such pirate den is known.');
    if (how === 'sell' && group === my.me.group) return no('You do not sell the den of your own group.');
    if (!['take', 'sell', 'trade'].includes(how)) return no('Choose take, sell, or trade.');
    const S = w.ships[w.me.ship]; if (!S) return no('You have no ship.');
    if (how === 'sell') {
      if (d.sold) return no('You already sold that den location.');
      const portOwn = w.places[S.at]?.own, buyer = FS.includes(portOwn) ? portOwn : FS.find((f) => rel(w, 'me', f) !== 'war');
      if (!buyer) return no('No buyer wants that location.');
      const paid = Math.round(Math.min(DEALS.sellDenBase, Math.floor(w.money[buyer] || 0)));
      d.sold = true;
      if (paid > 0) x.pay(buyer, 'me', paid, 'den tip');
      x.stand('me', buyer, 5, 'sold pirate den location');
      delete D.dens[group]; keepDens(w, my); // they move away
      return { ok: true, credits: paid, said: `Sold den coordinates to ${whoName(buyer)} for ${paid} credits.` };
    }
    if (!S.at || hexAt(w, w.me.ship) !== d.hex) return no('Fly to the den hex first.');
    if (how === 'take') {
      const denShip = w.ships[d.ship];
      if (!denShip || denShip.state === 'wreck' || denShip.own !== 'pir') { delete D.dens[group]; return no('The den ship is gone.'); }
      if (hexAt(w, d.ship) !== d.hex) return no('The den ship is not here.');
      const g = my.P.groups.find((q) => q.id === group && !q.over);
      const guards = beside(w, g); // only who is here can defend it
      const foes = guards.length ? guards : [d.ship];
      if (!x.fight({ ...gather(w, [[w.me.ship], foes], d.hex), why: 'den' })) return no('Cannot start the fight here.');
      d.taking = true;
      return { ok: true, ship: d.ship, fight: true, said: 'The pirates defend their den!' };
    }
    // the group buys what is stolen, with its own money, and puts it into its store ship. More than a fence pays at worst, and nobody asks; but somebody can see it
    const g = my.P.groups.find((q) => q.id === group && !q.over), ship = w.me.ship, store = w.ships[d.ship]; if (!g || !store || hexAt(w, d.ship) !== d.hex) return no('Nobody is at the den now.');
    let credits = 0, kg = 0; for (const good of Object.keys(D.hot[ship] || {})) { const h = hotOf(D, ship, good), price = (BASE[good] || .1) * DEALS.fenceMax, n = Math.floor(Math.min(h?.kg || 0, S.hold[good] || 0, left(store, good), Math.min(g.cr, w.money.pir || 0) / price)), cr = Math.floor(n * price); if (n < 1 || cr < 1 || !x.pay('pir', 'me', cr, 'den')) continue; drainHot(D, ship, good, n); x.move(ship, d.ship, good, n); g.cr -= cr; credits += cr; kg += n; }
    if (!kg) return no(Object.keys(D.hot[ship] || {}).length ? 'They have no money or no room for it now.' : 'They only buy stolen cargo. You have none.');
    const seen = x.r('den.seen') < .25;
    if (seen) {
      const v = FS.find((f) => f !== w.me.faction) || 'exu';
      x.say('crime', { crime: 'demand', by: 'me', victim: v, at: d.hex, worth: 0 });
    }
    return { ok: true, seen, credits, kg, said: `They pay ${credits} credits for ${kg} kg.${seen ? ' But somebody saw your ship here.' : ''}` };
  },
  protect(w, my, x, { group, how = 'pay' } = {}) {
    const D = ensureDeals(my), g = my.P.groups.find((q) => q.id === group && !q.over);
    if (!g) return no('No such pirate group.');
    if (!['pay', 'refuse', 'inform'].includes(how)) return no('Choose pay, refuse, or inform.');
    if (how === 'refuse') return { ok: true, said: 'You refused protection.' };
    if (D.protect[group]?.until >= w.day) return no('You already have protection from this group.');
    if (!x.pay('me', 'pir', DEALS.protectCost, 'protection')) return no(`Protection costs ${DEALS.protectCost} credits.`);
    D.protect[group] = { until: w.day + DEALS.protectDays, informed: how === 'inform' };
    if (how === 'inform') {
      const f = FS.find((k) => rel(w, 'me', k) !== 'war') || 'exu';
      x.say('crime', { crime: 'demand', by: 'pir', victim: f, at: hexAt(w, g.at), worth: DEALS.protectCost });
      x.stand('me', f, 2, 'informed on pirates');
    }
    return { ok: true, until: D.protect[group].until, said: how === 'inform' ? 'Paid for 60 days of peace and tipped off the law.' : 'Paid for 60 days of peace with this group.' };
  },
  bait(w, my, x, { good = 'parts', kg = 1e4, days = DEALS.baitDays } = {}) {
    const D = ensureDeals(my), S = w.ships[w.me.ship], hex = S?.at && hexAt(w, w.me.ship);
    if (!S || !hex) return no('Stop in space or at a port before laying bait.');
    if ((S.hold[good] || 0) < 1) return no('Load the bait good first.');
    const n = clip(Math.round(days) || DEALS.baitDays, 1, 30);
    D.bait = { hex, good, kg: Math.min(kg, S.hold[good]), until: w.day + n, day: w.day, by: 'me' };
    const robs = recentRobberies(D, w, hex);
    const bad = robs >= DEALS.badRobberies;
    return { ok: true, days: n, bad, chance: bad ? clip(DEALS.badChanceMin + robs * .05, DEALS.badChanceMin, DEALS.badChanceMax) : DEALS.quietChance, said: bad ? 'This lane sees heavy raiding. You wait with your hold open.' : 'This lane is quiet. Few raiders pass here.' };
  },
  escort(w, my, x, { group, days = 10 } = {}) {
    const D = ensureDeals(my), g = my.P.groups.find((q) => q.id === group && !q.over && !q.store && q.id !== my.me.group);
    if (!g) return no('No such pirate group can escort you.');
    const cost = DEALS.escortCost;
    if (!x.pay('me', 'pir', cost, 'escort')) return no(`Escort costs ${cost} credits.`);
    const n = clip(Math.round(days) || 10, 1, 45);
    const willTurn = x.r(`esc/${group}/turn`) < DEALS.escortTurnBase;
    const warn = willTurn ? x.r(`esc/${group}/warn`) < DEALS.escortWarnRate : x.r(`esc/${group}/noise`) < .1;
    D.escort = { group, until: w.day + n, warn, turned: false, turnAt: willTurn ? w.day + Math.max(1, Math.floor(n / 2)) : null, days: n };
    g.hired = { by: 'player', until: w.day + n, escort: true };
    const at = w.ships[w.me.ship]?.at, far = at ? rally(w, x, g, at) : 0; // nobody is beside the player at once who is somewhere else
    return { ok: true, credits: -cost, warn, far, said: `${warn ? 'They accept, though their leader eyes your hold closely.' : 'They accept.'} ${far ? `They need ${far} ${far === 1 ? 'day' : 'days'} to reach you.` : 'They fly beside you now.'}` };
  },
  ransom(w, my, x, { id, how = 'pay' } = {}) {
    const D = ensureDeals(my), r = D.ransoms.find((q) => q.id === id && w.day <= q.until);
    if (!r) return no('No captives wait for ransom.');
    if (!['pay', 'force', 'carry'].includes(how)) return no('Choose pay, force, or carry.');
    const g = holder(my, r);
    if (how === 'pay') {
      if (!x.pay('me', 'pir', r.cr, 'ransom')) return no(`Ransom costs ${r.cr} credits.`);
      if (g) g.cr += r.cr; release(my, x, r, 'pay');
      return { ok: true, freed: r.people, said: 'You paid the ransom and freed the captives.' };
    }
    if (!g) return no('The group that held them is gone.');
    if (how === 'carry') {
      if (r.carried) return no('You carry this ransom already. Fly to the group.');
      if ((w.money[r.faction] || 0) < r.cr) return no('Their faction does not have the money.');
      r.carried = true; const done = deliver(w, my, x);
      return { ok: true, ...(done && { freed: r.people }), said: done ? 'You handed over the money. The captives are free.' : `You carry the ransom of ${whoName(r.faction)}. Bring it to the group by day ${r.until}.` };
    }
    if (g.id === my.me.group) return no('It is your own group. Leave it first.');
    const foes = beside(w, g); if (!foes.length) return no('Fly to the pirate group before freeing captives by force.');
    r.force = true;
    if (!x.fight({ ...gather(w, [[w.me.ship], foes], w.ships[w.me.ship].at), why: 'ransom' })) { delete r.force; return no('Cannot start the fight here.'); }
    return { ok: true, fight: true, said: 'They do not give them up. You must fight.' };
  },
  amnesty(w, my, x, { group, faction, how = 'true' } = {}) {
    const D = ensureDeals(my), g = my.P.groups.find((q) => q.id === group && !q.over);
    if (!g) return no('No such pirate group.');
    if (!['true', 'betray'].includes(how)) return no('Choose true or betray.');
    const meAt = w.ships[w.me.ship]?.at, meHex = meAt ? hexAt(w, w.me.ship) : null;
    const leadHex = w.ships[g.lead]?.at ? hexAt(w, g.lead) : (g.at ? hexAt(w, g.at) : null);
    const meeting = (my.talk?.group === group) || !!(meHex && leadHex && meHex === leadHex);
    if (!meeting) return no('Meet with the pirate group first.');
    const f = FS.includes(faction) ? faction : w.me.faction;
    if (g.heardBetrayal) return no('They heard that you betrayed another group. They do not listen to your offers.');
    if (D.amnesties.some((a) => a.group === group)) return no('An amnesty offer was already carried to this group.');
    // a betrayal is a fight with ships of that faction that are here. Without them there is nobody to betray the group to
    const foeShips = how === 'betray' && meHex ? Object.keys(w.ships).filter((id) => w.ships[id].own === f && w.ships[id].state === 'fit' && w.ships[id].at != null && HULLS[w.ships[id].hull] && hexAt(w, id) === meHex).sort() : []; if (how === 'betray' && !(foeShips.length && beside(w, g).length)) return no(`No ship of ${whoName(f)} is here to take them.`);
    D.amnesties.push({ id: `a${w.day}_${group}`, group, faction: f, offered: true, how });
    if (D.amnesties.length > 40) D.amnesties.shift();
    if (how === 'true') {
      for (const s of [...g.ships]) if (w.ships[s.id]?.own === 'pir') x.give(s.id, f);
      end(my.P, g, 'amnesty');
      x.stand('me', f, 3, 'carried amnesty');
      return { ok: true, ended: true, said: 'You carried the amnesty offer truthfully. The group left piracy.' };
    }
    const at = hexAt(w, g.lead) || meHex, gShips = beside(w, g), clashed = !!x.clash([gShips, foeShips], w.ships[gShips[0]].at);
    x.stand('me', f, 5, 'sold out pirate group');
    g.betrayed = true;
    g.rests = 0;
    if (g.at) (g.sore ??= {})[g.at] = w.day;
    for (const o of my.P.groups) {
      if (o.id === g.id || o.over) continue;
      o.knows ??= {};
      o.knows.player = Math.max(0, (o.knows.player || 0) - 2);
      o.heardBetrayal = w.day;
    }
    x.say('crime', { crime: 'attack', by: 'pir', victim: f, at, worth: 0 });
    x.say('met.deed', { what: 'lied', ship: g.ships[0]?.id || g.lead, with: 'pir', at });
    return { ok: true, clashed, said: 'You betrayed the group at the meeting. Other pirates hear of it.' };
  },
  wish(w, my, x, { group, how = 'help' } = {}) {
    const D = ensureDeals(my), g = my.P.groups.find((q) => q.id === group && !q.over);
    if (!g) return no('No such pirate group.');
    if (!['help', 'use', 'refuse'].includes(how)) return no('Choose help, use, or refuse.');
    if (D.wishes.some((q) => q.group === group)) return no('You already answered their wish.');
    D.wishes.push({ id: `w${w.day}_${group}`, group, how });
    if (D.wishes.length > 40) D.wishes.shift();
    if (how === 'help') {
      if (D.dens[group]) D.dens[group].known = true;
      return { ok: true, den: !!D.dens[group], said: D.dens[group] ? 'They thank you and share the location of their den.' : 'They owe you one job without pay.' };
    }
    if (how === 'use') {
      const f = FS.find((k) => k !== w.me.faction) || 'exu';
      x.say('crime', { crime: 'demand', by: 'me', victim: f, at: hexAt(w, g.at), worth: 0 });
      return { ok: true, said: 'You used their wish against them.' };
    }
    return { ok: true, said: 'You refused their request.' };
  },
  prey(w, my, x, { who = 'any', captives = 'ransom' } = {}) {
    const D = ensureDeals(my);
    if (!my.me.group) return no('Join or lead a pirate group first.');
    if (!['any', 'trader', 'kilo'].includes(who) || !['release', 'ransom', 'take'].includes(captives)) return no('Invalid policy.');
    D.policy.prey = who;
    D.policy.captives = captives;
    D.policy.rep = clip(D.policy.rep + (captives === 'release' ? 1 : captives === 'take' ? -1 : 0), -10, 10);
    const g = my.P?.groups?.find((q) => q.id === my.me.group && !q.over);
    if (g) g.policy = { prey: who, captives };
    return { ok: true, policy: { ...D.policy }, said: `Group policy set: hunt ${who}, captives ${captives}.` };
  },
};
// safe view projection: hides unknown dens and internal escort turnAt!
export function dealsView(w, my) {
  const D = my.deals;
  if (!D) return { hot: [], dens: [], protect: [], bait: null, escort: null, ransoms: [], policy: { prey: 'any', captives: 'ransom', rep: 0 } };
  const S = w.ships[w.me.ship], hot = [];
  if (S && D.hot[w.me.ship]) for (const [good, by] of Object.entries(D.hot[w.me.ship])) {
    const kg = Object.values(by).reduce((a, b) => a + b, 0);
    if (kg > 0) hot.push({ good, kg });
  }
  const dens = Object.entries(D.dens).filter(([, d]) => d.known).map(([group, d]) => ({ group, hex: d.hex, sold: d.sold }));
  const protect = Object.entries(D.protect).filter(([, p]) => p.until >= w.day).map(([group, p]) => ({ group, until: p.until }));
  const escort = D.escort ? { group: D.escort.group, until: D.escort.until, warn: !!D.escort.warn } : null;
  return { hot, dens, protect, bait: D.bait ? { hex: D.bait.hex, good: D.bait.good, until: D.bait.until } : null, escort, ransoms: D.ransoms.filter((r) => w.day <= r.until).map((r) => { const g = holder(my, r); return { id: r.id, faction: r.faction, people: r.people, cr: r.cr, until: r.until, at: g ? g.to ?? g.at : null, carried: !!r.carried, here: !!beside(w, g).length }; }), policy: { prey: D.policy.prey, captives: D.policy.captives, rep: D.policy.rep } };
}
