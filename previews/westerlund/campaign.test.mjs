// Tests of the nine campaigns and the 20 backgrounds. No three.js. Run: node --test campaign.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, current, waiting, options, choice, finish, stage, show, asPlay, play, tick, sample, faults, fight, holds, names, read, mission, isShip, ACCEPTS, ACTS, SKILLS, NEED, LINKS, HITS, POWERS } from './campaign.js';
import { BACKGROUNDS, SANDBOX_ONLY } from './backgrounds.js';
import { STORIES } from './campaigns.js';
import { MISSIONS, PLAY } from './training.js';
import { fits } from './tags.js';
import { RELATIONS } from './quests.js';
import { sampleWorld } from './quest-world.js';
import { newRun, start, steps, open, found, failed, lose, wrecked } from './run.js';
import { fresh, next as nextRun } from './runsave.js';
import { searchLinks, seatLink, settle } from './campaign-search.js';
import { newHunt, holding } from './hunt.js';
import { game } from './leaders-try.mjs';
import { isMe, head } from './leaders.js';
import { FACTION } from './leaders-data.js';

const FACTIONS = POWERS.filter((f) => f !== 'xft'), ALL = Object.values(STORIES).flatMap((s) => Object.values(s.missions)), OWN = Object.keys(BACKGROUNDS).filter((k) => BACKGROUNDS[k].faction);
const nexts = (m) => [m.next].flat(1).map((x) => (Array.isArray(x) ? x[1] : x)).filter(Boolean), opts = (m) => choice(m)?.options || [];
// each way that a player can end a mission
const results = (s) => { const m = current(s); if (m.moments) { const n = m.moments.filter((x) => !x.only || x.only === s.bg).length; return m.results.map((r) => ({ moments: Array.from({ length: n }, (_, i) => i < r.from) })); } const c = options(s).filter((o) => o.open); return [...(choice(m) ? c.map((o) => ({ choice: o.i })) : [{}]), { ok: false }]; };
// what a later condition can read. Two states that agree here have the same future. Money, crew, hull and days are not in it, because no condition may read them
const READ = new Set(ALL.flatMap((m) => [...[m.next].flat(1).flatMap((x) => (Array.isArray(x) ? names(x[0]) : [])), ...(m.also || []).flatMap((x) => (Array.isArray(x) ? names(x[0]) : [])), ...opts(m).flatMap((o) => names(o.if))]));
const NUM = [...READ].filter((n) => n.includes('.')), FLAG = [...READ].filter((n) => !n.includes('.'));
// which names can still be read from a mission on
const later = new Map(); const reach = (id, seen = new Set()) => { if (seen.has(id)) return seen; seen.add(id); const m = mission(id); for (const n of [...nexts(m), ...opts(m).map((o) => o.go).filter(Boolean)]) reach(n, seen); return seen; };
const live = (id) => { if (!later.has(id)) { const s = new Set(); for (const k of reach(id)) { const m = mission(k); for (const x of [m.next].flat(1)) if (Array.isArray(x)) names(x[0]).forEach((n) => s.add(n)); for (const o of opts(m)) names(o.if).forEach((n) => s.add(n)); for (const x of m.also || []) if (Array.isArray(x)) names(x[0]).forEach((n) => s.add(n)); } later.set(id, s); } return later.get(id); };
const key = (s) => { const l = s.end ? new Set() : live(s.at); return JSON.stringify([s.at, s.of, s.turned, s.body, s.leads, s.end, s.claim > 4 ? 4 : s.claim, s.tier, NUM.filter((n) => l.has(n)).map((n) => read(s, n)), FLAG.filter((n) => l.has(n) && s.set[n]), Object.entries(s.pairs).filter(([, v]) => v === 'peace').map(([k]) => k)]); };
const walked = new Map();
function walk(bg) {
  if (walked.has(bg)) return walked.get(bg); const seen = new Map(), missions = new Map(), taken = new Set(), also = new Set(), ends = new Set(), led = new Set(), peace = [], first = begin({ bg, seed: 1 }), todo = [first]; seen.set(key(first), first); let stuck = 0;
  while (todo.length) {
    const s = todo.pop(); if (s.end) { ends.add(`${s.leads || 'nobody'}/${s.end}`); if (s.leads) led.add(`${s.leads}/${s.body}`); continue; }
    const m = current(s); assert.ok(m, `${bg}: ${s.at} does not exist`); if (!missions.has(m.id)) missions.set(m.id, s); (m.also || []).forEach((x, i) => { if (holds(s, x[0])) also.add(`${m.id}/${i}`); }); for (const [a, b] of m.war || []) if (s.pairs[[a, b].sort().join('|')] === 'peace') peace.push(`${m.id} ${a} ${b}`);
    if (choice(m) && !options(s).some((o) => o.open)) stuck++;
    for (const r of results(s)) { const n = finish(s, r); assert.notEqual(n, s, `${bg}: ${m.id} does not go on`); if (r.choice !== undefined) taken.add(`${m.id}/${r.choice}`); const k = key(n); if (!seen.has(k)) { seen.set(k, n); todo.push(n); } }
  }
  const out = { states: seen.size, missions, taken, also, ends, led, peace, stuck }; walked.set(bg, out); return out;
}

