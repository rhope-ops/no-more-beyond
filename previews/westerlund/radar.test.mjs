// The two hexagons: true numbers for the own ship, and never more than the player was told about the powers. Run: node --test radar.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { policy } from './leaders.js'; import { shipRadar, foeFacts, newsOf, onScale } from './radar-data.js'; import { factionRadar, SIDES, USUAL } from './radar-powers.js'; import { ship, faction, foeChart } from './radar.js'; import { actOf } from './radar-page.js';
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
  assert.deepEqual(actOf('buy|food|50000'), ['trade', 'buy', { good: 'food', kg: 50000 }]); assert.deepEqual(actOf('me|fight'), ['me', 'fight', {}]); assert.equal(actOf('me|repair'), null); assert.equal(actOf('tab|people'), null); assert.equal(actOf(undefined), null); assert.deepEqual(actOf('gate|slip'), ['me', 'gate', { how: 'slip' }]); assert.equal(actOf('gate|pay'), null);
  assert.deepEqual(actOf(`x|leaders|gift|${encodeURIComponent(JSON.stringify({ f: 'gfd', money: '#gift' }))}`, { gift: '200000' }), ['leaders', 'gift', { f: 'gfd', money: 200000 }]);
});
test('a chart takes less than 2 ms', () => {
  const g = fresh(), v = g.view(), mid = (fn) => { const l = []; for (let i = 0; i < 60; i++) { const t = performance.now(); fn(); l.push(performance.now() - t); } return l.sort((a, b) => a - b)[30]; }, r = shipRadar(g.w, v), q = factionRadar(v), a = mid(() => ship(r)), b = mid(() => faction(q)); console.log(`ship ${a.toFixed(2)} ms, powers ${b.toFixed(2)} ms, numbers of the ship ${mid(() => shipRadar(g.w, v)).toFixed(2)} ms`); assert.ok(a < 2 && b < 2);
});

