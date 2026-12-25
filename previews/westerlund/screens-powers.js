// Screen 18, factions and leaders: a ship for each faction, and the lines between them. A red cross is a war; a line of the player's colour is a friend. Choose one: what they allow you, who leads, whom you can call. Rules: act('leaders', 'call', 'ask', 'gift')
import { Kit, bar, foot, esc, num, many, who, war, clip } from './screens-kit.js';
import { game } from './screens-world.js';
import { NAMES } from './intel-data.js';
import { ASKS, GIFT } from './leaders-data.js';
import { feeling } from './radar-powers.js';
const up = (t) => t[0].toUpperCase() + t.slice(1), DOORS = { dock: 'Dock', trade: 'Trade', missions: 'Work', crew: 'Hire people', modules: 'Buy parts', frames: 'Buy ships' }, FS = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic', 'cng', 'asi', 'mma'], WHAT = ['mission', 'passage', 'licence', 'protection', 'loan'];
export default function (el) {
  const g = game(); let v = g.view(), f = 'nmb', man = null, open = null, said = '';
  const act = (n, a) => { if (n === 'f') { f = a; man = open = null; said = ''; } else if (n === 'man') { man = man === a ? null : a; open = null; said = ''; } else if (n === 'call') { const r = g.act('leaders', 'call', { id: man }); open = r.ok ? man : null; said = r.ok ? '' : r.why; v = g.view(); } else if (n === 'ask') { const r = g.act('leaders', 'ask', { id: man, what: a, ...(a === 'licence' ? { gate: 'frames' } : {}), offer: { money: 0 } }); said = r.why || (r.yes ? 'Yes.' : 'No.'); v = g.view(); } else if (n === 'gift') { const r = g.act('leaders', 'gift', { f, money: GIFT.least }); said = r.ok ? 'They have your present.' : r.why; v = g.view(); } k.draw(); };
  const seat = (l) => l.reduce((o, q) => { (o[q.seat] ||= []).push(q); return o; }, {});
  function draw(k) {
    const F = v.leaders.factions[f], cap = v.map.places[F.capital], foes = v.war.wars.filter((w) => w.includes(f)).map((w) => w.find((x) => x !== f)), at = (x) => v.war.wars.some((w) => w.includes('nmb') && w.includes(x)), M = F.leaders.find((q) => q.id === man), to = v.moods.seen[f]?.to;
    k.html(`<div class="port powers">${bar(k, v, 'Factions', 'powers')}
      <aside class="leaf"><h1>${esc(NAMES[f])}</h1><p class="lead">${f === 'nmb' ? 'Your own company. ' : ''}They see you as <b class="${F.value < -10 ? 'foe' : F.value > 10 ? 'own' : ''}">${esc(F.word === 'shun' ? 'an outcast' : F.word === 'warm' ? 'a friend' : F.word)}</b> (${F.value > 0 ? '+' : ''}${Math.round(F.value)}).</p>
      <p>Capital: ${esc(cap?.name || '')}, ${v.me.at === F.capital ? 'here' : `${many(v.me.ways[F.capital]?.days || 0, 'day')} away`}. ${many(v.war.power[f] || 0, 'place')}.</p>
      <div class="doors">${Object.entries(DOORS).map(([d, n]) => `<span class="${F.doors[d] ? 'yes' : 'not'}">${n}</span>`).join('')}</div>
      <h2>Who leads</h2><div class="rows heads">${Object.entries(seat(F.leaders)).flatMap(([s, l]) => l.map((q) => `<button data-do="man|${q.id}" aria-pressed="${q.id === man}"><span><b>${esc(q.name)}</b> <span class="s grey">${up(s)}</span></span><span class="r s">${q.call ? (q.cost ? `${num(q.cost)} credits` : 'Call') : ''}</span></button>`)).join('')}</div>
      ${M ? (open === man ? `<h2>What do you ask ${esc(M.name)}?</h2><div class="chips">${WHAT.map((w) => `<button data-do="ask|${w}">${esc(ASKS[w].text.replace(/\.$/, ''))}</button>`).join('')}</div>` : M.call ? `<p class="cost"><button class="act" data-do="call"${M.cost > v.me.credits ? ' disabled' : ''}>Call ${esc(M.name)}${M.cost ? `, ${num(M.cost)} credits` : ''}</button></p>` : `<p class="foe">${esc(M.why || 'You cannot call now.')}</p>`) : f === 'mma' ? '' : `<p class="cost"><button class="link" data-do="gift"${v.me.credits < GIFT.least ? ' disabled' : ''}>Give them a present, ${num(GIFT.least)} credits</button></p>`}
      ${said ? `<p class="lead">${esc(said)}</p>` : ''}</aside>${foot('powers')}
      ${FS.map((x) => { const n = v.me.standing[x].n, on = x === f, w = foes.includes(x); return `<button class="lb" data-pin="${x}" data-must data-do="f|${x}" data-over="${x}" aria-pressed="${on}"><b>${who(x)}</b><small>${x === 'nmb' && f !== 'nmb' ? 'Your company' : `You: ${feeling(clip(Math.round(n / 25), -4, 4))}`}</small>${on ? '' : `${w ? '<small><span class="war foe">at war</span></small>' : ''}`}</button>`; }).join('')}</div>`);
    k.wall('.leaf'); k.wall('.foot'); k.pins = {}; void at; void war; const c = k.at('nmb'), A = k.at(f);
    k.ring([0, 0, 20], 300, { cls: 'hair' }); k.ring([0, 0, 20], 605, { cls: 'hair', ticks: 5, long: 6 });
    for (const x of FS) { const q = k.at(x), [X, Y] = k.p(q), r = k.px(q) * q[3], on = x === f; for (const i of [-.7, 0, .7]) k.ball(X + i * r, Y + i * r * .25, r * .34); const e = [q[0], -34, q[2]], [ex, ey] = k.p(e); k.pins[x] = [ex, ey, 3]; k.path(k.round(e, q[3] * 1.12), { cls: on ? 'way' : 'hair hi', soft: false }); k.svg(`<ellipse class="hit" data-do="f|${x}" data-over="${x}" cx="${X}" cy="${Y}" rx="${r}" ry="${r * .5}"/>`); void ex; }
    // from the chosen faction to each other one
    for (const x of FS) { if (x === f) continue; const B = k.at(x), w = foes.includes(x), n = to?.[x] ?? null, l = k.arc([A[0], -34, A[2]], [B[0], -34, B[2]], .1, 40).slice(7, 34); if (!w && !(n > 0) && x !== 'nmb') { if (n != null) k.path(l, { cls: 'hair' }); continue; } if (w) { k.path(l, { cls: 'way foe thin' }); const [X, Y] = k.p(l[13]), s = 5 * k.u; k.svg(`<path class="way foe" d="M${X - s} ${Y - s}L${X + s} ${Y + s}M${X + s} ${Y - s}L${X - s} ${Y + s}"/>`); } else k.path(l, { cls: n > 0 ? 'way dim' : 'hair' }); } void c;
  }
  const k = new Kit(el, 'powers', draw, act); return () => k.close();
}
