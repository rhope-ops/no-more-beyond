// Screen 2, a new game: who you are. Each people has two lives, with its own ship, money, strength and burden. Start makes that world by the real rules (join-story.js) in the worker. Data: backgrounds.js
import { Kit, bar, esc, num, who } from './screens-kit.js';
import { far, fresh } from './screens-world.js';
import { SHOTS } from './screens-shots.js';
import { BACKGROUNDS } from './backgrounds.js';
const B = Object.entries(BACKGROUNDS), LIST = ['uic', 'exu', 'jsn', 'spc', 'gfd', 'nmb', 'cng', 'mma', 'asi', 'none'], of = (f) => B.filter(([id]) => id.startsWith(`${f}.`)), up = (t) => t[0].toUpperCase() + t.slice(1), BODY = { baseline: 'Human', xeno: 'Xenohuman', cyber: 'Cybernetic human', digital: 'Digital mind', meta: 'Body of the Reach', machine: 'Machine' }, IN = Object.fromEntries(Object.entries(SHOTS).filter(([n]) => /^ships\d/.test(n)).flatMap(([n, s]) => Object.keys(s.at).map((id) => [id, n]))), CLAN = { halloran: 'spc.born', adeyemi: 'none.trader', varga: 'spc.born/varga', castellane: 'spc.born/castellane' };
export default function (el) {
  let id = 'uic.researcher', clan = 'halloran', v = null, busy = false, said = '';
  const act = async (n, a) => { if (busy) return; if (n === 'people') id = of(a)[0][0]; else if (n === 'life') id = a; else if (n === 'clan') clan = a; else if (n === 'start') { busy = true; k.draw(); const { r, v: w } = await far([['new', { seed: +fresh.seed || 1 + Math.floor(Math.random() * 99999) /* as the game does */, bg: id, ...(BACKGROUNDS[id].families && { family: clan }) }]], []); busy = false; if (!k.on) return; if (r.ok) v = w; else said = r.why; k.draw(); return; } v = null; said = ''; k.draw(); };
  const k = new Kit(el, 'begin', draw, act); for (const n of new Set(Object.values(IN))) new Image().src = `stills/screens/${n}.jpg`; return () => k.close();
  function draw(k) {
    const b = BACKGROUNDS[id], f = id.split('.')[0], F = b.families, S = F ? CLAN[clan] : id, pic = IN[S], c = SHOTS[pic].at[S], skills = Object.entries({ ...b.skills, ...(F && Object.fromEntries(Object.entries(F[clan].skills).map(([s, n]) => [s, n + (b.skills[s] || 0)]))) }), place = v && v.map.places[v.me.at];
    k.html(`<div class="beginp"><div class="veil"></div>${v ? bar(k, v, place?.name || 'Open space', 'begin') : ''}<div class="shade"></div><div class="hull"><img alt="" src="stills/screens/${pic}.jpg" style="left:${-(c[0] > 0 ? 100 : 0)}%;top:${-(c[1] < 0 ? 100 : 0)}%"></div>
      <nav class="rows peoples" aria-label="Your people">${LIST.map((q) => `<button data-do="people|${q}" aria-pressed="${q === f}">${q === 'none' ? '<span class="who" style="--c:#a4b9ba">No people</span>' : who(q)}</button>`).join('')}</nav>
      <section class="leaf"><p class="chips lives" role="group" aria-label="Your life">${of(f).map(([q, x]) => `<button data-do="life|${q}" aria-pressed="${q === id}">${esc(x.name)}</button>`).join('')}</p>
      <p class="who1">${esc(b.who)}</p><p>${esc(b.reason)}</p><p class="s">${esc(b.place)}.</p>
      ${F ? `<p class="chips" role="group" aria-label="Your family">${Object.entries(F).map(([q, x]) => `<button data-do="clan|${q}" aria-pressed="${q === clan}">${up(q)}, ${x.trade}</button>`).join('')}</p>` : ''}
      <p class="cost">${v ? '<button class="link" data-do="again">Choose another life</button>' : `<button class="act" data-do="start"${busy ? ' disabled' : ''}>Start this life</button>`}</p>${v ? `<p class="said">${v.me.ship.name === 'Your ship' ? '' : `Your ship is ${esc(v.me.ship.name)}. `}You are at ${esc(place?.name || 'open space')}.</p>` : said ? `<p class="foe">${esc(said)}</p>` : ''}</section>
      <section class="sums"><div><b>${num(b.money)}</b><span>credits</span></div><div><b${b.debt ? ' class="foe"' : ''}>${num(b.debt)}</b><span>debt</span></div><div><b>${num(b.crew)}</b><span>${b.crew === 1 ? 'person with you' : 'people with you'}</span></div><div><b>${BODY[b.body]}</b><span>${skills.map(([s, n]) => `${up(s)} ${n}`).join(', ') || 'No skills'}</span></div></section>
      <section class="traits"><div><h2 class="own">${esc(b.strength.name)}</h2><p>${esc(b.strength.text)}</p></div><div><h2>${esc(b.burden.name)}</h2><p>${esc(b.burden.text)}</p></div></section></div>`);
    k.pins = {};
  }
}
