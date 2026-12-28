// The market of Market Street: the table of the four families, and a deal that is made by pulling. Each good is a line from the hand of the person to you, with a bead on it.
// The bead up, toward them: you give. Down, toward you: you take. The arrow keys do the same
import { BAYS, GOODS, HANDS, PEOPLE, START, TALK } from './guild-data.js'; import { family, FAVOR, SHARE } from './guild-port.js'; import { act, clip, esc, num } from './ff-kit.js'; import { FULL, inside, spot } from './ff-hold.js'; import { OPEN } from './bar-shots.js'; import { amount, cr, nameOf, owed, pct, short, The, the, unit } from './guild-words.js';
const f1 = (x) => x.toFixed(1), goods = (f) => Object.keys(GOODS).filter((g) => family(g) === f);
const each = (g) => `a ${GOODS[g].unit === 't' ? 'ton' : 'kilo'}`, step = (g) => (g === 'money' ? 10 : GOODS[g].unit === 'kg' ? 1 : 500), price = (G, g) => { const n = G.rate(g) * unit(g); return `${n < 200 ? n.toFixed(1) : num(n)} credits ${each(g)}`; };
const trend = (G, g) => { const t = G.trend(g); return Math.abs(t) < .004 ? 'steady' : t > 0 ? '▲ going up' : '▼ going down'; };
const have = (G, g) => (G.hold[g] ? `You have ${amount(g, G.hold[g])}` : 'You have none'), theirs = (G, g) => `They can sell ${amount(g, Math.floor(G.stock[g] / 2))}`;
export const doing = (G, g) => { const n = G.plan[g] || 0; return n ? `You ${n > 0 ? 'give' : 'take'} ${amount(g, n)}` : ''; };

// who pays whom for this deal, one family
const pay = ([f, b], tab) => (tab ? owed(f, b.after) : b.net >= 0 ? `${The(f)} pay you ${cr(b.net)}` : `You pay ${the(f)} ${cr(-b.net)}`);
// how the deal stands in the words of the one who speaks
export function mood(G, f, tab) { const s = G.sum(tab), q = s.by[f]; if (!q) return null; const all = s.lines.filter((l) => l.family === f).reduce((n, l) => n + l.cr, 0), x = tab ? q.net / Math.max(1, all) : 0; return TALK[f][x > .15 ? 'ahead' : x < -.15 ? 'behind' : 'even']; }

// what somebody says when you turn to them: first hello, later what their prices did in the last hour
export function hears(V) { const { G, pick: f } = V, T = TALK[f], m = mood(G, f, V.tab); if (m) return m; if (!V.met[f]) { V.met[f] = true; return T.hello; } const t = goods(f).map((g) => G.trend(g)).sort((a, b) => Math.abs(b) - Math.abs(a))[0]; return Math.abs(t) < .02 ? T.hello : t > 0 ? T.up : T.down; }

