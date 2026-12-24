// The referee of the second round. Claude wrote it; AG runs it and does not change it. Each test is a fault that a player meets, found on 7f618a5e.
// Run, from the root of the repo: node --test docs/reviews/2026-12-23-antigravity-handoff/referee.test.mjs    (THREE_DIR as in README.md, section 2)
// Green here is not the end: REPAIRS.md also asks for a proof in a browser, because these tests press no button.
import test from 'node:test'; import assert from 'node:assert/strict';
const W = new URL('../../../previews/westerlund/', import.meta.url), get = (f) => import(new URL(f, W));
const { create } = await get('game-systems.js'), { gather, ready, told, fighter } = await get('play-world.js'), { Melee, shipOrders } = await get('melee.js'), { trial, turns, asked, autoOrders } = await get('play-choice.js'), { Eyes } = await get('play-plan.js'), { HULLS } = await get('intel-data.js'), { share } = await get('game-arena.js');
const small = (w) => Object.keys(w.ships).filter((s) => w.ships[s].own !== 'me' && w.ships[s].state === 'fit' && HULLS[w.ships[s].hull]?.cls === 0);
// a fight of a ships of the player against b others, all at the place of the player
function meet(seed, a, b, more = {}) { const g = create({ seed }), w = g.w, me = w.me.ship, at = w.me.at, l = small(w), own = [me, ...l.slice(0, a - 1)], foe = l.slice(a - 1, a - 1 + b); for (const s of own) w.ships[s].own = 'me'; for (const s of [...own, ...foe]) w.ships[s].at = at; assert.ok(g.x('test').fight({ sides: [own, foe], place: at, ...more })); const S = g.setup(fighter); return { g, S, q: ready(S), own, foe }; }

