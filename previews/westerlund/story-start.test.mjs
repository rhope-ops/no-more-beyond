// The start with a background, as the player gets it: the loan, the crew, the ship, and what the start screen promises. Run: node --test previews/westerlund/story-start.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { TABS, said } from './game-panels.js';
import { readFileSync } from 'node:fs'; import { load as loadShip, save as saveShip } from './ship-rules.js'; import { BACKGROUNDS, promises } from './backgrounds.js'; import { WAGE } from './game-me.js';
import { SYSTEMS } from './game-systems.js'; import { looks } from './game-core.js'; import { Battle } from './battle.js'; import { fighter } from './play-world.js';
import { load as design } from './ship-rules.js'; import { bill } from './ship-yard.js'; import { FIRST } from './join-yard.js'; import { PARTS } from './parts.js'; import { CONTENT } from './content.js';

const begin = (bg, more = {}) => { const g = create({ seed: 3, guard: true }), a = g.act('story', 'begin', { bg, sandbox: true, ...more }); assert.ok(a.ok, a.why); return g; };
const begun = (g, bg) => { const a = g.act('story', 'begin', { bg, sandbox: true }); assert.ok(a.ok, a.why); };
const text = (g, id) => TABS.find((t) => t.id === id).html(g.view(), { form: {} }).replace(/<[^>]+>/g, ' ');

