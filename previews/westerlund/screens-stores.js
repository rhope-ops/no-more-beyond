// Screen 12, ship and stores: the own ship at the quay. Each module stands where the design has it; the stores hang on the parts that use them. Choose a module to see what it does. Fill all: act('supply', 'fill')
import { Kit, bar, foot, esc, num, many, pc, tons } from './screens-kit.js';
import { game } from './screens-world.js';
import { PARTS } from './parts.js';
import { load } from './ship-rules.js';
// the one thing that a module gives, and what it takes
export const gives = (id) => { const P = PARTS[id], l = [[P.out, (n) => `Gives ${num(n)} MW`], [P.shed, (n) => `Takes away ${num(n)} MW of heat`], [P.thrust, (n) => `${n} MN of thrust`], [P.lift, (n) => `Jumps with up to ${num(n)} t`], [P.beds, (n) => many(n, 'bed')], [P.store, (n) => `Stops ${num(n)} MJ, then it is off`], [P.sees, (n) => `Sees a warm ship at ${num(n)} km`], [P.beam, (n) => `A beam of ${n} MW`], [P.cans, (n) => many(n, 'container')], [P.days, (n) => `${many(n, 'day')} more of burn`], [P.hold, (n) => `Holds ${num(n)} MJ`], [P.parts, (n) => `Commands ${num(n)} modules`]]; return l.filter(([n]) => n).map(([n, f]) => f(n)); }, takes = (id) => { const P = PARTS[id]; return [`${num(P.mass)} t`, P.mw ? `${num(P.mw)} MW` : '', P.heat ? `${num(P.heat)} MW of heat` : ''].filter(Boolean).join(', '); };
const HANGS = { fuel: 'tank.4.0', gas: 'reactor1.2.0', food: 'berths.8.0', supplies: 'bridge1.12.0', parts: 'cargo.7.2' };
export default function (el) {
  const g = game(); let v, bill, pick = null, said = ''; const read = () => { v = g.view(); bill = v.supply.port && v.supply.stores.some((q) => q.share < .999) ? g.ask('supply', 'price', {}) : null; }; read();
  const D = load(v.yard.design), mods = D.parts.map(([id, x, t = 0]) => ({ key: `${id}.${x}.${t}`, id }));
  const act = (n, a) => { if (n === 'mod') pick = pick === a ? null : a; else if (n === 'fill') { const r = g.act('supply', 'fill', {}); said = r.ok ? `Full. −${num(-r.credits)} credits.` : r.why; read(); } k.draw(); };
  function draw(k) {
    const s = v.me.ship, N = v.yard.check.n, full = Object.entries(s.hold).filter(([q]) => q !== 'nevenite').reduce((n, [, x]) => n + x, 0), all = full + s.room, least = Math.min(...v.supply.stores.map((q) => q.days)), show = pick || k.over;
    k.html(`<div class="port stores">${bar(k, v, v.map.places[v.me.at].name, 'stores')}
      <aside class="leaf"><h1>${esc(s.name)}</h1><p class="lead">${s.wear ? 'The ship needs a repair.' : 'The ship is whole.'} Its stores last <b${least < 10 ? ' class="bad"' : ''}>${many(least, 'day')}</b>.</p>
      <div class="rows two"><div><span>One jump</span><b>${s.burn.toFixed(0)} kg nevenite</b></div><div><span>Nevenite on board</span><b>${num(s.hold.nevenite)} of ${s.tank} kg, ${many(Math.floor(s.hold.nevenite / s.burn), 'jump')}</b></div><div><span>Hold</span><b>${tons(full)} of ${tons(all)} t</b></div><div><span>Power</span><b>${N.steady} of ${N.out} MW, ${N.steady + N.arms} in a fight</b></div><div><span>Beds</span><b>${N.crew} of ${N.beds}</b></div></div>
      <p class="cost">${bill ? `<button class="act" data-do="fill">Fill all, ${num(bill.credits)} credits</button>` : `<b class="own">${esc(said || 'All stores are full.')}</b>`}</p>${s.wear ? `<p class="cost">Repair: <b>${num(s.repair.credits)} credits</b>, ${many(s.repair.days, 'day')}</p>` : ''}
      </aside>${foot('stores')}
      ${v.supply.stores.map((q) => `<span class="lb" data-pin="s-${q.id}" data-must${q.days < 10 ? ' data-tie="foe"' : ''}><b>${esc(q.name)}</b><i class="gau"><u style="width:${(q.share * 100).toFixed(1)}%"${q.days < 10 ? ' class="foe"' : ''}></u></i><small>${pc(q.share)}, ${many(q.days, 'day')}</small></span>`).join('')}
      ${mods.filter((m) => m.key === show).map((m) => `<button class="lb" data-pin="${m.key}" data-rank="${m.key === show ? 5 : 1}" data-do="mod|${m.key}" data-over="${m.key}" aria-pressed="${m.key === pick}"${m.key === show ? ' data-must data-tie="on"' : ''}><b>${esc(PARTS[m.id].name)}</b><small>${gives(m.id).join('. ') || 'It gives nothing by itself'}.</small><small>${takes(m.id)}</small></button>`).join('')}</div>`);
    k.wall('.leaf'); k.wall('.foot'); k.pins = {};
    const S = k.at('ship'), a = k.p(k.at('tail')), b = k.p(k.at('nose')); for (let i = 0; i <= 12; i++) k.ball(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12, 46 * k.u);
    // the length of the ship as a measure under it
    { const y0 = -46, c = (x) => { const t = k.at('nose'), q = k.at('ship'), d = [t[0] - q[0], t[1] - q[1], t[2] - q[2]], l = x / S[3]; return [q[0] + d[0] * l, q[1] + d[1] * l + y0, q[2] + d[2] * l]; }; k.path([c(-S[3]), c(S[3])], { cls: 'hair hi' }); let d = ''; for (let i = 0; i <= D.n; i++) { const p = k.p(c(-S[3] + i * 12)), h = (i % 7 ? 4 : 8) * k.u; d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}v${-h}`; } k.svg(`<path class="hair hi" d="${d}"/>`); const e = k.p(c(S[3])); k.no(e[0] + 10, e[1], `${D.n * 12} m`); }
    const side = (m) => { const q = k.at(`m-${m.key}`), [x, y] = k.p(q); return [x, y, k.px(q) * q[3]]; };
    for (const m of mods) { const [x, y, r] = side(m), on = m.key === show; k.pins[m.key] = [x, y, 5]; if (on) { k.eye(x, y, r + 4 * k.u, m.key === pick ? '' : 'dim', Math.max(18 * k.u, r * .8)); } else k.dot(x, y, 2.2, 'grey'); k.svg(`<circle class="hit" data-do="mod|${m.key}" data-over="${m.key}" cx="${x}" cy="${y}" r="${Math.max(13, r * .8)}"/>`); }
    for (const q of v.supply.stores) { const m = mods.find((z) => z.key === HANGS[q.id]); if (m) { const [x, y] = side(m); k.pins[`s-${q.id}`] = [x, y, 9]; k.dot(x, y, 3.4, q.days < 10 ? 'foe' : ''); } }
  }
  const k = new Kit(el, 'stores', draw, act); return () => k.close();
}
