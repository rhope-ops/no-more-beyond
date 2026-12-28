// The words of the fight: what happened, the short lessons, how it ended. Pure. People talk here as people do. The page: pass-page.js. The rules: pass.js, foes.js
import { PARTS, WARM } from './pass.js'; import { facts } from './foes.js';
export const FACE = { port: 'Port broadside', bow: 'Bow on', star: 'Starboard broadside' }, RANGE = { off: 'Stand off', gun: 'Gun range', close: 'Close in' };
// what an order is good for, and what it costs, in a few words
export const GIST = { port: 'Your port guns bear. No shield on that side.', star: 'Your starboard guns bear. No shield on that side.', bow: 'Great railgun forward, shield in front.', off: 'Hard to hurt you out here. Hard to hurt them.', gun: 'Everything reaches.', close: 'Batteries tear holes. So do theirs.' };
export const WHY = { hull: 'Most damage', guns: 'They hit softer', engines: 'They lose the range game', rad: 'They have to vent more', shield: "Shield won't come back" };
const PART = { slug1: 'great railgun', slug2: 'port battery', slug3: 'starboard battery', beam1: 'beam', light1: 'light guns', light2: 'port guns', light3: 'starboard guns', tubes: 'missile cells', bridge: 'bridge', shield: 'shield generator', folder: 'folder', engines: 'engines', rad1: 'a radiator', rad2: 'a radiator', rad3: 'a radiator' }, SIDE = { nose: 'bow', left: 'port side', right: 'starboard side', stern: 'stern' }, cap = (t) => t[0].toUpperCase() + t.slice(1);
// { text, good, rank } or null. rank: 2 a loss or a warning, 1 a real hit, 0 the rest
export function news(b, e) {
  const me = e.k === 0, s = b.s[e.k], T = (text, good, rank = 0) => ({ text, good, rank }), it = s.name; switch (e.kind) {
    case 'hit': if (e.held > e.bite * .7) return me ? null /* the word of the defence says it */ : s.sh > 3 ? T(`${it}'s shield eats it`, null) : T(`That was the last of ${it}'s shield`, true); return e.what === 'light' ? null : me ? T(`${b.s[e.by]?.name || 'Something'} hit us, ${SIDE[e.wall]}`, false, 1) : T(`Hit on ${it}`, true, 1);
    case 'broke': return me ? T('Our shield is gone', false, 2) : T(`${it}'s shield is gone`, true, 2);
    case 'lost': return /^rad/.test(e.id) ? me ? T('We lost a radiator', false, 2) : T(`${it} lost a radiator`, true, 2) : me ? T(`We lost the ${PART[e.id]}`, false, 2) : s.spec.tips && /^(beam|slug|light)/.test(e.id) ? T(`One of ${it}'s points just went dark`, true, 2) : T(`${it} lost its ${PART[e.id]}`, true, 2);
    case 'chaff': return T('Chaff took some of them', true, 1); case 'spoiled': return T(`${it} lost its shot`, true, 2); case 'spool': return T('Folder is charging', true, 1); case 'nofold': return T("Folder's hit. We're not going anywhere.", false, 2); case 'locked': return T('Too hot. Guns are locked for a round.', false, 2);
    case 'yields': return me ? T(`${killer(b)} broke us. She's gone.`, false, 2) : e.why === 'hull' ? T(`${it} is breaking up`, true, 2) : T(`${it} strikes its colors`, true, 2); default: return null;
  }
}
// what the captain says about an enemy: what it will probably do, and what the sensors see
export function guess(b, k) { const w = b.will[k]; return w ? { text: `${w.p > .8 ? '' : w.p > .5 ? 'Probably ' : 'Maybe '}${w.guess.says}`.replace(/^./, (c) => c.toUpperCase()), p: w.p > .995 ? 100 : Math.max(5, Math.min(95, Math.round(w.p * 20) * 5)), facts: facts(b, k) } : null; }
// what it does now, when the turn begins, but only when the captain was wrong
export const does = (b, k, w = b.will[k]) => (w ? { text: `${b.s[k].name} is ${w.says}`, wrong: w.id !== w.guess.id } : null);
// before the first fight: [title, what it is, for, against]
export const TEACH = [
  ['Your helm flies her', "Pick a side to show them and how close you want to get. Your helm does the rest: rolls, burns, all of it.", 'You keep your eyes on the enemy.', "You can't change your mind until the next round."],
  ['Three chances a round', 'Twice a round your guns line up. Each weapon is a thin line running round a ring. Only what sits inside the gate when you click will fire. Get every line in there at once and you break their shield, or tear something off.', 'One line now is a quick hit, and it spoils their aim.', "Wait for more and the gate shrinks. And that red line is them, lining up on you."],
  ['Then they shoot', 'Same ring, green lines. Those are your helm, your shield crew, your gunners. Click when they line up, before the red one gets there.', 'All of them together and you shrug off most of it.', 'Click on nothing and you take it on the chin.'],
];
// near a thing that only looks
export const COLD = [
  ['cold1', (b, q, o) => o.fold === 'charge', "It's just watching. Guns are cold, let's keep it that way. Folder needs two rounds, then we're gone."],
  ['cold2', (b, q, o) => !o.fold && !b.turns, "It's just watching. Guns are cold, let's keep it that way. If you want out, charge the folder. Two rounds."],
  ['cold3', (b, q, o) => o.fold === 'away', 'Folder is ready. Say the word.'],
  ['cold4', (b, q, o) => !o.fold && b.turns > 0, 'Six rounds near it and the logs are worth something. Or charge the folder and leave.'],
];
// a lesson for each choice, when it comes up for the first time. when: (b, q) → true. q: what the page knows of the orders
export const LESSONS = [
  ['facing', () => true, 'Bow on keeps your shield between you and them. A broadside hits much harder up close, but nothing covers you.'],
  ['match', (b) => b.foes.length > 1, 'Your helm flies against one ship at a time. Click another one, top right, to switch.'],
  ['read', (b) => b.read > 0 || b.habit > 0, 'See those red arcs closing on you? They know how you fly now. Change your orders and they have to start over.'],
  ['vent', (b) => b.foes.some((s) => b.will[s.k]?.guess.vent), "It's about to dump its heat. No shield, no guns. Get close and give it a broadside."],
  ['heavy', (b) => b.foes.some((s) => s.gather), 'Its points are glowing. This one hits twice as hard. Take it bow on, from far away.'],
  ['gather', (b) => b.foes.some((s) => b.will[s.k]?.guess.gather), "It's charging something big. Hurt it badly this round and it loses the shot."],
  ['heat', (b, q) => q.heat > 60, `She's running hot. Past ${WARM.hot} the gate gets smaller, past ${WARM.limit} your guns lock. Hold fire for a round and she cools fast.`],
  ['side', (b) => b.turns > 1 && Math.abs(b.s[0].armor.left - b.s[0].armor.right) > 8, 'That side is chewed up. Show them the other one.'],
  ['aims', (b) => b.turns > 1, 'Open Weapons to pick what each gun shoots at: engines, guns, shield.'],
];
export const lesson = (b, q, told, o = {}, cold = false) => (cold ? COLD : LESSONS).find(([id, when]) => !told.has(id) && when(b, q, o));
export const DURING = { strike: "Click when the lines are in the gate. More lines, more guns. If a red line comes in, that's them, about to shoot.", save: 'Their turn. Click when the green lines are in the gate, before the red one is.', chaff: 'Missiles. Click when the green lines are in the gate, before the red one is.', brace: 'Red line is close. Shoot now, or right-click to brace.' };
// the word in the ring after a trigger. r: what the strike came to (pass.js)
const N = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
export const hitWord = (r, n) => (!r ? ['Too slow', 'Your gunners fired what they could'] : r.full ? ['Perfect strike', ''] : n === 1 ? [r.share > .9 ? 'Dead on' : 'On target', ''] : [`${N[r.n]} of ${N[n].toLowerCase()}`, r.n === 1 ? 'Quick shot' : 'on target']);
export const saveWord = (q, n, rocket) => (!q ? ['Too slow', 'Your crew did what they could'] : !q.n ? ['Caught flat', ''] : q.full ? [rocket ? 'Clean break' : 'Perfect block', 'Most of it never got through'] : [`${N[q.n]} of ${N[n].toLowerCase()}`, 'The rest got through']);
const killer = (b) => { const h = b.log.findLast((e) => e.kind === 'hit' && e.k === 0 && e.bite > e.held); return (h && b.s[h.by]?.name) || 'That last hit'; };
export function ending(b, set = {}) {
  const o = b.over, me = b.s[0], left = Math.round(100 * Math.max(0, me.hull) / me.spec.hull), names = b.s.slice(1).map((s) => s.name), all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]; if (o.how === 'away') return { won: null, title: 'You got away', text: "One fold and they're a long way behind you." }; if (o.how === 'went') return { won: null, title: "It's gone", text: "It looked at you long enough, apparently. Now there's nothing there." };
  const why = { hull: `${killer(b)} landed the last hit and the hull gave out.`, bridge: 'The bridge is gone.', guns: "There's nothing left to shoot with.", crew: 'Too many of your people are down.' }; return o.won === 0 ? { won: true, title: names.length > 1 ? 'All of them' : `${all} is finished`, text: `${left}% hull left after ${b.turns} rounds.` } : { won: false, title: 'You lost her', text: `${why[o.how] || ''} You held out for ${b.turns} rounds. ${set.hint || ''}`.trim() };
}
// what decided it, in one line: the turn that did most
export function best(rows) { const l = rows.filter((r) => r.took > 0).sort((a, z) => z.took - a.took)[0], w = rows.filter((r) => r.lost > 0).sort((a, z) => z.lost - a.lost)[0]; return [l && `Best round: ${l.n}. ${FACE[l.face]} at ${l.d} km took ${l.took}% off ${l.name}.`, w && `Worst: ${w.n}. It cost you ${w.lost}%${w.face === 'bow' ? '' : ' with no shield up front'}.`].filter(Boolean).join(' '); }
export { PARTS, cap };
