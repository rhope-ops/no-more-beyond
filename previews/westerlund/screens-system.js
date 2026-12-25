// Screen 5, one star system: orbits, the reach of one Folder hop, and the way to the place that the player chose, by the real rules (game-map.js). Go: the ship flies there, until it arrives or its sensors show something
import { Kit, bar, esc, num, many, pc } from './screens-kit.js';
import { game } from './screens-world.js';
import { range } from './game-map.js';
import { WHO } from './game-panels.js';
const U = 1e10, ASTRO = 1.496e11, at = (p) => [p[0] / U, 0, p[2] / U], KIND = { capital: 'Capital', station: 'Station', port: 'Port', gate: 'Star gate', field: 'Field' };
export default function (el) {
  let g = game(), v = g.view(), body = 'y1.b4', to = 'p7', note = null; const ways = new Map(), way = (id) => { if (!ways.has(id)) ways.set(id, g.ask('map', 'way', { ship: v.me.ship.id, to: id })); return ways.get(id); }, M = () => v.map;
  const foe = (p) => p?.own && v.me.standing[p.own]?.rel === 'war', of = (id) => Object.entries(M().places).filter(([, p]) => p.field === id), first = (id) => (of(id).filter(([k]) => way(k)?.days).sort((a, b) => foe(a[1]) - foe(b[1]) || (b[1].kind === 'capital') - (a[1].kind === 'capital') || way(a[0]).days - way(b[0]).days)[0] || [null])[0];
  const act = (n, id) => { if (n === 'body') { body = id; to = first(id); note = null; } else if (n === 'place') { to = id; note = null; } else if (n === 'go') { const r = g.act('me', 'go', { to, toll: true }); v = g.view(); ways.clear(); note = r.why === 'arrive' ? `You are at ${M().places[to].name}.` : r.ok ? `Your sensors show a ship. ${many(r.ran, 'day')} on the way.` : r.why; } else if (n === 'home') { g = game(); v = g.view(); ways.clear(); note = null; } k.draw(); };
  const home = () => { const m = M(), h = v.me.at && m.places[v.me.at]; if (h) return at(h.pos); const t = v.me.trip, s = t?.stops.find((q) => q.hex === v.me.hex) || t?.stops[0]; return s ? at(s.pos) : [0, 0, 0]; };
  function draw(k) {
    const m = M(), b = m.bodies[body], here = v.me.at && m.places[v.me.at], me = home(), over = k.over && m.bodies[k.over] ? k.over : null, free = !v.me.trip, W = to && free ? way(to) : null, P = to && m.places[to], bad = foe(P), risk = (x) => (x >= .3 ? 'foe' : ''), lode = (n, x) => `<span class="grey">${n}</span><i><u style="width:${Math.min(100, x / 6 * 100)}%"></u></i><b>${x.toFixed(1)}×</b>`;
    const lbs = Object.entries(m.bodies).map(([id, q]) => { const l = of(id), hot = l.some(([, p]) => foe(p)), n = l.filter(([, p]) => p.kind !== 'field' && p.kind !== 'gate').length; return `<button class="lb" data-pin="${id}" data-must data-do="body|${id}" data-over="${id}" aria-pressed="${id === body}" data-tie="${id === body ? 'on' : ''}"><b>${esc(q.name)}</b><small${hot ? ' class="foe"' : ''}>${[many(n, 'port'), l.some(([, p]) => p.kind === 'gate') && 'gate', here?.field === id && 'your ship'].filter(Boolean).join(', ')}</small></button>`; }).join('');
    k.html(`<div class="sys">${bar(v, here ? here.name : `${m.system}, open space`, [['Map', 1], ['Ship'], ['Factions'], ['News']])}${lbs}
      <aside class="leaf"><h1>${esc(b.name)}</h1><p class="grey">${esc(b.word[0].toUpperCase() + b.word.slice(1))}, ${many(b.moons, 'moon')}, ${num(b.hexes)} hexes</p>
      <div class="lode">${lode('Metal', b.metal)}${lode('Ice', b.ice)}${lode('Nevenite', b.nev)}</div>
      <div class="rows">${of(body).map(([id, p]) => { const w = way(id); return `<button data-do="place|${id}" aria-pressed="${id === to}"${id === v.me.at ? ' disabled' : ''}><span><b${foe(p) ? ' class="foe"' : ''}>${esc(p.name)}</b><br><span class="s grey">${KIND[p.kind] || p.kind}${p.own ? `, ${esc(WHO[p.own])}` : ''}</span></span><span class="r">${id === v.me.at ? 'You' : w?.days ? many(w.days, 'day') : 'No way'}</span></button>`; }).join('')}</div>
      ${note ? `<p class="cost">${esc(note)}</p><button class="act" data-do="home">Back to South Shoal</button>` : W?.days ? `<p class="cost"><b>${W.kg ? `${W.kg.toFixed(0)} kg` : 'No'}</b> nevenite, <b class="${risk(W.danger)}">${pc(W.danger)}</b> risk</p><button class="act" data-do="go">Go to ${esc(P.name)}</button>${bad ? '<p class="s foe" style="margin-top:8px">At war with you.</p>' : ''}` : ''}</aside></div>`);
    k.wall('.leaf'); k.pins = {}; k.crosses(100, 9, 0, [0, 0], 3.5);
    // orbits, with their distance from the star
    for (const [id, q] of Object.entries(m.bodies)) { const c = at(q.pos), r = Math.hypot(c[0], c[2]), on = id === body || id === over; k.ring([0, 0, 0], r, { cls: on ? 'hair hi' : 'hair' }); const a = Math.atan2(c[2], c[0]) + .34, [x, y, ok] = k.p([Math.cos(a) * r, 0, Math.sin(a) * r]); if (ok) k.no(x, y, `${(r * U / ASTRO).toFixed(1)} AU`, true); }
    // one hop of the Folder engine, round the ship
    const R = range(g.w.ships[v.me.ship.id]) / U; k.ring(me, R, { cls: 'hair hi', ticks: 5, long: 6, nums: 30, len: .05 }); { const [x, y] = k.p([me[0] + R * .72, 0, me[2] + R * .72]); k.no(x + 12, y + 8, `One hop, ${(R * U / ASTRO).toFixed(1)} AU`, false, 'own'); }
    if (free) for (const l of Object.keys(m.bodies)) { const c = at(m.bodies[l].pos); if (l === over && l !== body) k.path([me, c], { cls: 'dash', soft: false }); }
    const trail = (list, cls) => { let a = me, day = 0; for (const s of list) { const c = at(s.pos), far = Math.hypot(c[0] - a[0], c[2] - a[2]); day = s.day; if (far < 3) continue; const l = k.arc(a, c, .10, 24); k.path(l, { cls }); const [x, y] = k.p(c); k.dot(x, y, 2.6, bad ? 'foe' : ''); if (s !== list.at(-1)) k.no(x, y + 15 * k.u, `Day ${v.day % 365 + 1 + day - v.day}`, true); a = c; } return a; };
    if (W?.stops) trail(W.stops, `way run${bad ? ' foe' : ''}`); else if (v.me.trip) { const i = v.me.trip.stops.findIndex((q) => q.hex === v.me.hex); trail(v.me.trip.stops.slice(i + 1), 'way dim'); }
    for (const [id, q] of Object.entries(m.bodies)) { const c = at(q.pos), [x, y] = k.p(c), r = Math.max(7, k.px(c) * (k.at(id)[3] || 8)); k.pins[id] = [x, y, r + 5]; k.ball(x, y, r); k.svg(`<circle class="hit" data-do="body|${id}" data-over="${id}" cx="${x}" cy="${y}" r="${Math.max(20, r + 8)}"/>`); if (id === body) k.eye(x, y, r + 10 * k.u, foe(P) ? 'foe' : ''); else if (id === over) k.eye(x, y, r + 10 * k.u, 'dim'); }
    { const [x, y] = k.p([0, 0, 0]); k.ball(x, y, 40 * k.u); }
    if (!here) { const [x, y] = k.p(me); k.eye(x, y, 9 * k.u); k.dot(x, y, 3); }
  }
  const k = new Kit(el, 'system', draw, act); return () => k.close();
}
