// Screen 28, before a fight: the other ship, what both ships carry, and three ways: fight, let the crew fight, or jump away. The chances come from 24 small fights each with the real rules, in a worker (play-worker.js)
import { Kit, esc, pc, who } from './screens-kit.js';
import { duel } from './one-fight.js';
import { add, empty, range } from './play-choice.js';
export default function (el) {
  const F = duel({ seed: 11, first: false }), v = F.view(), B = F.brief(), table = { auto: empty(), flee: empty() }; let pick = 'fight', timer = 0;
  const act = (n, a) => { if (n === 'pick') pick = a; k.draw(); }, go = { fight: 'plan', auto: 'after', flee: 'system' };
  const chance = (t) => (t.n < 4 ? null : range(t.good, t.n).map((x) => Math.round(x * 20) / 20)), few = (x) => (x < .5 ? 'no part' : Math.round(x) === 1 ? 'one part' : `${Math.round(x)} parts`);
  const band = (c) => `<i class="chance">${c ? `<u style="left:${c[0] * 100}%;width:${Math.max(1.5, (c[1] - c[0]) * 100)}%"></u>` : ''}</i>`;
  function draw(k) {
    const a = chance(table.auto), f = chance(table.flee), n = (t, x) => table[t][x] / Math.max(1, table[t].n), rows = B.mine.map(([id, name, c]) => [id, name, c, v.parts.find((p) => p.id === id)?.of ?? null]), top = Math.max(...rows.flatMap((r) => [r[2], r[3] || 0]));
    const ways = [['fight', 'Fight', '<span class="grey">You give the orders.</span>', `You start at ${v.km.toFixed(0)} km with full shields. You can still jump away later.`], ['auto', 'Let the crew fight', a ? `Wins ${pc(a[0])} to ${pc(a[1])}` : '<span class="grey">The crew works it out.</span>', a ? `You lose ${few(n('auto', 'lost'))} and give no orders.` : ''], ['flee', 'Jump away', f ? `Escapes ${pc(f[0])} to ${pc(f[1])}` : '<span class="grey">The crew works it out.</span>', `It takes ${B.leave} s and ${B.kg} kg of nevenite. The last ${B.bare} s are without a shield.${f ? ` You lose ${few(n('flee', 'lost'))}.` : ''}`]];
    k.html(`<div class="before"><div class="veil"></div><header class="top"><b>${esc(v.foe.name)} stops you</b><span><b>${v.km.toFixed(1)} km</b></span><span class="grey">Time stands still.</span></header>
      <section class="leaf"><div class="pair head"><b class="own">${esc(v.me.name)}</b><span></span><b>${esc(v.foe.name)}</b></div>
      ${rows.map(([, name, m, t]) => `<div class="pair"><i class="mine"><u style="width:${m / top * 100}%"></u></i><b class="r own">${m}</b><span>${name}</span><b>${t ?? ''}</b>${t == null ? '<span class="grey s">not seen</span>' : `<i><u style="width:${t / top * 100}%"></u></i>`}</div>`).join('')}
      <div class="pair"><i class="mine"></i><b class="r own">${v.me.people}</b><span>People</span><b></b><span class="grey s">not known</span></div></section>
      <section class="ways" role="radiogroup" aria-label="What you do">${ways.map(([id, name, c, t]) => `<button class="pickway" role="radio" aria-checked="${pick === id}" data-do="pick|${id}" data-over="${id}"><b>${name}</b><span class="s">${id === 'fight' ? c : `${band(id === 'auto' ? a : f)}${c}`}</span><span class="s">${t}</span></button>`).join('')}<button class="act" data-do="to|${go[pick]}">${{ fight: 'Plan the fight', auto: 'Let them fight', flee: `Jump, ${B.kg} kg` }[pick]}</button></section>
      <span class="lb" data-pin="foe" data-must><b>${esc(v.foe.name)}</b><small>${who('gfd')}</small><small>Shield ${pc(v.foe.shield)}</small></span>
      ${v.parts.map((p) => `<span class="lb" data-pin="foe-${p.id}" data-rank="${p.n}">${esc(p.name)}${p.of > 1 ? ` <b>${p.of}</b>` : ''}</span>`).join('')}</div>`);
    k.wall('.leaf'); k.wall('.ways'); k.pins = {}; const nose = k.at('foe-nose'), mid = k.at('foe'), me = [-150, -330, 640], out = [-640, 330, -700];
    k.ring([mid[0], mid[1] - 90, mid[2]], 420, { cls: 'hair', ticks: 5, long: 6, nums: 30, len: .03 });
    for (const p of v.parts) { const [x, y] = k.p(k.at(`foe-${p.id}`)); k.pins[`foe-${p.id}`] = [x, y, 5]; k.dot(x, y, 2.6, 'grey'); } { const a = k.p(nose), b = k.p(k.at('foe-tail')); k.pins.foe = [a[0], a[1], 4]; for (let i = 0; i <= 6; i++) k.ball(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6, 40 * k.u); }
    // the ways themselves: to the ship, straight at it, or out
    const on = k.over && go[k.over] ? k.over : pick, W = { fight: k.arc(me, k.at('foe-guns'), .22, 40, [-1, .1, 0]), auto: [me, k.at('foe-guns')], flee: k.arc(me, out, .16, 40, [.75, -.1, 0]) };
    for (const id in W) k.path(W[id], { cls: id === on ? 'way run' : 'dash' }); if (on !== 'flee') { const [x, y] = k.p(k.at('foe-guns')); k.eye(x, y, 13 * k.u); } else { const l = W.flee, s = Math.round(40 * (1 - B.bare / B.leave)); k.path(l.slice(s), { cls: 'way foe', soft: false }); const [x, y] = k.p(l[s]); k.dot(x, y, 3, 'foe'); k.no(x + 12, y, `shield off, ${B.leave - B.bare} s`, false, 'foe'); const [p, q] = k.p(l[40]); k.dot(p, q, 3.5); k.no(p + 12, q, `out after ${B.leave} s`, false, 'own'); }
  }
  const k = new Kit(el, 'before', draw, act); k.draw();
  // the crew works out both ways. One drawing for each half second at most
  const w = new Worker(new URL('./play-worker.js', import.meta.url), { type: 'module' }), late = () => { timer ||= setTimeout(() => { timer = 0; if (k.on) k.draw(); }, 400); }; w.onmessage = ({ data }) => { if (data.end) w.terminate(); else { add(table[data.how], data.row); late(); } }; w.postMessage(B.ask);
  k.el.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], l = ['fight', 'auto', 'flee']; if (!d || !e.target.closest('[role=radio]')) return; e.preventDefault(); pick = l[(l.indexOf(pick) + d + 3) % 3]; k.draw(); k.on.querySelector('[aria-checked=true]').focus(); });
  return () => { clearTimeout(timer); w.terminate(); k.close(); };
}
