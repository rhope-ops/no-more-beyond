// Screen 14, the law. The player attacked a ship of the Extrasolar Union at Sable; it got away and told them. What they want now, what a pardon costs, and what each faction calls a crime. Rules: law.js, law-data.js
import { Kit, bar, foot, esc, num, many, who } from './screens-kit.js';
import { far, plan } from './screens-world.js';
import { LAW, CRIMES, CALLED } from './law-data.js';
import { NAMES } from './intel-data.js';
const ACTS = [['me', 'go', { to: 'p12', toll: true, all: true }], ['me', 'attack', { ship: 's28' }], ['me', 'go', { to: 'p3', toll: true, all: true }]], FS = Object.keys(LAW), up = (t) => t[0].toUpperCase() + t.slice(1), WORD = ['No crime', 'Small', 'Serious', 'Very serious'];
export default async function (el) {
  const { v, a: [S] } = await far(ACTS, [['law', 'sentence', 'exu']]), W = v.pirates.wanted[0]; let crime = 'attack';
  const act = (n, a) => { if (n === 'trip') { plan(a, v.map.places[a].name, ACTS); return; } if (n === 'crime') crime = a; k.draw(); };
  function draw(k) {
    const poor = S.pardon > v.me.credits, home = v.leaders.factions[W.f].capital;
    k.html(`<div class="port law"><div class="veil"></div>${bar(k, v, v.map.places[v.me.at].name, 'law')}
      <aside class="leaf"><h1>${esc(NAMES[W.f])} looks for you</h1><p class="lead"><b class="foe">${num(W.sum)} credits</b> for who brings you in.</p>
      <div class="rows two"><div><span>What you did</span><b>${up(W.for.map((q) => CALLED[q]).join(', '))}</b></div><div><span>A pardon</span><b class="${poor ? 'foe' : ''}">${num(S.pardon)} credits</b></div><div><span>Before a judge</span><b>${num(S.fine)} credits${S.jail ? ` and ${many(S.jail, 'day')} in prison` : ''}</b></div><div><span>It counts half</span><b>after ${many(LAW[W.f].half, 'day')}</b></div></div>
      <p class="cost"><button class="act" data-do="pardon"${poor ? ' disabled' : ''}>${poor ? `A pardon costs ${num(S.pardon - v.me.credits)} more than you have` : `Buy a pardon, ${num(S.pardon)} credits`}</button></p><p class="cost"><button class="link" data-do="trip|${home}">Give yourself up at ${esc(v.map.places[home].name)}, ${many(v.me.ways[home].days, 'day')} away</button></p></aside>
      <section class="laws"><h2>What each faction calls a crime</h2><div class="chips">${CRIMES.map((c) => `<button data-do="crime|${c}" aria-pressed="${c === crime}">${up(CALLED[c])}</button>`).join('')}</div>
      <div class="rows lands"><div class="s grey"><span></span><span></span><span class="r">Fine</span><span class="r">Prison</span><span class="r">Pardon</span></div>${FS.map((q) => { const L = LAW[q], m = L.grave[crime], hot = q === W.f && W.for.includes(crime); return `<div><span>${who(q)}</span><span class="${hot ? 'foe' : m ? '' : 'grey'}"><i class="grave">${[1, 2, 3].map((z) => `<u class="${z <= m ? 'in' : ''}"></u>`).join('')}</i>${WORD[m]}</span><span class="r">${m && L.fine ? num(m * L.fine) : ''}</span><span class="r">${m && L.jail ? many(m * L.jail, 'day') : ''}</span><span class="r">${!m ? '' : L.price == null ? 'never' : num(m * L.fine * L.price)}</span></div>`; }).join('')}</div></section>${foot('law')}
      <span class="lb foe" data-pin="foe" data-must data-tie="foe"><b>Tranquility</b><small>${who('exu')}</small><small>You attacked it at Sable. It got away.</small></span></div>`);
    k.wall('.leaf'); k.wall('.foot'); k.wall('.laws'); k.pins = {}; const q = k.at('foe'), a = k.p(k.at('foe-nose')), b = k.p(k.at('foe-tail')), t = k.p(k.at('foe-top')); for (let i = 0; i <= 10; i++) k.ball(a[0] + (b[0] - a[0]) * i / 10, a[1] + (b[1] - a[1]) * i / 10, 26 * k.u);
    k.pins.foe = [t[0], t[1], 6]; const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = Math.abs(a[0] - b[0]) / 2 + 14 * k.u; k.eye(...mid, r, 'foe', 62 * k.u); k.path([[q[0] + q[3] * 1.1, q[1], q[2]], [q[0] + q[3] * 4, q[1] + 30, q[2] + 60]], { cls: 'dash' });
  }
  const k = new Kit(el, 'law', draw, act); return () => k.close();
}
