// Screen 23, the pod: your ship is lost, and somebody hears your call. You go with them, wait for others, or switch the beacon off. Rules: act('rescue', ...), through the worker
import { Kit, bar, esc, num, many, who, FLAG } from './screens-kit.js';
import { past } from './screens-world.js';
import { SHOTS } from './screens-shots.js';
export default async function (el) {
  const P = await past([['me', 'go', { to: 'p6', toll: true, all: true }], ['rescue', 'abandon', {}]]); let pick = null;
  const act = (n, a) => { if (n === 'way') { pick = a; k.draw(); } else if (n === 'go') { pick = null; P.go(k, ['rescue', 'wait', a ? { way: a } : {}], (r) => r.said.split('. ').filter((t, i) => i !== 1).join('. ')); } else if (n === 'refuse') { pick = null; P.go(k, ['rescue', 'refuse', {}], (r) => r.said); } else if (n === 'silent') P.go(k, ['rescue', 'silent', {}], (r) => r.said); else if (n === 'again') { pick = null; P.back(k); } };
  const k = new Kit(el, 'rescue', draw, act); return () => k.close();
  function draw(k) {
    const v = P.q.v, c = v.rescue.call, off = P.busy ? ' disabled' : '', W = c?.ways.find((w) => w.id === pick) || c?.ways[0], to = c && v.map.places[c.to]?.name, price = (w) => [w.cr ? `${num(w.cr)} credits` : '', w.debt ? `Debt ${num(w.debt)} credits` : '', w.days ? many(w.days, 'day') : '', w.sure ? '' : 'It can fail'].filter(Boolean).join(', ') || 'Nothing now';
    const shot = c ? 'rescue' : 'stores'; if (k.now !== shot) { k.now = shot; k.shot = SHOTS[shot]; k.pic.src = `stills/screens/${shot}.jpg`; } // a small ship on loan has the hull of the first one
    k.html(`<div class="podp"><div class="veil${c ? ' half' : ''}"></div>${bar(k, v, c ? 'Open space' : v.map.places[v.me.at]?.name || '', 'rescue')}
      <aside class="leaf">${c ? `<h1>You are in a pod</h1><p class="lead">${FLAG[c.by] ? `${who(c.by)} heard your call.` : 'A ship comes to you.'}</p>${c.says ? `<p class="tale">“${esc(c.says)}.”</p>` : ''}
      <div class="rows ways2">${c.ways.map((w) => `<button data-do="way|${w.id}" aria-pressed="${w === W}"><b>${esc(w.says)}</b><span class="r">${price(w)}</span></button>`).join('')}</div>
      <p class="cost"><button class="act" data-do="go|${W?.id || ''}"${off}>Go with them to ${esc(to)}, ${many(c.days, 'day')}</button></p>
      <p>${c.asks ? `<button class="link" data-do="refuse"${off}>Say no, and wait for others</button>` : ''}</p><p>${c.silent ? '' : `<button class="link" data-do="silent"${off}>Switch the beacon off</button>`}</p>${P.said ? `<p class="said">${esc(P.said)}</p>` : ''}`
      : `<h1>You are safe</h1><p class="lead">${esc(P.said)}</p>${v.rescue.debt ? `<p>You owe <b>${num(v.rescue.debt)} credits</b> to the ${v.rescue.debts.map((d) => who(d.to)).join(', ')}.</p>` : ''}<p class="cost"><button class="act" data-do="again"${off}>Back to the pod</button></p>`}</aside>
      ${c ? `<span class="lb own" data-pin="pod" data-must data-tie="on"><b>You</b><small>${c.silent ? 'The beacon is off' : 'The beacon calls'}</small></span>${FLAG[c.by] ? `<span class="lb" data-pin="foe" data-must><b>${who(c.by)}</b><small>${many(c.days, 'day')} away</small></span>` : ''}` : ''}</div>`);
    k.wall('.leaf'); k.pins = {}; if (!c) return; const L = k.at('lamp'), [x, y] = k.p(L), F = k.at('foe'), [a, b] = k.p(F), r = k.px(F) * F[3], Q = k.at('pod'), [p, o] = k.p(Q), R = k.px(Q) * Q[3]; k.ball(p, o, R); k.ball(a, b, r * .6); k.pins.pod = [x, y, 9]; k.pins.foe = [a, b, r * .7];
    // the call: rings that go out from the lamp, while the beacon calls
    if (!c.silent) for (const [i, q] of [60, 130, 220, 340].entries()) k.svg(`<circle class="call" style="opacity:${.8 - i * .18}" cx="${x}" cy="${y}" r="${q * k.u}"/>`); k.eye(a, b, r * .72, '', r * .34);
    // their way to you, day by day
    const e = [x + 26 * k.u, y + 6 * k.u], n = c.days, at = (t) => { const m = [(a + e[0]) / 2, Math.min(b, e[1]) - 40 * k.u], u = 1 - t; return [u * u * a + 2 * u * t * m[0] + t * t * e[0], u * u * b + 2 * u * t * m[1] + t * t * e[1]]; }, t0 = r * .8 / Math.hypot(a - e[0], b - e[1]), l = Array.from({ length: 41 }, (_, i) => at(t0 + (1 - t0) * i / 40)); k.svg(`<path class="way run" pathLength="1" d="M${l.map((q) => q.map((z) => z.toFixed(1)).join(' ')).join('L')}"/>`); for (let i = 1; i < n; i++) { const [c1, d1] = at(t0 + (1 - t0) * i / n); k.dot(c1, d1, 3); k.no(c1, d1 + 15 * k.u, `Day ${(v.day + i) % 365 + 1}`, true); }
  }
}
