// The star system in the world: its places, and the laws of travel in it. Pure
//   way(w, ship, to)      { stops, hops, days, kg, danger } or { no: why }. A stop: { at, hex, pos, near, day, what: 'fly' | 'hop' }
//   range(ship), burn(ship), pace(ship)   m of one Folder hop, kg of nevenite for it, hexes in a day inside a field
// Every number is a sample, if the line does not say who decided it
import { SITES, REGION, HULLS, HOPDAYS } from './intel-data.js';
import { NEV } from './play-choice.js';
import { starSystem, radius, nature, hexes, CLASS, share } from './game-stars.js';
import { sight, facts } from './game-sight.js';
import supply from './join-supply.js';
import { EDGE, hexAt, centre, content, scene, seenAs, chart, isHex, real, WORD, fieldOf, bodyOf, apart, hidden, flat, round, open, outside, deep, free, sun, placesAt, parse } from './game-hex.js';
import { looksOf, skyAt, skyOf } from './sky-of.js';
import { rel } from './game-core.js';
import { linked } from './game-gates.js';
export { EDGE };
const NEW = ['Thin Ice', 'Second Try', 'Hollow', 'Long Shadow'];
export const GATES = ['West Gate', 'East Gate', 'South Gate']; // the Administrator: only a few in each system
// the Administrator, 2026-12-22: smaller engines are less efficient and need several hops. By size of the ship: share of the system in one hop, how much more nevenite for each tonne, hexes in a day with the drive
export const HOP = [.26, .42, .72, .9], WASTE = [2, 1.4, 1, 1], PACE = [12, 10, 8, 8];
export const ROCK = { ore: 1e9, ice: 4e9, nevenite: 1e6 };   // kg in the ground for each unit of metal (ore), for each place (ice) and for each unit of nevenite
const far = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const cls = (s) => HULLS[s.hull]?.cls ?? s.cls ?? 0;                                                            // a ship from the builder has its own size (x.ship, x.set: cls, t), else it is a small one
export const mass = (s) => (HULLS[s.hull]?.tonnes ?? s.t ?? 4000) + Object.values(s.hold || {}).reduce((a, b) => a + b, 0) / 1000; // t, with its load
export const range = (s) => HOP[cls(s)] * EDGE * (1 - .5 * (s.wear || 0));
export const pace = (s) => PACE[cls(s)] * (1 - .5 * (s.wear || 0));
export const burn = (s) => NEV * mass(s) / 1000 * WASTE[cls(s)];                                               // law of parts.js (folder2), times WASTE
export const byName = (w, name) => Object.keys(w.places).find((p) => w.places[p].name === name);
// the place that watches a hex: the next one in the same field
export const nearest = (w, k) => { let best = null, low = Infinity; const f = fieldOf(k); for (const id in w.places) { if (fieldOf(w.places[id].hex) !== f || w.places[id].tags.includes('state:hidden')) continue; const d = apart(w.places[id].hex, k); if (d < low) { low = d; best = id; } } return best; };

// how bad a field is, 0 to 1: enemies of the player that hold places there, fights, dust, and nobody to help
export function danger(w, f, me = 'me') { const L = []; for (const id in w.places) { const p = w.places[id]; if (fieldOf(p.hex) === f && !p.tags.includes('state:hidden')) L.push([id, p]); } const front = w.sys.war?.front || {}; let n = L.some(([, p]) => p.own) ? 0 : .12; for (const [id, p] of L) { const s = w.standing[p.own < me ? `${p.own}|${me}` : `${me}|${p.own}`] || 0; if (p.own && s < -40) n += .4; else if (p.own && s > 15) n -= .12; if (front[id]) n += .2; n += (p.dust || 0) * .1; } return Math.max(0, Math.min(1, n)); }

