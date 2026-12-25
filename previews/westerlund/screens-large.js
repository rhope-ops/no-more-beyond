// Screen 30, a battle of six ships: who shoots at whom, how far, and what each ship still has. All by the real rules (one-battle.js). Choose a target on the picture; the others shoot at it too when you say so. Ten seconds run in small steps, so that no picture waits
import { Kit, esc, many, pc, who } from './screens-kit.js';
import { battle } from './one-battle.js';
export default function (el) {
  const F = battle(); let v = F.view(), run = 0, t = 0;
  const act = (n, a) => { if (F.runs) return; if (n === 'aim') F.aim(+a); else if (n === 'all') F.all(!v.all); else if (n === 'again') F.again(); else if (n === 'run') { if (!v.over) { t = 0; k.el.style.setProperty('--t', .01); const go = () => { const more = F.step(4); t += .4; if (!k.on) return; if (more) { k.el.style.setProperty('--t', Math.min(1, t / 10)); run = requestAnimationFrame(go); } else { v = F.view(); k.el.style.setProperty('--t', 0); k.draw(); } }; run = requestAnimationFrame(() => { F.start(); run = requestAnimationFrame(go); }); } return; } v = F.view(); k.draw(); };
  const foe = () => v.ships.find((s) => s.k === v.at);
  function tell() {
    if (v.over) return v.over.won ? 'You win the battle.' : 'You lose the battle.'; const l = v.ships.filter((s) => !s.ours && !s.end), open = l.find((s) => !s.on), q = foe(), at = v.ships.filter((s) => s.ours && !s.end && s.mark === q.k).length;
    if (open) return `The shield of ${esc(open.name)} is off. ${open.k === v.at ? 'Shoot now.' : 'Turn your guns on it.'}`; return at > 1 ? `${at} ships fill the shield of ${esc(q.name)}. It holds ${pc(q.shield)}.` : `You shoot at ${esc(q.name)} alone. Its shield holds ${pc(q.shield)}.`;
  }
  const word = (s) => (s.end ? (s.end === 'leaves' || s.end === 'breaks off' ? 'gone' : 'out of the fight') : `${s.on ? `Shield ${pc(s.shield)}` : `<span class="${s.ours ? 'foe' : 'open'}">Shield off</span>`}${s.of ? `, ${s.works} of ${s.of} parts` : ''}`);
  function draw(k) {
    const q = foe(), left = (o) => v.ships.filter((s) => s.ours === o && !s.end).length;
    k.html(`<div class="large"><div class="veil2"></div><header class="top"><b>${v.over ? 'The battle is over' : `Battle, turn ${v.turn}`}</b><span><b>${left(true)}</b><span class="grey">of 3 on your side</span></span><span><b>${left(false)}</b><span class="grey">of 3 against you</span></span></header><p class="tell">${tell()}</p>
      ${v.ships.map((s) => (s.ours ? `<span class="lb${s.k ? '' : ' own'}" data-pin="${s.id}" data-must data-tie="${s.k ? '' : 'on'}"><b>${esc(s.name)}</b><small>${s.k ? who(s.fleet) : 'Your ship'}</small><small>${word(s)}</small>${s.coming ? `<small class="foe">${many(s.coming[0], 'missile')} in ${s.coming[1]} s</small>` : ''}</span>` : `<button class="lb" data-pin="${s.id}" data-must data-do="aim|${s.k}" data-over="${s.id}" data-tie="${s.k === v.at ? 'on' : ''}" aria-pressed="${s.k === v.at}"${s.end ? ' disabled' : ''}><b>${esc(s.name)}</b><small>${who(s.fleet)}</small><small>${word(s)}</small></button>`)).join('')}
      <section class="orders"><div class="said">${v.said.length ? v.said.map(([mine, t]) => `<p${mine ? ' class="foe"' : ''}>${esc(t)}</p>`).join('') : '<p class="grey">No part broke.</p>'}</div>
      <div class="all">${v.over ? '' : `<button class="link" data-do="all" aria-pressed="${v.all}">${v.all ? 'Each ship chooses its own target' : `All ships shoot at ${esc(q.name)}`}</button>`}</div><button class="act" data-do="${v.over ? 'again' : 'run'}">${v.over ? 'Fight again' : 'Run ten seconds'}</button><i class="run"></i></section></div>`);
    k.wall('.orders'); k.wall('.tell'); k.pins = {}; const at = (s) => k.at(s.id), M = k.at('me'), T = k.at(q.id), base = -110, foot = (p) => [p[0], base, p[2]];
    // the plane of the battle: rings each 5 km round your ship (250 units), and a plumb line from each ship
    k.crosses(125, 9, base, [M[0] + 375, M[2]], 3.5); for (const r of [250, 500, 750]) { k.ring(foot(M), r, { cls: r === 750 ? 'hair hi' : 'hair', ticks: r === 750 ? 5 : 0, long: 6, nums: r === 750 ? 15 : 0, len: .02 }); const [x, y] = k.p([M[0] + r * .72, base, M[2] + r * .69]); k.no(x + 6, y + 8, `${r / 50} km`); }
    for (const s of v.ships) { const p = at(s), [x, y] = k.p(p), [a, b] = k.p(foot(p)), r = k.px(p) * p[3] * (s.id === 'ally' ? 1.25 : .92); k.path([p, foot(p)], { cls: 'dash', soft: false }); k.dot(a, b, 2.2, s.ours ? '' : 'grey'); k.pins[s.id] = [x, y, r * .42]; for (const i of [-.7, 0, .7]) k.ball(x + i * r, y, r * .36); if (!s.ours) k.svg(`<circle class="hit" data-do="aim|${s.k}" data-over="${s.id}" cx="${x}" cy="${y}" r="${r}"/>`); if (s.end) { k.svg(`<path class="gonex" d="M${x - r * .5} ${y - r * .5}l${r} ${r}M${x + r * .5} ${y - r * .5}l${-r} ${r}"/>`); continue; }
      if (s.on) k.svg(`<ellipse class="band dim" stroke-width="1" cx="${x}" cy="${y}" rx="${r * 1.12}" ry="${r * .42}"/><ellipse class="band${s.ours ? '' : ' cold'}" pathLength="100" stroke-dasharray="${(s.shield * 100).toFixed(1)} 100" stroke-width="${2.6 * k.u}" cx="${x}" cy="${y}" rx="${r * 1.12}" ry="${r * .42}"/>`); if (!s.ours && k.over === s.id && s.k !== v.at) k.eye(x, y, r * .62, 'dim'); }
    { const [x, y] = k.p(T); if (!q.end) k.eye(x, y, k.px(T) * T[3] * .62); }
    // who shoots at whom
    for (const s of v.ships) if (s.ours && !s.end && s.mark != null && !v.over) k.path([at(s), at(v.ships[s.mark])], { cls: s.k === 0 ? 'way run' : 'way dim', soft: s.k === 0 }); for (const [a, b] of v.fires) if (a > 2 && !v.ships[a].end && !v.over) k.path(k.arc(at(v.ships[a]), at(v.ships[b]), .07), { cls: 'way foe dim', soft: false });
    if (!v.over) { const [x, y] = k.p(M.slice(0, 3).map((z, i) => z + (T[i] - z) * .5)); k.no(x, y - 14 * k.u, `${q.km.toFixed(1)} km`, true, 'own'); }
  }
  const k = new Kit(el, 'large', draw, act); k.draw(); return () => { cancelAnimationFrame(run); k.close(); };
}
