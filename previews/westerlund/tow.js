// Towing and refit: a wreck goes home, gets repaired and becomes the ship of the player. Pure: no drawing. Tests: tow.test.mjs. Numbers: rescue-data.js
//   haul(w, ship, { from, to })             can this ship pull it, in how many hops and days, with how much nevenite. tug: a hired one
//   tow(w, P, h, { seed })                  the way: a weak hull loses pieces, somebody may wait. It changes w
//   spot(w, me)                             repair where it lies, with the spares on board
//   yard(f, site) / quote(w, y, P, { full }) / refit(w, q, P)     the bill and the days follow from the damage of each part. refit changes w
//   flyable(w) -> { ok, why, ship }         a ship for new Battle([...]) as it is now, with its damage
import * as D from './rescue-data.js';
import { PARTS } from './parts.js';
import { stand } from './rescue.js';
import { mass } from './salvage.js';
const { TOW, YARD, SPOT, rnd } = D, sum = (l, f) => l.reduce((n, x) => n + f(x), 0), P0 = (m) => PARTS[m.part] || {};
const NEED = ['reactor', 'bridge', 'drive', 'folder'], WORDS = { reactor: 'reactor', bridge: 'bridge', drive: 'drive', folder: 'Folder engine' };

// law of the ship builder (trip() in show-panels-build.js): the reach of one hop goes with lift / mass, and each hop burns nevenite for each tonne. ship: { tonnes, parts }
export function haul(w, ship, { from = w.site, to, tug = false } = {}) {
  const lift = (l, ok) => sum(l.filter((p) => p.kind === 'folder' && ok(p)), (p) => (P0(p).lift || 0) * p.share * (1 - (p.hurt || 0))), burn = (l) => { const f = l.filter((p) => p.kind === 'folder'), a = sum(f, (p) => (P0(p).lift || 0) * p.share); return a ? sum(f, (p) => P0(p).burn * P0(p).lift * p.share) / a : 0; }, load = mass(w) / 1000, n = D.hops(from, to);
  if (w.reactor === 'open') return { ok: false, why: 'The reactor is open. No crew goes near it' }; if (w.hull <= w.frame * .25) return { ok: false, why: 'Too little of the hull hangs together' };
  if (tug) { const days = Math.max(1, n) * D.HOPDAYS * 1.5 + 2; return { ok: true, tug, n: Math.max(1, n), hops: Math.max(1, n), days, nevenite: 0, cr: Math.round(TOW.tug * Math.max(1, n) * (load / 1e4) ** .8), load, from, to }; }
  const mine = lift(ship.parts, (p) => p.ok !== false && p.share > 0), own = mine + (w.reactor === 'ok' ? lift(w.mods, (m) => m.at === 'main' && !m.off) : 0); if (!mine) return { ok: false, why: 'This ship has no Folder engine that works' };
  const rated = Math.max(ship.tonnes, D.CARRY * mine) * own / mine, all = ship.tonnes + load, r = all / rated; if (r > TOW.most) return { ok: false, why: `Together they have ${Math.round(all).toLocaleString('en-US')} t. The field closes round ${Math.round(rated * TOW.most).toLocaleString('en-US')} t`, r };
  const hops = Math.ceil(Math.max(1, n) * Math.max(1, r) - 1e-9); return { ok: true, tug, n, hops, days: hops * D.HOPDAYS + TOW.spin, nevenite: hops * burn(ship.parts) * all / 1000, cr: 0, r, load, from, to };
}
export function tow(w, P, h, { seed = 1, sky = null, nevenite = Infinity } = {}) {
  if (!h.ok) throw new Error(h.why); if (P.cr < h.cr || nevenite < h.nevenite) return { P, ok: false, why: P.cr < h.cr ? 'not enough credits' : 'not enough nevenite' }; const r = rnd(seed, w.id, 'tow'), weak = 1 - w.hull / w.frame, lost = [], met = []; w.dust += sum(w.pieces, (p) => p.kg); w.pieces = []; const drop = w.mods.filter((m) => m.at === 'adrift'); for (const m of drop) { w.dust += m.kg; w.lost.push({ ...m, kg: 0 }); } w.mods = w.mods.filter((m) => m.at === 'main'); // loose pieces stay behind
  const foe = sky ? sky.ears.filter((e) => e.pirate || stand(P, e.f) <= D.STAND.foe).length : 1;
  for (let i = 0; i < h.hops; i++) { if (r() < TOW.tear * weak * 2) { const kg = w.hull * (.03 + r() * .1); w.hull -= kg; w.dust += kg; w.sim = null; const m = w.mods[Math.floor(r() * w.mods.length)]; if (m && r() < .5) { m.hurt = Math.min(1, m.hurt + r() * .5); } lost.push(kg); } if (r() < TOW.ambush * Math.min(3, foe)) met.push({ hop: i + 1, by: sky?.ears.find((e) => e.pirate || stand(P, e.f) <= D.STAND.foe)?.f || 'spc' }); }
  w.site = h.to; return { P: { ...P, cr: P.cr - h.cr, day: P.day + h.days, site: h.to }, ok: true, lost, met, days: h.days, nevenite: h.nevenite };
}

