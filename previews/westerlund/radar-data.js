// The numbers behind the ship hexagon. Pure: no drawing. Tests: radar.test.mjs. The sources of each spoke: docs/tasks/westerlund-radar.md
//   foeFacts(w, id)        what another ship can do, plain numbers. Secret: only for the host. The world keeps no stores and no mood for ships of others: these are null
//                          then: how it was on the day of some news, { wear, crew, mods, gone }. asBuilt(w, id): as its yard made it, for news that only names the ship
//   onScale(facts, size)   the same as { spoke: 0 to 1 } on the scale of a usual ship of that size (the size of the own ship, so that both outlines have one scale)
//   shipRadar(w, v)        w: the world, v: its view. { size, spokes: [{ id, side, name, at, now, than, weak, falls, danger, cat }], weakest: [two spokes] } or null
import { HULLS } from './intel-data.js';
import { measure, ofShip } from './ship-rules.js';
import { sightOf } from './danger.js';
import { fighter, apply } from './play-world.js';
import { load } from './eco-supply.js';
import { CALM } from './people.js';
import { SIDES, USUAL } from './radar-powers.js';
const WEAK = .5; // under half of the usual line
const MOOD = CALM, LONG = 60, LOYAL = { devoted: 1.3, loyal: 1.15, steady: 1, doubtful: .5, torn: 0 }; // MOOD: nobody has a reason to complain. LONG: s of fire that count as "without a stop"
const clip = (n, a, b) => Math.max(a, Math.min(b, n)), SIZE = ['small', 'medium', 'large', 'capital'], sum = (l, f) => l.reduce((n, q) => n + f(q), 0), num = (n) => (n >= 1000 ? Math.round(n).toLocaleString('en-US') : `${+n.toPrecision(n >= 10 ? 3 : 2)}`), pct = (n) => `${Math.round(n * 100)}%`;
// what one ship can do, by the same functions as the yard and the fight. A part that is hurt counts less
function facts(ship) {
  const q = { ...ship, parts: ship.parts.map((p) => (p.worn > 0 ? { ...p, share: (p.share ?? 1) * Math.max(0, 1 - p.worn) } : p)) }, m = measure(ofShip(q)), s = sightOf(ship), real = ship.parts.filter((p) => p.kind !== 'none');
  return { guns: m.arms, missiles: load(q).missiles, feed: m.arms ? Math.min(1, m.out / (m.steady + m.arms)) : 0, plate: sum(real, (p) => (p.plate?.t || 0) * 1000) / Math.max(1, real.length), shield: m.store, heat: Math.min(LONG, m.fightFor), push: ship.fit.push, dv: ship.fit.dv, eye: s.eye / 1000, detail: s.quality, glow: s.glow / 1e6 };
}
const usual = new Map(); // by size: the middle one of all hulls of the factions. Worked out one time
export function usualShip(cls) {
  if (usual.has(cls)) return usual.get(cls); const l = Object.keys(HULLS).filter((h) => HULLS[h].cls === cls && !['any', 'xft'].includes(HULLS[h].fleet)).map((hull) => facts(fighter({ hull, own: 'usual', mods: [], wear: 0 }))), o = {};
  for (const k in l[0]) { const a = l.map((q) => q[k]).sort((x, y) => x - y); o[k] = a[Math.floor(a.length / 2)] || sum(a, (n) => n) / a.length; } usual.set(cls, o); return o;
}
const spot = (ratio) => (ratio == null ? null : clip(USUAL * (ratio > 1 ? Math.sqrt(ratio) : ratio), 0, 1)); // 1.9 times a usual ship is at the edge
export function foeFacts(w, id, then = null) {
  const S = w.ships[id] && { ...w.ships[id], ...then }; if (!S || !HULLS[S.hull]) return null; const F = fighter(S), f = facts(F), crew = HULLS[S.hull].crew?.length || 0;
  return { ...Object.fromEntries(Object.entries(f).map(([k, n]) => [k, +n.toPrecision(4)])), hands: crew ? (S.crew || 0) / crew : null, mood: null, loyal: null, food: null, fuel: null, supplies: null, ammo: null, jump: null };
}
// the last that the player heard of this ship, from the register of join-ships.js (w.sys.log), as `news` of foeChart(): { day, from, conf, facts } or null. A ship that is met now is no news. The register keeps two things not yet: who told it (4th item of a sighting) and how the ship was ({ wear, crew, mods, gone }, 5th item). Until then: "Reports", and the ship as its yard made it, never as it is now
const CONF = .9; // sample: how sure a fresh report is
export function newsOf(w, id) {
  const R = w.sys.log?.L?.ships?.[id]; if (!R) return null; const old = (q) => q && q[0] < w.day, saw = (R.s?.me || []).find(old), did = R.e.filter((e) => e[5] && old(e)).at(-1), q = saw && !(did?.[0] > saw[0]) ? saw : did && [did[0], did[1]]; if (!q) return null;
  return { day: q[0], from: !q[3] ? 'Reports' : q[3] === 'me' ? 'You saw it' : q[3] === w.me.faction ? 'Your faction' : q[3], conf: CONF, facts: foeFacts(w, id, { ...asBuilt(w, id), ...q[4] }) };
}
export const asBuilt = (w, id) => ({ wear: 0, crew: HULLS[w.ships[id]?.hull]?.crew?.length || 0, mods: [], gone: [] });
export function onScale(f, size) {
  const U = usualShip(clip(size, 0, 3)), o = {}; for (const k in f) o[k] = k === 'glow' ? null : spot(k in U && k !== 'feed' ? (U[k] ? f[k] / U[k] : f[k] ? 2 : 0) : f[k]);
  delete o.glow; o.quiet = spot(U.glow / Math.max(1e-9, f.glow)); return o;
}
export function shipRadar(w, v) {
  const S = w.ships[w.me.ship], M = v.me?.ship; if (!S || !M || S.state === 'wreck') return null; const whole = fighter({ ...S, wear: 0 }), hurt = v.damage?.parts || [], now = facts(hurt.length ? { ...apply(whole, hurt.map((q) => [q.i, q.hurt])), fit: fighter(S).fit } : fighter(S)), was = facts(whole), U = usualShip(clip(M.size, 0, 3)), size = SIZE[clip(M.size, 0, 3)], out = [];
  const add = (side, id, name, ratio, now, than, cat, more = {}) => out.push({ side, id, name, at: spot(ratio), ratio, now, than, cat, weak: ratio != null && ratio < WEAK, falls: '', danger: false, ...more });
  // a strength of the ship, against the usual ship of its size
  const ship = (side, id, name, k, text, cat, more) => { const less = was[k] > 0 && now[k] < was[k] * .98; add(side, id, name, U[k] ? now[k] / U[k] : 1, text(now[k]), `A usual ${size} ship: ${text(U[k])}`, cat, { ...(less && { falls: `Damage took ${pct(1 - now[k] / was[k])} of it`, danger: now[k] < was[k] * .3 }), ...more }); };
  const c = v.crew?.crew, P = c?.people, n = P?.id.length || 0; // ---- crew: join-crew.js
  if (n) { const mood = c.mood * 100, bad = P.loyal.filter((q) => q === 'doubtful' || q === 'torn').length, bed = P.bed.filter((d) => d > 0).length, full = Math.max(1, (S.crew || 0) + (M.lack || 0)), hands = Math.max(0, (S.crew || 0) - bed);
    add('crew', 'mood', 'Mood', mood / MOOD, `${Math.round(mood)} of 100`, `Usual: ${MOOD}`, 'crew', { ...(c.debt > 0 && { falls: 'You owe them pay' }), danger: c.mutiny > 0 });
    add('crew', 'loyal', 'Loyalty', sum(P.loyal, (q) => LOYAL[q] ?? 1) / n, bad ? `${bad} of ${n} people have doubts` : `All ${n} people stand by you`, 'Usual: nobody has doubts', 'crew', { danger: P.loyal.filter((q) => q === 'torn').length > n / 4 });
    add('crew', 'hands', 'Hands', hands / full, `${hands} people can work${bed ? `, ${bed} are in bed` : ''}`, `A full crew: ${full}`, 'crew', { danger: hands / full < .3 }); }
  const stores = v.supply?.stores || [], A = v.supply?.ammo || {}, store = (id, name) => { const q = stores.find((k) => k.id === id); if (q) add('stores', id, name, q.share, `${num(q.kg / 1000)} t, for ${Math.round(q.days)} days`, `Full: ${num(q.tank / 1000)} t`, 'stores', { falls: q.share < .4 ? `Empty in ${Math.round(q.days)} days` : '', danger: q.share <= .2 }); }; // ---- stores: join-supply.js, with its first warning
  const shots = [A.missiles, A.slugs].filter(Boolean); store('food', 'Food'); store('fuel', 'Fuel');
  if (shots.length) { const s = shots.map((q) => q.n / Math.max(1, q.full)).sort((a, b) => a - b)[0]; add('stores', 'ammo', 'Ammunition', s, [A.missiles && `${num(A.missiles.n)} missiles`, A.slugs && `${num(A.slugs.n)} slugs`].filter(Boolean).join(', '), `Full: ${[A.missiles && `${num(A.missiles.full)} missiles`, A.slugs && `${num(A.slugs.full)} slugs`].filter(Boolean).join(', ')}`, 'stores', { falls: s < .4 ? 'Nearly used up' : '', danger: s <= .1 }); } else store('supplies', 'Water and air'); // no gun on board asks for ammunition
  ship('attack', 'guns', 'Guns', 'guns', (x) => `${num(x)} MW`, 'weapons'); ship('attack', 'missiles', 'Missiles', 'missiles', (x) => `${num(x)} in the launchers`, 'weapons', { ...(!was.missiles && { now: 'No launcher on board', none: true, weak: false }) }); // no launcher is a choice of the builder
  add('attack', 'feed', 'Power for guns', now.feed, `The reactor feeds ${pct(now.feed)} of the guns`, 'Full: all guns fire at one time', 'power');
  ship('defence', 'plate', 'Plate', 'plate', (x) => `${num(x)} mm on each part`, 'shields'); ship('defence', 'shield', 'Shield', 'shield', (x) => `${num(x)} MJ`, 'shields'); ship('defence', 'heat', 'Heat', 'heat', (x) => (x >= LONG ? 'All guns fire without a stop' : `All guns fire for ${num(x)} s, then the ship is too hot`), 'power');
  ship('movement', 'push', 'Acceleration', 'push', (x) => `${num(x)} m/s²`, 'engines'); ship('movement', 'dv', 'Change of speed', 'dv', (x) => `${num(x)} m/s in a fight`, 'engines');
  { const have = S.hold?.nevenite || 0, one = Math.max(1e-9, M.burn), q = have / M.tank, j = Math.floor(have / one); add('movement', 'jump', 'Jumps', q, `${num(have)} kg of nevenite, for ${j} ${j === 1 ? 'jump' : 'jumps'}`, `Full: ${num(M.tank)} kg`, 'engines', { falls: j < 3 ? j < 1 ? 'Not enough for one jump' : `Only ${j} more ${j === 1 ? 'jump' : 'jumps'}` : '', danger: j < 1 }); }
  ship('senses', 'eye', 'Sight', 'eye', (x) => `sees a warm ship at ${num(x)} km`, 'sensors'); ship('senses', 'detail', 'Detail', 'detail', (x) => `${pct(x)} of a ship can be read`, 'sensors');
  add('senses', 'quiet', 'Hiding', U.glow / Math.max(1e-9, now.glow), `gives off ${num(now.glow)} MW of heat and light`, `A usual ${size} ship: ${num(U.glow)} MW. Less is better`, 'power');
  const spokes = SIDES.flatMap(([side]) => out.filter((q) => q.side === side)); return { size, usual: USUAL, spokes, weakest: spokes.filter((q) => q.at != null && !q.none).sort((a, b) => b.danger - a.danger || a.ratio - b.ratio).slice(0, 2).map((q) => q.id) };
}
