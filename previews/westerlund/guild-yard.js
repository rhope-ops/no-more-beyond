// The yard of Market Street: your ship on the slip, what is broken on it, and the drydock. The rules: guild-port.js (repairs) and guild-dock.js (what goes in where). The look: ff-kit.js
// Touch a place and the camera goes near it; what fits lies along the lower edge. Or look at all they sell, take one thing, and the places that take it light up. All of it is a plan until the yard starts to work
import { FAVOR } from './guild-port.js'; import { FIT, KNOW, NEAR, SETTING, STOCK, called, lookOf, place } from './guild-dock.js'; import { PEOPLE } from './guild-data.js'; import { SECTION } from './guild-bar.js'; import { DOCK } from './dock-shots.js'; import { act, clip, esc, num } from './ff-kit.js'; import { cr, pct } from './guild-words.js';
const f1 = (x) => x.toFixed(1), hours = (h) => `${h} ${h === 1 ? 'hour' : 'hours'}`, SIX = 6;
// each place in the picture (stills/guild/yard.jpg), and the free place beside the hull where its words stand: short lines, and none crosses another
export const WORDS = {
  guns: [[.3513, .5163], [.300, .600]], top: [[.4825, .3271], [.298, .400]], lasers: [[.546, .192], [.470, .085]], beam: [[.619, .349], [.655, .520]], cells: [[.5056, .3663], [.405, .532]],
  guard: [[.541, .405], [.530, .492]], sensor: [[.7306, .2011], [.815, .128]], rads: [[.7358, .3615], [.817, .405]], drive: [[.8165, .2883], [.852, .262]],
  shield: [[.532, .291], [.350, .100]], bank: [[.648, .237], [.585, .070]], reactor: [[.699, .202], [.700, .085]],
};
// the pictures of the drydock join those of the station. Without them the yard only repairs
export const OPEN = DOCK.shelf.length > 0;
export function shots(S) { S.yard.cuts = { ...S.yard.cuts, ...Object.fromEntries(NEAR.flatMap((id) => Object.entries(DOCK.wide[id] || {}).map(([k, c]) => [`fit.${id}.${k}`, { ...c, lazy: true }]))) }; for (const id in DOCK.near) S[`near.${id}`] = { ...DOCK.near[id], cuts: Object.fromEntries(Object.entries(DOCK.near[id].cuts).map(([k, c]) => [k, { ...c, lazy: k !== 'hurt' }])) }; }
const price = (n) => (n < 0 ? `you get ${num(-n)}` : n ? cr(n) : 'an even swap'), effect = (l, all) => l.filter((w) => all || w.good).map((w) => `<p class="${w.good > 0 ? 'own' : w.good < 0 ? 'bad' : ''}">${esc(w.say)}</p>`).join('');

// the modules along the lower edge. l: pieces of the stock. price of one: with the old part given for it
function shelf(k, V, l, { title, on, press, extra = '', sub }) {
  const u = k.u, B = k.root.getBoundingClientRect(), L = 38 * u, R = k.corner.br.getBoundingClientRect().left - B.left - 26 * u, pages = Math.ceil(l.length / SIX), n = V.leaf = clip(V.leaf || 0, 0, pages - 1), wide = Math.min(230 * u, (R - L) / SIX), top = k.h - 268 * u;
  return `<div class="shelf wall" style="left:${f1(L)}px;top:${f1(top)}px;width:${f1(R - L)}px"><p class="head"><b>${esc(title)}</b>${pages > 1 ? `<button class="link" data-do="leaf|${(n + 1) % pages}">${n + 1 < pages ? `${Math.min(SIX, l.length - (n + 1) * SIX)} more` : 'Back to the first ones'}</button>` : ''}${extra}</p>
    <div class="row">${l.slice(n * SIX, n * SIX + SIX).map((q) => { const s = DOCK.shelf[q.i]; return `<button class="thing${s ? '' : ' plain'}" style="width:${f1(wide)}px" data-do="${press(q)}" aria-pressed="${on === q.i}">${s ? `<span class="pic2"><img alt="" src="${s.src}" style="width:${f1(clip(s.w / 640, .1, 1) * 2.3 * wide)}px"></span>` : ''}<b>${esc(called(q.part))}</b><small>${esc(sub(q))}</small></button>`; }).join('')}</div></div>`;
}
export function yard(k, V, back) {
  k.more = ''; const { G, dock: D } = V, hurtAt = (id) => G.places.find((p) => p.id === id)?.hurt || 0, id = V.pick, near = id && !V.film && k.shots[`near.${id}`], want = near ? `near.${id}` : 'yard';
  if (k.name !== want && !(k.name === 'yard' && !near)) k.go(want, near && k.name === 'yard' ? k.f(WORDS[id][0]).slice(0, 2) : null);
  const looks = Object.fromEntries(FIT.map((p) => [p.id, lookOf(p.id, D.at(p.id))])), broken = G.places.filter((p) => p.hurt && !(p.id in D.plan && D.changed(p.id) === 'fit')), fits = NEAR.filter((x) => looks[x] && k.shots.yard.cuts[`fit.${x}.${looks[x]}`]).map((x) => `fit.${x}.${looks[x]}`);
  if (V.film) { const F = V.film, at = F.ids[F.i]; k.shows([...G.places.filter((p) => p.hurt).map((p) => p.id), ...F.ids.slice(F.i + 1), ...fits]); k.frame({ tl: `<h1>${esc(place(at).name)}</h1><p class="grey">The Castellanes at work</p>`, tr: V.top(), br: `<p>${!F.at ? 'The crew gets ready.' : F.i < F.ids.length - 1 ? 'Click to see the next part, or press Esc to skip the rest.' : 'Click or press Esc to skip.'}</p>` }); return; }
  k.shows(near ? [looks[id] || (broken.some((p) => p.id === id) ? 'hurt' : '')].filter((x) => k.shot.cuts[x]) : [...broken.map((p) => p.id), ...fits]);
  if (id) one(k, V, id, near, back, hurtAt(id)); else all(k, V, back, broken);
}
// how the plan stands: the button that starts the work
const start = (V, s) => `${s.why ? `<p class="bad">${esc(s.why)}</p>` : ''}${act('build', s.n > 1 ? `Do ${s.n === 2 ? 'both' : `all ${s.n}`} changes` : 'Do the work', { sub: `${price(s.cr)}, ${hours(s.h)}`, off: !!s.why })}`;

