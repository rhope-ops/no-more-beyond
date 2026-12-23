// Fight by hand, let the crew do it, or leave: what each one costs, before the first shot.
// The numbers are not written here. The page runs 24 fights for each way with the real rules (play-choice.js, field-battle.js), one small step at a time, and counts what happens.
import { match, outfit } from './field-battle.js';
import { autoOrders, fleeOrders, jump, range } from './play-choice.js';
import { Eyes } from './play-plan.js';
import * as B from './battle.js';
import { HULLS } from './intel-hulls.js'; import { HULLS as OWN } from './play-ships.js'; // OWN: the player's ship
import { panel, rocks, V, btn } from './show-panels-kit.js';
import { place } from './show-place.js';

const N = 24, WAIT = 12, ID = { ...OWN, ...Object.fromEntries(HULLS.map((h) => [h.id, h])) }; // N: fights for each way. WAIT: ms of work in one step, so that the picture stays smooth
const SPOT = {
  c1: { place: 'Open', name: 'Standing Order', who: 'Union cruiser', say: 'It blocks your way, and there is nothing to hide behind.' },
  l1: { place: 'Rocks', name: 'Three Sisters', who: 'Spacer cruiser', say: 'It waits between the rocks, and it knows them. A rock stops shots, light and sight.' },
  a1: { place: 'Ambush', name: 'Eukelade', who: 'Jovian cruiser', say: 'It hides behind one of these rocks. It knows where you are, and you do not see it.' },
};
// one fight to its end, one turn for each step. hand: the usual plan of a captain, the same planner as the enemy. auto and flee: the crew alone, and it knows no more than the real one
function* run(id, ships, how, seed) { const eyes = new Eyes(), see = (v, b) => eyes.see(v, b), m = match(id, ships, { seed, sims: false, ...(how === 'hand' ? {} : { style: null, see }) }), b = m.b; for (let n = 0; n < 30 && !b.over; n++) { m.next(); b.turn([how === 'hand' ? m.own : how === 'flee' ? fleeOrders(b, see) : autoOrders(b, see), m.enemy]); yield false; }
  const o = b.over || {}, lost = b.sides[0].P.filter((p) => p.kind !== 'none' && !p.ok).length; return { good: how === 'flee' ? o.how === 'leaves' && o.winner === 1 : o.winner === 0, end: o.winner === 0 ? '' : o.how === 'capture' ? 'taken' : o.how === 'arms' ? 'arms' : 'off', lost, kg: jump(b) }; }
const empty = () => ({ n: 0, good: 0, lost: 0, kg: 0, taken: 0, arms: 0, off: 0 }), add = (t, q) => { t.n++; t.good += q.good; t.lost += q.lost; t.kg = Math.max(t.kg, q.kg); if (!q.good && q.end) t[q.end]++; };
// how a fight goes wrong, in words and with its count
const wrong = (t) => { const l = [[t.taken, 'your ship is taken'], [t.arms, 'you have no gun left'], [t.off, 'you must break off']].filter((q) => q[0]).map(([k, w]) => `${w} (${k})`); return l.length ? `<li class="bad">When it goes wrong: ${l.join(', ')}.</li>` : ''; };
const waysOf = (id) => (id === 'a1' ? ['auto', 'flee'] : ['auto', 'flee', 'hand']); // no planner knows yet how to fight an ambush by hand, so nothing is counted there
const done = {}; // the counts of each place stay while the page is open
const table = (id) => (done[id] ??= { ships: outfit(id, ID), hand: empty(), auto: empty(), flee: empty() });
// works until the time is over or all is counted. true: something new to show
function* work(id) { const T = table(id); for (let i = T.flee.n; i < N; i++) for (const how of waysOf(id)) { if (T[how].n > i) continue; const g = run(id, T.ships, how, 900 + i * 13); let q = g.next(); while (!q.done) { yield false; q = g.next(); } add(T[how], q.value); yield true; } }
const pc = (x) => `${Math.round(x * 20) * 5}%`, few = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const dots = (t) => `<div class="dots" aria-hidden="true">${Array.from({ length: N }, (_, i) => `<i class="${i < t.good ? 'y' : i < t.n ? 'n' : ''}"></i>`).join('')}</div>`;
const mean = (t) => (t.n ? Math.round(t.lost / t.n) : 0), odds = (t) => { const [a, b] = range(t.good, t.n); return t.n < 4 ? '' : `<small>chance ${pc(a)} to ${pc(b)}</small>`; };

