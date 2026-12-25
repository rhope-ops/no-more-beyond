// Screen 27, one room of the own ship: the reactor, who works there, how well, and what changes when another does it. The numbers come from ask('hub', 'plan'); 100 % is the work of a usual crew. Two pictures: a human being and a robot at the reactor
import { Kit, bar, esc, pc, clip, num } from './screens-kit.js';
import { game } from './screens-world.js';
import { SHOTS } from './screens-shots.js';
import { PARTS } from './parts.js';
const KEY = 'reactor1.2.0', KIND = { xeno: 'Xenohuman', machine: 'Robot', person: 'Human', cyborg: 'Cybernetic human' };
export default function (el) {
  const g = game(); let v = g.view(), pick = null, said = ''; const act = (n, a) => { said = ''; if (n === 'pick') pick = pick === +a ? null : +a; else if (n === 'move') { const r = g.act('crew', 'post', { id: pick, to: KEY }); said = r.ok ? '' : r.why; v = g.view(); pick = null; } k.draw(); };
  const k = new Kit(el, 'room', draw, act); return () => k.close();
  function draw(k) {
    const P = v.crew.crew.people, H = v.hub, at = P.id.findIndex((id) => H.at[id] === KEY), now = H.work[KEY], plans = Object.fromEntries(P.id.filter((id) => H.at[id] !== KEY).map((id) => [id, g.ask('hub', 'plan', { moves: [[id, KEY]] })])), show = pick ?? (k.over?.startsWith('p|') ? +k.over.slice(2) : null), next = show != null ? plans[show]?.work?.[KEY] : null, shot = P.kind[at] === 'machine' ? 'room2' : 'room', left = v.supply.stores.find((q) => q.id === 'gas'), R = PARTS.reactor1;
    if (k.now !== shot) { k.now = shot; k.shot = SHOTS[shot]; k.pic.src = `stills/screens/${shot}.jpg`; }
    const meter = (t, f, good) => { const a = now[f], b = next?.[f], worse = b != null && (good ? b < a - .005 : b > a + .005), top = 2.6, bad = good ? a < .9 : a > 1.5; return `<div><span>${t}</span><i class="gau"><u style="width:${clip(a / top) * 100}%"${bad ? ' class="foe"' : ''}></u>${b != null ? `<em style="left:${clip(b / top) * 100}%"${worse ? ' class="foe"' : ''}></em>` : ''}</i><span class="r">${b != null && Math.abs(b - a) > .005 ? `<span class="grey">${pc(a)} →</span> <b class="${worse ? 'foe' : 'own'}">${pc(b)}</b>` : `<b>${pc(a)}</b>`}</span></div>`; };
    k.html(`<div class="roomp"><div class="veil"></div>${bar(k, v, v.me.ship.name, 'room')}
      <aside class="leaf"><h1>Reactor room</h1><p class="lead">${num(R.out)} MW for the whole ship. Gas for <b>${left.days} days</b>.</p>
      <div class="rows meters">${meter('Speed', 'speed', true)}${meter('Waste', 'waste')}${meter('Risk of a fault', 'risk')}</div>
      <h2>Who can work here</h2><div class="rows crewl">${P.id.map((id, n) => (n === at ? '' : `<button data-do="pick|${id}" data-over="p|${id}" aria-pressed="${id === pick}"><span><b>${esc(P.name[n])}</b> <span class="s grey">${KIND[P.kind[n]]}</span></span><span class="r s">${P.dept[n][0].toUpperCase() + P.dept[n].slice(1)} ${P.level[n]}</span></button>`)).join('')}</div>
      <p class="cost">${pick != null ? `<button class="act" data-do="move">Send ${esc(P.name[P.id.indexOf(pick)])} here</button>` : ''}</p>${said ? `<p class="foe">${esc(said)}</p>` : ''}<p><button class="link" data-do="to|hub">Back to the ship</button></p></aside>
      <span class="lb own" data-pin="p0" data-must data-tie="on"><b>${esc(P.name[at] || '')}</b><small>${KIND[P.kind[at]]}, ${P.dept[at]} ${P.level[at]}</small>${P.traits[at]?.length ? `<small>${esc(P.traits[at].join(', '))}</small>` : ''}</span>
      <span class="lb" data-pin="core" data-must><b>Core</b><small>${pc(v.yard.check.n.steady / v.yard.check.n.out)} of its power in use</small></span><span class="lb" data-pin="gas" data-must><b>Gas</b><small>${pc(now.stock)} full</small></span></div>`);
    k.wall('.leaf'); k.pins = {}; const q = k.at('p0'), [x, y] = k.p(q), r = k.px(q) * q[3], f = [q[0], .02, q[2]], [fx, fy] = k.p(f); k.pins.p0 = [x, y, r * 1.1]; for (let j = 0; j < 6; j++) k.ball(x + (fx - x) * j / 6, y + (fy - y) * j / 6, r * 1.5); k.path(k.round(f, .46), { cls: 'way', soft: false }); k.gauge(f, .58, 0, clip(now.speed / 2), 4);
    const Z = (a, b) => [k.dx + a * k.z, k.dy + b * k.z]; { const [a, b] = Z(1430, 300); k.pins.core = [a, b, 6]; k.dot(a, b, 3.4); } { const [c, d] = Z(620, 218); k.pins.gas = [c, d, 5]; k.dot(c, d, 3.4); }
  }
}
