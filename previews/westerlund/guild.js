// Market Street, one station of the Spacers Guild to click through (guild.html): pier, market, yard, crew hall, office. The rules: guild-port.js. The words and numbers: guild-data.js. The look: ff-kit.js
// One second here is one minute at the station. window.guild is there for the test
import { GOODS, JOB, PEOPLE, RANKS, ROUND, START, TALK, USED, VISITS } from './guild-data.js'; import { FAVOR, FEE, TRUST, Visit, family } from './guild-port.js'; import { PARTS } from './parts.js'; import { Kit, act, clip, esc, num } from './ff-kit.js';
import { SHOTS as BAKED } from './guild-shots.js'; import { hall as people, hears, hold, market, mood, ticks } from './guild-market.js'; import { cr, list, owed, pct, short, The, the, time } from './guild-words.js'; 
const FLAG = { spc: '#cf8f5a', uic: '#7f8cff', exu: '#8cc09a' }, OF = { spc: 'of the Guild', uic: 'of the UIC', exu: 'of the Union' }, idOf = (v) => v.name.toLowerCase().replace(/ /g, '-'), hours = (h) => `${h} ${h === 1 ? 'hour' : 'hours'}`;
const V = { G: new Visit(), place: 'berth', pick: null, tab: false, line: '', word: '', bad: false, fast: 0, met: {} }, first = { market: 'Halloran', yard: null, hall: null, office: 'job', berth: null }, SHOTS = { ...BAKED, market: { src: 'stills/pending/room-spc.jpg' } }; // the table has the picture that got its Yes
V.top = () => { const { G } = V, c = G.clock; return `<span>Day ${c.day}, <b data-live="time">${c.text}</b></span><span><b data-live="money">${cr(G.credits)}</b></span><span><span class="grey">Nevenite</span> <b data-live="nev">${num(G.hold.nevenite)}</b> of ${START.tank} kg</span>`; };
V.ship = () => { const { G } = V, used = START.room - G.room(); return `<h2>Jackal</h2><p class="grey">Your gunboat${G.state === 'asks' ? ', waiting off the pier' : ''}. ${G.crew} of ${START.beds} beds are taken, ${num(used / 1000)} of ${num(START.room / 1000)} t in the hold.</p>`; };
V.said = () => (V.word ? `<p class="said${V.bad ? ' bad' : ''}" role="status">${esc(V.word)}</p>` : '');
const back = () => act('back', 'Back to the pier', { link: true }), low = (t) => t[0].toLowerCase() + t.slice(1);

