// The bar as a page: a name at each head, their words at the bottom left, your answers at the bottom right. The rules and the words: guild-bar.js
import { FOLK } from './guild-bar.js'; import { act, esc } from './ff-kit.js';
export function bar(k, V, back) {
  const B = V.bar, u = k.u, S = k.shots.bar, here = B.here(), id = here.includes(V.pick) || V.bar.last[V.pick] ? V.pick : null; k.shows(here.includes('koa') ? [] : ['corner']);
  for (const q of here) { const [x, y] = k.f(S.heads[q]); k.ball(x, y, 62 * u); k.label({ id: q, at: [x, y, 46 * u], must: true, rank: 1, home: k.f(S.names[q]).slice(0, 2), fast: true, act: `pick|${q}`, on: q === id, html: `<b>${esc(q === 'koa' && !B.step.koa ? 'Somebody in the corner' : FOLK[q].name)}</b><small>${esc(B.job(q))}</small>` }); }
  const h = id && B.hears(id);
  k.frame({ tl: `<h1>The bar</h1><p class="grey">An old fuel tank. It still smells of it</p>${back}`, tr: V.top(), bl: h ? h.says.map(([who, text]) => `<p class="talk"><small class="own">${esc(who)}</small>“${esc(text)}”</p>`).join('') : '',
    br: !h ? `${V.said()}<h2>Some of your people are here</h2><p>Touch a name to sit down with them.</p>` : h.asks.length ? `${V.said()}${h.asks.map((q) => `<p class="answer">${act(`say|${id}|${q.id}`, q.text, { link: true, sub: q.sub, off: q.off })}</p>`).join('')}` : `${V.said()}${act('back', 'Get up from the table', { link: true })}` });
}