test('the lent nevenite goes with the player to a second ship: a sale there gives no free money', () => {
  const g = begin('gfd.heir'), x = g.x('test'), first = g.w.me.ship, lent = g.w.sys.story.loan.kg; assert.ok(lent > 100);
  const second = x.ship({ hull: 'gfd-A-craft3', name: 'Second', own: 'me', at: g.w.me.at, crew: 3, tags: ['can:fight', 'can:carry'] }); g.drain(); assert.ok(g.act('salvage', 'board', { ship: second }).ok); assert.equal(g.w.me.ship, second);
  const m = Math.floor(g.w.money.me); let all = 0; for (const ship of [second, first]) { if (g.w.me.ship !== ship) assert.ok(g.act('salvage', 'board', { ship }).ok); const kg = g.w.ships[ship].hold.nevenite || 0; if (kg >= 1) { const a = g.act('trade', 'sell', { good: 'nevenite', kg }); assert.ok(a.ok, a.why); all += a.kg; } }
  assert.ok(all > lent * .9, `${all} of ${lent} kg sold`); assert.ok(g.w.money.me <= m + 2, `${g.w.money.me - m} credits for lent nevenite`); assert.ok(g.balance() < 1e-9);
  // own nevenite on top of the loan is the player's: that part is paid
  const h = begin('gfd.heir'), y = h.x('test'); y.make(h.w.me.ship, 'nevenite', 200, 'test'); const n = h.w.money.me, a = h.act('trade', 'sell', { good: 'nevenite', kg: 200 }); assert.ok(a.ok && !a.kept && a.credits > 0); assert.equal(h.w.money.me, n + a.credits);
});
test('a sale of lent nevenite says what the employer keeps, and the Ship tab shows the loan', () => {
  const g = begin('none.trader'), m = g.w.money.me, lent = Math.floor(g.w.sys.story.loan.kg); assert.match(text(g, 'ship'), new RegExp(`Loan: ${lent.toLocaleString('en-US')} kg of nevenite`));
  const a = g.act('trade', 'sell', { good: 'nevenite', kg: 200 }); assert.ok(a.ok, a.why); assert.equal(g.w.money.me, m + a.credits, 'the answer says what the player got'); assert.ok(a.kept.credits > 0); assert.match(said('trade', 'sell', { ...a, good: 'nevenite' }), /Your employer keeps [\d,]+ credits, and you keep 0/);
  assert.equal(open(g.save()).w.sys.story.loan.kg, g.w.sys.story.loan.kg);
});
const idle = (g, days) => { for (const end = g.w.day + days; g.w.day < end;) { if (g.w.fight) g.end({ won: null }); if (g.w.sys.me.meet) g.w.sys.me.meet = null; if (g.view().crew.revolt) g.act('crew', 'answer', { how: 'fight' }); g.days(end - g.w.day); } };
test('each background starts with its own number of people, and nobody comes on board without a hire', () => {
  for (const bg in BACKGROUNDS) { const g = create({ seed: 3 }), n = BACKGROUNDS[bg].crew; g.act('story', 'begin', { bg, sandbox: true }); const s = g.w.me.ship, now = () => [g.w.ships[s].crew, g.view().crew.crew.n];
    assert.deepEqual(now(), [n, n], `${bg} at the start`); assert.equal(g.view().crew.waiting, 0, bg); g.x('test').pay(null, 'me', 1e5, 'test'); let last = n; for (const d of [12, 48]) { idle(g, d); if (g.w.me.ship !== s) break; assert.ok(now()[0] <= last, `${bg}: ${last} people, ${now()[0]} on day ${g.w.day}`); last = now()[0]; } assert.ok(g.balance() < 1e-9); }
});
test('the player has the body and the faction of the background, and the crew of the ship before stays behind', () => {
  const kind = { baseline: 'person', xeno: 'xeno', cyber: 'cyborg', digital: 'body', meta: 'tissue', machine: 'machine' };
  for (const bg of ['nmb.pilot', 'exu.officer', 'jsn.cadet', 'cng.old', 'mma.volunteer', 'asi.splinter', 'none.trader']) { const g = create({ seed: 3 }), old = new Set(g.view().crew.crew.people.id); begun(g, bg); const P = g.w.sys.crew.player, B = BACKGROUNDS[bg]; assert.equal(P.kind, kind[B.body], bg); assert.equal(P.faction, B.faction || 'nmb', bg); g.days(6); assert.equal(g.w.sys.crew.pods, null, bg); void old;
    g.w.sys.me.meet = null; if (g.w.fight) g.end({ won: null }); const next = g.x('test').ship({ hull: 'yard:small', own: 'me', at: g.w.me.at, crew: 4 }); g.drain(); assert.ok(!g.view().crew.news.some((q) => /old crew/.test(q.say)), bg); assert.equal(g.w.ships[next].crew, 4, bg); }
});
test('each background starts with full stores', () => {
  for (const bg in BACKGROUNDS) { const g = begin(bg); for (const q of g.view().supply.stores) assert.ok(q.share > .999, `${bg}: ${q.id} ${Math.round(q.share * 100)}%`); assert.ok(g.balance() < 1e-9, bg); }
});
// ---------- the first ship (the coordinator, 2026-12-24): a design of the yard, so the Yard, the walk through the ship and a refit know it
const STARTS = Object.keys(BACKGROUNDS).flatMap((bg) => [{ bg }, ...Object.keys(BACKGROUNDS[bg].families || {}).map((family) => ({ bg, family }))]);
test('each background starts with a ship that the Yard and the hub know, from the maker of its hull, and it is no free wealth', () => {
  const usual = bill(design(FIRST)).credits, d0 = create({ seed: 3 }).view().yard.design; assert.equal(d0, FIRST, 'the usual start does not change');
  for (const q of STARTS) { const name = `${q.bg} ${q.family || ''}`, B = BACKGROUNDS[q.bg], hull = B.families?.[q.family]?.ship || B.ship, g = begin(q.bg, q), v = g.view(), S = g.w.ships[g.w.me.ship]; assert.ok(v.yard.design && v.hub && S.home, `${name}: no Yard, no hub or no home`); assert.deepEqual(v.yard.check.faults, [], name); assert.equal(v.me.ship.size, 0, name); assert.equal(v.me.ship.lack, 0, `${name}: empty places at the start`);
    const d = design(v.yard.design), cost = bill(d).credits; assert.ok(cost <= usual + B.money, `${name}: a ship for ${cost} credits`); const maker = hull.includes('/') ? hull.slice(0, 3) : null; assert.ok(maker ? v.yard.fitted.length >= 3 && v.yard.fitted.every((m) => m.maker === maker) : !v.yard.fitted.length, `${name}: ${v.yard.fitted.map((m) => m.maker)}`);
    const has = new Set(d.parts.map(([id]) => PARTS[id].arm || PARTS[id].kind)), tags = CONTENT.find(([id]) => id === hull)?.[2] || ''; for (const [t, k] of [['arms:beam', 'beam'], ['has:greenhouse', 'green'], ['has:bay', 'bay'], ['has:shield', 'shield']]) if (tags.includes(t)) assert.ok(k === 'green' ? d.parts.some(([id]) => id === 'green') : has.has(k), `${name}: no ${k}`); if (/arms:rail( |$)/.test(tags)) assert.ok(has.has('rail'), `${name}: no rail gun`); assert.equal(open(g.save()).view().yard.fitted.length, v.yard.fitted.length); }
});
test('the first ship of each background can fight, also without a crew, and a fight ends well for the books', () => {
  for (const q of STARTS) { const name = `${q.bg} ${q.family || ''}`, g = begin(q.bg, q), x = g.x('test'), s = g.w.me.ship, n = g.w.ships[s].crew, foe = x.ship({ hull: 'yard:small', own: 'pir', at: g.w.me.at, crew: 4, mods: [FIRST] }); g.drain(); x.fight({ sides: [[s], [foe]], place: g.w.me.at });
    const S = g.setup((k) => fighter(k)), b = new Battle([S.sides[0][0].ship, S.sides[1][0].ship], { seed: 5, sims: false, record: true }), A = b.sides[0]; assert.ok(b.led(A), `${name}: nobody leads the ship`); for (const kind of ['reactor', 'drive']) assert.ok(A.P.some((p) => p.kind === kind && b.runs(A, p)), `${name}: no ${kind} runs`); const guns = A.P.filter((p) => p.arm || p.kind === 'missiles'); assert.ok(b.armed(A) && guns.length && guns.every((p) => b.runs(A, p)), `${name}: a gun without a hand`);
    const ships = looks(SYSTEMS, b, S); g.end({ won: 0, ships: structuredClone(ships) }); assert.equal(g.w.ships[s].crew, n, name); g.days(3); assert.ok(g.balance() < 1e-9, name); }
});
test('the first ship of each background makes one jump by a gate and feeds its crew', () => {
  let gates = 0; for (const q of STARTS) { const name = `${q.bg} ${q.family || ''}`, g = begin(q.bg, q), s = g.w.me.ship, n = g.w.ships[s].crew, ways = Object.entries(g.view().me.ways).filter(([, w]) => w.can), to = (ways.find(([, w]) => w.gates > 0) || ways[0])?.[0]; assert.ok(to, `${name} has no way`); gates += ways.some(([, w]) => w.gates > 0); assert.ok(g.act('me', 'go', { to, toll: true }).ok, name);
    for (let i = 0; i < 200 && g.w.ships[s].at !== to; i++) { if (g.w.fight) g.end({ won: null }); g.w.sys.me.meet = null; const v = g.view(); if (v.life?.ask) g.act('life', 'choose', { do: v.life.ask.choices.find((k) => k.ok).do }); else if (v.me.gate) g.act('me', 'gate', { how: 'pay' }); else if (v.me.trip) g.act('me', 'on'); else g.days(1); } assert.equal(g.w.ships[s]?.at, to, `${name} did not arrive`); assert.deepEqual(g.view().supply.empty, [], name); assert.equal(g.w.ships[s].crew, n, name); }
  assert.ok(gates > 12, `${gates} ways with a gate`);
});
// ---------- what the start screen promises works (the coordinator, 2026-12-24): prices, pay and debt
const rich = (g, n = 1e6) => { g.x('test').pay(null, 'me', n - g.w.money.me, 'test'); g.drain(); return g; };
test('prices and pay of the background work in both modes, and a discount makes no endless profit', () => {
  for (const sandbox of [true, false]) for (const bg of ['gfd.heir', 'spc.born', 'nmb.pilot', 'uic.leaver']) {
    const g = rich(begin(bg, { sandbox })), m = BACKGROUNDS[bg].mods, at = g.w.me.at, list = g.ask('trade', 'quote', { at, good: 'parts', kg: 1000 }), was = g.w.money.me, a = g.act('trade', 'buy', { good: 'parts', kg: 1000 }); assert.ok(a.ok, a.why); assert.equal(was - g.w.money.me, Math.ceil(list * (m.price || 1)), `${bg}: a load for ${list}`); assert.equal(-a.credits, was - g.w.money.me);
    const n = g.w.money.me; assert.ok(g.act('me', 'work').ok); g.w.sys.me.meet = null; assert.equal(g.w.money.me - n, WAGE * (m.pay || 1), `${bg}: pay for work`); assert.ok(g.balance() < 1e-9); }
  const g = rich(begin('spc.born')), was = g.w.money.me; for (const good of ['parts', 'plate', 'nevenite']) for (let i = 0; i < 40; i++) { const b = g.act('trade', 'buy', { good, kg: 300 }); if (!b.ok) break; const n = g.w.money.me, a = g.act('trade', 'sell', { good, kg: 300 }); if (!a.ok) { assert.match(a.why, /enough of it today/); break; } assert.equal(g.w.money.me, n + a.credits, 'the answer says what the player got'); } assert.ok(g.w.money.me <= was, `${g.w.money.me - was} credits from a circle`);
});
test('the debt grows 2% a month, the lender asks in a port, a missed payment costs standing, and only the third one brings a hunter', () => {
  const g = rich(begin('none.trader'), 1000), start = 140000, seen = []; g.hear = (e) => { if (['debt.ask', 'debt.missed'].includes(e.kind)) seen.push(e); }; const S = () => g.w.sys.story, stand = () => g.view().me.standing.spc.n; let hunter = null; const first = stand();
  for (let d = 1; d <= 140 && !hunter; d++) { if (g.w.fight) g.end({ won: null }); const M = g.w.sys.me.meet; if (M && M.ship === S().lender.ship) { hunter = { day: g.w.day, meet: { ...M } }; break; } g.w.sys.me.meet = null; g.days(1); if (g.w.day === 31) assert.equal(S().state.debt, start * 1.02); }
  assert.equal(seen.filter((e) => e.kind === 'debt.missed').length, 3); assert.ok(hunter && hunter.day >= 120, JSON.stringify(hunter)); assert.equal(hunter.meet.foe, true); assert.ok(stand() < first - 5, `standing ${first} and then ${stand()}`); assert.ok(g.balance() < 1e-9); const debt = S().state.debt; rich(g, 1e5); assert.ok(g.act('me', 'pay').ok); assert.equal(S().state.debt, debt - hunter.meet.asks); const ship = S().lender.ship; g.w.sys.me.meet = null; g.days(1); assert.ok(!g.w.ships[ship], 'the hunter flies home'); open(g.save());
});
test('who pays is left alone: any part at a port, and the Ship tab shows the debt with its buttons', () => {
  const g = rich(begin('spc.pod')), S = () => g.w.sys.story; assert.match(text(g, 'ship'), /You owe Spacers Guild 15,000 credits/i); let a = g.act('story', 'repay', { credits: 1234 }); assert.ok(a.ok, a.why); assert.equal(S().state.debt, 15000 - 1234);
  for (let i = 0; i < 6; i++) { idle(g, 31); if (S().lender.ask) assert.ok(g.act('story', 'repay', { credits: S().lender.ask }).ok); assert.equal(S().lender.missed, 0); assert.equal(S().lender.ship, null); } a = g.act('story', 'repay'); assert.ok(a.ok); assert.equal(S().state.debt, 0); assert.equal(g.view().story.lender, null); assert.equal(g.act('story', 'repay').ok, false); assert.ok(g.balance() < 1e-9);
});
test('the start screen names only what has a system: each promise is about prices, pay or the debt', () => {
  for (const bg in BACKGROUNDS) { const B = BACKGROUNDS[bg], l = promises(bg), names = l.map((q) => q.name), { pay = 1, price = 1 } = B.mods; assert.equal(l.length, (pay !== 1) + (price !== 1) + (B.debt > 0), bg); assert.equal(names.includes(B.strength.name), pay > 1 || price < 1, bg); assert.equal(names.includes(B.burden.name), pay < 1 || price > 1, bg); }
  const page = readFileSync(new URL('./game.js', import.meta.url), 'utf8'); assert.ok(!/B\.(strength|burden)/.test(page) && page.includes('promises(bg)'));
});
test('a discount gives no profit from stores that are filled and sold, from a part that goes in and out, or from a ship that is built and sold', () => {
  for (const bg of ['spc.born', 'none.trader']) { const g = rich(begin(bg)), calm = () => { g.w.sys.me.meet = null; if (g.w.fight) g.end({ won: null }); }; const F = g.w.places[g.w.me.at].own; g.x('test').pay(null, F, 1e6, 'test'); g.drain();
    for (const good of ['supplies', 'food', 'fuel', 'parts', 'gas']) while (g.act('trade', 'sell', { good, kg: 500 }).ok); // what lies above the full tanks
    let was = g.w.money.me; for (let i = 0; i < 6; i++) { idle(g, 3); calm(); g.act('supply', 'fill', {}); for (const good of ['supplies', 'food', 'fuel', 'parts']) g.act('trade', 'sell', { good, kg: 5 }); } assert.ok(g.w.money.me <= was, `${bg}: ${g.w.money.me - was} credits from the stores`);
    const text = g.w.ships[g.w.me.ship].mods[0], d = loadShip(text), less = saveShip({ ...d, parts: d.parts.filter((q) => !/^(cargo|crane|green)/.test(q[0])) }), wait = () => { for (let i = 0; i < 60 && g.w.ships[g.w.me.ship].state === 'yard'; i++) { calm(); g.days(1); } calm(); };
    was = g.w.money.me; let a = g.act('yard', 'refit', { design: less }); if (bg === 'spc.born') { assert.ok(a.ok, a.why); wait(); a = g.act('yard', 'refit', { design: text }); assert.ok(a.ok, a.why); wait(); assert.ok(g.w.money.me <= was, `${bg}: ${g.w.money.me - was} credits from the yard`); const b = g.act('yard', 'build', { design: text }), mine = new Set(Object.keys(g.w.ships)); assert.ok(b.ok, b.why); while (g.w.day <= b.end) { calm(); g.days(1); } calm(); const id = Object.keys(g.w.ships).find((k) => !mine.has(k) && g.w.ships[k].own === 'me'), c = g.act('yard', 'sell', { ship: id }); assert.ok(c.ok, c.why); assert.ok(c.credits < -b.credits, `built for ${-b.credits}, sold for ${c.credits}`); } }
});
test('each price and pay that the start screen names is really changed: repair, stores, the yard, a quest and a reward', () => {
  const run = (bg, price) => { const old = BACKGROUNDS[bg].mods.price; BACKGROUNDS[bg].mods.price = price; try { const g = rich(begin(bg)), S = () => g.w.ships[g.w.me.ship], out = {}; g.x('test').harm(g.w.me.ship, .3); for (const k of ['supplies', 'food', 'fuel']) g.x('test').use(g.w.me.ship, k, (S().hold[k] || 0) * .5, 'test'); g.drain(); out.yard = g.act('yard', 'price', { design: S().mods[0], fresh: true }).cost; for (const [id, name] of [['me', 'repair'], ['supply', 'fill']]) { const was = g.w.money.me, a = g.act(id, name, {}); assert.ok(a.ok, `${name}: ${a.why}`); out[name] = was - g.w.money.me; } return out; } finally { if (old === undefined) delete BACKGROUNDS[bg].mods.price; else BACKGROUNDS[bg].mods.price = old; } };
  const one = run('spc.born', 1), low = run('spc.born', .8); for (const k in one) { assert.ok(one[k] > 100, `${k}: ${one[k]}`); assert.ok(Math.abs(low[k] / one[k] - .8) < .02, `${k}: ${low[k]} and not ${one[k]} * .8`); }
  for (const [bg, k] of [['nmb.pilot', .8], ['nmb.salvager', 1.25]]) for (const why of ['quest', 'reward', 'patrol']) { const g = begin(bg), was = g.w.money.me; g.x('test').pay('spc', 'me', 1000, why); g.drain(); assert.equal(g.w.money.me - was, 1000 * k, `${bg}: ${why}`); assert.ok(g.balance() < 1e-9); }
});
