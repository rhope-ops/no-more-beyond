// The words of the fight: what happened, the short lessons, how it ended. Pure. The page: pass-page.js. The rules: pass.js, foes.js
import { PARTS, WARM } from './pass.js'; import { facts } from './foes.js';
export const FACE = { port: 'Port Broadside', bow: 'Bow On', star: 'Starboard Broadside' }, RANGE = { off: 'Stand Off', gun: 'Gun Range', close: 'Close Action' };
// the three bars of an order
export const BARS = { long: ['Timing', 'How long your moment to strike lasts'], harm: ['Damage', 'What a good strike does to their hull from there. The pale part goes into their shield'], cover: ['Defense', 'How well you stand what they may do, all their likely moves together'] };
export const WHY = { hull: 'Most damage', guns: 'Its strikes get weaker', engines: 'You set the range, and your moment is longer', rad: 'It must vent more often', shield: 'Its shield stays down' };
const PART = { slug1: 'great railgun', slug2: 'port battery', slug3: 'starboard battery', beam1: 'beam', light1: 'light guns', light2: 'port guns', light3: 'starboard guns', tubes: 'missile cells', bridge: 'bridge', shield: 'shield generator', folder: 'folder', engines: 'engines', rad1: 'a radiator', rad2: 'a radiator', rad3: 'a radiator' }, SIDE = { nose: 'bow', left: 'port side', right: 'starboard side', stern: 'stern' }, SHOT = { beam: 'beam', slug: 'slug', missile: 'missile', light: 'shot' }, cap = (t) => t[0].toUpperCase() + t.slice(1);
// { text, good, rank } or null. rank: 2 a loss or a warning, 1 a real hit, 0 the rest
export function news(b, e) {
  const me = e.k === 0, s = b.s[e.k], T = (text, good, rank = 0) => ({ text, good, rank }), it = s.name; switch (e.kind) {
    case 'hit': if (e.held > e.bite * .7) return T(me ? 'Your shield takes it' : `The shield of ${it} takes it`, me ? true : null); return e.what === 'light' ? null : T(me ? `A ${SHOT[e.what]} hits your ${SIDE[e.wall]}` : `You hit ${it}`, !me, 1);
    case 'lost': return /^rad/.test(e.id) ? T(me ? 'You lose a radiator' : `${it} loses a radiator`, !me, 2) : T(me ? `You lose your ${PART[e.id]}` : s.spec.tips && /^(beam|slug|light)/.test(e.id) ? `A point of ${it} falls silent` : `${it} loses its ${PART[e.id]}`, !me, 2);
    case 'chaff': return T('Your chaff draws missiles away', true, 1); case 'spoiled': return T(`${it} loses its aim: no heavy strike`, true, 2); case 'spool': return T('Your folder charges', true, 1); case 'nofold': return T('Your folder is hit and stops', false, 2); case 'locked': return T('Too hot: your guns lock for one turn', false, 2);
    case 'yields': return T(me ? 'Your ship is beaten' : e.why === 'hull' ? `${it} breaks up` : `${it} gives up`, !me, 2); default: return null;
  }
}
// what the captain says about an enemy: what it probably does, and what the sensors see
export function guess(b, k) { const w = b.will[k]; return w ? { text: `Likely: ${w.guess.says}`, p: w.p > .995 ? 100 : Math.max(5, Math.min(95, Math.round(w.p * 20) * 5)), facts: facts(b, k) } : null; }
// what it does now, when the turn begins. It says so when the captain was wrong
export const does = (b, k, w = b.will[k]) => (w ? { text: `${b.s[k].name} ${w.says}`, wrong: w.id !== w.guess.id } : null);
// before the first fight: what the helm does for the player and what it takes away, then the same for the moment to strike. One point at a time: [title, what it is, for, against]
export const TEACH = [
  ['Your helm flies the ship', 'You say which side to show them and how far away you want to be. The helm flies the whole turn.', 'It rolls, dives and turns quicker than you could by hand, and you keep your eyes on the enemy.', 'You cannot change your mind until the next turn. If they do what nobody expected, the ship still does what you ordered.'],
  ['You choose the moment', 'Once in a turn your weapons line up. Time slows down and two crescents come together. Click, or press space, when they meet.', 'A good moment gives the whole strike. Bow On and a long range make it longer.', 'Too early or too late gives much less. If you do not press, your gunners fire with average timing.'],
  ['They strike too', 'Then green crescents come together. Press again when they meet.', 'You take away almost half of their strike.', 'It is a short moment when your side is open to them.'],
];
// near a thing that only looks
export const COLD = [
  ['cold1', (b, q, o) => o.fold === 'charge', 'It only watches. Your weapons hold fire, so that you do not make it angry. Your folder charges: press the blue button in each turn, and in the third it takes you away.'],
  ['cold2', (b, q, o) => !o.fold && !b.turns, 'It only watches. Your weapons hold fire, so that you do not make it angry. To get away, charge the folder for two turns.'],
  ['cold3', (b, q, o) => o.fold === 'away', 'The folder is ready. Press the blue button to get away.'],
  ['cold4', (b, q, o) => !o.fold && b.turns > 0, 'You stay near it. After six turns your logs show what it does. To get away, charge the folder.'],
];
// a lesson for each choice, when it comes up for the first time. when: (b, q) → true. q: what the page knows of the orders
export const LESSONS = [
  ['facing', () => true, 'Bow On: a long moment to strike, and your shield in front. A broadside: far more damage from near, but a short moment and no shield. Keep it for a turn in which they are weak.'],
  ['match', (b) => b.foes.length > 1, 'Your ship flies against the one that you match. Click a ship at the top right to match it.'],
  ['vent', (b) => b.foes.some((s) => b.will[s.k]?.guess.vent), 'A ship that vents has no shield and does not fire. Go near and show it a broadside.'],
  ['heavy', (b) => b.foes.some((s) => s.gather), 'Its points glow: this strike is twice as strong. Take it on your shield, Bow On and far away.'],
  ['gather', (b) => b.foes.some((s) => b.will[s.k]?.guess.gather), 'It gathers for a heavy strike. Hit it hard in this turn, more than a tenth of its hull, and the heavy strike fails.'],
  ['heat', (b, q) => q.heat > 60, `Weapons heat the ship, and so do hits on your shield. Over ${WARM.hot} your moment gets shorter. Over ${WARM.limit} your guns lock for a turn. If every weapon holds fire, the ship cools much faster.`],
  ['side', (b) => b.turns > 1 && Math.abs(b.s[0].armor.left - b.s[0].armor.right) > 8, 'Armor wears away where you are hit. Show them your fresher side.'],
  ['range', (b) => b.turns > 0, 'Nearer means more damage for both. The great railgun is good from everywhere, your batteries only when near.'],
  ['aims', (b) => b.turns > 1, 'Click a weapon to give it a target of its own: another ship, or a part of one. It keeps it until you change it.'],
  ['captain', (b) => b.turns > 2, 'Under each enemy stands what your captain expects. The number says how sure that is, so sometimes it is wrong. They learn too: give the same orders again and again, and they answer them.'],
];
export const lesson = (b, q, told, o = {}, cold = false) => (cold ? COLD : LESSONS).find(([id, when]) => !told.has(id) && when(b, q, o));
export const DURING = { strike: 'Time slows down. Click or press space when the crescents meet in the mark. If you do not press, your gunners fire with average timing.', save: 'Now it strikes. Click or press space when the green crescents meet: your crew turns the ship, and almost half of the strike is lost.', chaff: 'Missiles. Click or press space when the green crescents meet, and your chaff draws them away.' };
export function ending(b, set = {}) {
  const o = b.over, me = b.s[0], left = Math.round(100 * Math.max(0, me.hull) / me.spec.hull), names = b.s.slice(1).map((s) => s.name), all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]; if (o.how === 'away') return { won: null, title: 'You got away', text: 'Your folder took you out of their reach.' }; if (o.how === 'went') return { won: null, title: 'It goes', text: 'It has looked at you for long enough. Then the place where it was is empty.' };
  const why = { hull: 'Your hull is broken.', bridge: 'Your bridge is gone.', guns: 'You have no weapon left.', crew: 'Too many of your crew are out.' }; return o.won === 0 ? { won: true, title: names.length > 1 ? 'You beat them all' : `You beat ${all}`, text: `${left} % of your hull is left, after ${b.turns} turns.` } : { won: false, title: 'Your ship is beaten', text: `${why[o.how] || ''} ${b.turns} turns. ${set.hint || ''}`.trim() };
}
// what decided it, in one line: the turn that did most
export function best(rows) { const l = rows.filter((r) => r.took > 0).sort((a, z) => z.took - a.took)[0], w = rows.filter((r) => r.lost > 0).sort((a, z) => z.lost - a.lost)[0]; return [l && `Your best turn was turn ${l.n}: ${FACE[l.face]}, ${l.d} km, ${l.name} −${l.took} % hull.`, w && `Turn ${w.n} cost you most: −${w.lost} % hull${w.face === 'bow' ? '' : ', with no shield in front'}.`].filter(Boolean).join(' '); }
export const targetOf = (b, a, id) => `${b.s[a.ship].name}${a.part === 'hull' ? '' : `: ${PARTS[a.part].toLowerCase()}`}${b.aims[id]?.ship ? '' : ''}`; export { PARTS, cap };