// ---- the pier: who is here, and the doors of the station
const cargo = (o) => list(Object.keys(o).map((g) => GOODS[g].name.toLowerCase())), leaves = (v) => time(v.once ? v.out - V.G.t : (((v.out - V.G.t) % ROUND) + ROUND) % ROUND);
// the doors of the station: name, what is there, the building in the picture, and where the words stand
const DOORS = [['market', 'Market', 'the four families trade here', [.583, .17], [.545, .068]], ['hall', 'Crew hall', 'people who look for a ship', [.427, .412], [.468, .335]], ['yard', 'Yard', 'your ship, and what’s broken', [.243, .548], [.105, .335]], ['office', 'Office', 'work, and who owes whom', [.85, .14], [.863, .115]]];
function berth(k) {
  const { G } = V, here = G.berths(), q = G.queue(), docked = G.state === 'docked', v = here.map((b) => b.ship).find((s) => s && idOf(s) === V.pick); k.shows([...(docked ? ['own'] : []), ...here.filter((b) => b.ship).map((b) => idOf(b.ship))]);
  const size = (id) => { const a = k.at(`${id}.nose`), b = k.at(`${id}.tail`); return a && b ? clip(Math.hypot(a[0] - b[0], a[1] - b[1]) * .22, 12, 90 * k.u) : 20; }, on = (id) => { const p = k.at(`${id}.mid`), r = size(id); if (p) k.ball(p[0], p[1], r * 1.2); return p && [p[0], p[1], r]; };
  for (const { ship: s } of here) { if (!s) continue; const id = idOf(s), p = on(id); if (!p) continue; if (V.pick === id) k.eye(p[0], p[1], p[2] * 1.3); k.label({ id, at: p, act: `pick|${id}`, on: V.pick === id, must: true, rank: 1, html: `<b class="who" style="--c:${FLAG[s.own]}">${esc(s.name)}</b><small>${esc(s.kind)}, leaves in <span data-live="out.${id}">${leaves(s)}</span></small>` }); }
  if (docked) { const p = on('own'); if (p) k.label({ id: 'own', at: p, must: true, rank: 2, html: `<b class="own">Jackal</b><small>your ship, ${G.crew} of ${START.beds} beds taken</small>` }); for (const [id, name, what, at, home] of DOORS) k.label({ id, at: [...k.f(at).slice(0, 2), 5 * k.u], home: k.f(home).slice(0, 2), fast: true, dot: true, act: `go|${id}`, must: true, rank: 3, cls: 'big', html: `<span class="door">${name}</span><small>${what}</small>` }); }
  else if (!here[0].ship) { const n = k.at('slot'); k.eye(n[0], n[1], 34 * k.u); k.label({ id: 'slot', at: [n[0], n[1], 34 * k.u], must: true, rank: 3, html: `<b class="own">Your berth</b><small>${q.wait ? esc(`after ${list(q.ahead.map((s) => s.name))}`) : 'it’s free now'}</small>` }); }
  const names = q.ahead.map((s) => s.name), text = v ? `<h2>${esc(v.name)}</h2><p>A ${esc(v.kind)} ${OF[v.own]}. Brings ${cargo(v.brings)}, takes ${cargo(v.takes)}. That moves the prices at the market.</p>` : docked ? `<h2>You’re docked</h2><p>${G.hold.nevenite < START.tank ? `You need ${num(START.tank - G.hold.nevenite)} kg more nevenite to fold home, and the market sells it.` : 'Your tank is full. You can fold home whenever you like.'}</p>` : q.wait ? `<h2>There’s a queue</h2><p>${esc(names[0])} is in your berth${names[1] ? `, and ${esc(names[1])} is next` : ''}.${G.first ? '' : ' The Hallorans run the dock. They can let you go first, if you’ll owe them a favor.'}</p><p>You came for nevenite. Without it your ship can’t fold home.</p>` : '<h2>Your berth is free</h2><p>The Guild asks everybody the same small fee.</p>';
  k.frame({ tl: `<h1>Market Street</h1><p class="grey">A station of the Spacers Guild</p>${docked || G.t > 1 ? act('over', 'Start this visit again', { link: true }) : ''}`, tr: V.top(), bl: docked ? '' : V.ship(),
    br: `${V.said()}${text}${V.fast ? act('', 'Waiting', { off: true, sub: 'an hour takes a few seconds' }) : docked ? act('go|market', 'Go to the market') : q.wait ? `${act('wait', 'Wait your turn', { sub: time(q.wait), live: 'wait' })}${G.first ? '' : act('skip', 'Go first, and owe the Hallorans one favor', { link: true })}` : act('dock', 'Dock', { sub: cr(FEE) })}` });
}