// ---- one place, near
function one(k, V, id, near, back, hurt) {
  const { G, dock: D } = V, p = place(id), q = D.at(id), was = D.changed(id), s = D.sum(), l = D.goes(id), turns = D.turns(id), bill = hurt && was !== 'fit' ? G.bill(id) : null, name = q ? called(q.part, p.n) : 'Nothing', item = q && l.find((x) => x.i === q.i), odd = item?.odd;
  const at = near ? k.at(id) : k.f(WORDS[id][0]), r = clip(near ? k.px(k.shot.at[id]) * k.shot.at[id][3] * 1.5 : 26 * k.u, 14 * k.u, 170 * k.u); k.eye(at[0], at[1], r, bill ? 'bad' : ''); k.ball(at[0], at[1], r);
  // what the one who sells it says, at the thing itself
  if (was === 'fit' && item) k.label({ id: 'says', at: [at[0], at[1], r], must: true, rank: 3, home: k.f([.60, .20]).slice(0, 2), fast: true, html: `<small class="own">${esc(PEOPLE.Castellane.name)}</small>“${esc(item.say)}${odd ? ' And no other yard would weld it in here.' : ''}”` });
  const text = [bill ? `<p>${pct(hurt)} broken. The Castellanes need ${hours(bill.h)} for it.${G.bar.team === id ? ` ${esc(SECTION[id][0])} do half of the work, so it costs a quarter less.` : ''}</p>` : '', was === 'fit' && !q ? '<p>They weld a plate over the mount.</p>' : '', was === 'fit' && q && !D.knows(q.maker) ? `<p class="grey">Nobody on board knows how ${esc(KNOW[q.maker])} builds, so it gives you half.</p>` : ''].join('');
  const set = OPEN && turns.length > 1 ? `<div class="way2" role="radiogroup" aria-label="How it is set">${turns.map((t) => `<button role="radio" aria-checked="${q.set === t}" data-do="set|${t}">${SETTING[t].name}</button>`).join('')}</div><p class="grey">${esc(SETTING[q.set].say)}${id === 'guns' && q.part === 'rail' ? ' The barrels run through the bow, so that’s all the room they have.' : ''}</p>` : '';
  const main = s.n ? `${effect(D.words())}${start(V, s)}${was ? act(`undo|${id}`, was === 'fit' ? 'Keep the old one' : 'Leave it as it was', { link: true }) : ''}${bill ? act(`fix|${id}`, 'Only repair it', { link: true, sub: `${cr(bill.cr)}, ${hours(bill.h)}`, off: bill.cr > G.credits }) : ''}` : bill ? `${act(`fix|${id}`, 'Repair it', { sub: `${cr(bill.cr)}, ${hours(bill.h)}`, off: bill.cr > G.credits })}${bill.cr <= FAVOR * 1.2 ? act(`night|${id}`, 'Let their night crew do it, and owe them one favor', { link: true }) : ''}` : '';
  k.frame({ tl: `<h1>${esc(p.name)}</h1><p class="grey">${p.in ? 'Deep inside, so you can’t see it from here' : `${p.n > 1 ? `${NUM[p.n]} of them` : 'One place'} on your ship`}</p>${act('pick|', 'Back to the whole ship', { link: true })}`, tr: V.top(), br: `${V.said()}<h2>${esc(name)}</h2>${text}${set}${main}` });
  if (OPEN) k.more = shelf(k, V, l, { title: 'What could go in here', on: q?.i, press: (x) => `fit|${x.i}`, sub: (x) => price(D.cost(id, x) - D.worth(id)), extra: p.life || !q ? '' : `<button class="link" data-do="empty">Take it out${D.worth(id) ? ` and get ${num(D.worth(id))}` : ''}</button>` });
}
const NUM = { 2: 'Two', 5: 'Five' };