// a line that leaves a hand and falls over the edge of the table
const rope = (H, x, top) => Array.from({ length: 21 }, (_, j) => { const t = j / 20, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; return [a * H[0] + b * x + c * x, a * H[1] + b * (H[1] + (top - H[1]) * .35) + c * top]; });
// where the lines run, px. t: 0 at their hand, 1 at your end; rest: where a bead lies that moves nothing
function ropes(k, f, L, R) {
  const l = goods(f), u = k.u, top = k.h - 262 * u, end = k.h - 44 * u, rest = top + 92 * u, wide = Math.min(300 * u, (R - L) / l.length), x0 = L + ((R - L) - wide * l.length) / 2, H = k.f(PEOPLE[f].hand);
  return l.map((g, i) => { const x = x0 + wide * i + 16 * u; return { g, x, wide, top, ...thread([...rope(H, x, top), [x, end]], end - rest, g, u) }; });
}
// one line through the points P with its bead. below: px from its end to the rest
export function thread(P, below, g, u) {
    const D = [0]; for (let j = 1; j < P.length; j++) D.push(D[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); const all = D.at(-1), r = all - below;
    const at = (s) => { let j = 1; while (j < D.length - 1 && D[j] < s) j++; const q = clip((s - D[j - 1]) / (D[j] - D[j - 1])); return [P[j - 1][0] + (P[j][0] - P[j - 1][0]) * q, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * q]; };
    const up = Math.max(0, r - 26 * u), down = all - r, cut = (a, b) => [at(a), ...P.filter((_, j) => D[j] > a && D[j] < b), at(b)].map((q, j) => `${j ? 'L' : 'M'}${f1(q[0])} ${f1(q[1])}`).join('');
    // the place of an amount on its line, and the amount for a place of the pointer
    return { r, all, at, cut, of: (kg, m) => (kg >= 0 ? r - up * (m.give ? kg / m.give : 0) : r + down * (m.take ? -kg / m.take : 0)), near: (px, py, m) => { let best = r, low = Infinity; for (let s = r - up; s <= all; s += 1.5) { const q = at(s), d = Math.hypot(q[0] - px, q[1] - py); if (d < low) { low = d; best = s; } } const v = Math.abs(best - r) < 7 * u ? 0 : best < r ? (r - best) / up * m.give : -(best - r) / down * m.take; return Math.round(v / step(g)) * step(g); } };
}

// the name of somebody at the table, always beside the same head
function person(k, q, o) { const [x, y] = k.f(PEOPLE[q].at); k.ball(x, y, 62 * k.u); k.label({ id: q, at: [x, y, 46 * k.u], must: true, rank: 1, home: k.f(PEOPLE[q].name_at).slice(0, 2), fast: true, ...o }); }
// what somebody says, under the own name
const speech = (k, name, text) => { const p = [k.w * .19, 165 * k.u]; k.label({ id: 'says', at: [...p, 0], cls: 'big says', must: true, rank: 3, html: `<small class="own">${esc(name)}</small>“${esc(text)}”`, home: p, fast: true, loose: true }); };
export function market(k, V) {
  const { G } = V, f = V.pick || (V.pick = 'Halloran'), s = G.sum(V.tab), u = k.u, some = s.lines.length > 0;
  for (const q in PEOPLE) { const me = q === f, t = G.tab[q]; person(k, q, { act: `pick|${q}`, on: me, html: `<b>${esc(PEOPLE[q].name)}</b><small>${esc(PEOPLE[q].does)}</small>${Math.abs(t) >= 1 ? `<small class="${t > 0 ? 'own' : ''}">${esc(short(t))}</small>` : ''}` }); }
  k.ball(...k.f([.845, .36]).slice(0, 2), 90 * u); const say = V.line || TALK[f].hello; speech(k, PEOPLE[f].name, say);
  const lines = s.lines.map((l, i) => `<span>${l.kg > 0 ? 'You give' : 'You take'}</span><b>${amount(l.good, l.kg)} of ${GOODS[l.good].name.toLowerCase()} <span class="grey" data-live="line${i}">${cr(l.cr)}</span></b>`).join(''), pays = Object.entries(s.by).map((q) => pay(q, V.tab));
  k.frame({
    tl: `<h1>The market</h1>${act('back', 'Back to the pier', { link: true })}`, tr: V.top(), bl: V.ship(),
    br: some ? `${V.said()}<h2>The deal</h2><div class="deal">${lines}</div><div class="way2" role="radiogroup" aria-label="How you settle the difference"><button role="radio" aria-checked="${!V.tab}" data-do="tab|0">Pay in credits</button><button role="radio" aria-checked="${!!V.tab}" data-do="tab|1">Keep a tab</button></div>${pays.map((t, i) => `<p data-live="pay${i}">${esc(t)}</p>`).join('')}<p class="grey">${V.tab ? `No money moves. Every ${cr(FAVOR)} on a tab is one favor, yours or theirs.` : `The Guild keeps ${pct(SHARE)} of what’s paid in money.`}</p>${s.why ? `<p class="bad">${esc(s.why)}</p>` : ''}${act('shake', 'Shake on it', { off: !!s.why })}`
      : `${V.said()}<h2>${esc(PEOPLE[f].name)}</h2><p>${esc(owed(f, G.tab[f]))}. A favor from ${the(f)}: ${esc(PEOPLE[f].gives.replace(/^(You|A|They|What) /, (w) => w.toLowerCase()))}.</p><p><b>Pull a bead up to give, down to take.</b></p>`,
  });
  const B = k.root.getBoundingClientRect(), L = k.corner.bl.getBoundingClientRect().right - B.left + 26 * u, R = k.corner.br.getBoundingClientRect().left - B.left - 20 * u, l = ropes(k, f, L, R); V.ropes = l; k.balls.push(...l.map((q) => [q.x + q.wide * .4, q.top + 110 * u, 90 * u]));
  k.more = l.map(({ g, x, wide, top }) => `<div class="col wall" style="left:${f1(x + 26 * u)}px;top:${f1(top + 18 * u)}px;width:${f1(wide - 44 * u)}px"><h2>${GOODS[g].name}</h2><p data-live="rate.${g}">${price(G, g)}</p><p class="grey" data-live="trend.${g}">${trend(G, g)}</p><p class="grey" data-live="have.${g}">${G.plan[g] < 0 || !G.hold[g] ? theirs(G, g) : have(G, g)}</p><p class="${G.plan[g] < 0 ? 'foe' : 'own'}" data-live="doing.${g}">${doing(G, g)}</p></div>`).join('');
  beads(k, V, f, l);
}
// what the beads move: the table of the station, or the deck in open space, also from the inventory
export const desk = (V) => (V.place === 'deck' || (V.place === 'hold' && V.from === 'deck') ? V.deck : V.G);
// the lines and their beads. They are kept while a bead is held, so the pointer never loses it
export function beads(k, V, f, l) {
  const T = desk(V), u = k.u, key = `${f}|${k.w}|${k.h}|${f1(l[0].x)}`;
  if (V.beadKey !== key || !k.hands.firstChild) { V.beadKey = key; k.hands.innerHTML = l.map(({ g, x, r, all, at, cut }) => `<path class="rope back" d="${cut(0, all)}"/><path class="rope" d="${cut(0, all)}"/><path class="rope full" data-full="${g}"/><path class="rope run" data-run="${g}"/><path class="notch" d="M${f1(at(r)[0] - 9 * u)} ${f1(at(r)[1])}h${f1(18 * u)}"/><g class="bead" tabindex="0" role="slider" data-bead="${g}" aria-label="${nameOf(g)}" aria-orientation="vertical"><circle class="touch" r="${f1(26 * u)}"/><circle class="ball" r="${f1(13 * u)}"/><path d="M${f1(-5 * u)} ${f1(-19 * u)}l${f1(5 * u)} ${f1(-5 * u)}l${f1(5 * u)} ${f1(5 * u)}M${f1(-5 * u)} ${f1(19 * u)}l${f1(5 * u)} ${f1(5 * u)}l${f1(5 * u)} ${f1(-5 * u)}"/></g>`).join(''); }
  for (const { g, r, of, at, cut } of l) { const m = T.most(g), n = T.plan[g] || 0, s = of(n, m), [x, y] = at(s), e = k.hands.querySelector(`[data-bead="${g}"]`), way = n > 0 ? 'give' : n < 0 ? 'take' : ''; e.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`); e.setAttribute('class', `bead ${way} ${V.held === g ? 'held' : ''}`); for (const [a, v] of [['valuemin', -m.take], ['valuemax', m.give], ['valuenow', n], ['valuetext', doing(T, g) || 'Nothing']]) e.setAttribute(`aria-${a}`, v); for (const q of ['full', 'run']) { const p = k.hands.querySelector(`[data-${q}="${g}"]`); p.setAttribute('class', `rope ${q} ${way}`); p.setAttribute('d', n ? cut(Math.min(r, s), Math.max(r, s)) : 'M0 0'); } }
}
export function pull(k, V, g, kg) { desk(V).put(g, kg); if (V.place === 'market') V.line = mood(V.G, V.pick, V.tab); k.draw(); }
// the pointer and the keys on a bead
export function hold(k, V) {
  const el = k.hands, on = (q) => q.target.closest?.('[data-bead]'), put = (q) => { const B = k.root.getBoundingClientRect(), r = V.ropes.find((x) => x.g === V.held); if (r) pull(k, V, r.g, r.near(q.clientX - B.left, q.clientY - B.top, desk(V).most(r.g))); };
  el.addEventListener('pointerdown', (q) => { const b = on(q); if (!b) return; V.held = b.dataset.bead; el.setPointerCapture(q.pointerId); b.focus({ preventScroll: true }); q.preventDefault(); });
  el.addEventListener('pointermove', (q) => { if (V.held) put(q); }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { if (V.held) { V.held = null; k.draw(); } });
  el.addEventListener('keydown', (q) => { const b = on(q); if (!b) return; const g = b.dataset.bead, m = desk(V).most(g), n = desk(V).plan[g] || 0, big = (x) => Math.max(step(g), Math.round((x ? m.give : m.take) / 20 / step(g)) * step(g)), to = { ArrowUp: n + big(n >= 0), ArrowDown: n - big(n > 0), PageUp: n + 5 * big(1), PageDown: n - 5 * big(0), Home: m.give, End: -m.take, 0: 0, Delete: 0 }[q.key]; if (to == null) return; q.preventDefault(); pull(k, V, g, to); });
}
export function ticks(V) { const { G } = V, o = {}; if (V.place === 'hold') { for (const b of bays(V)) { o[`much.${b.id}`] = b.much; o[`tell.${b.id}`] = b.tell; } if (V.good) o.rate = asks(G, V.good); else o.all = cr(whole(V)); return o; } for (const g of goods(V.pick)) Object.assign(o, { [`rate.${g}`]: price(G, g), [`trend.${g}`]: trend(G, g), [`have.${g}`]: G.plan[g] < 0 || !G.hold[g] ? theirs(G, g) : have(G, g) }); const s = G.sum(V.tab); Object.entries(s.by).forEach((q, i) => { o[`pay${i}`] = pay(q, V.tab); }); s.lines.forEach((l, i) => { o[`line${i}`] = cr(l.cr); }); return o; }

// ---- the crew hall is the same table: each family brings one person that it stands up for, on a line of their own
export function hall(k, V) {
  const { G } = V, u = k.u, l = Object.keys(PEOPLE).map((f) => HANDS.find((h) => h.by === f && !(h.at && OPEN))).filter(Boolean), p = l.find((q) => q.id === V.pick), free = START.beds - G.crew, top = k.h - 262 * u, L = 220 * u, R = k.w - 620 * u, wide = Math.min(320 * u, (R - L) / l.length), near = [];
  for (const h of l) person(k, h.by, { act: `pick|${h.id}`, on: p === h, html: `<b>${esc(PEOPLE[h.by].name)}</b><small>speaks for ${esc(h.name.split(' ')[0])}</small>` });
  for (const h of HANDS.filter((q) => q.at && OPEN)) person(k, h.by, { act: `go|${h.at}`, on: false, html: `<b>${esc(PEOPLE[h.by].name)}</b><small>“Mine’s in the bar.”</small>` });
  l.forEach((h, i) => { const x = L + wide * i, P = [...rope(k.f(PEOPLE[h.by].hand), x, top), [x, k.h - 74 * u]], d = P.map((q, j) => `${j ? 'L' : 'M'}${f1(q[0])} ${f1(q[1])}`).join(''), mine = G.hired.includes(h.id), on = p === h; k.svg(`<path class="rope back" d="${d}"/><path class="rope${on || mine ? ' full' : ''}" d="${d}"/><circle class="spot" cx="${f1(x)}" cy="${f1(k.h - 74 * u)}" r="${f1(6 * u)}"/>`); k.balls.push([x + wide * .4, top + 90 * u, 90 * u]);
    near.push(`<button class="col wall" data-do="pick|${h.id}" aria-pressed="${on}" style="left:${f1(x + 6 * u)}px;top:${f1(top + 22 * u)}px;width:${f1(wide - 30 * u)}px"><b>${esc(h.name)}</b><small>${esc(h.job)}, level ${h.level}</small><small${mine ? ' class="own"' : ''}>${mine ? 'comes with you' : `asks ${cr(h.fee)}`}</small></button>`); });
  k.more = near.join(''); if (p) speech(k, p.name, p.says);
  return { p, free };
}

// ---- the inventory: the open hold of your ship. It shows what will be on board after the deal, and the bead of a chosen good does the same as at the table
const whole = (V) => BAYS.reduce((n, g) => { const kg = V.G.hold[g] - (desk(V).plan[g] || 0); return n + (kg > 0 ? V.G.worth(g, kg) : 0); }, 0), asks = (G, g) => `${price(G, g)}, ${trend(G, g)}`, arrow = (G, g) => { const t = trend(G, g)[0]; return t === 's' ? '' : ` ${t}`; };
const bays = (V) => BAYS.map((g) => { const { G } = V, T = desk(V), p = T.plan[g] || 0, n = G.hold[g] - p; return { id: g, name: GOODS[g].name, much: n ? amount(g, n) : 'none', tell: p ? doing(T, g) : G.hold[g] ? `${cr(G.worth(g, G.hold[g]))}${arrow(G, g)}` : `${price(G, g).replace(' credits', '')}${arrow(G, g)}`, cls: p > 0 ? 'own' : p < 0 ? 'foe' : '', level: Math.min(FULL, Math.ceil(n / GOODS[g].box)) }; });
export function cargo(k, V, back) {
  const { G, good: g } = V, T = desk(V), u = k.u, out = V.from === 'deck', docked = out || G.state === 'docked', taken = START.room - G.room() - Object.entries(T.plan).reduce((n, [q, kg]) => n + (q === 'nevenite' || q === 'money' ? 0 : kg), 0), p = g && (T.plan[g] || 0), where = out ? 'deck' : 'table'; inside(k, { bays: bays(V), pick: g });
  k.frame({ tl: `<h1>The hold</h1><p class="grey">What’s on board, and what all of it brings here</p>${back}`, tr: V.top(), bl: `<h2>${num((START.room - taken) / 1000)} t of room left</h2><p class="grey">${num(taken / 1000)} of ${num(START.room / 1000)} t are taken. Nevenite has a tank of its own.</p>`,
    br: !g ? `<h2 data-live="all">${cr(whole(V))}</h2><p>That’s what everything on board brings here today. ${docked ? 'Touch a good to sell it, or to buy more.' : 'You can sell it once you’re docked.'}</p>`
      : `<h2>${GOODS[g].name}</h2><p data-live="rate">${asks(G, g)}</p>${!docked ? '<p class="grey">You can trade once you’re docked.</p>' : p ? act('table', `Back to the ${where}`, { sub: doing(T, g) }) : G.hold[g] ? act('table|all', `Put it on the ${where}`, { sub: `${amount(g, G.hold[g])}, ${the(family(g))} buy it` }) : act('table', out ? 'Ask for it on the deck' : 'Buy it at the table', { sub: `${the(family(g))} sell it` })}` });
  if (!g || !docked) { k.hands.innerHTML = ''; V.beadKey = ''; V.ropes = []; return; }
  const s = spot(k, BAYS.indexOf(g)), x = s.x + s.w - 13 * u, l = [{ g, x, ...thread([[x, s.y - s.h + 6 * u], [x, s.y + 100 * u]], 100 * u, g, u) }]; V.ropes = l; beads(k, V, 'hold', l);
}
