// The two hexagons: true numbers for the own ship, and never more than the player was told about the powers. Run: node --test radar.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { policy } from './leaders.js'; import { shipRadar, foeFacts, onScale } from './radar-data.js'; import { factionRadar, SIDES, USUAL } from './radar-powers.js'; import { ship, faction, foeChart } from './radar.js'; import { actOf } from './radar-page.js';
const fresh = () => { const g = create({ seed: 7 }); g.days(3); return g; }, of = (r, id) => r.spokes.find((q) => q.id === id), mine = (g) => g.w.ships[g.w.me.ship];

test('the ship: six sides with three spokes, each with a number, a measure and a place on the ship', () => {
  const g = fresh(), r = shipRadar(g.w, g.view()); assert.equal(r.spokes.length, 18); for (const [id] of SIDES) assert.equal(r.spokes.filter((q) => q.side === id).length, 3, id);
  for (const q of r.spokes) { assert.ok(q.now && q.than && q.cat && q.name, q.id); assert.ok(q.at == null || q.at >= 0 && q.at <= 1, q.id); } assert.equal(r.weakest.length, 2);
  const text = g.save(); shipRadar(g.w, g.view()); assert.equal(g.save(), text, 'to look changes nothing');
});
test('the ship: an empty store falls, and the chart says it in words', () => {
  const g = fresh(), a = shipRadar(g.w, g.view()), S = mine(g); assert.equal(of(a, 'fuel').falls, ''); S.hold.fuel *= .1; S.hold.nevenite = 0; const b = shipRadar(g.w, g.view());
  assert.ok(of(b, 'fuel').at < of(a, 'fuel').at * .2); assert.ok(of(b, 'fuel').falls); assert.ok(of(b, 'jump').danger); assert.ok(b.weakest.includes('jump')); assert.match(ship(b), /Falls now: jumps \(not enough for one jump\), fuel \(/); assert.match(ship(b), /class="m falls danger"/);
});
test('a list says the same as the picture', () => { const g = fresh(), r = shipRadar(g.w, g.view()), t = ship(r, { list: true }); assert.equal(t.match(/<tr/g).length, 18); for (const q of r.spokes) assert.ok(t.includes(q.name), q.id); assert.doesNotMatch(t, /<polygon/); });
test('the powers: only what a port told, with its day', () => {
  const g = fresh(), v = g.view(), f = v.moods.here; assert.ok(f, 'docked at a port that lets the player in'); const r = factionRadar(v); assert.equal(r.f, f); assert.ok(r.now); assert.equal(r.known.length, 1); assert.ok(r.spokes.some((q) => q.f === 'me')); assert.ok(r.spokes.every((q) => q.f === 'me' || q.back == null), 'nobody told what the others feel');
  assert.match(faction(r), /You have not heard yet what the others feel/);
});
test('the powers: the truth may change, the chart of a player who was not told does not', () => {
  const h = fresh(), f = h.view().moods.here, C = h.w.sys.leaders.C, other = C.fs.find((q) => q !== f), told = JSON.stringify(factionRadar(h.view())), was = JSON.stringify(policy(C, other).toward);
  for (const L of Object.values(C.L)) if (L.f === other) for (const q in L.toward) L.toward[q] = -L.toward[q] || -1; assert.notEqual(JSON.stringify(policy(C, other).toward), was, 'the truth is different now');
  assert.equal(JSON.stringify(factionRadar(h.view())), told); assert.notEqual(factionRadar(h.view(), other)?.f, other, 'a power without news cannot be opened');
});
test('the powers: old news stays old after the player leaves', () => {
  const g = fresh(), f = g.view().moods.here, day = g.view().moods.seen[f].day; mine(g).at = null; for (let i = 0; i < 5; i++) { g.w.sys.me.meet = null; g.w.fight = null; g.days(1); mine(g).at = null; } const m = g.view().moods; assert.equal(m.here, null); assert.ok(m.seen[f].day <= day + 1, 'the day of the last visit'); assert.deepEqual(open(g.save()).view().moods.seen, m.seen, 'it is in the save');
});
test('no port: the chart says what to do', () => { const g = fresh(), v = g.view(); assert.match(faction(factionRadar({ ...v, moods: { ...v.moods, here: null, seen: {} } })), /Dock at a port/); });
test('the act behind a button', () => {
  assert.deepEqual(actOf('buy|food|50000'), ['trade', 'buy', { good: 'food', kg: 50000 }]); assert.deepEqual(actOf('me|fight'), ['me', 'fight', {}]); assert.equal(actOf('me|repair'), null); assert.equal(actOf('tab|people'), null); assert.equal(actOf(undefined), null);
  assert.deepEqual(actOf(`x|leaders|gift|${encodeURIComponent(JSON.stringify({ f: 'gfd', money: '#gift' }))}`, { gift: '200000' }), ['leaders', 'gift', { f: 'gfd', money: 200000 }]);
});
test('a chart takes less than 2 ms', () => {
  const g = fresh(), v = g.view(), mid = (fn) => { const l = []; for (let i = 0; i < 60; i++) { const t = performance.now(); fn(); l.push(performance.now() - t); } return l.sort((a, b) => a - b)[30]; }, r = shipRadar(g.w, v), q = factionRadar(v), a = mid(() => ship(r)), b = mid(() => faction(q)); console.log(`ship ${a.toFixed(2)} ms, powers ${b.toFixed(2)} ms, numbers of the ship ${mid(() => shipRadar(g.w, v)).toFixed(2)} ms`); assert.ok(a < 2 && b < 2);
});

// ---- the enemy
const AX = ['mood', 'loyal', 'hands', 'guns', 'missiles', 'feed', 'plate', 'shield', 'heat', 'eye', 'detail', 'quiet', 'push', 'dv', 'jump', 'food', 'fuel', 'ammo', 'supplies'], rnd = (n) => { const x = Math.sin((n + 1.37) * 12.9898) * 43758.5453; return x - Math.floor(x); };
const many = (n, o, sides = AX) => { let e = 0, k = 0; for (let i = 0; i < n; i++) { const truth = Object.fromEntries(AX.map((id, j) => [id, rnd(i * 31 + j)])), c = foeChart({ truth, seed: `a|${i}`, today: 100, ...o(truth) }); for (const id of sides) { e += Math.abs(c.axes[id].value - truth[id]); k++; } } return e / k; }, falling = (l) => l.every((x, i) => !i || x < l[i - 1]);
test('the enemy: a second look gives the same error, another ship another one', () => {
  const truth = Object.fromEntries(AX.map((id) => [id, .4])), look = (o) => foeChart({ truth, quality: .6, seed: 's1|s2', ...o }); assert.deepEqual(look(), look()); assert.notDeepEqual(look().axes, look({ seed: 's1|s3' }).axes); assert.notDeepEqual(look().axes, look({ quality: .7 }).axes); assert.deepEqual(look({ today: 5 }), look({ today: 90 }), 'without news the day changes nothing');
});
test('the enemy: better sensors and better news make the error smaller, step by step', () => {
  const eye = [0, .25, .5, .75, 1].map((quality) => many(400, () => ({ quality }))), word = [0, .25, .5, .75, 1].map((conf) => many(400, (at) => ({ quality: .5, news: { day: 100, from: 'nmb', conf, at } }))), old = [0, 30, 60, 120, 300].map((d) => many(400, (at) => ({ quality: 0, news: { day: 100 - d, from: 'nmb', conf: 1, at } }))).reverse(); console.log('error by sensors', eye.map((n) => n.toFixed(3)).join(' '), '| by news', word.map((n) => n.toFixed(3)).join(' '), '| by age, old to new', old.map((n) => n.toFixed(3)).join(' '));
  assert.ok(falling(eye), 'sensors'); assert.ok(falling(word), 'news'); assert.ok(falling(old), 'age'); assert.ok(eye[4] > .02, 'never perfect');
  const crew = ['mood', 'loyal', 'hands', 'food', 'fuel'], hard = ['guns', 'plate', 'push', 'eye'], gain = (o, l) => many(400, () => ({ quality: 0 }), l) - many(400, o, l); assert.ok(gain(() => ({ quality: 1 }), hard) > 2 * gain(() => ({ quality: 1 }), crew)); assert.ok(gain((at) => ({ news: { day: 100, conf: 1, from: 'x', at } }), crew) > gain((at) => ({ news: { day: 100, conf: 1, from: 'x', at } }), hard));
});
test('the enemy: no true value is in the answer', () => {
  for (let i = 0; i < 300; i++) { const truth = Object.fromEntries(AX.map((id, j) => [id, rnd(i * 17 + j)])), at = Object.fromEntries(AX.map((id, j) => [id, rnd(i * 19 + j + .5)])), c = foeChart({ truth, quality: i / 300, seed: `b|${i}`, today: 40, news: { day: 10, conf: .9, from: 'nmb', at } }), text = JSON.stringify(c); for (const o of [truth, at]) for (const id of AX) assert.ok(!text.includes(String(o[id]))); assert.deepEqual(Object.keys(c).sort(), ['axes', 'name', 'source']); for (const id of AX) { const q = c.axes[id]; assert.deepEqual(Object.keys(q).sort(), ['spread', 'sure', 'value']); assert.ok(q.value >= 0 && q.value <= 1); } }
});
test('the enemy: old news shows the ship of that day, sure and wrong. A reading of now wins where sensors see', () => {
  const truth = Object.fromEntries(AX.map((id) => [id, .15])), at = Object.fromEntries(AX.map((id) => [id, .85])), news = { day: 90, from: 'Your faction', conf: 1, at }, blind = foeChart({ truth, news, today: 100, quality: 0, seed: 'z' }), good = foeChart({ truth, news, today: 100, quality: .8, seed: 'z' });
  assert.ok(blind.axes.guns.sure && blind.axes.guns.value > .6, 'sure and wrong'); assert.ok(good.axes.guns.sure && good.axes.guns.value < .4, 'the sensors see the truth'); assert.ok(good.axes.fuel.value > .6, 'they cannot see the fuel');
  assert.equal(blind.source, 'Your faction, 10 days old'); assert.equal(good.source, 'Sensors, and news: Your faction, 10 days old'); assert.equal(foeChart({ truth, quality: .8, seed: 'z' }).source, 'Sensors only'); assert.match(foeChart({ truth, seed: 'z' }).source, /guess/); assert.equal(foeChart({ truth, news: { ...news, day: 40 }, today: 100, seed: 'z' }).axes.guns.sure, false, 'half as sure after 60 days');
});
test('the enemy: both outlines on one scale, dots and "?" for a guess, nothing missing in silence', () => {
  const g = fresh(), r = shipRadar(g.w, g.view()), id = Object.keys(g.w.ships).find((k) => g.w.ships[k].own === 'uic' && g.w.ships[k].state !== 'wreck'), truth = onScale(foeFacts(g.w, id), g.view().me.ship.size); for (const k of ['guns', 'plate', 'push', 'eye', 'quiet', 'hands']) assert.ok(truth[k] >= 0 && truth[k] <= 1, k); assert.equal(truth.fuel, null, 'the world has no stores for ships of others');
  const other = foeChart({ name: 'Cold <Harbor>', truth, quality: .8, seed: 'q' }), t = ship(r, { other }), part = t.match(/<g class="other">[\s\S]*?<\/g>/)[0]; assert.equal(part.match(/<line/g).length, 18); assert.equal(other.axes.fuel.sure, false); assert.equal(part.match(/>\?</g).length, r.spokes.filter((q) => !other.axes[q.id].sure).length); assert.match(part, /class="guess"/); assert.doesNotMatch(t, /<Harbor>/); assert.match(t, /Sensors only\./); assert.match(t, /aria-label="Your ship and Cold/); assert.doesNotMatch(t, /data-go/);
  assert.doesNotMatch(ship(r), /class="other"/); assert.equal(ship(r, { other, list: true }).match(/<tr/g).length, 19);
});
