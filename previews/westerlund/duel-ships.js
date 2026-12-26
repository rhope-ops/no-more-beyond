// The ships of a fight that another page asks for (the hex of the first order), and what that page learns from it. Pure. ship, foe: see own-ship.js. The sheets: duel.js
import { hullOf, armed } from './own-ship.js'; import { sheet, dice } from './duel.js'; import { captain, travel, near } from './duel-mind.js';
const parts = (kind, l) => l.filter((p) => p.kind === kind), sum = (l) => l.reduce((n, p) => n + (p.share || 1), 0);
// the sheet of a ship of the player, from its true parts
export function sheetOf(h, more = {}) {
  const rail = h.parts.filter((p) => p.arm === 'rail'), beam = h.parts.filter((p) => p.arm === 'beam'), laser = h.parts.filter((p) => p.arm === 'laser' || p.kind === 'cutter' || p.kind === 'flak'), cells = parts('missiles', h.parts), guns = []; if (rail.length) guns.push(['slug', 'fixed', 0, Math.min(1.3, .55 + .25 * sum(rail))]); if (rail.length > 1) for (const y of [-90, 90]) guns.push(['slug', 'side', y, Math.min(1.1, .35 + .2 * sum(rail))]); if (beam.length) guns.push(['beam', 'narrow', 0, .5]); else if (!rail.length && h.parts.some((p) => p.arm === 'laser')) guns.push(['beam', 'wide', 0, .5]); // a ship without a railgun fights with its cutting laser, close by
  if (laser.length) guns.push(['light', 'wide', 0, 1]);
  return sheet({ name: h.name, long: h.len / 1000, wide: h.len / 4000, hard: 3, turn: 6, guns, shield: 'arc', holds: parts('shield', h.parts).length ? 1 : .3, missiles: Math.round(sum(cells) * 9), pulse: cells.length ? 2 : 0, people: h.crew.length, folder: parts('folder', h.parts).length ? 1.5 : 0, ...more });
}
// the enemy of the first order: a small ship of The Congress that fits the ship of the player. k: how strong it is
export const DELEGATE = (k = 1) => sheet({ name: 'Point of Order', hard: 4, turn: 7, long: .16, wide: .2, hull: 48 * k, guns: [['beam', 'narrow', 0, .9 * k], ['light', 'wide']], shield: 'bubble', holds: k, missiles: 0, people: 12, tough: 1, cool: .6, sink: 1.6, shocked: 1 });
// what comes to the wreck. It has no heat, nobody can beat it, and it goes when it has seen enough
export const COLD = () => sheet({ name: 'Something without heat', hard: 5, turn: 12, long: .5, wide: .4, hull: 150, guns: [['beam', 'wide', 0, .5]], shield: 'bubble', holds: 3, missiles: 0, people: 99, tough: 1, folder: 0, cool: 5, sink: 4, heat: 0 });
export const STAY = 8; // turns that it stays at most
// it comes near and looks. It strikes when somebody shot at it, and later now and then
export function looks(b, k) { const angry = b.log.some((e) => e.k !== k && (e.kind === 'launch' || e.kind === 'beam')), o = { face: 'foe', go: travel(b, k, near(b, k, 90, 25, .1)), fire: {} }; if (angry || b.turns >= 3 && b.turns % 2) o.fire.beam1 = 'best'; return o; }
// from: what the page of the hex gives (far-hex.js). -> { ships, cast, at, how, foe, stay, skill, says, spool }
export function fightOf(from) {
  const h = hullOf(from.ship), me = sheetOf(h, { gunnery: .9 + (from.gunnery || 0) * .1, ...(from.nododge && { hard: 2.4 }) }), cast = { f: 'exu', model: from.ship.model ? from.ship.model.join('') : 'exuProle1', arc: true }, ready = armed(h);
  if (from.it) return { ships: [me, COLD()], cast: [cast, { f: 'xft', model: 'xftBship2' }], foe: looks, stay: STAY, spool: from.early2 ? 1 + Math.min(2, Math.floor(from.early2 / 6)) : 0, flee: true, says: 'It has no heat, no radio and no flame. You cannot beat it, and nobody asks you to. Get away, or last until it goes.' };
  return { ships: [me, DELEGATE((from.early ? .85 : 1) * (me.mods.some((m) => m.kind === 'slug') ? .9 : .6)) /* sample, measured in own-ship.test.mjs */], cast: [cast, { f: 'cng', model: 'cngAship1' }], foe: (b, k) => captain(b, k, { skill: .6 }), flee: from.how === 'flee' || !ready, says: `${me.name} against an escort of The Congress. One mind flies it, so it turns harder than you can. Its beam never misses, but it cools badly. ${ready ? 'Beat it, or get away.' : 'You have no gun for this. Get away from it.'}` };
}
// where the two ships begin. A surprise is near, and at the stern of the one that did not know
export function startOf(seed, ambush = 'none') { const r = dice(seed * 7919 + 13), up = (r() - .5) * 90 || 30, z = () => (r() - .5) * .2, d = ambush === 'none' ? 150 : 65, a = { p: [-d, -up / 2, 0], v: [.35 + r() * .3, 0, z()], n: [1, 0, 0] }, b = { p: [d, up / 2, 0], v: [-.35 - r() * .3, 0, z()], n: [-1, 0, 0] }; if (ambush === 'me') { a.n = [-1, 0, 0]; a.v = [-.2, 0, z()]; } if (ambush === 'him') { b.n = [1, 0, 0]; b.v = [.2, 0, z()]; } return [a, b]; }
export function result(b) { const o = b.over, me = b.s[0]; return { won: !o || o.won == null ? null : o.won === 0, gone: o?.how === 'away' && o.k === 0, min: Math.round(b.t / 60), dead: Math.max(0, me.spec.people - me.people), hurt: me.mods.some((m) => m.hp < m.max * .85), turns: b.turns, shots: b.log.some((e) => e.k === 0 && (e.kind === 'launch' || e.kind === 'beam')), hits: b.log.filter((e) => e.k === 1 && e.kind === 'hit').length }; }