// ---- the whole ship
function all(k, V, back, broken) {
  const { G, dock: D } = V, shop = V.shop, hand = V.hand != null ? STOCK[V.hand] : null, takes = hand && D.takes(V.hand), s = D.sum(), rest = broken.reduce((n, p) => n + G.bill(p.id).cr, 0), can = G.covers(G.credits, broken.map((p) => p.id)), sum = can.reduce((n, id) => n + G.bill(id).cr, 0), long = Math.max(0, ...can.map((id) => G.bill(id).h));
  for (const p of FIT) { if (!OPEN && !G.places.some((x) => x.id === p.id)) continue; const q = D.at(p.id), [at, home] = WORDS[p.id], a = k.f(at), hurt = broken.find((x) => x.id === p.id)?.hurt, was = D.changed(p.id), yes = !takes || takes.includes(p.id), r = clip((p.in ? 15 : 22) * k.u, 10, 60); if (shop && !yes) continue;
    k.eye(a[0], a[1], r, was || takes ? '' : hurt ? 'bad' : 'dim'); k.label({ id: p.id, at: [a[0], a[1], r], act: takes ? `put|${p.id}` : `pick|${p.id}`, home: k.f(home).slice(0, 2), fast: true, must: true, rank: hurt || was ? 2 : 1, html: `<b>${esc(p.name)}</b><small class="${was ? 'own' : hurt && !takes ? 'bad' : ''}">${takes ? price(D.cost(p.id, hand) - D.worth(p.id)) : `${q ? esc(called(q.part, p.n)) : 'left empty'}${hurt ? `, ${pct(hurt)} broken` : ''}`}</small>` }); }
  const look = OPEN ? act('shop', 'See everything they sell', { link: true }) : '', plan = s.n ? `<h2>${s.n === 1 ? 'One change' : `${s.n} changes`} on your list</h2>${effect(D.words(), true)}${start(V, s)}<div class="way2">${look}${act('clear', 'Forget all of it', { link: true })}</div>${can.length ? act('fix|all', can.length === broken.length ? 'First repair what’s broken' : 'First repair what you can pay', { link: true, sub: `${cr(sum)}, ${hours(long)}` }) : ''}` : '';
  const fix = `${broken.length ? `<h2>${broken.length === 1 ? 'One part is broken' : `${broken.length} parts are broken`}</h2><p>All of it costs ${cr(rest)}. ${can.length === broken.length ? 'You can pay that.' : `Your money covers ${can.length} of them.`}</p>` : `<h2>Nothing is broken</h2><p>${OPEN ? 'Touch a part of your ship to change it.' : 'She’s as good as the day you got her.'}</p>`}${can.length ? act('fix|all', can.length === broken.length ? 'Repair everything' : 'Repair as much as you can pay', { sub: `${can.length === broken.length ? '' : `${can.length} of ${broken.length} parts, `}${cr(sum)}, ${hours(long)}` }) : ''}${look}`;
  const sale = hand ? `<h2>${esc(called(hand.part))}</h2><p>${esc(hand.say)}</p><p>${takes.length > 1 ? 'Touch the place where you want it.' : 'There’s one place for it.'}</p>${D.knows(hand.maker) ? '' : `<p class="grey">Nobody on board knows how ${esc(KNOW[hand.maker])} builds, so it gives you half.</p>`}` : '<h2>All they have today</h2><p>Take a thing and you’ll see where it could go. The Guild welds nearly anything in anywhere, as long as your Folder engine can lift it.</p>';
  k.frame({ tl: `<h1>The yard</h1><p class="grey">The Castellanes work here</p>${shop ? act('shop', 'Back to your ship', { link: true }) : back}`, tr: V.top(), br: `${V.said()}${shop ? sale : plan || fix}` });
  if (shop) k.more = shelf(k, V, STOCK, { title: 'What the Castellanes sell', on: V.hand, press: (x) => `hand|${x.i}`, sub: (x) => (x.used ? 'second-hand' : 'new') });
}
// ---- what a press does here. k: the kit. words(): forgets the last message
export const deeds = (k, V, { tell, words }) => ({
  shop: () => { V.shop = !V.shop; V.hand = null; V.leaf = 0; V.pick = null; words(); }, hand: (i) => { V.hand = V.hand === +i ? null : +i; words(); }, leaf: (n) => { V.leaf = +n; }, put: (id) => { const r = tell(V.dock.fit(id, V.hand)); if (r.ok) { V.shop = false; V.hand = null; V.pick = id; V.leaf = Math.max(0, Math.floor(V.dock.goes(id).findIndex((q) => q.i === V.dock.at(id)?.i) / SIX)); } },
  fit: (i) => { const id = V.pick; words(); if (V.dock.at(id)?.i === +i) V.dock.back(id); else tell(V.dock.fit(id, +i)); }, empty: () => { tell(V.dock.empty(V.pick)); }, set: (s) => { words(); tell(V.dock.setting(V.pick, s)); }, undo: (id) => { V.dock.back(id); words(); }, clear: () => { V.dock.clear(); words(); }, build: () => { if (tell(V.dock.build()).ok) { V.pick = null; V.leaf = 0; } },
});
