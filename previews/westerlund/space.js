// The space of a ship for goods: it follows from the parts of its design and from its role, never from its size alone. Pure: no drawing, nothing is saved. Tests: space.test.mjs. Plan: docs/tasks/westerlund-haul.md
//   space(S) -> { t, m3, door }    S: a ship of the world { hull, mods, tags, gone, cls }. door: m, the widest thing that goes in (Infinity: open containers)
//   left(S, good) -> kg            what still goes in: the smaller of tonnes and volume. Without a good: only the tonnes. Never under 0
//   hauler(H) -> H                 the same hull with cargo bays in place of its guns: a freighter or a salvage ship of a faction. The fight and the wreck read it too
//   stow(w, x, from, ships, good, kg) -> kg   moves goods into these ships, one after the other, and never more than fits. from null: goods that are made (why)
// Every number is a sample
import { PARTS } from './parts.js';
import { HULLS } from './intel-data.js';
import { load } from './ship-rules.js';
export const REST = [200, 1200, 6000, 15000], AIR = 5, DOOR = [6, 8, 10, 12]; // any ship, by size: t in lockers and corridors, m3 for each of these t, m of the door
export const HAUL = { 'role:trader': .25, 'role:salvage': .25, 'job:great': .5 }; // t of cargo for each t of ship, when it has bays in place of guns
export const BULK = { plate: .5, ore: .5, rare: .5, nevenite: .1, parts: 2, supplies: 4, ice: 4, fuel: 5, food: 6, salvage: 6, electronics: 8, gas: 8, xenotech: 8, modules: 1.25 }, USUAL = 4; // m3 for each t, packed. USUAL: a good that is not here
const ARMS = ['gun', 'missiles', 'laser', 'beam', 'emp'], texts = new Map(), hulls = new Map();
// a design is one line of text. The last ones that were asked for are kept
const design = (text) => { if (!texts.has(text)) { if (texts.size > 200) texts.clear(); let l = []; try { l = load(text).parts.map(([id]) => ({ part: id, kind: PARTS[id].kind, share: 1 })); } catch { /* a damaged line has only the rest */ } texts.set(text, l); } return texts.get(text); };
export const role = (S) => Object.keys(HAUL).reduce((n, t) => (S?.tags?.includes(t) ? Math.max(n, HAUL[t]) : n), S?.name === 'Convoy' && S.own !== 'me' ? HAUL['role:trader'] : 0); // Convoy: a freighter out of an old save
export function hauler(H, share = HAUL['role:trader']) {
  const k = `${H.id}/${share}`; if (hulls.has(k) && hulls.get(k).of === H) return hulls.get(k).to; const guns = H.parts.filter((p) => ARMS.includes(p.kind)), B = PARTS[['bay', 'bay2', 'bay3', 'bay3'][H.cls]], id = ['bay', 'bay2', 'bay3', 'bay3'][H.cls], each = H.tonnes * share / B.carries / Math.max(1, guns.length);
  const to = { ...H, parts: H.parts.map((p) => { if (!ARMS.includes(p.kind)) return p; const { arm, ...q } = p; void arm; return { ...q, part: id, kind: 'bay', name: B.name, share: each, run: '', seats: 0 }; }) }; hulls.set(k, { of: H, to }); return to;
}
const parts = (S) => { const H = HULLS[S.hull], r = H && role(S); return H ? (r ? hauler(H, r) : H).parts : design(S.mods?.[0] || ''); };
export function space(S) {
  const c = HULLS[S.hull]?.cls ?? S.cls ?? 0, away = new Set(S.gone || []), o = { t: REST[c], m3: REST[c] * AIR, door: DOOR[c] };
  parts(S).forEach((p, i) => { const P = PARTS[p.part]; if (!P?.carries || p.kind === 'none' || away.has(i)) return; o.t += P.carries * p.share; o.m3 += P.room * p.share; o.door = Math.max(o.door, P.door ?? Infinity); }); return o;
}
export const bulk = (good) => BULK[good] ?? USUAL, used = (S) => Object.entries(S.hold || {}).reduce((o, [g, kg]) => (g === 'nevenite' ? o : { t: o.t + kg / 1000, m3: o.m3 + kg / 1000 * bulk(g) }), { t: 0, m3: 0 }); // the nevenite has its own vault
export function left(S, good = null) { const A = space(S), U = used(S), t = A.t - U.t; return Math.max(0, 1000 * (good ? Math.min(t, (A.m3 - U.m3) / bulk(good)) : t)); }
export const wide = (kg) => Math.cbrt(kg / 1000 * BULK.modules); // m: a module of this mass
export function stow(w, x, from, ships, good, kg, why = 'load') { let n = 0; for (const s of ships) { const S = w.ships[s], k = S ? Math.min(kg - n, left(S, good)) : 0; if (k > 1e-6 && (from == null ? x.make(s, good, k, why) : x.move(from, s, good, k))) n += k; } return n; }