// ---- repair on the spot: only the four things that a ship needs to leave, from spares of the crew. me: { people, spares kg }
export function spot(w, me) {
  if (w.odd || w.reactor === 'open' || w.reactor === 'unstable') return { ok: false, why: w.odd ? 'Nobody knows how it works' : 'First the reactor must be safe' }; const todo = []; for (const k of NEED) { const m = w.mods.filter((q) => q.kind === k && q.at === 'main' && q.hurt <= SPOT.most).sort((a, b) => (a.off || 0) - (b.off || 0) || a.hurt - b.hurt)[0]; if (!m) return { ok: false, why: `No ${WORDS[k]} that can work again` }; if (m.off || m.hurt > SPOT.to) todo.push(m); }
  const kg = sum(todo, (m) => m.kg * Math.max(0, m.hurt - SPOT.to)), need = kg * SPOT.spare, gangs = me.people / 6; if (!(gangs > 0)) return { ok: false, why: 'Nobody can work' }; if ((me.spares || 0) < need) return { ok: false, why: `It needs ${Math.ceil(need / 1000)} t of spares`, need }; me.spares -= need; w.in += need; w.slag += need; // new pieces go in, the broken ones stay as scrap: the part weighs the same
  for (const m of todo) { m.hurt = Math.min(m.hurt, SPOT.to); delete m.off; } if (w.reactor === 'off') w.reactor = 'ok'; return { ok: true, days: Math.max(.25, kg / SPOT.rate / gangs), spares: need, parts: todo.map((m) => m.name) };
}