const seen = (w, k) => placesAt(w, k).filter((p) => !hidden(w.places[p]));
const lets = (w, p) => !!p?.own && (p.own === 'free' || p.own === w.me.faction || !['war', 'cold'].includes(rel(w, 'me', p.own))); // a station that lets the player in has a beacon: the Folder engine can end its jump there
// inside a field: one stop for each day. Nobody flies through the body
function fly(w, s, a, b, day, to) { const d = apart(a, b), n = Math.max(1, Math.ceil(d / pace(s) - 1e-9)), p = flat(a), q = flat(b), f = fieldOf(a), out = []; for (let i = 1; i <= n; i++) { const k = i === n ? b : outside(w, round(f, p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)); out.push({ at: i === n ? to : seen(w, k)[0] || k, hex: k, day: day + i, what: 'fly' }); } return out; }
// the hex at the edge of a field, on the side of a point of the system
const edge = (w, f, pos) => { const B = bodyOf(w, `${f}:0,0`), s = sun(B), a = Math.atan2(pos[2] - s[2], pos[0] - s[0]); let R = radius(B), k; do { k = round(f, Math.cos(a) * R * .95, Math.sin(a) * R * .95); R -= .5; } while (deep(k) > radius(B)); return k; };
// between stars: from gate to gate. First which systems, then for each step the gate that is reached first
const stars = (w, a, b) => { const from = { [a]: null }, open = [a]; for (const y of open) { if (y === b) break; for (const p of Object.values(w.places)) if (p.system === y && linked(p)) { const n = w.places[p.link].system; if (!(n in from)) { from[n] = y; open.push(n); } } } if (!(b in from)) return null; const l = [b]; while (l[0] !== a) l.unshift(from[l[0]]); return l; };
export const GATE = 1;                                                                                            // days for the way through a gate
// a ship of the player with empty tanks needs longer (join-supply.js)
const slowly = (w, s, q) => { const k = !q.no && w.sys?.supply?.ships && s === w.ships[w.me.ship] ? supply.asks.state(w, w.sys.supply, {})?.slow || 1 : 1; return k === 1 ? q : { ...q, days: Math.ceil(q.days * k), stops: q.stops.map((t) => ({ ...t, day: Math.ceil(t.day * k) })) }; };
export const way = (w, s, to) => slowly(w, s, road(w, s, to));
function road(w, s, to) {
  if (!w.places[to] && !(isHex(to) && real(w, to) && parse(to).b !== 'o') || s.at == null) return local(w, s, to); const a = parse(hexAt(w, s.at)).y, b = parse(hexAt(w, to)).y; if (a === b) return local(w, s, to); const Y = stars(w, a, b); if (!Y) return { no: 'No gate leads there.' }; const all = { to, stops: [], hops: 0, days: 0, kg: 0, danger: 0, gates: [] }; let at = s.at, safe = 1;
  const add = (q) => { all.stops.push(...q.stops.map((k) => ({ ...k, day: k.day + all.days }))); all.hops += q.hops; all.kg = Math.round((all.kg + q.kg) * 10) / 10; all.days += q.days; safe *= 1 - q.danger; };
  for (let i = 1; i < Y.length; i++) { let best = null; for (const g in w.places) { const P = w.places[g]; if (P.system !== Y[i - 1] || !linked(P) || w.places[P.link].system !== Y[i]) continue; const q = g === at ? { stops: [], hops: 0, days: 0, kg: 0, danger: 0 } : local(w, { ...s, at }, g); if (q.no) return q; if (!best || q.days < best.q.days) best = { g, q }; } add(best.q); const h = w.places[best.g].link; all.days += GATE; all.stops.push({ at: h, hex: w.places[h].hex, pos: w.places[h].pos, day: all.days, what: 'gate', gate: best.g }); all.gates.push([best.g, h]); at = h; }
  if (at !== to && hexAt(w, at) !== hexAt(w, to)) { const q = local(w, { ...s, at }, to); if (q.no) return q; add(q); } all.danger = Math.round((1 - safe) * 100) / 100; return all;
}
function local(w, s, to) {
  if (!w.places[to] && !(isHex(to) && real(w, to) && parse(to).b !== 'o')) return { no: 'This place is not on the map.' }; if (s.at == null) return { no: 'Your ship is on its way already.' }; const h0 = hexAt(w, s.at), h1 = hexAt(w, to); if (h0 === h1) return { no: 'You are here.' }; if (parse(h1).y !== parse(h0).y) return { no: 'This place is in another star system.' }; if (content(w, h1).kind === 'body') return { no: 'Your ship cannot land there.' }; if (s.state === 'wreck' || s.wear >= .95) return { no: 'This ship cannot fly any more.' };
  const f0 = fieldOf(h0), f1 = fieldOf(h1), y = parse(h0).y; let l = [], hops = 0;
  if (f0 === f1) l = fly(w, s, h0, h1, 0, to);
  else { const A = centre(w, h0), B = sun(bodyOf(w, h1)), out = parse(h0).b === 'o' ? h0 : edge(w, f0, B); if (out !== h0) l = fly(w, s, h0, out, 0, seen(w, out)[0] || out); const beacon = lets(w, w.places[to]), land = beacon ? h1 : edge(w, f1, A), P = centre(w, out), Q = centre(w, land), n = Math.max(1, Math.ceil(far(P, Q) / range(s) - 1e-9)), day = l.at(-1)?.day || 0; hops = n; for (let i = 1; i <= n; i++) { const k = i === n ? land : open(y, P.map((v, j) => v + (Q[j] - v) * i / n)); l.push({ at: i === n ? (beacon ? to : seen(w, k)[0] || k) : k, hex: k, day: day + i * HOPDAYS, what: 'hop' }); } if (land !== h1) l.push(...fly(w, s, land, h1, l.at(-1).day, to)); }
  for (const q of l) q.pos = centre(w, q.hex); const risk = f0 === f1 ? danger(w, f0) * .6 : 1 - (1 - danger(w, f0) * .4) * (1 - danger(w, f1) * .7); return { to, stops: l, hops, days: l.at(-1).day, kg: Math.round(hops * burn(s) * 10) / 10, danger: Math.round(risk * 100) / 100 };
}

