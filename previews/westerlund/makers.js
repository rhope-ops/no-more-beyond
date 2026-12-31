// Who made a module, and how good it is. The order of the Administrator, 2026-12-23: factions make better modules of some kinds, by how they fight, and research opens levels with new effects. The plan: docs/tasks/westerlund-makers.md. Data and pure functions, no drawing. Test: makers.test.mjs
// A part of a ship: { part, maker, grade: 1 to 4, perk: 'a' or 'b' at grade 3 and more, level }. level is the force: what its builder gets out of each tonne (levelOf() in strength.js, measured). Without a maker: a plain part, exactly the numbers of parts.js
// What a part gives = table x force x shape (maker and family) x grade. The order of strength of the factions is measured with all of it in place: node strength.mjs
// Every number is a sample
import { PARTS, better } from './parts.js';
import { STRENGTH, levelOf } from './strength.js';
export const FAMILY = { rail: 'rail', laser: 'light', lance: 'light', beam: 'light', emp: 'light', shield: 'shield', reactor: 'reactor', drive: 'drive' }, familyOf = (T) => FAMILY[T?.arm] || FAMILY[T?.kind] || null;
// fields that the fight reads. mw, beam, store, cool, out, heat, thrust: of parts.js. quick: loads so much faster and draws so much more. spread: of a slug, 1 = usual. ready: the first shot is loaded. back: share of its store at which a shield comes back. wear: share of its coils that an overload burns. glow: reactor signature. propellant: drive delta-v factor. restart: reactor restarts once. jumpSoon: seconds sooner to jump
// say: one sentence, why this maker is so
export const MAKERS = {
  exu: { name: 'the Extrasolar Union', rail: { mw: 1.2 }, shield: { cool: .75 }, say: 'They fight in a line behind one great gun.' },
  gfd: { name: 'the Golden Federation', rail: { quick: 1.25 }, shield: { store: 1.1, cool: .85 }, light: { mw: 1.15 }, reactor: { heat: 1.2 }, say: 'Machines serve the guns, and machines are fast.' },
  jsn: { name: 'the Jovian Systems Navy', light: { mw: .7 }, shield: { store: .8, mw: .7 }, rail: { spread: .85 }, reactor: { glow: .7 }, say: 'They want to be cold and silent, and a fight of one minute.' },
  nmb: { name: 'No More Beyond', shield: { store: 1.3 }, light: { beam: 1.1 }, rail: { mw: .9 }, drive: { thrust: .9, heat: 1.2 }, say: 'They learned it from Xenoform wrecks.' },
  spc: { name: 'the Spacers Guild', rail: { mw: .9 }, light: { beam: .9 }, shield: { cool: 1.1 }, say: 'They build it so that anybody can mend it.' },
  mma: { name: "Perdition's Reach", light: { beam: 1.2 }, rail: { spread: 1.4 }, shield: { cool: 1.15, store: .9 }, drive: { thrust: 1.2 }, say: 'It is alive, and it wants to be near.' },
  cng: { name: 'The Congress', light: { spread: .6, beam: 1.1 }, rail: { mw: .85 }, shield: { store: .9 }, drive: { thrust: 1.15 }, say: 'A mind aims it, and a mind does not shake.' },
  uic: { name: 'the Ultramarine Interstellar Combine', shield: { cool: 1.4, back: .3 }, light: { beam: .9 }, rail: { mw: .9 }, say: 'They hold the shield and wait until you are tired.' },
  asi: { name: 'the ASI', light: { mw: .75 }, rail: { quick: 1.15 }, shield: { wear: .24 }, drive: { thrust: 1.25 }, say: 'It was built for one fight.' },
};
// one or two choices at grade 3. text: what the player reads, always against the usual module
export const GRADES = {
  rail: { 2: { do: { ready: true }, text: 'Its first shot is loaded when the fight starts.' }, 3: { a: { do: { spread: .5 }, text: 'Its shots lie half as wide.' }, b: { do: { quick: 1.3 }, text: 'It loads 30% faster and draws 30% more power.' } }, 4: { do: { punch: 1.3 }, text: 'Its slug goes through 30% more steel.' } },
  light: { 2: { do: { mw: .75 }, text: 'It gives the same light for a quarter less power.' }, 3: { a: { do: { spread: .5 }, text: 'Its spot is half as wide.' }, b: { do: { beam: 1.3, mw: 1.3 }, text: 'It gives 30% more light for 30% more power.' } }, 4: { do: { beam: 1.2 }, text: 'It gives a fifth more light for the same power.' } },
  shield: { 2: { do: { cool: 1.4 }, text: 'It cools 40% faster.' }, 3: { a: { do: { back: .25 }, text: 'After an overload it is back when it has cooled to 25%, not 40%.' }, b: { do: { store: 1.35 }, text: 'It holds a third more.' } }, 4: { do: { wear: 0 }, text: 'An overload burns out none of its coils.' } },
  reactor: { 2: { do: { heat: .75 }, text: 'It makes a quarter less waste heat.' }, 3: { a: { do: { glow: .5, out: .9 }, text: 'It gives half the glow for 10% less power.' }, b: { do: { out: 1.25, heat: 1.25 }, text: 'It gives 25% more power for 25% more waste heat.' } }, 4: { do: { restart: true }, text: 'It starts again one time after a shutdown.' } },
  drive: { 2: { do: { heat: .7 }, text: 'It makes 30% less waste heat.' }, 3: { a: { do: { thrust: 1.25 }, text: 'It gives 25% more thrust.' }, b: { do: { propellant: 1.3 }, text: 'It holds 30% more propellant.' } }, 4: { do: { jumpSoon: 5 }, text: 'The jump is ready 5 seconds sooner.' } },
};
export const TOP = 4;
// what the ships of a faction carry. perk: its choice at grade 3
const USUAL = { nmb: [3, { rail: 'a', light: 'b', shield: 'b', reactor: 'b', drive: 'a' }], xft: null }, PERK = { exu: { rail: 'a', light: 'b', shield: 'b', reactor: 'b', drive: 'a' }, gfd: { rail: 'b', light: 'b', shield: 'b', reactor: 'b', drive: 'a' }, jsn: { rail: 'a', light: 'b', shield: 'a', reactor: 'a', drive: 'b' }, uic: { rail: 'a', light: 'a', shield: 'a', reactor: 'a', drive: 'b' }, cng: { rail: 'a', light: 'a', shield: 'a', reactor: 'a', drive: 'a' }, asi: { rail: 'b', light: 'b', shield: 'a', reactor: 'b', drive: 'a' }, spc: { rail: 'b', light: 'b', shield: 'a', reactor: 'b', drive: 'b' }, mma: { rail: 'b', light: 'b', shield: 'a', reactor: 'b', drive: 'a' } }, LOW = new Set(['mma', 'spc']);
export const usual = (f, cls, T) => { const k = familyOf(T); if (!k || !MAKERS[f]) return null; const grade = Math.min(TOP, (USUAL[f]?.[0] ?? (LOW.has(f) ? 1 : 2)) + (cls >= 2 ? 1 : 0)); return { maker: f, grade, ...(grade >= 3 && { perk: (USUAL[f]?.[1] || PERK[f])[k] }) }; };
// ON: the ships of the factions fight with makers and grades. false until STRENGTH and SIZE (strength.js) are measured with them: then change it together with these numbers
export const ON = false;
// a ship of a faction with makers and grades on its parts. Xenoforms and unknown hulls stay as they are
export const signed = (ship, f = ship.fleet, on = ON) => (on && MAKERS[f] ? { ...ship, parts: ship.parts.map((p) => { const u = p.maker ? null : usual(f, ship.cls, PARTS[p.part]); return u ? { ...p, ...u } : p; }) } : ship);
const steps = (k, q) => { const l = [], G = GRADES[k]; for (let g = 2; g <= Math.min(TOP, q.grade || 1); g++) l.push(g === 3 ? G[3][q.perk === 'b' ? 'b' : 'a'] : G[g]); return l; };
const FREE = { quick: 1, spread: 1, punch: 1, glow: 1, propellant: 1 }; // fields that parts.js does not have: they multiply from 1
// the numbers of one part. T: the line of parts.js. q: the part of the ship. force: of its builder
export function crafted(T, q = {}, force = 1) {
  const t = better(T || {}, force), k = familyOf(T); if (!k || !(q.maker && MAKERS[q.maker]) && !(q.grade > 1)) return t; const o = t === T ? { ...t } : t;
  for (const d of [MAKERS[q.maker]?.[k] || {}, ...steps(k, q).map((s) => s.do)]) for (const f in d) o[f] = f === 'ready' || f === 'restart' ? true : f === 'jumpSoon' ? Math.max(o.jumpSoon || 0, d[f]) : f === 'back' ? Math.min(o.back ?? 1, d[f]) : f === 'wear' ? (d[f] ? Math.max(o.wear ?? 0, d[f]) : 0) : (o[f] ?? FREE[f] ?? 0) * d[f];
  if (o.quick && o.mw) o.mw *= o.quick; return o;
}
// ---------- for the player: sentences, never a multiplier. now: this module, usual: a plain one of the same part
const n1 = (x) => (Math.abs(x) >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString('en-US'), some = (a, b) => Math.abs(a - b) > .1 * Math.max(Math.abs(a), Math.abs(b));
export function sayOf(q) {
  const T = PARTS[q.part], k = familyOf(T), a = T && crafted(T, {}, 1), b = T && crafted(T, q, q.level || q.force || 1), l = []; if (!T || !k) return { gain: null, perk: null, cost: null };
  if (k === 'shield' && some(a.store, b.store)) l.push([b.store > a.store, `It holds ${n1(b.store)} MJ, not ${n1(a.store)}.`]); if (k === 'shield' && some(a.cool, b.cool)) l.push([b.cool > a.cool, `It cools with ${n1(b.cool)} MW, not ${n1(a.cool)}.`]); if (k === 'light' && a.beam && some(a.beam, b.beam)) l.push([b.beam > a.beam, `It gives ${n1(b.beam)} MW of light, not ${n1(a.beam)}.`]); if (k === 'rail') { const x = a.mw, y = b.mw / (b.quick || 1); if (some(x, y)) l.push([y > x, `Each shot has the power of ${n1(y)} MW, not ${n1(x)}.`]); if ((b.quick || 1) > 1.05) l.push([true, `It fires every ${n1(10 / b.quick)} seconds, not every 10.`]); }
  if (k === 'reactor') { if (some(a.out, b.out)) l.push([b.out > a.out, `It gives ${n1(b.out)} MW, not ${n1(a.out)}.`]); if (some(a.heat, b.heat)) l.push([b.heat < a.heat, `It makes ${n1(b.heat)} MW of waste heat, not ${n1(a.heat)}.`]); if ((b.glow ?? 1) < .95) l.push([true, 'It glows less than a usual reactor.']); }
  if (k === 'drive') { if (some(a.thrust, b.thrust)) l.push([b.thrust > a.thrust, `It gives ${n1(b.thrust)} MN of thrust, not ${n1(a.thrust)}.`]); if (some(a.heat, b.heat)) l.push([b.heat < a.heat, `It makes ${n1(b.heat)} MW of waste heat, not ${n1(a.heat)}.`]); } // propellant hidden until fight code uses it
  if ((b.spread ?? 1) < .95) l.push([true, 'It aims better than a usual one.']); if ((b.spread ?? 1) > 1.05) l.push([false, 'It aims worse than a usual one.']); if ((b.wear ?? 0) > .13) l.push([false, 'Each overload burns out twice as many of its coils.']);
  const need = (b.mw ?? 0) - (a.mw ?? 0), S = steps(k, q), last = S.at(-1), ready = last && !last.do?.restart && !last.do?.jumpSoon && !last.do?.propellant, bad = l.find(([g]) => !g)?.[1]; return { gain: l.find(([g]) => g)?.[1] ?? null, perk: ready ? last.text : null, cost: need > .5 ? `It needs ${n1(need)} MW more.` : bad ?? null };
}
// what a used one brings against a plain one. It follows from what it gives, so a poor one is cheap
export const priceOf = (q) => { const T = PARTS[q.part], k = familyOf(T); if (!k) return Math.min(4, Math.max(.4, q.level || q.force || 1)) ** .7; const a = crafted(T, {}, 1), b = crafted(T, q, q.level || q.force || 1), f = k === 'shield' ? 'store' : k === 'light' && a.beam ? 'beam' : k === 'reactor' ? 'out' : k === 'drive' ? 'thrust' : 'mw'; return Math.max(.3, (b[f] / Math.max(1e-9, a[f])) ** .7 * (1 + .25 * ((q.grade || 1) - 1))); };
export const forceOf = (f, cls) => (STRENGTH[f] ? levelOf(f, cls) : 1);
