// Block G of docs/tasks/westerlund-takeover.md: the great war on the real modules. Run: node --test great-host.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { finite, pair } from './game-core.js';

// a campaign of the Union (exu) against the Federation (gfd), as tryStart() of leaders-great.js writes it. at: where the player is
const setup = (seed, { stage = 'muster', at = 'rally', plan = {}, ...o } = {}) => {
  const g = create({ seed, guard: true, ...o }); g.days(5);
  const w = g.w, V = w.sys.war, H = V.home, x = g.x('test'), C = () => w.sys.leaders.C, rally = H.exu, aim = H.gfd;
  x.stand('exu', 'gfd', -100 - (w.standing[pair('exu', 'gfd')] || 0), 'test'); g.drain();
  C().great = { scars: {}, last: { exu: w.day }, lastSys: { y1: w.day }, lastAll: w.day, n: 7, count: 1, plans: { y1: { id: 'c7', f: 'exu', foe: 'gfd', aim, rally, sys: 'y1', allies: [], stage, day: w.day, march: stage === 'march' ? w.day : w.day + 90, ...(stage === 'march' && { marchDay: w.day }), sure: .7, seen: ['me'], aimKnown: [], answer: null, ...plan } } };
  const put = (p) => { x.halt(w.me.ship, p); g.drain(); }, ev = [];
  put({ rally, aim }[at] ?? at);
  g.hear = (e) => ev.push(e);
  return { g, w, V, H, x, C, rally, aim, put, ev, of: (kind) => ev.filter((e) => e.kind === kind), plan: () => C().great.plans.y1, text: () => C().log.map((e) => e.text).join('\n') };
};
const until = (o, test, most = 40) => { for (let n = 0; n < most && !test(); n++) { if (o.w.sys.me.meet) o.x.say('meet.end', { ship: o.w.sys.me.meet.ship }); o.g.days(1); } return test(); };

// ---- G2: each end of a plan
const ENDS = {
  peace: (o) => { o.x.stand('exu', 'gfd', 150, 'peace'); o.g.drain(); },
  break: (o) => { o.plan().march = o.w.day; for (const m of Object.values(o.V.fleets)) if (m.f === 'exu') { for (const s of m.ships) o.x.scrap(s); delete o.V.fleets[m.id]; } },
  timeout: (o) => { Object.assign(o.plan(), { stage: 'march', marchDay: o.w.day - 130 }); },
  defeat: (o) => { o.x.say('great.done', { id: 'c7', f: 'exu', won: false }); },
};
for (const [how, end] of Object.entries(ENDS)) test(`G2: a plan that ends by ${how} says it one time, frees the player and is news`, () => {
  const o = setup(1), r = o.g.act('leaders', 'join', { side: 'exu' }); assert.ok(r.ok, r.why); assert.equal(o.V.joined.id, 'c7');
  end(o); assert.ok(until(o, () => !o.plan(), 7), 'the plan ends'); o.g.days(1);
  assert.equal(o.of('great.done').filter((e) => e.id === 'c7').length, 1, 'great.done is said one time');
  assert.equal(o.V.joined, undefined, 'the war forgets the player'); assert.equal(o.C().great.joined, undefined, 'the leaders forget the player');
  assert.match(o.text(), /campaign against/); assert.match(o.text(), /You no longer fly with the host/);
});
test('G2: the player can leave the host, and a save whose plan is long gone frees the player', () => {
  const o = setup(1); assert.equal(o.g.act('leaders', 'leave').ok, false); assert.ok(o.g.act('leaders', 'join', { side: 'exu' }).ok);
  const r = o.g.act('leaders', 'leave'); assert.ok(r.ok, r.why); assert.equal(o.V.joined, undefined); assert.equal(o.g.view().leaders.great[0].joined, null); assert.ok(o.plan(), 'the campaign goes on');
  o.V.joined = { id: 'c3', side: 'exu', role: 'lead', place: o.rally, day: 1 }; const g = open(o.g.save(), { guard: true }); g.days(1); assert.equal(g.w.sys.war.joined, undefined); finite(g.w);
});