// ---- a yard of a faction. Its slip must be long enough, and the faction must let the player in
export const yard = (f, site, size = 1) => ({ f, site, slip: YARD.slip[size], size });
export const priceNew = (ship) => sum(ship.parts.filter((p) => p.kind !== 'none'), (p) => (P0(p).cost || 0) * p.share) + Math.max(ship.tonnes * 200, ship.tonnes * 1000 - sum(ship.parts, (p) => (P0(p).mass || 0) * p.share * 1000)) * D.BASE.plate * YARD.hull;
const lives = (P, f) => { const l = D.LIVES[P.kind]; return ['mma', 'cng', 'asi'].includes(f) ? l === f : l === 'human'; };
export function quote(w, y, P, { full = true, items = [] } = {}) {
  const no = (why) => ({ ok: false, why }); if (w.odd) return no('Nobody can repair a ship of the Xenoforms. It is for research'); if (w.site !== y.site) return no('The wreck is not at this yard'); if (w.ship.len > y.slip) return no(`The slip is ${y.slip} m long, the ship ${w.ship.len} m`); if (stand(P, y.f) <= D.STAND.foe) return no('This yard is shut for you');
  if (w.fleet === 'mma' && D.LIVES[P.kind] !== 'mma') return no('The pilot was the ship. Without one it is dead meat'); if (w.reactor === 'open') return no('The reactor is open');
  const list = [], old = w.lost.filter((m) => !w.mods.some((q) => q.i === m.i)), stock = [...items], x = w.fleet === y.f ? 1 : YARD.foreign, ship = w.ship; let cr = 0, add = 0, out = 0;
  for (const p of ship.parts) { if (p.kind === 'none') continue; const m = w.mods.find((q) => q.i === ship.parts.indexOf(p)), c = (P0(p).cost || 0) * p.share, kg = (P0(p).mass || 0) * p.share * 1000 * (p.kind === 'cargo' ? .15 : 1), must = NEED.includes(p.kind); if (m && m.at === 'main' && m.hurt <= 0 && !m.off) continue; if (!full && !must) continue; if (!full && m && !m.off && m.hurt < .3) continue;
    if (m && m.at === 'main' && m.hurt < 1) { const f = YARD.fit + .85 * m.hurt; list.push({ i: m.i, how: 'repair', cr: c * f * x, kg: kg * m.hurt }); cr += c * f * x; } else { const k = stock.findIndex((q) => q.part === p.part && q.share >= p.share * .9 && q.hurt < .9 && !q.lent), it = k >= 0 ? stock.splice(k, 1)[0] : null, f = it ? YARD.fit * 2 + .85 * it.hurt : 1; list.push({ i: ship.parts.indexOf(p), how: it ? 'fit' : 'new', item: it, cr: c * f * x, kg }); cr += c * f * x; } }
  const hull = Math.max(0, w.frame - w.hull) * (full ? 1 : Math.max(0, .6 - w.hull / w.frame) / Math.max(1e-9, 1 - w.hull / w.frame)), rooms = lives(P, w.fleet) ? 0 : priceNew(ship) * YARD.rooms; cr += hull * D.BASE.plate * YARD.hull * x + rooms; cr *= 1 + YARD.labor;
  const share = Math.min(1.5, cr / priceNew(ship)), days = Math.max(YARD.least, YARD.days[ship.cls] * YARD.slow * share ** .8); return { ok: true, full, y, list, hull, rooms, cr: Math.ceil(cr), days: Math.ceil(days), share, wise: share < .9 };
}
// money and days are spent, new kg come from the yard (in), broken kg go to the yard (out)
export function refit(w, q, P, { items = [] } = {}) {
  if (!q.ok) throw new Error(q.why); if (P.cr < q.cr) return { P, ok: false, why: 'not enough credits' };
  const drop = w.pieces.reduce((n, p) => n + p.kg, 0) + w.slag; w.out += drop; w.pieces = []; w.slag = 0; w.hull += q.hull; w.in += q.hull; if (q.hull > 0 && w.sim) { w.sim = q.full ? null : w.sim; }
  for (const l of q.list) { const p = w.ship.parts[l.i], kg = (P0(p).mass || 0) * p.share * 1000 * (p.kind === 'cargo' ? .15 : 1), k = w.mods.findIndex((m) => m.i === l.i), m = w.mods[k]; if (l.how === 'repair') { m.hurt = 0; delete m.off; w.in += l.kg; w.out += l.kg; continue; } if (m) { w.out += m.kg; w.mods.splice(k, 1); } if (l.item) { const n = items.indexOf(l.item); if (n < 0) throw new Error('This part is not on board any more.'); items.splice(n, 1); } w.lost = w.lost.filter((x) => x.i !== l.i); w.mods.push({ i: l.i, part: p.part, kind: p.kind, name: p.name, share: p.share, kg: l.item ? l.item.kg : kg, hurt: 0, at: 'main' }); w.in += l.item ? l.item.kg : kg; }
  w.reactor = w.mods.some((m) => m.kind === 'reactor' && m.hurt < 1) ? 'ok' : 'off'; w.fixed = q.full; w.rooms ||= q.rooms > 0; if (q.full) w.sim = null; return { P: { ...P, cr: P.cr - q.cr, day: P.day + q.days }, ok: true, days: q.days };
}
// the cells round a part that works again are not worse than the part
const patched = (w, parts) => { const dmg = w.sim.dmg.map((d) => Float32Array.from(d)); for (const p of parts) if (p.sim && p.kind !== 'none') { const [u, k] = p.sim, c = w.ship.spec.units[u].mods[k].cell; if (c >= 0) dmg[u][c] = Math.min(dmg[u][c], (p.hurt || 0) * .5); } return { up: w.sim.up, dmg }; };
// the ship as it is now: what is gone is an empty place, what is hurt starts hurt, and the hull starts with its holes (battle.js reads hurt and wound)
export function flyable(w, P = null) {
  const by = new Map(w.mods.filter((m) => m.at === 'main').map((m) => [m.i, m])), works = (k) => w.mods.some((m) => m.kind === k && m.at === 'main' && !m.off && m.hurt < 1), no = NEED.filter((k) => !works(k)); if (w.odd) return { ok: false, why: 'Nobody knows how it works', ship: null }; if (P && !lives(P, w.fleet) && !w.rooms) return { ok: false, why: 'It has no rooms for people like you', ship: null };
  const parts = w.ship.parts.map((p, i) => { const m = by.get(i); return !m || m.off || m.hurt >= 1 ? { ...p, kind: 'none', share: 0, run: '', seats: 0, plate: null } : { ...p, hurt: m.hurt }; }), tonnes = Math.round(mass(w) / 1000), ship = { ...w.ship, parts, tonnes, crew: w.ship.crew.map((c) => ({ ...c, at: c.at >= 0 && parts[c.at].kind === 'none' ? -1 : c.at, p: c.at >= 0 && parts[c.at].kind === 'none' ? w.ship.citadel : c.p })), ...(w.ship.spec && { spec: { ...w.ship.spec, tonnes } }), ...(w.sim && { wound: w.ship.spec ? patched(w, parts) : w.sim }) };
  return { ok: !no.length && w.reactor === 'ok', why: no.length ? `No ${no.map((k) => WORDS[k]).join(', no ')} that works` : w.reactor === 'ok' ? '' : 'The reactor does not run', ship };
}