// ---- the yard: your ship, and each part that is broken
// each part in the picture (stills/guild/yard.jpg), and the free place beside the hull where its words stand: short lines, and none crosses another
const WORDS = {
  guns: [[.3513, .5163], [.355, .583]], top: [[.4825, .3271], [.298, .400]], lasers: [[.546, .181], [.482, .080]], cells: [[.5056, .3663], [.436, .545]],
  guard: [[.55, .4268], [.530, .492]], sensor: [[.7306, .2011], [.805, .128]], rads: [[.7358, .3615], [.817, .405]], drive: [[.8165, .2883], [.852, .262]],
};
function yard(k) {
  const { G } = V, hurt = G.places.filter((p) => p.hurt), all = hurt.reduce((n, p) => n + G.bill(p.id).cr, 0), can = G.covers(), p = V.pick && G.place(V.pick), c = p && G.bill(p.id), sum = can.reduce((n, id) => n + G.bill(id).cr, 0), long = Math.max(0, ...can.map((id) => G.bill(id).h)); k.shows(hurt.map((q) => q.id));
  for (const q of G.places) { const [at, home] = WORDS[q.id], a = k.f(at), r = clip(k.px(k.shot.at[q.id]) * k.shot.at[q.id][3], 13 * k.u, 60 * k.u); k.eye(a[0], a[1], r, V.pick === q.id ? '' : q.hurt ? 'bad' : 'dim'); k.label({ id: q.id, at: [a[0], a[1], r], act: `pick|${q.id}`, on: V.pick === q.id, home: k.f(home).slice(0, 2), fast: true, must: true, rank: q.hurt ? 2 : 1, html: `<b>${esc(q.name)}</b>${q.hurt ? `<small class="bad">${pct(q.hurt)} broken</small>` : '<small>works</small>'}` }); }
  const guard = p?.id === USED.place, buy = guard && G.guard === 'guard' ? `<p>Everything works. The Castellanes have two second-hand parts that fit here:</p>${USED.list.map((o) => act(`swap|${o.part}`, `Swap it for the ${low(PARTS[o.part].name)}${G.offer(o.part) < 0 ? ` and get ${cr(-G.offer(o.part))} back` : `, ${cr(G.offer(o.part))}`}`, { link: true, sub: o.why, off: G.offer(o.part) > G.credits })).join('')}<p class="grey">They work ${pct(USED.works)} as well as new ones. Your old one stays here.</p>` : '';
  const detail = !p ? (hurt.length ? `<h2>${hurt.length} parts are broken</h2><p>All of it costs ${cr(all)}. ${can.length === hurt.length ? 'You can pay that.' : `Your money covers ${can.length} of them.`}</p>` : '<h2>Nothing is broken</h2><p>She’s as good as the day you got her.</p>') : `<h2>${esc(guard ? PARTS[G.guard].name : p.name)}</h2>${p.hurt ? `<p>${pct(p.hurt)} broken. The Castellanes need ${hours(c.h)} for it.</p>` : buy || '<p>It works. Nothing to do here.</p>'}`;
  const main = p?.hurt ? `${act(`fix|${p.id}`, 'Repair it', { sub: `${cr(c.cr)}, ${hours(c.h)}`, off: c.cr > G.credits })}${c.cr <= FAVOR * 1.2 ? act(`night|${p.id}`, 'Let their night crew do it, and owe them one favor', { link: true }) : ''}` : !p && can.length ? act('fix|all', can.length === hurt.length ? 'Repair everything' : 'Repair as much as you can pay', { sub: `${can.length === hurt.length ? '' : `${can.length} of ${hurt.length} parts, `}${cr(sum)}, ${hours(long)}` }) : '';
  k.frame({ tl: `<h1>The yard</h1><p class="grey">The Castellanes work here</p>${back()}`, tr: V.top(), br: `${V.said()}${detail}${main}` });
}

// ---- the crew hall: the same table. Here the families bring people, not goods
function hall(k) {
  const { G } = V, { p: h, free } = people(k, V), first_ = h?.name.split(' ')[0];
  k.frame({ tl: `<h1>The crew hall</h1><p class="grey">Each family brings somebody it trusts</p>${back()}`, tr: V.top(),
    br: !h ? `${V.said()}<h2>Four people look for a ship</h2><p>You have ${free} free ${free === 1 ? 'bed' : 'beds'}. Touch a name to hear them out.</p>` : `${V.said()}<h2>${esc(h.name)}</h2><p>${esc(h.job)}, level ${h.level}. ${esc(h.traits.map((t, i) => (i ? t : t[0].toUpperCase() + t.slice(1))).join(', '))}.</p>${G.hired.includes(h.id) ? '<p class="own">They’re coming with you.</p>' : `${act(`hire|${h.id}`, `Hire ${first_}`, { sub: `${cr(h.fee)} now, then ${num(h.pay)} a year`, off: h.fee > G.credits || !free })}${h.fee > FAVOR * 1.2 ? '' : act(`vouch|${h.id}`, `Let ${the(h.by)} pay that, and owe them one favor`, { link: true })}`}` });
}

