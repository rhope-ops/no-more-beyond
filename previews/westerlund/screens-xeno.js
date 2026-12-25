// Screen 25, a Xenoform. It says nothing: you put things down on the way between your ship and it, and you see how near it comes. Rules: STILL in talk-data.js, through screens-talk-worker.js
import { Kit, bar, esc, clip } from './screens-kit.js';
import { talker } from './screens-talk.js';
const FIRST = [['begin', 'xft', 'still'], ['pick', 'nevenite', 1]];
export default async function (el) {
  const T = talker(); let q = await T.say(FIRST), wait = false;
  const send = async (does) => { if (wait) return; wait = true; const z = await T.say(does); wait = false; if (!k.on) return; q = z; k.draw(); };
  const act = (n, a) => { if (n === 'put') send([['put', a, q.give.find((r) => r.id === a).n ? 0 : 1]]); else if (n === 'pick') send([['pick', a, 1]]); else if (n === 'close') send([['close']]); else if (n === 'again') send(FIRST); };
  function draw(k) {
    const h = q.hear, v = q.view, done = q.state !== 'talk', down = q.give.filter((r) => r.n), near = clip(h.near), want = q.want.find((r) => r.n), low = (t) => t[0].toLowerCase() + t.slice(1);
    k.html(`<div class="form"><div class="veil"></div>${bar(k, v, 'Near Vane', 'xeno')}
      <aside class="leaf"><h1>A Xenoform</h1><p class="lead">${esc(h.line)}</p>
      <h2>What you put down</h2><div class="rows puts">${q.give.map((r) => `<button data-do="put|${r.id}" data-over="g-${r.id}" aria-pressed="${!!r.n}"${done ? ' disabled' : ''}><i class="tick"></i><span>${esc(r.name)}</span></button>`).join('')}</div>
      <h2>What you want from it</h2><div class="rows puts">${q.want.map((r) => `<button data-do="pick|${r.id}" aria-pressed="${!!r.n}"${done ? ' disabled' : ''}><i class="tick"></i><span>${esc(r.name)}</span></button>`).join('')}</div>
      <p class="cost">${done ? '<button class="act" data-do="again">Meet it again</button>' : `<button class="act" data-do="close"${h.can ? '' : ' disabled'}>${h.can ? 'Leave these things here' : down.length ? 'It is not enough' : 'Nothing lies there'}</button>`}</p>${h.can && !done ? `<p>You lose ${esc(down.map((r) => low(r.name)).join(', '))}. You get ${esc(low(want?.name || ''))}.</p>` : ''}</aside>
      <span class="lb own" data-pin="ship" data-must data-tie="on"><b>${esc(v.me.ship.name)}</b></span>
      ${down.map((r) => `<button class="lb" data-pin="g-${r.id}" data-must data-do="put|${r.id}" data-over="g-${r.id}">${esc(r.name)}</button>`).join('')}</div>`);
    k.wall('.leaf'); k.pins = {}; const X = k.at('xeno'), [x, y] = k.p(X), r = k.px(X) * X[3], n = k.at('nose'), a = k.p(n), b = k.p(k.at('tail')); for (let i = 0; i <= 6; i++) k.ball(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6, 34 * k.u); k.pins.ship = [(a[0] + b[0]) / 2 + 20 * k.u, (a[1] + b[1]) / 2 + 16 * k.u, 5]; for (const j of [-.55, 0, .55]) k.ball(x, y + j * r, r * .72);
    // how near it is: a band round it that closes. The things lie on the way between the two
    const c = [X[0], X[1] - X[3], X[2]]; k.ring(c, X[3] * 1.15, { cls: 'hair', ticks: 6, long: 5, len: .04 }); k.gauge(c, X[3] * 1.15, 0, near, 5, h.can ? 'band' : 'band cold'); k.ring(c, X[3] * 2, { cls: 'hair' });
    const to = [c[0], c[1] + 6, c[2] + X[3] * 1.15], l = k.arc([n[0], n[1], n[2]], to, .05, 40); k.path(l, { cls: 'dash hi' }); if (near > .01) k.path([...l].reverse().slice(0, 2 + Math.round(38 * near)), { cls: `way${h.can ? '' : ' cold'}`, soft: false });
    q.give.forEach((g, i) => { const [p, o] = k.p(l[4 + i * 4]); if (!g.n) { k.dot(p, o, 2, 'grey'); return; } k.svg(`<circle class="halo" cx="${p}" cy="${o}" r="${11 * k.u}"/>`); k.dot(p, o, 4.5); k.pins[`g-${g.id}`] = [p, o, 12 * k.u]; });
  }
  const k = new Kit(el, 'xeno', draw, act); return () => { T.end(); k.close(); };
}