// where a ship is now, also on its way: from the field where it began, over open space, into the field of its goal. Pure
export function whereabouts(w, s) { return hexAt(w, s); }

// ---- the part of the map in the world: it makes the systems and their places. They have no other home
const REGION_R = 3.2e16;
export default {
  id: 'map', v: 1, every: 0, up: {},
  start(w, x) {
    const fs = w.options.factions || ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi'];
    const sysByKey = {}, bodyLists = {}, sysObj = {};
    const makeSys = (key, seedTag, opts) => {
      const S = starSystem(`${w.seed}.${seedTag}`, { rank: opts.rank, name: opts.name });
      const y = x.system({ ...S, pos: opts.pos, coreDepth: opts.coreDepth, rim: !!opts.rim, ...(opts.homeOf && { homeOf: opts.homeOf }) });
      const F = Object.keys(S.bodies).map((b) => ({ f: `${y}.${b}`, B: S.bodies[b], at: sun(S.bodies[b]), own: [] }));
      sysByKey[key] = y;
      sysObj[y] = S;
      bodyLists[y] = F;
      return y;
    };
    const putPlace = (o, S2, name, opts = {}) => {
      const R = radius(o.B), a = 6.283 * share(`${S2.seed}/${name}/a`), d = R * (.3 + .42 * share(`${S2.seed}/${name}/d`));
      let hex = outside(w, round(o.f, Math.cos(a) * d, Math.sin(a) * d));
      const sysId = fieldOf(hex).split('.')[0];
      const near = (k) => Object.values(w.places).some((p) => p.system === sysId && apart(p.hex, k) < 3);
      for (let i = 1; i < 60 && near(hex); i++) hex = outside(w, round(o.f, Math.cos(a + i * .7) * d, Math.sin(a + i * .7) * d));
      if (placesAt(w, hex).length) hex = free(w, hex);
      const p = x.place({ name, hex, ...opts });
      if (!p) throw new Error(`No room for ${name} at ${o.f}`);
      return p;
    };
    const gate = (y, o, name, i) => x.place({ name, hex: free(w, edge(w, o.f, [o.at[0] * 2 + i, 0, o.at[2] * 2])) || free(w, outside(w, `${o.f}:0,0`)), kind: 'gate', dust: 0, own: null, tags: ['kind:gate', 'state:shut'] });
    const pickBody = (F, prefer = () => 0) => [...F].sort((a, b) => a.own.length - b.own.length || prefer(b) - prefer(a) || b.B.class - a.B.class)[0];

    // 1. Core system (y1: Westerlund) — richest Nevenite & XFT density, unclaimed contested core
    const coreSpec = REGION.core[0];
    const yCore = makeSys('core', '0', { name: coreSpec.name, rank: coreSpec.rank, coreDepth: coreSpec.coreDepth, rim: false, pos: coreSpec.pos });
    // 2. Mid-ring bridge hubs (y2: Cairn, y3: Harrow)
    const midIds = [];
    REGION.mid.forEach((m, i) => {
      midIds.push(makeSys(m.key, `${i + 1}`, { name: m.name, rank: m.rank, coreDepth: m.coreDepth, rim: false, pos: m.pos }));
    });
    // 3. One rim home system per active faction — uneven radial spacing on the outer edge
    const seenCap = new Set();
    fs.forEach((f, idx) => {
      const h = REGION.homes[f] || { name: `Rim ${idx + 1}`, angle: idx * 6.283 / Math.max(1, fs.length), radius: .93, hub: 'mid_w', rank: 'fair' };
      const jitA = (share(`${w.seed}/rim/${f}/a`) - .5) * .2;
      const rDist = REGION_R * (h.radius + (share(`${w.seed}/rim/${f}/r`) - .5) * .08);
      const pos = [Math.round(Math.cos(h.angle + jitA) * rDist), 0, Math.round(Math.sin(h.angle + jitA) * rDist)];
      const coreDepth = Math.round((.1 + share(`${w.seed}/rim/${f}/d`) * .1) * 100) / 100;
      const y = makeSys(`home_${f}`, `h_${f}`, { name: h.name, rank: h.rank, coreDepth, rim: true, homeOf: f, pos });
      const F = bodyLists[y], S = sysObj[y];
      const mineSites = SITES.map((q, site) => ({ q, site })).filter(({ q }) => q[3] === f);
      mineSites.forEach(({ q: [name, , , own, metal, nev, , dust], site }) => {
        const seat = !seenCap.has(own);
        if (seat) seenCap.add(own);
        const o = pickBody(F, (b) => (seat && b.B.kind === 'sea' ? 2 : b.B.metal));
        o.own.push({ own, seat });
        const tags = ['kind:place', `body:${{ sea: 'ocean', gas: 'gas', ice: 'ice', lava: 'lava' }[o.B.kind] || 'rock'}`, ...(o.B.moons ? ['body:moon'] : []), ...(o.B.ring ? ['body:ringed'] : []), ...(dust > .25 ? ['hide:place'] : [])];
        const p = putPlace(o, S, name, {
          kind: seat ? 'capital' : 'station', own, dust, site, metal: metal || 6, nev: nev || .1, tags,
          rock: { ore: (metal || 6) * ROCK.ore * (.7 + .6 * x.r()), ice: ROCK.ice * (.6 + .8 * x.r()), nevenite: (nev || .1) * ROCK.nevenite * (.4 + 1.2 * x.r()) },
        });
        if (own) x.make(p, 'plate', seat ? 1.5e8 : 2e7, 'first stock');
      });
    });

    // 4. Unclaimed rich contested sites in the core and mid-ring (denser Nevenite & metal toward center)
    const narrowsIdx = SITES.findIndex((s) => s[0] === 'The Narrows');
    REGION.coreSites.forEach((cs, i) => {
      const y = sysByKey[cs.sys] || yCore;
      const F = bodyLists[y], S = sysObj[y];
      const depth = w.systems[y].coreDepth || .6;
      const o = pickBody(F, (b) => b.B.nev * 3 + b.B.metal);
      o.own.push({ own: null, seat: false });
      const siteIdx = cs.name === 'The Narrows' && narrowsIdx >= 0 ? narrowsIdx : SITES.length + i;
      const nev = Math.round(cs.nev * (.85 + .35 * depth) * 100) / 100;
      const metal = Math.round(cs.metal * (.85 + .3 * depth));
      putPlace(o, S, cs.name, {
        kind: 'field', own: null, dust: cs.dust, site: siteIdx, metal, nev,
        tags: ['kind:place', `body:${{ sea: 'ocean', gas: 'gas', ice: 'ice', lava: 'lava' }[o.B.kind] || 'rock'}`, ...(o.B.moons ? ['body:moon'] : []), ...(o.B.ring ? ['body:ringed'] : []), ...(cs.dust > .25 ? ['hide:place'] : []), ...(depth >= .9 ? ['zone:core'] : ['zone:mid'])],
        rock: { ore: metal * ROCK.ore * (.7 + .6 * x.r()), ice: ROCK.ice * (.6 + .8 * x.r()), nevenite: nev * ROCK.nevenite * (.6 + 1.2 * x.r()) },
      });
    });

    // 5. Free ports in Core (Loose End) and Western Mid-Ring (Last Light)
    const freePort = (y, name) => putPlace(pickBody(bodyLists[y]), sysObj[y], name, { kind: 'port', own: 'free', dust: .2, tags: ['kind:place', 'body:rock', 'hide:place'] });
    freePort(yCore, 'Loose End');
    if (midIds[0]) freePort(midIds[0], 'Last Light');

    // 6. Link gates: every rim home links inward to its mid hub (owned by the rim faction on its home end);
    // mid hubs link to Core and to each other so factions push inward and fight over choke gates.
    const linkSystems = (yA, yB, nameA, nameB, ownA = null, ownB = null, idx = 0) => {
      const FA = [...bodyLists[yA]].sort((a, b) => b.B.orbit - a.B.orbit);
      const FB = [...bodyLists[yB]].sort((a, b) => b.B.orbit - a.B.orbit);
      const gA = gate(yA, FA[idx % FA.length], nameA, idx);
      const gB = gate(yB, FB[(idx + 1) % FB.length], nameB, idx + 1);
      x.link(gA, gB);
      if (ownA) x.give(gA, ownA);
      if (ownB) x.give(gB, ownB);
    };
    if (midIds.length >= 2) {
      linkSystems(yCore, midIds[0], 'West Core Gate', `${w.systems[midIds[0]].name} Core Gate`, null, null, 0);
      linkSystems(yCore, midIds[1], 'East Core Gate', `${w.systems[midIds[1]].name} Core Gate`, null, null, 1);
    } else if (midIds.length === 1) {
      linkSystems(yCore, midIds[0], 'Core Gate', `${w.systems[midIds[0]].name} Core Gate`, null, null, 0);
    }
    fs.forEach((f, idx) => {
      const h = REGION.homes[f];
      const yHome = sysByKey[`home_${f}`];
      const yHub = sysByKey[h?.hub] || midIds[0] || yCore;
      if (!yHome || !yHub || yHome === yHub) return;
      linkSystems(yHome, yHub, `${w.systems[yHome].name} Outward Gate`, `${w.systems[yHome].name} Approach Gate`, f, null, idx);
    });
    return {};
  },
  // the screen asks for one hex, one way, or one field at a time
  asks: { hex: (w, my, { key }) => { const q = seenAs(w, key, hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? null), open = parse(key).b === 'o', P = seen(w, key); return { key, known: q.n, kind: q.kind, name: q.kind === 'unknown' ? 'Nobody knows' : q.kind === 'something' ? 'Something is there' : P.length ? w.places[P[0]].name : q.kind === 'body' ? bodyOf(w, key).name : open ? 'Open space' : WORD[q.kind], places: P, scene: q.n === 2 && !open ? scene(w, key, q.kind) : null }; },
    // what the player sees around a hex: the facts for the sky, the light and the words, without what is not known
    sight: (w, my, { key }) => sight(w, key, { from: hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? null }),
    way: (w, my, { ship, to }) => way(w, w.ships[ship], to), days: (w, my, { from, to }) => { const q = way(w, { hull: 'exu-P-role1', at: from }, to); return q.no ? (hexAt(w, from) === hexAt(w, to) ? 0 : null) : q.days; },
    // the same, with how all of it looks (sky-of.js). looks: of each body of one star system
    sky: (w, my, { key }) => skyAt(w, key, { from: hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? null }), looks: (w, my, { y }) => looksOf(w, y),
    system: (w, my, { y }) => (w.systems[y] ? look(w, y) : null),
    region: (w) => Object.entries(w.systems).map(([id, S]) => ({ id, name: S.name, rank: S.rank, worth: nature(S), coreDepth: S.coreDepth ?? .5, rim: !!S.rim, homeOf: S.homeOf || null, pos: S.pos || [0, 0, 0], near: [...(S.near || [])], held: Object.values(w.places).filter((p) => p.system === id && p.own && p.own !== 'free').reduce((o, p) => { o[p.own] = (o[p.own] || 0) + 1; return o; }, {}) })),
    field: (w, my, { f }) => { const B = bodyOf(w, `${f}:0,0`); return { f, ...B, radius: radius(B), sky: { ...skyOf(w, `${f}:${radius(B)},0`), sight: null } /* the facts of that hex are not for the player */, hexes: chart(w, f, hexAt(w, w.me.ship) ?? hexAt(w, w.me.at)) }; } },
  view: (w) => look(w, parse(hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? `${Object.keys(w.systems)[0]}.o:0,0`).y),
};
// one star system for the screen. Its bodies and places everybody can read on a chart
function look(w, y) { const S = w.systems[y]; return { system: S.name, id: y, star: S.star, rank: S.rank, worth: nature(S), coreDepth: S.coreDepth ?? .5, rim: !!S.rim, homeOf: S.homeOf || null, bodies: Object.fromEntries(Object.entries(S.bodies).map(([b, B]) => [`${y}.${b}`, { name: B.name, kind: B.kind, word: CLASS[B.class], class: B.class, moons: B.moons, ring: !!B.ring, tone: facts(S, B, `${y}.${b}`).tone, metal: B.metal, ice: B.ice, nev: B.nev, hexes: hexes(B), pos: sun(B), danger: danger(w, `${y}.${b}`) }])), places: Object.fromEntries(Object.entries(w.places).filter(([, p]) => p.system === y && !p.tags.includes('state:hidden')).map(([id, p]) => [id, { name: p.name, kind: p.kind, pos: p.pos, own: p.own, dust: p.dust, front: id in (w.sys.war?.front || {}), hex: p.hex, field: fieldOf(p.hex), ...(p.link && { link: p.link, leads: w.systems[w.places[p.link].system].name, star: w.places[p.link].system, far: w.places[p.link].own }) }])) }; }