// ---- the office: the whole station, whose sail is whose, and one mission
// the sail of each family in the picture, and where its name stands: over it, in the sky
const SAILS = { Halloran: [[.18, .325], [.110, .245]], Adeyemi: [[.31, .290], [.245, .205]], Varga: [[.44, .250], [.376, .172]], Castellane: [[.57, .262], [.515, .185]] }, JOBS = { job: [[.586, .640], [.592, .612]], rule: [[.067, .560], [.030, .615]] };
function office(k) {
  const { G } = V, f = PEOPLE[V.pick] && V.pick, rule = V.pick === 'rule', r = G.rank(); for (const q in PEOPLE) { const [at, home] = SAILS[q]; k.label({ id: q, at: [...k.f(at).slice(0, 2), 6 * k.u], home: k.f(home).slice(0, 2), fast: true, act: `pick|${q}`, on: f === q, must: true, rank: 1, html: `<b class="who" style="--c:${PEOPLE[q].color}">${The(q)}</b><small${G.tab[q] >= 1 ? ' class="own"' : ''}>${esc(Math.abs(G.tab[q]) < 1 ? PEOPLE[q].do : short(G.tab[q]))}</small>` }); }
  const at = (id) => ({ id, at: [...k.f(JOBS[id][0]).slice(0, 2), 5 * k.u], home: k.f(JOBS[id][1]).slice(0, 2), fast: true, dot: true }); k.label({ ...at('job'), act: 'pick|job', on: V.pick === 'job', must: true, rank: 3, cls: 'big', html: `One mission<small>${G.job ? 'you took it' : 'the Hallorans ask'}</small>` }); k.label({ ...at('rule'), act: 'pick|rule', on: rule, must: true, rank: 2, html: '<b>Forbidden here</b><small>what the Guild never forgives</small>' });
  const n = f ? G.favors(f) : 0, text = f ? `<h2>${The(f)}</h2><p>${esc(PEOPLE[f].name)} speaks for them. ${esc(owed(f, G.tab[f]))}.</p><p>One favor from them: ${esc(low(PEOPLE[f].gives))}. They won’t let you owe more than ${TRUST}.</p><p class="grey">${n > 0 ? 'It’s yours to ask for when you need it.' : `Bring them ${cargo(Object.fromEntries(Object.keys(GOODS).filter((g) => family(g) === f).map((g) => [g, 1])))} on a tab, and they’ll owe you.`}</p>${G.tab[f] <= -1 ? act(`even|${f}`, 'Pay what you owe', { sub: cr(-G.tab[f]), off: -G.tab[f] > G.credits }) : ''}`
    : rule ? '<h2>Nobody gets left out there</h2><p>You may carry what you like, nobody looks. But don’t kill, don’t hold people, don’t rob the dead.</p><p class="grey">They’ve got no prison. If you do it, no port of the four families opens to you again.</p>'
      : `<h2>${esc(JOB.name)}</h2><p>${esc(JOB.text)}</p><p>${G.told ? `Irena Varga: “It’s <b>${low(RANKS[r.rank][0])}</b>: ${RANKS[r.rank][1]}. ${esc(JOB.known)}”` : `Maud Halloran: “I’d call it <b>${low(RANKS[r.rank][0])}</b>: ${RANKS[r.rank][1]}. But I’m only ${pct(JOB.sure)} sure of that. ${esc(JOB.why)}”`}</p>${G.job ? '<p class="own">It’s yours. It begins when you leave.</p>' : act('take', 'Take it', { sub: `pays ${cr(JOB.pay)}, if you’re there in two days` })}${G.told ? '' : act('ask', 'Ask the Vargas what they know, and owe them one favor', { link: true })}`;
  k.frame({ tl: `<h1>The office</h1><p class="grey">Four families run this station</p>${back()}`, tr: V.top(), br: `${V.said()}${text}` });
}

