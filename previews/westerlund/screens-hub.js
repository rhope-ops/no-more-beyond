// Screen 26, the own ship: where each of its people works. Choose a person, then a place on the ship: the rules say what changes there (ask('hub', 'plan')), and Move does it (act('crew', 'post')). When one goes, the ship sends others to the empty places
import { Kit, bar, esc, many, pc } from './screens-kit.js';
import { game } from './screens-world.js';
import { load } from './ship-rules.js';
import { PARTS } from './parts.js';
import { gives } from './screens-stores.js';
export default function (el) {
  const g = game(); let v = g.view(), who = null, to = null, plan = null, said = '', over = null; const mods = load(v.yard.design).parts.map(([id, x, t = 0]) => ({ key: `${id}.${x}.${t}`, id, name: PARTS[id].name })), name = (key) => mods.find((m) => m.key === key)?.name || 'No place', nice = (key) => esc(name(key).replace(/^(.*), .*$/, '$1'));
  const ask = () => { plan = who != null && to ? g.ask('hub', 'plan', { moves: [[who, to]] }) : null; };
  const act = (n, a) => { said = ''; if (n === 'who') { who = who === +a ? null : +a; to = null; } else if (n === 'mod') { if (who == null) { const l = Object.entries(v.hub.at).find(([, k2]) => k2 === a); if (l) who = +l[0]; else to = to === a ? null : a; } else to = to === a ? null : a; } else if (n === 'move') { const r = g.act('crew', 'post', { id: who, to }); said = r.ok ? 'Done. A new place is slow for the first days.' : r.why; v = g.view(); to = null; } ask(); k.draw(); };
  const k = new Kit(el, 'hub', draw, act); return () => k.close();
  function draw(k) {
    const H = v.hub, s = v.me.ship, C = v.crew.crew, P = C.people, i = P.id.indexOf(who), at = H.at, A = plan && !plan.why ? plan : null, people = (key, T = at) => P.id.filter((id) => T[id] === key).map((id) => P.name[P.id.indexOf(id)]); over = k.over?.startsWith('m|') ? k.over.slice(2) : null;
    const parts = mods.filter((m) => H.work[m.key]?.need || people(m.key).length || A && people(m.key, A.at).length), diff = A ? parts.filter((m) => ['speed', 'waste', 'n'].some((f) => Math.abs(H.work[m.key][f] - A.work[m.key][f]) > .005)) : [];
    const line = (m) => { const a = H.work[m.key], b = A?.work[m.key], ch = b && diff.includes(m), bad = ch && (b.speed < a.speed - .005); return ch ? `<small${bad ? ' class="foe"' : ' class="own"'}>${b.n ? `Speed ${pc(a.speed)} → ${pc(b.speed)}` : 'Nobody works there'}</small>${b.n && Math.abs(b.waste - a.waste) > .005 ? `<small${b.waste > a.waste ? ' class="foe"' : ' class="own"'}>Waste ${pc(a.waste)} → ${pc(b.waste)}</small>` : ''}` : a.need ? `<small${a.n < a.need ? ' class="foe"' : ''}>${a.n < a.need ? 'Nobody works there' : `Speed ${pc(a.speed)}, waste ${pc(a.waste)}`}</small>` : ''; };
    k.html(`<div class="hubp"><div class="veil"></div><div class="veil2"></div>${bar(k, v, s.name, 'hub')}
      <aside class="leaf"><h1>${esc(s.name)}</h1><p class="lead">${many(P.id.length, 'person', 'people')} on board. ${s.wear ? `${pc(s.wear)} worn.` : 'The ship is whole.'}</p>
      <div class="rows crewl">${P.id.map((id, n) => { const now = at[id], nx = A?.at[id] ?? now; return `<button data-do="who|${id}" aria-pressed="${id === who}"><span><b>${esc(P.name[n])}</b> <span class="s grey">${P.dept[n][0].toUpperCase() + P.dept[n].slice(1)} ${P.level[n]}</span></span><span class="r${nx !== now ? ' own' : ''}">${nx !== now ? '→ ' : ''}${nice(nx)}</span></button>`; }).join('')}</div>
      <p class="cost">${who == null ? 'Choose a person.' : !to ? `Where does ${esc(P.name[i])} go?` : plan?.why ? `<span class="foe">${esc(plan.why)}</span>` : `<button class="act" data-do="move">Move ${esc(P.name[i])}</button>`}</p>${said ? `<p class="own">${esc(said)}</p>` : ''}
      <p class="cost"><button class="link" data-do="to|room">Go to the reactor room</button></p></aside>
      ${parts.map((m) => `<button class="lb" data-pin="${m.key}" data-must data-do="mod|${m.key}" data-over="m|${m.key}" aria-pressed="${m.key === to}" data-tie="${diff.includes(m) && A.work[m.key].speed < H.work[m.key].speed - .005 ? 'foe' : m.key === to || i >= 0 && at[who] === m.key ? 'on' : ''}"><b>${esc(m.name)}</b><small>${esc((people(m.key, A?.at || at)).join(', ')) || ''}</small>${line(m)}</button>`).join('')}
      ${over && !parts.some((m) => m.key === over) ? `<span class="lb" data-pin="${over}" data-must><b>${esc(name(over))}</b><small>${esc(gives(mods.find((m) => m.key === over).id)[0] || '')}</small></span>` : ''}</div>`);
    k.wall('.leaf'); k.pins = {}; const a = k.p(k.at('tail')), b = k.p(k.at('nose')); for (let j = 0; j <= 12; j++) k.ball(a[0] + (b[0] - a[0]) * j / 12, a[1] + (b[1] - a[1]) * j / 12, 74 * k.u);
    for (const m of mods) { const q = k.at(`m-${m.key}`), [x, y] = k.p(q), r = k.px(q) * q[3], has = parts.includes(m), on = m.key === to; k.pins[m.key] = [x, y, 5]; if (on) k.eye(x, y, r + 5 * k.u, plan?.why ? 'foe' : '', Math.max(22 * k.u, r * .9)); else if (m.key === over || i >= 0 && at[who] === m.key) k.eye(x, y, r + 3 * k.u, 'dim', Math.max(20 * k.u, r * .8)); k.dot(x, y, has ? 3.6 : 2.2, has ? '' : 'grey'); k.svg(`<circle class="hit" data-do="mod|${m.key}" data-over="m|${m.key}" cx="${x}" cy="${y}" r="${Math.max(14, r)}"/>`); }
    if (A) for (const id of P.id) if (at[id] !== A.at[id]) { const p = k.at(`m-${at[id]}`), q = k.at(`m-${A.at[id]}`); if (p && q) k.path(k.arc(p.slice(0, 3), q.slice(0, 3), .34), { cls: `way${id === who ? ' run' : ' dim'}`, soft: false }); }
  }
}