const screen = async (ctx) => {
  const own = 'nmb-P-ship4', foes = ['c1', 'l1', 'a1'], AT = V(250, 95, -900);
  const v = await panel(ctx, { cls: 'sp-l chx', place: place('l3', { ground: .5 }), key: .9, still: 1, light: 1, rests: () => true, ships: [{ id: own, at: V(-430, -45, -330), yaw: .34, burn: .5 }, { id: 'exu-P-ship2', at: AT, yaw: 3.5, burn: .4 }, { id: 'spc-P-role5', at: AT, yaw: 3.5, burn: .3 }, { id: 'jsn-P-ship2', at: AT, yaw: 3.5, burn: 0 }],
    cam: { yaw: .1, pit: .12, dist: 1900, at: V(40, 0, -200), y: -190, x: -60, fov: 34 }, state: { id: 'c1', way: '' },
    make(sc, v) { v.rocks = v.add(rocks({ n: 34, seed: 9, fine: ctx.small ? 10 : 22, place: (r, i) => (i ? V((r() - .5) * 3600, (r() - .5) * 700, -1500 - r() * 2600) : V(700, 40, -560)), size: (r, i) => (i ? 20 + 190 * r() ** 3 : 210) })); },
    html(s) { const S = SPOT[s.id], T = table(s.id), me = T.ships[0], n = me.parts.filter((p) => p.kind !== 'none').length, w = (k, name, body, verb) => `<section class="way${s.way === k ? ' on' : ''}"><h3>${name}</h3>${body}${btn(`way:${k}`, s.way === k ? 'This is your choice' : verb, 'take', s.way === k)}</section>`, all = waysOf(s.id).length * N, left = all - T.hand.n - T.auto.n - T.flee.n;
      return `<div class="top"><h2>${S.name}</h2><p>${S.who}, ${T.ships[1].tonnes.toLocaleString('en-US')} t. Your ship has ${me.tonnes.toLocaleString('en-US')} t.<br>${S.say}</p></div><div class="where tl-p" role="group" aria-label="Another meeting">${foes.map((k) => btn(`spot:${k}`, SPOT[k].place, '', s.id === k)).join('')}</div>
      <section class="risk"><h3>What you can lose</h3><p>Your ship<b>${me.name}</b></p><p>People on board<b>${me.crew.length}</b></p><p>Working parts<b>${n}</b></p></section>
      <div class="three">${w('hand', 'Fight by hand', s.id === 'a1' ? '<p class="big">Depends on you</p><div class="dots"></div><ul><li>You plan each turn: targets, order, defense.</li><li>You must find it first. Look for heat behind the rocks.</li><li>Your officers cannot count this one ahead of time.</li></ul>' : `<p class="big">${T.hand.good} of ${T.hand.n} won${odds(T.hand)}</p>${dots(T.hand)}<ul><li>You plan each turn: targets, order, defense.</li><li>Counted with the usual plan. You can do better.</li><li>${few(mean(T.hand), 'part')} of ${n} lost in the mean fight.</li>${wrong(T.hand)}</ul>`, 'Take command')}
      ${w('auto', 'Let the crew fight', `<p class="big">${T.auto.good} of ${T.auto.n} won${odds(T.auto)}</p>${dots(T.auto)}<ul><li>You give no orders.</li><li>It does not time its shots, and it defends late.</li><li>${few(mean(T.auto), 'part')} of ${n} lost in the mean fight.</li>${wrong(T.auto)}</ul>`, 'Use auto')}
      ${w('flee', 'Leave', `<p class="big">${T.flee.good} of ${T.flee.n} got away${odds(T.flee)}</p>${dots(T.flee)}${B.BARE ? `<ul><li>You run for ${B.LEAVE_IN} seconds, then you jump. The shield is off for the last ${B.BARE}.</li></ul><i class="run20"><u style="width:${B.BARE / B.LEAVE_IN * 100}%"></u><s style="left:0">0 s</s><s style="left:${100 - B.BARE / B.LEAVE_IN * 100}%;transform:translateX(-50%)">${B.LEAVE_IN - B.BARE} s, no shield</s><s style="right:0">${B.LEAVE_IN} s</s></i>` : '<ul><li>You burn away for some turns, then you jump.</li></ul>'}<ul><li>Costs up to ${T.flee.kg || 0} kg of nevenite. ${few(mean(T.flee), 'part')} of ${n} lost in the mean escape.</li>${T.flee.n > T.flee.good ? `<li class="bad">${T.flee.n - T.flee.good} did not get away.</li>` : ''}</ul>`, 'Leave now')}</div>
      <p class="count" aria-live="polite">${left > 0 ? `Your officers run the fight ahead of time: ${all - left} of ${all} done.` : `From ${all} fights that your officers ran ahead of time, with the rules of this fight.`}</p>`; },
    act(s, k, x, v) { if (k === 'spot') { s.id = x; s.way = ''; v.job = null; v.look(); v.kick(); } else if (k === 'way') s.way = s.way === x ? '' : x; } });
  let timer = 0, gone = false; v.look = () => { const i = foes.indexOf(v.S.id); v.ships.forEach((q, k) => { if (k) q.g.visible = k === i + 1 && v.S.id !== 'a1'; }); v.rocks.visible = i > 0; v.touch(); };
  // the work goes on beside the picture, also when all motion is off
  v.kick = () => { clearTimeout(timer); const g = work(v.S.id); let shown = 0; const go = () => { if (gone) return; const t0 = performance.now(); let fresh = false, q; do { q = g.next(); fresh ||= q.value; } while (!q.done && performance.now() - t0 < WAIT); if (q.done || (fresh && performance.now() - shown > 180)) { shown = performance.now(); v.paint(); } if (!q.done) timer = setTimeout(go, 16); }; go(); };
  const end = v.dispose; v.dispose = () => { gone = true; clearTimeout(timer); end(); }; v.restart = () => {}; v.look(); v.kick(); v.step(0, 0); return v;
};
export const choice = { id: 'choice', group: 'interface', name: 'Fight, auto or leave', brief: 'Two ships meet. Before the first shot you see what each way costs. The counts are real: the page runs up to 72 fights with the rules of the game while you read. Change the meeting at the top right.', versions: { l1: ['Before the first shot', 'Three ways side by side: fight by hand, let the crew fight, or leave. Each one shows how often it works and what you lose.', screen] } };