// ---- what a press does
const DRAW = { berth, market: (k) => market(k, V), yard, hall, office };
const tell = (r) => { V.word = r.say || ''; V.bad = !r.ok; if (r.ok) k.root.dispatchEvent(new CustomEvent('done')); return r; }, words = () => { V.word = ''; V.bad = false; };
function go(place, at) { if (V.place === place) return; V.place = place; V.pick = first[place]; V.line = place === 'market' ? hears(V) : ''; V.beadKey = ''; words(); k.hands.innerHTML = ''; k.more = ''; k.go(place === 'hall' ? 'market' : place, at); k.draw(); (place === 'berth' ? k.corner.br : k.corner.tl).querySelector('button')?.focus({ preventScroll: true }); }
const DO = {
  go: (p) => { const d = DOORS.find((q) => q[0] === p); go(p, d && V.place === 'berth' ? k.f(d[3]) : null); }, back: () => { if (V.place === 'berth') { V.pick = null; k.draw(); } else if (V.place === 'yard' && V.pick || V.place === 'hall' && V.pick) { V.pick = null; words(); k.draw(); } else go('berth'); },
  pick: (id) => { V.pick = V.pick === id && V.place !== 'market' && V.place !== 'office' ? null : id; V.line = V.place === 'market' ? hears(V) : ''; words(); k.draw(); }, over: () => { V.G = new Visit(); V.pick = null; V.fast = 0; V.met = {}; words(); k.draw(); },
  wait: () => { V.fast = V.G.queue().wait; words(); k.draw(); }, skip: () => tell(V.G.skip()), dock: () => { if (tell(V.G.dock()).ok) V.word = ''; V.pick = null; },
  tab: (x) => { V.tab = x === '1'; V.line = mood(V.G, V.pick, V.tab) || V.line; }, shake: () => { const r = tell(V.G.shake(V.tab)); if (r.ok) { V.line = TALK[V.pick][V.tab && r.sum.by[V.pick]?.net > 0 ? 'owes' : 'done']; V.word = V.tab ? 'It’s on the tab. The goods are on their way.' : 'The goods are on their way.'; } },
  fix: (id) => { const r = tell(V.G.repair(id === 'all' ? V.G.covers() : [id])); if (r.ok) V.pick = null; }, night: (id) => { const r = tell(V.G.night(id)); if (r.ok) V.pick = null; }, swap: (p) => tell(V.G.swap(p)),
  hire: (id) => tell(V.G.hire(id)), vouch: (id) => tell(V.G.hire(id, true)), take: () => { if (tell(V.G.take()).ok) V.word = ''; }, ask: () => { tell(V.G.ask()); if (!V.bad) V.word = ''; }, even: (f) => tell(V.G.settle(f)),
};
const k = new Kit(document.querySelector('#guild'), { shots: SHOTS, make: (kit) => DRAW[V.place](kit), act: (name, ...a) => { const f = DO[name]; if (!f) return; f(...a); k.draw(); live(); } });
hold(k, V);

// ---- the clock. Each second new numbers, and a new picture only when a ship came or went
let who = '', last = performance.now();
const now = () => V.G.berths().map((b) => b.ship?.name || (b.mine ? '-' : '')).join() + V.G.queue().ahead.length + !!V.fast + !V.G.queue().wait; // a new text of the frame is needed when one of these changes
function live() { const { G } = V, o = { time: G.clock.text, money: cr(G.credits), nev: num(G.hold.nevenite), wait: time(G.queue().wait) }; for (const b of G.berths()) if (b.ship) o[`out.${idOf(b.ship)}`] = leaves(b.ship); if (V.place === 'market') Object.assign(o, ticks(V)); k.live(o); }
export function pass(min) { V.G.run(min); if (V.fast) V.fast = Math.max(0, V.fast - min); const n = now(); if (n !== who) { who = n; if (!V.held && V.place === 'berth') k.draw(); } live(); }
let timer = 0; const beat = () => { const t = performance.now(), dt = Math.min(2, (t - last) / 1000); last = t; if (!document.hidden && !V.still) pass(V.fast ? Math.min(V.fast, 1) : dt); timer = setTimeout(beat, V.fast ? 90 : 1000); };
k.go('berth'); k.draw(); live(); timer = setTimeout(beat, 1000);
for (const s of Object.values(SHOTS)) { const i = new Image(); i.src = s.src; } // the next picture is there when you go
window.guild = { V, k, pass, live, DO, hold: (on) => { V.still = on; }, get timer() { return timer; } };