// ---- the enemy
const AX = ['hands', 'guns', 'missiles', 'feed', 'plate', 'shield', 'heat', 'eye', 'detail', 'quiet', 'push', 'dv', 'jump', 'ammo', 'supplies'], rnd = (n) => { const x = Math.sin((n + 1.37) * 12.9898) * 43758.5453; return x - Math.floor(x); };
const many = (n, o, sides = AX) => { let e = 0, k = 0; for (let i = 0; i < n; i++) { const truth = Object.fromEntries(AX.map((id, j) => [id, rnd(i * 31 + j)])), c = foeChart({ truth, seed: `a|${i}`, today: 100, ...o(truth) }); for (const id of sides) { e += Math.abs(c.axes[id].value - truth[id]); k++; } } return e / k; }, falling = (l) => l.every((x, i) => !i || x < l[i - 1]);
test('the enemy: a second look gives the same error, another ship another one', () => {
  const truth = Object.fromEntries(AX.map((id) => [id, .4])), look = (o) => foeChart({ truth, quality: .6, seed: 's1|s2', ...o }); assert.deepEqual(look(), look()); assert.notDeepEqual(look().axes, look({ seed: 's1|s3' }).axes); assert.notDeepEqual(look().axes, look({ quality: .7 }).axes); assert.deepEqual(look({ today: 5 }), look({ today: 90 }), 'without news the day changes nothing');
});
test('the enemy: better sensors and better news make the error smaller, step by step', () => {
  const eye = [0, .25, .5, .75, 1].map((quality) => many(400, () => ({ quality }))), word = [0, .25, .5, .75, 1].map((conf) => many(400, (at) => ({ quality: .5, news: { day: 100, from: 'nmb', conf, at } }))), old = [0, 30, 60, 120, 300].map((d) => many(400, (at) => ({ quality: 0, news: { day: 100 - d, from: 'nmb', conf: 1, at } }))).reverse(); console.log('error by sensors', eye.map((n) => n.toFixed(3)).join(' '), '| by news', word.map((n) => n.toFixed(3)).join(' '), '| by age, old to new', old.map((n) => n.toFixed(3)).join(' '));
  assert.ok(falling(eye), 'sensors'); assert.ok(falling(word), 'news'); assert.ok(falling(old), 'age'); assert.ok(eye[4] > .02, 'never perfect');
  const crew = ['hands', 'ammo', 'supplies'], hard = ['guns', 'plate', 'push', 'eye'], gain = (o, l) => many(400, () => ({ quality: 0 }), l) - many(400, o, l); assert.ok(gain(() => ({ quality: 1 }), hard) > 2 * gain(() => ({ quality: 1 }), crew)); assert.ok(gain((at) => ({ news: { day: 100, conf: 1, from: 'x', at } }), crew) > gain((at) => ({ news: { day: 100, conf: 1, from: 'x', at } }), hard));
});
test('the enemy: no true value is in the answer', () => {
  for (let i = 0; i < 300; i++) { const truth = Object.fromEntries(AX.map((id, j) => [id, rnd(i * 17 + j)])), at = Object.fromEntries(AX.map((id, j) => [id, rnd(i * 19 + j + .5)])), c = foeChart({ truth, quality: i / 300, seed: `b|${i}`, today: 40, news: { day: 10, conf: .9, from: 'nmb', at } }), text = JSON.stringify(c); for (const o of [truth, at]) for (const id of AX) assert.ok(!text.includes(String(o[id]))); assert.deepEqual(Object.keys(c).sort(), ['axes', 'name', 'source']); for (const id of AX) { const q = c.axes[id]; assert.deepEqual(Object.keys(q).sort(), ['spread', 'sure', 'value']); assert.ok(q.value >= 0 && q.value <= 1); } }
});
test('the enemy: old news shows the ship of that day, sure and wrong. A reading of now wins where sensors see', () => {
  const truth = Object.fromEntries(AX.map((id) => [id, .15])), at = Object.fromEntries(AX.map((id) => [id, .85])), news = { day: 90, from: 'Your faction', conf: 1, at }, blind = foeChart({ truth, news, today: 100, quality: 0, seed: 'z' }), good = foeChart({ truth, news, today: 100, quality: .8, seed: 'z' });
  assert.ok(blind.axes.guns.sure && blind.axes.guns.value > .6, 'sure and wrong'); assert.ok(good.axes.guns.sure && good.axes.guns.value < .4, 'the sensors see the truth'); assert.ok(good.axes.ammo.value > .6, 'they cannot see the magazines');
  assert.equal(blind.source, 'Your faction, 10 days old'); assert.equal(good.source, 'Sensors, and news: Your faction, 10 days old'); assert.equal(foeChart({ truth, quality: .8, seed: 'z' }).source, 'Sensors only'); assert.match(foeChart({ truth, seed: 'z' }).source, /guess/); assert.equal(foeChart({ truth, news: { ...news, day: 40 }, today: 100, seed: 'z' }).axes.guns.sure, false, 'half as sure after 60 days');
});
test('the enemy: both outlines on one scale, dots and "?" for a guess, nothing missing in silence', () => {
  const g = fresh(), r = shipRadar(g.w, g.view()), id = Object.keys(g.w.ships).find((k) => g.w.ships[k].own === 'uic' && g.w.ships[k].state !== 'wreck'), truth = onScale(foeFacts(g.w, id), g.view().me.ship.size); for (const k of ['guns', 'plate', 'push', 'eye', 'quiet', 'hands']) assert.ok(truth[k] >= 0 && truth[k] <= 1, k); assert.equal(truth.fuel, null, 'the world has no stores for ships of others');
  const other = foeChart({ name: 'Cold <Harbor>', truth, quality: .8, seed: 'q' }), t = ship(r, { other }), shown = r.spokes.filter((q) => other.axes[q.id]), part = t.match(/<g class="other">[\s\S]*?<\/g>/)[0]; for (const k of ['food', 'fuel', 'mood', 'loyal']) assert.equal(other.axes[k], undefined, `${k}: nobody would know it`); assert.equal(shown.length, r.spokes.filter((q) => !['food', 'fuel', 'mood', 'loyal'].includes(q.id)).length); assert.doesNotMatch(t, /data-spoke="(food|fuel|mood|loyal)"/); assert.equal(part.match(/<line/g).length, shown.length); assert.equal(part.match(/>\?</g).length, shown.filter((q) => !other.axes[q.id].sure).length); assert.match(part, /class="guess"/); assert.doesNotMatch(t, /<Harbor>/); assert.match(t, /Sensors only\./); assert.match(t, /aria-label="Your ship and Cold/); assert.doesNotMatch(t, /data-go/);
  assert.doesNotMatch(ship(r), /class="other"/); assert.equal(ship(r, { other, list: true }).match(/<tr/g).length, shown.length + 1);
});
test('the enemy: two looks with different sensors, or news of different age, do not give the true value', () => {
  const SEEN = .95, TOLD = .7, off = (c) => .04 + .34 * (1 - c), solve = (a, ca, b, cb) => (b * off(ca) - a * off(cb)) / (off(ca) - off(cb)); let one = 0, two = 0, old = 0, older = 0; const n = 600;
  for (let i = 0; i < n; i++) { const t = .15 + .7 * rnd(i + .3), eye = (quality) => foeChart({ truth: { guns: t }, quality, seed: `two|${i}` }).axes.guns.value, word = (day) => foeChart({ truth: {}, news: { day, from: 'x', conf: 1, at: { guns: t } }, today: 100, seed: `two|${i}` }).axes.guns.value; const a = eye(.5), b = eye(1), c = word(40), d = word(100); one += Math.abs(b - t); two += Math.abs(solve(a, .5 * SEEN, b, SEEN) - t); older += Math.abs(d - t); old += Math.abs(solve(c, .5 * TOLD, d, TOLD) - t); }
  console.log(`best look ${(one / n).toFixed(3)}, worked out from two ${(two / n).toFixed(3)}; news ${(older / n).toFixed(3)}, worked out ${(old / n).toFixed(3)}`); assert.ok(two > one, 'sensors'); assert.ok(old > older, 'news');
});
test('the enemy: news from the register of the ships is of an older day, and does not know what is true now', () => {
  const g = fresh(), w = g.w, id = Object.keys(w.ships).find((k) => w.ships[k].own === 'uic' && w.ships[k].state !== 'wreck'), R = { f: 'uic', e: [], s: {} }; w.day = 100; assert.equal(newsOf(w, id), null, 'no register'); w.sys.log = { L: { ships: { [id]: R } } }; assert.equal(newsOf(w, id), null);
  R.s = { uic: [[95, 'p1', 96]], me: [[100, 'p1', 'uic']] }; assert.equal(newsOf(w, id), null, 'nobody told the player, and what it sees now is no news'); R.s.me.push([70, 'p1', 'uic']); const a = newsOf(w, id); assert.equal(a.day, 70); assert.equal(a.from, 'Reports'); w.ships[id].crew = 1; w.ships[id].wear = .4; assert.deepEqual(newsOf(w, id), a, 'the change of today is not in it');
  R.e = [[80, 'p2', 'beat', null, 82, 0], [75, 'p2', 'fled', null, 76, 1]]; assert.equal(newsOf(w, id).day, 75, 'the newest one that the player was told'); R.s.me[1] = [90, 'p1', 'uic', w.me.faction, { wear: .4, crew: 1 }]; const b = newsOf(w, id); assert.equal(b.from, 'Your faction'); assert.deepEqual(b.facts, foeFacts(w, id)); R.s.me[1][3] = 'spc'; assert.equal(newsOf(w, id).from, 'spc');
});
test('the enemy: many looks and many reports together come to the best look, and not to the true value', () => {
  const n = 600; let best = 0, mean = 0, fit = 0; const off = (c) => .04 + .34 * (1 - c);
  for (let i = 0; i < n; i++) { const t = .15 + .7 * rnd(i + .7), l = [[.5, .95], [.75, .95], [1, .95]].map(([q, s]) => [foeChart({ truth: { guns: t }, quality: q, seed: `many|${i}` }).axes.guns.value, off(q * s)]).concat([[40, .75], [80, .75], [100, 1]].map(([day, w]) => [foeChart({ truth: {}, news: { day, from: 'x', conf: 1, at: { guns: t } }, today: 100, seed: `many|${i}` }).axes.guns.value, off(w * .7)]));
    best += Math.abs(l[2][0] - t); mean += Math.abs(l.reduce((s, q) => s + q[0], 0) / l.length - t); const W = l.reduce((s, q) => s + q[1] ** -2, 0); fit += Math.abs(l.reduce((s, q) => s + q[0] * q[1] ** -2, 0) / W - t); }
  console.log(`many: best look ${(best / n).toFixed(3)}, mean of six ${(mean / n).toFixed(3)}, weighted ${(fit / n).toFixed(3)}`); assert.ok(mean > .95 * best && fit > .95 * best);
});

test('the enemy in a meeting: the host sends the chart and no true value, and news says who told it and how the ship was then', () => {
  const g = fresh(), w = g.w, id = Object.keys(w.ships).find((k) => w.ships[k].own === 'gfd' && w.ships[k].at && w.ships[k].state === 'fit'), S = w.ships[id]; S.at = mine(g).at; const crew = S.crew; g.x('test').say('contact.meet', { ship: id }); g.drain(); w.sys.me.meet ??= { ship: id, f: 'gfd', n: 1, foe: true, at: S.at };
  const c = g.view().me.meet.chart, truth = onScale(foeFacts(w, id), g.view().me.ship.size); assert.ok(c && Object.keys(c.axes).length >= 10); const real = Object.keys(c.axes).filter((k) => truth[k] != null), off = real.reduce((n, k) => n + Math.abs(c.axes[k].value - truth[k]), 0) / real.length; assert.ok(off > .02 && off < .3, `mean error ${off}`);
  const R = w.sys.log.L.ships[id]; assert.ok(R, 'a met ship is in the register'); w.day += 30; S.crew = 1; S.wear = .8; assert.equal(newsOf(w, id).from, 'You saw it'); assert.equal(newsOf(w, id).facts.hands, foeFacts(w, id, { crew, wear: 0 }).hands, 'the ship of that day');
});
