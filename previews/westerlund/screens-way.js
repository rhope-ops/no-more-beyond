// Screens 9 and 10, a trip. 9: what the ship meets while it flies. 10: a ship that is no friend stands on the way, and three ways lead past it. The world runs in the worker: each step plays the trip again from its first day with one act more. Rules: game-life.js, act('life', 'choose'), act('me', 'on')
import { Kit, bar, esc, num, many, date, pc, clip, tons } from './screens-kit.js';
import { far, trip } from './screens-world.js';
import { flat } from './game-hex.js';
const up = (t) => t[0].toUpperCase() + t.slice(1), GO = (to) => ['me', 'go', { to, toll: true }], FIRST = { way: [GO('p6')], stop: [GO('p6'), ['life', 'choose', { do: 'on' }], GO('p11')] }, NAME = { call: 'Call them', on: 'Fly on', hide: 'Hide', round: 'Fly round them', wait: 'Wait', aside: 'Fly there' };
export default (el) => travel(el, 'way');
export async function travel(el, id) {
  let acts = trip.take() || FIRST[id], q = await far(acts, []), pick = q.v.life.ask?.foe ? 'round' : 'on', said = '', busy = false;
  const step = async (a) => { if (busy) return; busy = true; k.draw(); const next = [...acts, a], z = await far(next, []); busy = false; if (!k.on) return; if (!z.r.ok) { said = z.r.why; k.draw(); return; } acts = next; q = z; said = z.r.said || ''; const ask = q.v.me.trip && q.v.life.ask; if (ask && !!ask.foe !== (id === 'stop') || !q.v.me.trip && id === 'stop') { trip.acts = acts; location.hash = id === 'stop' ? '#9/ff' : '#10/ff'; return; } pick = ask?.foe ? 'round' : 'on'; k.draw(); };
  const act = (n, a) => { if (n === 'pick') { pick = a; k.draw(); } else if (n === 'choose') step(['life', 'choose', { do: pick }]); else if (n === 'on') step(['me', 'on', {}]); else if (n === 'again') { acts = FIRST[id]; said = ''; far(acts, []).then((z) => { q = z; pick = 'on'; if (k.on) k.draw(); }); } };
  const price = (c) => [c.days ? many(c.days, 'day') : '', c.kg ? `${tons(c.kg)} t of stores` : ''].filter(Boolean).join(', ') || '';
  function draw(k) {
    const v = q.v, T = v.me.trip, s = v.me.ship, ask = T ? v.life.ask : null, C = ask?.choices.find((c) => c.do === pick) || ask?.choices[0], goal = v.map.places[T?.to || v.me.at], foe = id === 'stop' && ask, call = v.pirates?.talk;
    k.html(`<div class="wayp"><div class="veil2"></div><div class="veil"></div>${bar(k, v, v.life.region?.name || goal?.name || '', id)}
      <aside class="leaf"><h1>${foe ? up(ask.looks) : T ? `${many(T.due - v.day, 'day')} to ${esc(goal.name)}` : esc(goal?.name || '')}</h1>
      ${foe ? `<p class="lead foe">${ask.hunts ? 'It looks for you.' : 'It is no friend.'}</p><p>If it gets you, you lose about <b>${num(C.loss || 0)} credits</b>.</p>` : `<p class="lead">${T ? ask ? up(ask.looks) + '.' : esc(said || 'Nothing is near.') : 'You are there.'}</p>`}
      ${ask ? `<div class="rows picks" role="radiogroup" aria-label="What do you do?">${ask.choices.map((c) => `<button class="pickway" role="radio" data-do="pick|${c.do}" data-over="${c.do}" aria-checked="${c.do === pick}"${c.ok ? '' : ' disabled'}><b>${NAME[c.do] || up(c.do)}</b><span>${c.chance != null ? `<span class="chance"><u style="left:0;width:${c.chance * 100}%"></u></span>${pc(c.chance)} safe` : price(c)}</span><span class="s">${c.chance != null && price(c) ? `${price(c)}. ` : ''}${c.chance != null ? (c.waits ? 'It stays on your way.' : '') : esc(c.say)}</span></button>`).join('')}</div><p class="cost"><button class="act" data-do="choose"${busy ? ' disabled' : ''}>${NAME[C.do] || up(C.do)}${C.days ? `, ${many(C.days, 'day')}` : ''}</button></p>` : T ? `<p class="cost"><button class="act" data-do="on"${busy ? ' disabled' : ''}>Fly on</button></p>` : `<p class="cost">${call ? '<button class="act" data-do="to|talk">Talk</button>' : '<button class="act" data-do="again">Fly this trip again</button>'}</p>`}
      ${ask && said ? `<p>${esc(said)}</p>` : ''}</aside>
      <span class="lb own" data-pin="ship" data-must data-tie="on"><b>${esc(s.name)}</b><small>${many(s.crew, 'person', 'people')}, ${s.wear ? `${pc(s.wear)} worn` : 'whole'}</small></span>
      ${ask ? `<span class="lb${ask.foe ? ' foe' : ''}" data-pin="them" data-must data-tie="${ask.foe ? 'foe' : ''}"><b>${foe ? 'No flag' : 'Another ship'}</b><small>${ask.d != null ? `${many(ask.d, 'hex', 'hexes')} away` : `Somewhere in ${ask.area?.r > 1 ? `${ask.area.r} hexes` : 'one hex'}`}</small></span>` : ''}
      ${foe ? ask.choices.map((c) => `<button class="lb" data-pin="w-${c.do}" data-must data-do="pick|${c.do}" data-over="${c.do}" aria-pressed="${c.do === pick}" data-tie="${c.do === pick ? 'on' : ''}"><b>${NAME[c.do]}</b><small>${pc(c.chance)} safe</small></button>`).join('') + '<span class="lb" data-pin="goal" data-rank="1">' + esc(goal.name) + '</span>' : ''}
      ${T ? `<section class="days"><svg aria-label="The trip, day by day"></svg></section>` : ''}</div>`);
    k.wall('.leaf'); k.wall('.days'); k.pins = {}; const S = k.at('ship'), a = k.p(k.at('nose')), b = k.p(k.at('tail')); for (let i = 0; i <= 8; i++) k.ball(a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8, 40 * k.u); k.pins.ship = id === 'stop' ? [(a[0] + b[0]) / 2 + 30 * k.u, (a[1] + b[1]) / 2 + 12 * k.u, 6] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 48 * k.u, 6];
    if (id === 'stop') paths(k, ask, S); else near(k, ask, v, S); if (T) line(k, v, T);
  }
  // 9: the hexes round the ship on its own plane, and where the other one can be
  function near(k, ask, v, S) {
    const c = [S[0], S[1] - 58, S[2]], U = 78; k.ring(c, U, { cls: 'hair' }); k.ring(c, U * 2, { cls: 'hair', ticks: 10, long: 3, nums: 30, len: .03 }); if (!ask?.area || !v.me.hex) return; const h = flat(v.me.hex), A = flat(ask.area.hex), dx = A[0] - h[0], dz = A[1] - h[1], n = Math.hypot(dx, dz) || 1, q = [c[0] + dx * U, c[1], c[2] + dz * U], [x, y] = k.p(q);
    k.path(k.round(q, ask.area.r * U * .5), { cls: ask.foe ? 'way foe' : 'hair hi', soft: false }); k.path([[c[0] + dx / n * 20, c[1], c[2] + dz / n * 20], q], { cls: 'dash' }); k.dot(x, y, 3.4, ask.foe ? 'foe' : 'grey'); k.pins.them = [x, y, 7];
  }
  // 10: three ways past the other ship, drawn from the bow of the own ship
  function paths(k, ask, S) {
    if (!ask) return; const F = k.at('foe'), R = k.at('rock'), n = k.at('nose'), [fx, fy] = k.p(F), fr = k.px(F) * F[3], end = [40, 120, -2300], bez = (...p) => Array.from({ length: 41 }, (_, i) => { const t = i / 40, u = 1 - t; return [0, 1, 2].map((j) => u * u * u * p[0][j] + 3 * u * u * t * p[1][j] + 3 * u * t * t * p[2][j] + t * t * t * p[3][j]); });
    const L = { hide: bez(n, [40, -10, -260], [-120, 10, -560], [R[0] + 40, R[1] - 10, R[2] - 120]), round: bez(n, [110, -150, -420], [760, -330, -1300], end), on: bez(n, [40, 0, -400], [70, 70, -1200], end) }, over = k.over && L[k.over] ? k.over : null;
    for (const [w, l] of Object.entries(L)) { const c = ask.choices.find((z) => z.do === w); if (!c) continue; const on = w === pick; k.path(l, { cls: on ? 'way run' : w === over ? 'way dim' : 'dash hi' }); const m = l[w === 'hide' ? 26 : w === 'round' ? 20 : 17], [x, y] = k.p(m); k.pins[`w-${w}`] = [x, y, 5]; k.dot(x, y, on ? 4 : 2.8, on ? '' : 'grey'); k.svg(`<path class="hitl" data-do="pick|${w}" data-over="${w}" d="${k.line(l)}"/>`); }
    { const [x, y] = k.p(R), r = k.px(R) * R[3]; k.ball(x, y, r * .8); } { const [x, y] = k.p(end); k.pins.goal = [x, y, 5]; k.svg(`<circle class="gate" cx="${x}" cy="${y}" r="${5 * k.u}"/>`); }
    for (const i of [-.7, 0, .7]) k.ball(fx + i * fr, fy, 26 * k.u); k.eye(fx, fy, fr * 1.12, 'foe', 30 * k.u); k.pins.them = [fx - fr * .3, fy - 30 * k.u, 3]; void S;
  }
  // the whole trip on one line: what is flown, where the ship is, each jump
  function line(k, v, T) {
    const e = k.on.querySelector('.days svg'), W = e.clientWidth, H = e.clientHeight, y = H * .52, N = T.due - T.day0, x = (d) => 6 + (d - T.day0) / N * (W - 12), P = v.map.places; let d = '', was = T.day0;
    for (let i = 0; i <= N; i++) d += `<path class="hair hi" d="M${x(T.day0 + i)} ${y + 5}v${i % 5 ? 3 : 7}"/>`; for (const s of T.stops) { const done = s.day <= v.day, h = s.what === 'hop'; d += h ? `<path class="way${done ? '' : ' dim'} skip" d="M${x(was)} ${y}Q${(x(was) + x(s.day)) / 2} ${y - H * .6} ${x(s.day)} ${y}"/>` : `<path class="way${done ? '' : ' dim'}" d="M${x(was)} ${y}H${x(s.day)}"/>`; d += `<circle class="dot${done ? '' : ' grey'}" cx="${x(s.day)}" cy="${y}" r="${2.6 * k.u}"/>`; was = s.day; }
    const X = x(v.day), low = H - 3, day = (n) => `day ${date(n)}`; e.innerHTML = `${d}<path class="arrow" d="M${X - 8 * k.u} ${y - 7 * k.u}L${X + 9 * k.u} ${y}L${X - 8 * k.u} ${y + 7 * k.u}Z"/><text x="0" y="${low}">${esc(P[T.from]?.name || v.life.region?.name || '')}, ${day(T.day0)}</text><text x="${W}" y="${low}" text-anchor="end">${esc(P[T.to].name)}, ${day(T.due)}</text>${(v.day - T.day0) / N > .22 && (v.day - T.day0) / N < .78 ? `<text x="${X}" y="${low}" text-anchor="middle" style="fill:var(--own)">Now, ${day(v.day)}</text>` : ''}`;
  }
  const k = new Kit(el, id, draw, act); void clip; return () => k.close();
}