test('20 backgrounds: 9 factions with 2 each and 2 only for a sandbox, and each row is complete', () => {
  assert.equal(Object.keys(BACKGROUNDS).length, 20); assert.equal(SANDBOX_ONLY.length, 2); for (const f of FACTIONS) assert.equal(OWN.filter((k) => BACKGROUNDS[k].faction === f).length, 2, f);
  for (const [k, b] of Object.entries(BACKGROUNDS)) {
    assert.ok(isShip(b.ship), `${k}: ${b.ship}`); assert.ok(b.name && b.who && b.reason && b.place && b.strength.text && b.burden.text && Object.keys(b.mods).length + (b.debt > 0) >= 2, k) /* the coordinator, 2026-12-24: the burden of a debt is the debt itself, 2% a month for all (LEND), and no number of the row */; assert.ok(b.money >= 0 && b.debt >= 0 && b.crew >= 0, k);
    for (const x of Object.keys(b.skills)) assert.ok(SKILLS.includes(x), `${k}: ${x}`); for (const f of Object.keys(b.standing)) assert.ok(POWERS.includes(f), `${k}: ${f}`); for (const x of [b, ...Object.values(b.families || {})].flatMap((q) => Object.keys(q.leaders))) { const [f, q] = x.split('/'), G = FACTION[f]; assert.ok(G.seats.some(([id]) => id === q) || Object.keys(G.families || {}).some((n) => n.toLowerCase() === q), `${k}: ${x}`); } if (b.faction) assert.ok(ACCEPTS[b.faction].includes(b.body), k);
    for (const x of Object.values(b.families || {})) assert.ok(isShip(x.ship) && Object.keys(x.leaders).length, k);
  }
});
test('strength and burden are real: without them the numbers of the same play are others', () => {
  const one = (bg, turn) => { let s = begin({ bg, seed: 3 }); for (let i = turn; i < 80 && !s.end && current(s); i++) { const m = current(s), o = options(s).filter((x) => x.open); s = finish(s, m.moments ? { moments: m.moments.map((_, j) => j % 2 === 0) } : i % 5 === 3 ? { ok: false } : { choice: o[i % o.length]?.i }); } return JSON.stringify([s.money, s.debt, s.crew, s.hull, s.days, s.standing, s.skills, begin({ bg }).claim, fight(s)]); }, line = (bg) => [0, 1, 2, 3].map((t) => one(bg, t)).join();
  for (const k of OWN) { const b = BACKGROUNDS[k], full = b.mods, all = line(k); for (const x of Object.keys(full)) { const { [x]: _, ...rest } = full; b.mods = rest; const without = line(k); b.mods = full; assert.notEqual(without, all, `${k}: ${x} changes nothing`); } }
  assert.ok(new Set(OWN.map(line)).size === OWN.length);
});
test('the sandbox starts, with each background, and has no campaign without a faction', () => {
  for (const k of SANDBOX_ONLY) { const s = begin({ bg: k, seed: 2 }); assert.equal(s.mode, 'sandbox'); assert.equal(current(s), null); assert.deepEqual(options(s), []); assert.equal(finish(s, {}), s); }
  assert.throws(() => begin({ bg: 'nobody' })); assert.throws(() => begin({ bg: 'spc.born', family: 'nobody' }));
  const four = Object.keys(BACKGROUNDS['spc.born'].families).map((family) => begin({ bg: 'spc.born', family })); assert.equal(new Set(four.map((s) => JSON.stringify([s.ship, s.skills, s.leaders]))).size, 4);
});
test('no mission has a mistake of the writer', () => { for (const m of ALL) assert.deepEqual(faults(m), [], m.id); });
test('each faction has all parts of a campaign, and two ways in', () => {
  for (const f of FACTIONS) { const s = STORIES[f]; assert.ok(s, `no story for ${f}`); const l = Object.values(s.missions); for (const a of ACTS) if (!(a === 'join' && f === 'asi')) assert.ok(l.some((m) => m.act === a), `${f}: no ${a}`); assert.equal(l.filter((m) => m.act === 'war').length >= 4, true, f); assert.ok(s.claim && s.voice);
    const [a, b] = OWN.filter((k) => BACKGROUNDS[k].faction === f), way = (k) => { const out = []; let id = s.open[k]; while (mission(id).act === 'open') { out.push(mission(id)); id = nexts(mission(id)).at(-1); } return out; }, A = way(a), B = way(b); assert.ok(A.length >= 5 && B.length >= 5, f);
    const mine = (x, y) => x.filter((m) => !y.includes(m)), does = (l) => JSON.stringify(l.flatMap((m) => m.steps.map((q) => [q.do, q.until?.map((u) => u[0])]))); assert.ok(mine(A, B).length >= 2 && mine(B, A).length >= 2, `${f}: own first missions`); assert.notEqual(does(mine(A, B)), does(mine(B, A)));
    const battle = l.find((m) => m.act === 'battle'); for (const [k, w] of [[a, A], [b, B]]) { const taught = new Set(w.flatMap((m) => m.teaches || [])), asks = battle.moments.filter((x) => !x.only || x.only === k); assert.ok(asks.length >= 6, k); for (const x of asks) assert.ok(taught.has(x.skill), `${k}: the battle asks for "${x.skill}", and nobody taught it`); assert.ok(asks.length >= battle.results[0].from); assert.ok(opts2(f).some((o) => JSON.stringify(o.if || '').includes(k)), `${k} has no option of its own`); }
    const r = battle.results; assert.ok(r[0].debt <= r[1].debt && r[1].debt < r[2].debt && r[0].ship !== r[2].ship && (r[0].crew > r[2].crew || ['mma', 'asi'].includes(f)), `${f}: a bad battle costs`); }
});
const opts2 = (f) => Object.values(STORIES[f].missions).flatMap(opts);
test('the first missions of No More Beyond are those of training.js, word for word', () => {
  for (const m of MISSIONS) { const s = mission(`nmb.${m.id}`); assert.equal(s.title, m.title); assert.equal(s.goal, m.goal); assert.equal(s.twist, m.twist); assert.deepEqual(asPlay(s), { ...PLAY[m.id], craft: `nmb/${PLAY[m.id].craft}` }); } assert.equal(mission('nmb.fight').moments.length, 9);
  let s = begin({ bg: 'nmb.pilot' }); for (const m of MISSIONS) { assert.equal(s.at, `nmb.${m.id}`); s = finish(s, m.id === 'fight' ? { moments: Array(9).fill(true), ship: 'nmb/start3' } : {}); } assert.equal(s.ship, 'nmb/start3');
});
test('every campaign can be walked from each background to each ending, without a dead end', () => {
  let states = 0; const line = [];
  for (const k of OWN) { const w = walk(k), own = BACKGROUNDS[k].faction, doors = new Set([...w.missions.values()].flatMap((s) => opts(current(s)).filter((o) => o.go).map((o) => o.go.split('.')[0]))); states += w.states; line.push(`${k} ${w.states}`);
    assert.equal(w.stuck, 0, k); assert.deepEqual(w.peace, [], `${k}: a war that the player ended is back`);
    for (const e of ['leave', 'stay']) { assert.ok(w.ends.has(`nobody/${e}`), `${k}: nobody/${e}`); if (k !== 'asi.envoy') assert.ok(w.ends.has(`${own}/${e}`), `${k} never leads ${own} and ${e}`); }
    const turns = [...w.ends].map((e) => e.split('/')[0]).filter((f) => f !== 'nobody' && f !== own); assert.ok(new Set(turns).size >= 2, `${k} can lead only ${[...new Set(turns)]} of the others`); assert.ok(!turns.includes('asi') && !w.ends.has('xft/leave')); if (k === 'asi.envoy') assert.ok(!w.ends.has('asi/stay')); }
  console.log(`# reachable states: ${states}: ${line.join(', ')}`);
});
test('nobody writes for nothing: each mission, option and extra line is reached by somebody', () => {
  const W = OWN.map(walk), none = []; for (const m of ALL) { if (!W.some((w) => w.missions.has(m.id))) none.push(m.id); opts(m).forEach((o, i) => { if (!W.some((w) => w.taken.has(`${m.id}/${i}`))) none.push(`${m.id}: "${o.text}"`); }); (m.also || []).forEach((x, i) => { if (!W.some((w) => w.also.has(`${m.id}/${i}`))) none.push(`${m.id}: "${x[1]}"`); }); }
  assert.deepEqual(none, []);
});
test('leadership comes only by the certain choices, and once at most a change of faction', () => {
  for (const m of ALL) for (const o of opts(m)) { if (o.seat) { assert.ok(names(o.if).includes('ready'), m.id); assert.equal(m.act, 'lead'); } if (o.go) { assert.ok(m.act === 'war' && o.go.endsWith('.join'), m.id); } }
  for (const k of OWN) { let s = begin({ bg: k }); while (!s.end) { const m = current(s), o = options(s).filter((x) => x.open && !opts(m)[x.i].claim && !opts(m)[x.i].go); s = finish(s, m.moments ? { moments: [] } : o.length ? { choice: o[0].i } : { ok: false }); } assert.equal(s.leads, null, `${k} leads without a claim`); }
  assert.ok(NEED.own > NEED.other); const no = { ...LINKS, seat: () => ({ ok: false, why: 'Not today.' }) }; let s = { ...begin({ bg: 'nmb.pilot' }), at: 'nmb.general-meeting', claim: 9 }; assert.equal(finish(s, { choice: 0 }).leads, 'nmb'); const was = s; s = finish(s, { choice: 0 }, no); assert.deepEqual(s, { ...was, refused: { true: 'Not today.' } }); assert.ok(!options(s)[0].open && options(s)[0].why === 'Not today.' && options(s)[1].open); assert.equal(finish(s, { choice: 0 }), s); let z = { ...begin({ bg: 'asi.splinter' }), at: 'asi.one', claim: 9 }; z = finish(z, { choice: 0 }, { ...LINKS, seat: ({ how }) => ({ ok: how === 'apart', why: 'No.' }) }); assert.ok(!options(z)[0].open && options(z)[1].open, 'one refusal does not close the other way'); assert.equal(finish(z, { choice: 1 }).leads, 'asi');
});
test('a change of faction works for each body that can make it', () => {
  const pairs = new Set(); for (const k of OWN) for (const s of walk(k).missions.values()) for (const [i, o] of opts(current(s)).entries()) if (o.go) { const n = finish({ ...s, turned: false, set: { ...s.set }, skills: Object.fromEntries(SKILLS.map((x) => [x, 9])), standing: Object.fromEntries(POWERS.map((f) => [f, 5])) }, { choice: i }); if (n.at !== o.go) continue; assert.ok(ACCEPTS[n.of].includes(n.body), `${k} with a ${n.body} body goes to ${n.of}`); assert.equal(n.claim, 0); pairs.add(`${s.of}>${n.of}`); }
  const to = new Set([...pairs].map((p) => p.split('>')[1])); for (const f of FACTIONS) if (f !== 'asi') assert.ok(to.has(f), `nobody can go over to ${f}`); assert.ok(!to.has('asi'));
  for (const k of OWN) for (const l of walk(k).led) { const [f, body] = l.split('/'), must = { mma: 'meta', cng: 'digital', jsn: 'cyber', asi: 'machine' }[f]; assert.ok(!must || must === body, `${k} leads ${f} in a ${body} body`); }
  console.log(`# ways to another faction: ${[...pairs].sort().join(', ')}`);
});
test('each playable mission can be won through the runner, and lost by three mistakes', () => {
  let n = 0; for (const m of ALL) { const p = asPlay(m, { ship: 'x' }); if (!p.steps.length) continue; n++;
    let r = play(); for (const s of p.steps) { const v = sample(s.until, p.fail.filter((f) => f.back <= r.step)); assert.ok(v, `${m.id}: ${s.say}`); assert.equal(tick(p, r, {}), r); r = tick(p, r, v); assert.equal(r.slips, 0, `${m.id}: the good way is a mistake at "${s.say}"`); assert.ok(p.actors[s.at] || m.needs[s.at].startsWith('model:@'), `${m.id}: ${s.at}`); } assert.ok(r.done, m.id);
    const wrong = sample([p.fail.find((f) => f.back === 0).when]); r = play(); for (let i = 0; i < 3; i++) { r = tick(p, r, wrong); assert.equal(tick(p, r, wrong), r, 'one long mistake is one mistake'); assert.equal(r.slips, i + 1); if (i < 2) r = tick(p, r, {}); } assert.ok(r.lost && !r.done, m.id); assert.equal(tick(p, r, sample(p.steps[0].until)), r);
    const head = /faction:(mma|cng|asi|xft)/; for (const s of p.steps) for (const [k, , v] of s.until) if (k === 'hit') { assert.ok(HITS.includes(v)); if (v.startsWith('bridge')) assert.ok(!head.test(m.needs[s.at]), `${m.id}: ${s.at} has no bridge`); } }
  console.log(`# playable missions: ${n} of ${ALL.length}`);
});
test('the living world always has everybody: 40 worlds, right links, no second Sovereign, no gap in a text', () => {
  const worlds = Array.from({ length: 40 }, (_, i) => sampleWorld(i)); let made = 0, all = 0;
  const from = new Map(); for (const k of OWN) for (const [id, s] of walk(k).missions) if (!from.has(id)) from.set(id, s);
  for (const m of ALL) for (const w of worlds) {
    const s = from.get(m.id), q = show(s, m, w); assert.ok(q.ok, `${m.id}: ${q.why}`); const L = Object.values(q.cast); all += L.length; assert.equal(new Set(L).size, L.length, m.id); for (const [k, x] of Object.entries(m.needs)) { assert.ok(fits(q.cast[k], x), `${m.id} ${k}`); if (!w.things.includes(q.cast[k])) made++; } for (const [a, rel, b] of m.links || []) assert.ok(RELATIONS[rel](q.world, q.cast[a], q.cast[b]), `${m.id} ${a} ${rel} ${b}`);
    const text = [q.title, ...q.also, ...q.steps.flatMap((x) => [x.text, ...(x.options || []).flatMap((o) => [o.text, o.then])]), q.fail?.text || '', ...Object.values(q.lost).map((l) => l.text)].join(' '); assert.ok(!/[{}]|undefined|NaN|\b[a-z]+:[a-z@]+/.test(text), `${m.id}: ${text}`);
    for (const [k, v] of Object.entries(s.pairs)) if (v === 'peace') assert.notEqual(q.world.standing[k], 'war', m.id); for (const size of ['size:sovereign', 'size:seat']) for (const f of FACTIONS) { const n = (x) => x.things.filter((t) => t.faction === f && t.tags.includes(size)).length; assert.ok(n(q.world) <= Math.max(1, n(w)), `${m.id}: two of ${size} ${f}`); }
  }
  console.log(`# roles that the living world did not have: ${(100 * made / all).toFixed(0)}%`);
});
test('whole campaigns with the real search: wrecks and lost keys only delay the end', () => {
  for (let seed = 0; seed < 40; seed++) for (const k of OWN) {
    const run = newRun(seed); let search = start(), n = seed * 7 + k.length, waits = 0; const r = () => ((n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), links = { ...LINKS, ...searchLinks(run, () => search) }; let s = { ...begin({ bg: k, seed }), money: 0, debt: 500000 };
    for (let i = 0; i < 3000 && !s.end; i++) {
      const thread = waiting(s, links); if (thread) { waits++; assert.equal(finish(s, { choice: 0 }, links), s, 'nobody finishes while the search is open'); const x = open(run, search).find((y) => y.thread === thread) || open(run, search)[0]; search = r() < .3 ? failed(run, search, x.id, x.source.n) : found(run, search, x.id, x.source.n); if (waits === 5) search = wrecked(run, search); if (waits === 9) { const key = steps(run).find((y) => y.carried && search.done.includes(y.id)); if (key) search = lose(run, search, key.id); } continue; }
      const m = current(s), o = options(s).filter((x) => x.open); s = finish(s, m.moments ? { moments: m.moments.map(() => r() < .5) } : r() < .2 ? { ok: false } : { choice: o[Math.floor(r() * o.length)]?.i }, links);
    }
    assert.ok(s.end, `${k}, seed ${seed}: ${s.at}`); assert.ok(waits >= 7 && s.money >= 0 && s.crew >= 0 && s.hull > 0);
  }
});
test('New Game+: the save starts a stronger world with other wars, and the story still goes through', () => {
  const save = nextRun(nextRun(fresh(), { points: 40, campaign: true }), { points: 29, campaign: true }); for (const k of OWN) { const s = begin({ bg: k, seed: 5, save }); assert.equal(s.run, 3); assert.equal(s.points, save.points); assert.ok(fight(s).strength > 1 && Object.keys(s.pairs).length && s.events.length); }
  for (const k of OWN) for (let seed = 0; seed < 12; seed++) { let s = begin({ bg: k, seed, save }), i = seed; while (!s.end) { const m = current(s); for (const [a, b] of m.war || []) assert.equal(stage(s, m, sampleWorld(seed)).standing[[a, b].sort().join('|')], 'war', m.id); const o = options(s).filter((x) => x.open); s = finish(s, m.moments ? { moments: [true] } : { choice: o[i++ % o.length]?.i }); } }
});
test('a state is plain data: saved and loaded in the middle, it goes on in the same way', () => {
  for (const k of OWN) { let a = begin({ bg: k, seed: 4 }), b = a, i = 0; while (!a.end) { b = JSON.parse(JSON.stringify(b)); assert.deepEqual(b, a); const m = current(a), o = options(a).filter((x) => x.open), r = m.moments ? { moments: [true, true, true] } : { choice: o[i++ % o.length]?.i }; a = finish(a, r); b = finish(b, r); } }
});
test('the texts keep the secret, and do not use worn words', () => {
  const claim = /(Demiurges|Xenoforms?|Forms?|Great Ones?|makers) (are|were|is|was|want|wants|wanted|came to|built this|made this) /, speaker = /["“”]|says|said|believes?|thinks?|thought|holds? that|story|stories/;
  const worn = /(chosen one|destiny|little did|shivers? down|time will tell|in the blink|deafening silence|calm before the storm|against all odds|heart of darkness|ultimate price|dead silence|a whisper of|tapestry|testament to)/i;
  for (const m of ALL) for (const t of [m.title, ...m.steps.map((x) => x.text), ...opts(m).flatMap((o) => [o.text, o.then]), ...(m.also || []).map((x) => x[1]), m.fail?.text || '', ...(m.moments || []).flatMap((x) => [x.moment, x.well, x.badly]), ...(m.results || []).map((r) => r.text)]) { assert.ok(!worn.test(t), `${m.id}: ${t}`); if (claim.test(t)) assert.ok(speaker.test(t), `${m.id} claims: ${t}`); assert.ok(t.length < 420, `${m.id} is too long (${t.length}): ${t}`); }
  const trail = ALL.filter((m) => m.act === 'trail'); for (const m of ALL.filter((x) => x.act === 'home')) for (const o of opts(m)) if (o.end === 'leave') assert.ok(!/behind the gate (is|are|there)/.test(o.then), m.id); assert.equal(trail.length, 2 * FACTIONS.length);
  const seen = new Map(); for (const m of ALL) for (const o of opts(m)) { assert.ok(!seen.has(o.then), `${m.id} and ${seen.get(o.then)} say the same`); seen.set(o.then, m.id); }
});
test('the real leaders give the seat: for the own faction, for a newcomer and for the splinter', () => {
  const at = Object.fromEntries(FACTIONS.map((f) => [f, Object.values(STORIES[f].missions).find((m) => opts(m).some((o) => o.seat)).id])), body = { mma: 'meta', cng: 'digital', jsn: 'cyber', asi: 'machine' };
  const sit = (bg, f, i) => { const { C, war } = game({ seed: 3, of: BACKGROUNDS[bg].faction, mode: 'campaign' }).day(3), s = finish({ ...begin({ bg }), at: at[f], of: f, claim: 9, body: body[f] || begin({ bg }).body }, { choice: i }, { ...LINKS, ...seatLink(C, war) }); assert.equal(s.leads, f, `${bg} in ${f}`); assert.equal(C.office?.f, f); return C; };
  for (const f of FACTIONS) { const n = opts(mission(at[f])).findIndex((o) => o.seat), bg = f === 'asi' ? 'asi.splinter' : OWN.find((k) => BACKGROUNDS[k].faction === f); sit(bg, f, n); if (f !== 'asi') sit(OWN.find((k) => opts(mission(at[BACKGROUNDS[k].faction])) && Object.values(STORIES[BACKGROUNDS[k].faction].missions).some((m) => opts(m).some((o) => o.go === `${f}.join`))), f, n); }
  assert.ok(isMe(head(sit('asi.splinter', 'asi', 0), 'asi'))); assert.ok(!isMe(head(sit('asi.splinter', 'asi', 1), 'asi')));
});
test('what the player did with the work of the trail reaches the hunt', () => { for (const [work, holds] of [['keep', true], ['give', false], ['leave', false]]) { const H = newHunt(); settle(H, { work, of: 'uic' }, 'door', 9); assert.equal(holding(H), holds); assert.equal(H.friend, work === 'give' ? 'uic' : null); } });
test('each effect that an option can write changes the state, and a war of the story stays after every result', () => {
  const kinds = { crew: (a, b, o) => b.crew === o.crew, ship: (a, b, o) => b.ship === o.ship && b.hull === 100, body: (a, b, o) => b.body === o.body, work: (a, b, o) => b.work === o.work, claim: (a, b, o) => b.claim === a.claim + o.claim, set: (a, b, o) => [o.set].flat().every((k) => b.set[k]), learn: (a, b, o) => Object.keys(o.learn).every((k) => b.skills[k] > a.skills[k]), end: (a, b, o) => b.end === o.end, seat: (a, b) => b.leads === b.of, go: (a, b, o) => b.at === o.go && b.turned, war: (a, b, o) => o.war.every((p) => b.pairs[[...p].sort().join('|')] === 'war'), peace: (a, b, o) => o.peace.every((p) => b.pairs[[...p].sort().join('|')] === 'peace') }, seen = new Set();
  for (const m of ALL) for (const [i, o] of opts(m).entries()) { const bg = OWN.find((k) => [o.if].flat(2).includes(k)) || OWN.find((k) => BACKGROUNDS[k].faction === m.faction), a = { ...begin({ bg }), at: m.id, claim: 5, body: { mma: 'meta', cng: 'digital', jsn: 'cyber', asi: 'machine' }[m.faction] || 'baseline', set: Object.fromEntries(names(o.if).filter((n) => JSON.stringify(o.if).includes(n) && !JSON.stringify(o.if).includes(`!${n}`)).map((n) => [n, true])), skills: Object.fromEntries(SKILLS.map((k) => [k, 5])), standing: Object.fromEntries(POWERS.map((f) => [f, 5])) }, b = finish(a, { choice: i }); assert.notEqual(b, a, `${m.id}/${i}`); for (const [k, good] of Object.entries(kinds)) if (o[k] !== undefined) { seen.add(k); assert.ok(good(a, b, o), `${m.id}/${i}: ${k}`); } }
  assert.deepEqual([...seen].sort(), Object.keys(kinds).sort());
  for (const m of ALL) if (m.war) for (const r of [{ ok: false }, { moments: [] }]) if (!!m.moments === !!r.moments) { const s = finish({ ...begin({ bg: OWN.find((k) => BACKGROUNDS[k].faction === m.faction) }), at: m.id }, r); for (const p of m.war) assert.equal(s.pairs[[...p].sort().join('|')], 'war', m.id); }
});
test('a world that is kept from mission to mission does not lose the things of an earlier one', () => {
  for (const k of OWN) { let s = begin({ bg: k, seed: 2 }), w = sampleWorld(7), i = 0; const kept = new Map(); while (!s.end) { const m = current(s), q = show(s, m, w); assert.ok(q.ok, m.id); w = q.world; assert.equal(new Set(w.things.map((t) => t.id)).size, w.things.length, `${m.id}: an id two times`); for (const [id, name] of kept) assert.equal(w.things.find((t) => t.id === id)?.name, name, `${m.id} replaced ${id}`); for (const t of Object.values(q.cast)) kept.set(t.id, t.name); const o = options(s).filter((x) => x.open); s = finish(s, m.moments ? { moments: [true, true, true] } : { choice: o[i++ % o.length]?.i }); } }
});