test('B1: the numbers for Auto and Flee exist in a fight of more than two ships', () => {
  for (const [a, b] of [[1, 2], [1, 3], [2, 2]]) for (let seed = 1; seed <= 4; seed++) for (const how of ['auto', 'flee']) { const { q } = meet(seed, a, b), id = { ...q.place, ships: q.all.map((s) => s.hull), ready: q.all, teams: q.teams }; let r; assert.doesNotThrow(() => { r = turns(trial(id, q.all, how, asked(id, 1, 1, { skill: .5 }))); }, `${a} against ${b}, seed ${seed}, ${how}`); assert.equal(typeof r.good, 'boolean'); }
});
test('B2: only ships that are here come into the fight: no escort in another star system, no ship in the yard', () => {
  const g = create({ seed: 5 }), w = g.w, me = w.me.ship, far = Object.keys(w.places).find((p) => w.places[p].system !== w.places[w.me.at].system), l = small(w); for (const s of l.slice(0, 3)) w.ships[s].own = 'me';
  w.ships[l[0]].at = far; w.sys.crew.captains[l[0]] = { do: 'escort' }; w.ships[l[1]].at = w.me.at; w.ships[l[1]].state = 'yard'; w.ships[l[2]].at = w.me.at; w.sys.crew.captains[l[2]] = { do: 'escort' };
  const own = gather(w, [[me], [l[3]]], w.me.at).sides[0]; assert.ok(!own.includes(l[0]), 'the escort in another star system'); assert.ok(!own.includes(l[1]), 'the ship in the yard'); assert.ok(own.includes(l[2]), 'the escort that is here');
});
test('B3: a friend who comes late is not lost on the way into the fight', () => {
  const g = create({ seed: 3 }), w = g.w, l = small(w), at = w.me.at; assert.ok(g.x('test').fight({ sides: [[w.me.ship], [l[0]]], place: at, late: [{ id: l[1], team: 0, come: { turn: 2 } }] })); assert.ok(JSON.stringify(w.fight).includes(`"${l[1]}"`));
});
// people outside, as the fight leaves them
function out(choice, mate = false) {
  const { g, S, q, own } = meet(14, 2, 2), b = new Melee(q.all, { seed: 4, at: q.place.at, teams: q.teams, sims: false }), was = b.sides.map(share);
  const put = (k, i) => { const m = b.sides[k].crew[i]; m.out = { who: `${k}:${m.id}`, id: m.id, side: k, fleet: b.sides[k].ship.fleet, kind: 'person', value: 0, alive: true, suit: true, t: 0, end: 9999, part: 0, p: [0, 0, 0], v: [0, 0, 0], is: 'adrift' }; m.state = 'down'; m.wake = Infinity; b.out.push(m.out); };
  put(2, 0); put(2, 1); if (mate) put(1, 0); b.beat(b.sides[2], 'arms', 'x', 0); b.beat(b.sides[3], 'arms', 'x', 0); b.choice = [{ do: choice }]; const r = told(b, S, was, g.systems); g.end(r); return { r, mate: own[1], save: g.save() };
}
test('B4: each choice for the people outside changes the world in its own way', () => { const save = out('save').save; for (const c of ['ransom', 'exchange', 'recruit', 'ignore', 'shoot']) assert.notEqual(out(c).save, save, `${c} gives the same world as save`); });
test('B5: "leave nobody alive" never kills the own people', () => { const { r, mate } = out('shoot', true); assert.ok(!r.dead?.[mate]?.length && !(r.dead?.[mate] > 0), `dead on the own second ship: ${JSON.stringify(r.dead)}`); });
test('B6: the crew of the second ship gets its own deeds, not those of the first ship', async () => {
  const { newShip } = await get('game-me.js'), { fought } = await get('deeds.js'); let asked = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const g = create({ seed }), w = g.w, me = w.me.ship, at = w.me.at, mate = newShip(g.x('me'), at); g.drain(); const foe = small(w).slice(0, 2); for (const s of foe) w.ships[s].at = at; g.x('test').fight({ sides: [[me, mate], foe], place: at }); const S = g.setup(fighter), q = ready(S), b = new Melee(q.all, { seed: q.place.seed, at: q.place.at, teams: q.teams, rocks: q.place.rocks, sims: false }), was = b.sides.map(share), eyes = new Eyes();
    for (let i = 0; i < 30 && !b.over; i++) b.turn(b.sides.map((s, k) => (s.end ? [] : k ? shipOrders(b, k, { style: 'full', cover: null }).orders : autoOrders(b, (v, B) => eyes.see(v, B)))));
    const did = told(b, S, was, g.systems).ships[mate]?.crew?.did; if (JSON.stringify(fought(b.log, 0)) === JSON.stringify(fought(b.log, 1))) continue; asked++; assert.notDeepEqual(did, fought(b.log, 0), `seed ${seed}`);
  } assert.ok(asked, 'no fight in which the two ships did different things');
});
// the page of the player
const quiet = () => { const g = create({ seed: 1 }); g.days(10); if (g.w.fight) g.auto(); g.w.sys.me.meet = null; return g; };
test('P1: the urgent lines show the open scene of a rival, in the form that the view really has', async () => { const { clear } = await get('clear.js'), v = quiet().view(); assert.ok(v.rivals && !Array.isArray(v.rivals.scene)); v.rivals = { ...v.rivals, scene: { id: 'a', name: 'Mara Voss', line: 'You left me there.', why: 'You left Mara Voss at Calder on day 12.', choices: ['take', 'more'] } }; assert.ok(clear(v).some((l) => /Mara Voss/.test(`${l.says} ${l.cause}`))); });
test('P2: a cause is the cause: no news about people or pay for gas, no farm for fuel', async () => {
  const { clear } = await get('clear.js'), v = quiet().view(); v.crew.news = [{ day: v.day - 1, say: 'Payday: 1,500 of 1,500 credits paid.' }, { day: v.day - 2, say: 'Mara Voss comes on board.' }]; Object.assign(v.crew.crew, { mood: .4, mutiny: 0, debt: 0 }); v.supply = { ...v.supply, empty: [], makers: [], stores: [{ id: 'gas', name: 'Reactor gas', share: .1, days: 4 }] };
  for (const l of clear(v)) { const s = `${l.says} ${l.cause}`; if (/gas/i.test(s)) assert.doesNotMatch(s, /Mara Voss|Payday/); if (/mood|unhappy|morale/i.test(s)) assert.doesNotMatch(s, /1,500 of 1,500/); assert.notEqual(l.says, l.cause); }
  v.supply = { ...v.supply, empty: ['fuel'], stores: [], makers: [{ name: 'Farm', on: false, why: 'It has no ice.' }] }; for (const l of clear(v).filter((q) => /fuel/i.test(q.says))) assert.doesNotMatch(l.cause || '', /Farm/);
});
test('P3: no sentence for the player holds an internal id', async () => {
  const g = quiet(), x = g.x('test'), me = g.w.me.ship, D = g.w.sys.pirates.deals ??= (await get('pirates-deals.js')).freshDeals(), raw = /\b(exu|spc|nmb|gfd|jsn|mma|cng|uic|asi|xft|pir)\b|\by\d+\./; x.make(me, 'parts', 5000); D.hot[me] = { parts: { gfd: 5000 } }; D.dens.q = { ship: me, hex: 'y1.b1:3,0', known: true, sold: false, day: 1 };
  for (const [act, o] of [['dispose', { good: 'parts', how: 'return' }], ['den', { group: 'q', how: 'sell' }]]) { const a = g.act('pirates', act, o); assert.ok(a.ok, `${act}: ${a.why}`); const s = a.said || a.says || a.why || ''; assert.ok(s, `${act} says nothing`); assert.doesNotMatch(s, raw); }
});
test('P4: a saved module promises only what a fight really does', async () => { const g = quiet(), x = g.x('test'), h = Object.keys(HULLS).find((k) => HULLS[k].fleet === 'nmb' && HULLS[k].cls === 2), s = x.ship({ hull: h, own: 'nmb', at: g.w.me.at, crew: 9 }); x.lose(s, 'a test'); g.drain(); g.w.sys.me.meet = null; assert.ok(g.act('salvage', 'survey', { ship: s }).ok); g.w.sys.me.meet = null; const l = g.ask('salvage', 'modules', { ship: s }) || []; assert.ok(l.length); for (const m of l) assert.doesNotMatch(`${m.gain} ${m.perk}`, /after a shutdown|jump is ready|propellant/i, m.name); });
test('P5: each part has a group in the hub, and no mission has a mistake', async () => { const { PARTS } = await get('parts.js'), H = await get('hub-data.js'); for (const id in PARTS) assert.ok(H.CATEGORIES[H.OF[PARTS[id].kind]], `${id}: ${PARTS[id].kind}`); const { faults } = await get('campaign.js'), S = await get('campaigns.js'), seen = new Set(), bad = []; const walk = (o, d = 0) => { if (!o || typeof o !== 'object' || d > 7 || seen.has(o)) return; seen.add(o); if (Array.isArray(o.steps) && o.needs && faults(o).length) bad.push(o.id); for (const k in o) walk(o[k], d + 1); }; walk(S); assert.deepEqual(bad, []); });
test('T1: stolen goods, a den and a ransom have a control also when no pirate group is there', async () => {
  const { TABS } = await get('game-panels.js'), v = quiet().view(); v.pirates.met = null; v.me.meet = null; v.pirates.deals = { ...v.pirates.deals, hot: [{ good: 'parts', kg: 1000 }], dens: [{ group: 'g', hex: 'y1.b1:3,0', sold: false }], ransoms: [{ id: 'r1', faction: 'exu', people: 2, cr: 500, until: 999 }] };
  const page = TABS.map((t) => t.html(v, { form: {} })).join('\n'); for (const act of ['dispose', 'den', 'ransom']) assert.ok(page.includes(`x|pirates|${act}|`), `no control for ${act}`);
});
