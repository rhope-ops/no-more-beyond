// Screen 19, holdings: a rock of ore where the player can found a camp. What the ship has, what the camp needs, what it can become. Rules: hold-data.js, act('holdings', 'gather', 'look', 'found')
import { Kit, bar, esc, num, many, tons, clip } from './screens-kit.js';
import { far } from './screens-world.js';
import { KINDS, REFINE, FARM, DOCK, POST } from './hold-data.js';
import { NAMES as WORD } from './eco-data.js';
const PLACE = 'y1.b3:-15,1', GO = [['holdings', 'gather', { n: 4 }], ['me', 'go', { to: PLACE, toll: true, all: true }]], SAY = { camp: 'Beds and a store. All else is built on it.', mine: 'Digs the rock.', farm: `Grows ${num(FARM.food)} kg of food a day.`, refinery: `Works ${tons(REFINE.ore)} t of ore a day.`, dock: `Mends ${Math.round(DOCK.mend * 100)} % of a ship a day.`, post: `Hears ships ${POST.range} hexes away.` };
export default async function (el) {
  const { r: L, v } = await far([...GO, ['holdings', 'look', {}]]), tank = v.supply.stores.reduce((o, q) => ({ ...o, [q.id]: q.tank }), {}); let kind = 'camp', said = '', busy = false;
  const act = (n, a) => { if (n === 'kind') { kind = a; said = ''; } else if (n === 'found') { if (busy) return; busy = true; far([...GO, ['holdings', 'found', { name: 'First Post' }]]).then(({ r }) => { busy = false; said = r.ok ? 'The camp stands.' : r.why; if (k.on) k.draw(); }); return; } k.draw(); };
  function draw(k) {
    const s = v.me.ship, K = KINDS[kind], have = (g) => Math.max(0, (s.hold[g] || 0) - (tank[g] || 0)), need = Object.entries(K.need), miss = kind === 'camp' ? need.filter(([g, kg]) => have(g) < kg) : [], ok = kind === 'camp' && !miss.length && L.people >= K.least;
    k.html(`<div class="port posts"><div class="veil"></div>${bar(k, v, v.life.region?.name || 'Rocks', 'holdings')}
      <aside class="leaf"><h1>${kind === 'camp' ? 'Found a camp here' : `A ${K.name.toLowerCase()}`}</h1><p class="lead">${kind === 'camp' ? `<b>${num(L.ground.kg / 1000)} t of ${WORD[L.ground.rock].toLowerCase()}</b> in this rock. Nobody owns it.` : SAY[kind]}</p>
      <div class="chips">${Object.entries(KINDS).map(([q, x]) => `<button data-do="kind|${q}" aria-pressed="${q === kind}">${x.name}</button>`).join('')}</div>
      <div class="rows needs"><div class="s grey"><span>It needs</span><span></span><span class="r">On board</span></div>${need.map(([g, kg]) => { const h = have(g), low = h < kg; return `<div><span>${WORD[g]}</span><i class="gau"><u style="width:${clip(h / kg) * 100}%"${low ? '' : ''}></u></i><span class="r${low && kind === 'camp' ? ' foe' : ''}">${tons(Math.min(h, 9e8))} of <b>${tons(kg)} t</b></span></div>`; }).join('')}<div><span>People</span><i class="gau"><u style="width:${clip(L.people / K.least) * 100}%"></u></i><span class="r">${L.people} of <b>${K.least}</b></span></div></div>
      <p class="cost">It gives <b>${K.beds} beds</b> and a store of <b>${tons(K.store)} t</b>. ${kind === 'camp' ? '' : `It is built on a camp, with ${K.people} people.`}</p>
      ${kind === 'camp' ? `<p class="cost">${ok ? '<button class="act" data-do="found">Found the camp</button>' : `<button class="act" data-do="to|trade">Buy ${miss.map(([g]) => WORD[g].toLowerCase()).join(', ')}</button> <button class="link" data-do="found">Try it now</button>`}</p>` : ''}${said ? `<p class="foe">${esc(said)}</p>` : ''}</aside>
      <span class="lb own" data-pin="ship" data-must data-tie="on"><b>${esc(s.name)}</b><small>${many(v.holdings.band.n, 'settler')} on board, ${tons(s.room)} t free</small></span>
      ${[['beds', 'Beds', `${K.beds} beds`], ['store', 'Store', `${tons(K.store)} t`], ['power', 'Reactor', ''], ['ear', 'Sensor', '']].map(([p, n, t], i) => `<span class="lb" data-pin="${p}" data-rank="${4 - i}">${n}${t ? `<small>${t}</small>` : ''}</span>`).join('')}
      <span class="lb" data-pin="camp" data-must data-tie="on"><b>${K.name}</b><small>${kind === 'camp' ? 'Not founded yet' : 'Can stand here later'}</small></span></div>`);
    k.wall('.leaf'); k.pins = {}; const C = k.at('camp'), [cx, cy] = k.p(C), S = k.at('ship'), [sx, sy] = k.p(S);
    k.ring([C[0], C[1] + 6, C[2]], C[3] * 1.05, { cls: 'way', ticks: 10, long: 3, len: .05 }); k.gauge([C[0], C[1] + 6, C[2]], C[3] * 1.18, 0, need.reduce((n, [g, kg]) => n + clip(have(g) / kg), 0) / need.length, 4); k.pins.camp = [cx + k.px(C) * C[3] * 1.0, cy + 8, 4];
    for (const p of ['beds', 'store', 'power', 'ear']) { const q = k.at(p), [x, y] = k.p(q), r = k.px(q) * q[3]; k.ball(x, y, r); k.pins[p] = [x, y - r * .8, 4]; }
    for (const i of [-1, -.5, 0, .5, 1]) k.ball(sx + i * k.px(S) * S[3], sy, 24 * k.u); k.pins.ship = [sx, sy + 22 * k.u, 4]; k.path(k.arc([S[0] + 40, S[1] - 14, S[2]], [C[0] - 40, C[1] + 8, C[2]], .12), { cls: 'way run' });
  }
  const k = new Kit(el, 'holdings', draw, act); return () => k.close();
}
