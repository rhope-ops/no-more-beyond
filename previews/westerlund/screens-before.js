// Screen 28, before a fight: the other ship, what both ships carry, and three ways: fight, let the crew fight, or jump away. When the player gives no orders, one more such fight is fought in play-worker.js with new dice, and the screen says how it ended. A jump takes its nevenite from the full vault of this ship. The chances come from 24 small fights each with the real rules (screens-odds.js)
import { Kit, esc, num, many, pc, who } from './screens-kit.js';
import { duel, OWN } from './one-fight.js';
import { range } from './play-choice.js';
import { ODDS } from './screens-odds.js';
import { helper } from './screens-world.js';
import { TANK } from './game-me.js';
import { HULLS } from './intel-data.js';
export default function (el) {
  const F = duel({ seed: 11, first: false }), v = F.view(), B = F.brief(), table = ODDS; let pick = 'fight', end = null, crew = null; const nev = TANK[HULLS[OWN].cls];
  const run = () => { if (crew) return; const how = pick; crew = helper(new URL('./play-worker.js', import.meta.url), (q) => { if (q.how !== how) return; stop(); end = { ...q.row, how }; k.draw(); }); const { id, ships, at } = B.ask; crew.postMessage({ id, ships, at, n: 1, seed: 1 + Math.floor(Math.random() * 1e6) }); k.draw(); }, stop = () => { crew?.terminate(); crew = null; };
  const act = (n, a) => { if (n === 'pick') { if (!crew) pick = a; } else if (n === 'run') { run(); return; } else if (n === 'again') end = null; k.draw(); };
  // how it ended. An escape that failed goes on as a fight, and somebody wins it or nobody
  const told = () => { const e = end, got = e.how === 'flee' && e.good, h = got ? 'You got away' : e.won === 0 ? 'Your crew wins' : e.won === 1 ? 'Your ship is lost' : 'Nobody wins', used = Math.min(e.kg, nev); return `<h2 class="${got || e.won === 0 ? 'own' : 'bad'}">${h}</h2><p>${got ? '' : e.how === 'flee' ? 'You did not get away. ' : ''}${esc(v.foe.name)} ${got ? 'is behind you' : e.won === 0 ? 'gives up' : e.won === 1 ? 'wins the fight' : 'is still there, and both ships are silent'}.</p><p>You lost <b>${e.lost ? many(e.lost, 'part') : 'no part'}</b> of ${v.me.of}.</p>${got ? `<p>The jump took <b>${num(used)} kg</b> of nevenite. You have <b>${num(nev - used)} kg</b> of ${num(nev)}.</p>` : e.how === 'flee' ? `<p>The ship did not jump. You still have all <b>${num(nev)} kg</b> of nevenite.</p>` : ''}<button class="act" data-do="again">Choose again</button>`; };
  const chance = (t) => (t.n < 4 ? null : range(t.good, t.n).map((x) => Math.round(x * 20) / 20)), few = (x) => (x < .5 ? 'no part' : Math.round(x) === 1 ? 'one part' : `${Math.round(x)} parts`);
  const span = (c) => `${Math.round(c[0] * 100)} to ${pc(c[1])}`;
  const band = (c) => `<i class="chance">${c ? `<u style="left:${c[0] * 100}%;width:${Math.max(1.5, (c[1] - c[0]) * 100)}%"></u>` : ''}</i>`;
  function draw(k) {
    const a = chance(table.auto), f = chance(table.flee), n = (t, x) => table[t][x] / Math.max(1, table[t].n), rows = B.mine.map(([id, name, c]) => [id, name, c, v.parts.find((p) => p.id === id)?.of ?? null]), top = Math.max(...rows.flatMap((r) => [r[2], r[3] || 0]));
    const more = rows.filter((r) => r[3] != null).map(([, name, m, t]) => [name.toLowerCase(), m, t, (m - t) / Math.max(m, t)]).sort((x, y) => x[3] - y[3]), bad = more[0], good = more.at(-1), same = more.filter((q) => !q[3]).map((q) => q[0]), kg = Math.round(table.flee.kg / 10) * 10;
    const why = [bad[3] < 0 ? `It has ${bad[2]} ${bad[0]} and you have ${bad[1]}.` : '', good[3] > 0 ? `You have ${good[1]} ${good[0]} and it has ${good[2]}.` : '', same.includes('guns') ? 'You have the same number of guns.' : ''].filter(Boolean).join(' ');
    const ways = [['fight', 'Fight', `<b class="own">You give the orders</b>`, `You start at ${v.km.toFixed(0)} km with full shields.`], ['auto', 'Let the crew fight', `Wins <b>${span(a)}</b>`, `You lose about ${few(n('auto', 'lost'))} of ${v.me.of}. You give no orders.`], ['flee', 'Jump away', `Escapes <b class="${f[1] < .3 ? 'foe' : ''}">${span(f)}</b>`, `It takes ${B.leave} s and ${B.kg} kg of nevenite (you have ${num(nev)} kg), up to ${kg} kg when the fight goes on. The last ${B.bare} s are without a shield. You lose about ${few(n('flee', 'lost'))} of ${v.me.of}.`]];
    k.html(`<div class="before"><div class="veil"></div><header class="top"><b>${esc(v.foe.name)} stops you</b><span><b>${v.km.toFixed(1)} km</b></span><span class="grey">Time stands still.</span></header>
      <section class="leaf"><p class="lead">The crew alone wins <b>${span(a)}</b> of such fights.</p><p class="s">${why} Its bridge, reactor and crew are not seen, so this is not sure.</p><div class="pair head"><b class="own">${esc(v.me.name)}</b><span></span><b>${esc(v.foe.name)}</b></div>
      ${rows.map(([, name, m, t]) => `<div class="pair"><i class="mine"><u style="width:${m / top * 100}%"></u></i><b class="r own">${m}</b><span>${name}</span><b>${t ?? ''}</b>${t == null ? '<span class="grey s">not seen</span>' : `<i><u style="width:${t / top * 100}%"></u></i>`}</div>`).join('')}
      <div class="pair"><i class="mine"></i><b class="r own">${v.me.people}</b><span>People</span><b></b><span class="grey s">not known</span></div></section>
      ${end ? `<section class="ways ended" role="status">${told()}</section>` : `<section class="ways"><div role="radiogroup" aria-label="What you do">${ways.map(([id, name, c, t]) => `<button class="pickway" role="radio" aria-checked="${pick === id}" data-do="pick|${id}" data-over="${id}"><b>${name}</b><span class="s">${id === 'fight' ? c : `${band(id === 'auto' ? a : f)}${c}`}</span><span class="s">${t}</span></button>`).join('')}</div><button class="act" data-do="${pick === 'fight' ? 'to|plan' : 'run'}"${crew ? ' disabled' : ''}>${crew ? 'They fight' : { fight: 'Plan the fight', auto: 'Let them fight', flee: `Jump, ${B.kg} kg or more` }[pick]}</button></section>`}
      <span class="lb" data-pin="foe" data-must><b>${esc(v.foe.name)}</b><small>${who('gfd')}</small><small>Shield ${pc(v.foe.shield)}</small></span>
      ${v.parts.map((p) => `<span class="lb" data-pin="foe-${p.id}" data-rank="${p.n}">${esc(p.name)}${p.of > 1 ? ` <b>${p.of}</b>` : ''}</span>`).join('')}</div>`);
    k.wall('.leaf'); k.wall('.ways'); k.pins = {}; const nose = k.at('foe-nose'), mid = k.at('foe'), me = [-150, -330, 640], out = [-640, 330, -700];
    k.ring([mid[0], mid[1] - 90, mid[2]], 420, { cls: 'hair', ticks: 5, long: 6, nums: 30, len: .03 });
    for (const p of v.parts) { const [x, y] = k.p(k.at(`foe-${p.id}`)); k.pins[`foe-${p.id}`] = [x, y, 5]; k.dot(x, y, 2.6, 'grey'); } { const a = k.p(nose), b = k.p(k.at('foe-tail')); k.pins.foe = [a[0], a[1], 4]; for (let i = 0; i <= 6; i++) k.ball(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6, 40 * k.u); }
    // the ways themselves: to the ship, straight at it, or out
    const on = !end && ['fight', 'auto', 'flee'].includes(k.over) ? k.over : pick, W = { fight: k.arc(me, k.at('foe-guns'), .22, 40, [-1, .1, 0]), auto: [me, k.at('foe-guns')], flee: k.arc(me, out, .16, 40, [.75, -.1, 0]) };
    for (const id in W) k.path(W[id], { cls: id === on ? 'way run' : 'dash' }); if (on !== 'flee') { const [x, y] = k.p(k.at('foe-guns')); k.eye(x, y, 13 * k.u); } else { const l = W.flee, s = Math.round(40 * (1 - B.bare / B.leave)); k.path(l.slice(s), { cls: 'way foe', soft: false }); const [x, y] = k.p(l[s]); k.dot(x, y, 3, 'foe'); k.no(x + 12, y, `shield off, ${B.leave - B.bare} s`, false, 'foe'); const [p, q] = k.p(l[40]); k.dot(p, q, 3.5); k.no(p + 12, q, `out after ${B.leave} s`, false, 'own'); }
  }
  const k = new Kit(el, 'before', draw, act); k.draw();
  return () => { stop(); k.close(); };
}
