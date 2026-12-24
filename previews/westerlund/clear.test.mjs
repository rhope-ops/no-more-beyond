// node --test previews/westerlund/clear.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { clear, recent, LIMIT } from './clear.js';
import { summary } from './game-panels.js';

const baseView = () => {
  const g = create({ seed: 3 });
  g.days(10);
  if (g.w.fight) g.auto();
  return g.view();
};

const checkShape = (lines) => {
  assert.ok(Array.isArray(lines));
  assert.ok(lines.length <= LIMIT, `expected <= ${LIMIT}, got ${lines.length}`);
  for (const l of lines) {
    assert.deepEqual(Object.keys(l).sort(), ['act', 'cause', 'id', 'number', 'says', 'unit', 'until']);
    assert.equal(typeof l.id, 'string');
    assert.ok(l.id.length > 0);
    assert.equal(typeof l.says, 'string');
    assert.ok(l.says.length > 0);
    assert.equal(typeof l.number, 'number');
    assert.ok(Number.isFinite(l.number));
    assert.equal(typeof l.unit, 'string');
    assert.ok(l.unit.length > 0);
    assert.equal(typeof l.cause, 'string');
    assert.ok(l.cause.trim().length > 0, `${l.id} has empty cause`);
    assert.ok(l.until === null || Number.isFinite(l.until));
    assert.ok(!/undefined|NaN|\[object/.test(JSON.stringify(l)), `broken text in ${l.id}`);
  }
};

test('live game view returns at most 5 valid lines with causes and renders clean summary HTML', () => {
  const v = baseView();
  const lines = clear(v);
  checkShape(lines);
  assert.ok(lines.length >= 1);
  const html = summary(v);
  assert.match(html, /<h4>What needs you<\/h4>/);
  assert.ok(!/undefined|NaN|\[object|style=/.test(html));
  assert.equal(clear(null).length, 0);
  assert.equal(summary(null), '');
});

test('supply: empty store and low days match true system numbers and causes', () => {
  const v = baseView();
  v.supply.stores = [
    { id: 'supplies', name: 'Water and air', kg: 500, tank: 5000, share: 0.1, days: 4 },
    { id: 'food', name: 'Food', kg: 500, tank: 1000, share: 0.5, days: 20 },
  ];
  v.supply.empty = [];
  v.supply.makers = [{ id: 'm1', name: 'Refinery', step: 'refinery', on: false, why: 'No ore in hold.' }];
  const noRef = clear(v).find((l) => l.id === 'supply:supplies');
  assert.ok(noRef);
  assert.doesNotMatch(noRef.cause, /Refinery/);

  v.supply.makers = [{ id: 'm2', name: 'Ice plant', step: 'ice', on: false, why: 'No ice in hold.' }];
  const lines = clear(v);
  checkShape(lines);
  const s = lines.find((l) => l.id === 'supply:supplies');
  assert.ok(s);
  assert.equal(s.number, 4);
  assert.equal(s.unit, 'days');
  assert.equal(s.until, v.day + 4);
  assert.match(s.cause, /No ice in hold/);

  v.supply.empty = ['gas', 'food'];
  const empty = clear(v).find((l) => l.id === 'supply:empty');
  assert.ok(empty);
  assert.equal(empty.number, 2);
  assert.equal(empty.unit, 'stores');
  assert.equal(empty.until, v.day);
});

test('crew and loyalty: revolt, mood, leak risk, loyalty, captain, and payday match true numbers', () => {
  const v = baseView();
  v.crew.revolt = { ship: v.me.ship.id, name: 'Vega', rebels: 5, loyal: 2, price: 8000, chance: 0.4 };
  v.crew.crew = {
    ...v.crew.crew,
    mood: 0.25,
    mutiny: 0.75,
    debt: 4500,
    due: 1500,
    days: 12,
    people: {
      id: [1, 2],
      name: ['Dara', 'Taro'],
      dept: ['gunnery', 'helm'],
      home: ['exu', 'nmb'],
      loyal: ['torn', 'steady'],
      sign: ['avoids the bridge', ''],
      secret: [true, false],
      traits: [['hidden-trait-should-not-leak'], []],
    },
  };
  v.crew.risk = { exu: { chance: 0.42, word: 'high', who: ['Dara'] } };
  v.crew.captains = [{ ship: 's9', name: 'Kov', do: 'escort', crew: 8, wear: 0, mood: 0.31, says: 'may not obey' }];

  const lines = clear(v);
  checkShape(lines);
  assert.equal(lines[0].id, 'crew:revolt');
  assert.equal(lines[0].number, 5);
  assert.match(lines[0].cause, /4,500/);

  const json = JSON.stringify(lines);
  assert.ok(!json.includes('hidden-trait-should-not-leak'));

  // Remove revolt so mood, risk, payday, captain, and loyalty are visible
  v.crew.revolt = null;
  const more = clear(v);
  checkShape(more);
  const mut = more.find((l) => l.id === 'crew:mood');
  assert.ok(mut);
  assert.equal(mut.number, 75);
  const leak = more.find((l) => l.id === 'crew:risk:exu');
  assert.ok(leak);
  assert.equal(leak.number, 42);
  assert.equal(leak.unit, '%');
  const pay = more.find((l) => l.id === 'crew:pay');
  assert.ok(pay);
  assert.equal(pay.number, 1500);
  assert.equal(pay.until, v.day + 12);

  // Drop mood/mutiny/risk/payday urgency to verify loyalty & captain lines appear
  v.crew.crew.mutiny = 0;
  v.crew.crew.mood = 0.8;
  v.crew.crew.debt = 0;
  v.crew.crew.days = 200;
  v.crew.risk = {};
  v.supply.stores = [{ id: 'supplies', name: 'Water and air', kg: 1000, tank: 1000, share: 1, days: 60 }];
  const lOnly = clear(v);
  checkShape(lOnly);
  const cap = lOnly.find((l) => l.id === 'crew:captain:s9');
  assert.ok(cap);
  assert.equal(cap.number, 31);
  const loy = lOnly.find((l) => l.id === 'crew:loyalty');
  assert.ok(loy);
  assert.equal(loy.number, 1);
  assert.match(loy.cause, /avoids the bridge/);
});

test('debts: uses exact system numbers and does not double-count me.owe with leaders.tolls', () => {
  const v = baseView();
  v.supply.stores = [{ id: 'supplies', name: 'Water and air', kg: 1000, tank: 1000, share: 1, days: 60 }];
  v.leaders.debts = { exu: { sum: 12000, by: v.day + 10, who: 'l1' } };
  v.leaders.tolls = { nmb: { sum: 3500, by: v.day + 20 } };
  v.me.owe = 3500;
  v.rescue.debt = 2200;
  v.rescue.debts = [{ to: 'jsn', cr: 2200 }];
  v.supply.debt = 900;
  v.crew.crew.debt = 0;

  const lines = clear(v);
  checkShape(lines);
  assert.equal(lines.filter((l) => l.id === 'debt:me:tolls').length, 0);
  const d1 = lines.find((l) => l.id === 'debt:leaders:exu');
  assert.ok(d1);
  assert.equal(d1.number, 12000);
  assert.equal(d1.until, v.day + 10);
  const d2 = lines.find((l) => l.id === 'debt:toll:nmb');
  assert.ok(d2);
  assert.equal(d2.number, 3500);

  // Fallback to me.owe only when leaders.tolls is empty
  v.leaders.debts = {};
  v.leaders.tolls = {};
  v.rescue.debt = 0;
  v.supply.debt = 0;
  v.me.owe = 4100;
  const fallback = clear(v).find((l) => l.id === 'debt:me:tolls');
  assert.ok(fallback);
  assert.equal(fallback.number, 4100);
});

test('law: wanted bounty, faction hunt, Demiurge hunt, and closed gate match true numbers', () => {
  const v = baseView();
  v.pirates.wanted = [{ f: 'exu', sum: 65000, for: ['piracy', 'smuggling'] }];
  v.leaders.hunts = [{ f: 'gfd', how: 'broken treaty' }];
  v.run.hunters = ['jsn', 'nmb'];
  v.me.gate = { ok: false, by: 'exu', toll: 5000, high: 5000, why: 'You sold their fleet location.' };

  const lines = clear(v);
  checkShape(lines);
  const w = lines.find((l) => l.id === 'law:wanted:exu');
  assert.ok(w);
  assert.equal(w.number, 65000);
  assert.match(w.cause, /piracy/);
  const h = lines.find((l) => l.id === 'law:hunt:gfd');
  assert.ok(h);
  assert.equal(h.number, 1);
  const dm = lines.find((l) => l.id === 'law:demi:jsn');
  assert.ok(dm);
  assert.equal(dm.number, 2);
  const gt = lines.find((l) => l.id === 'law:gate');
  assert.ok(gt);
  assert.equal(gt.number, 5000);
  assert.match(gt.cause, /sold their fleet location/);
});

test('war at your place: hostile meeting, active front, and hostile owner appear accurately', () => {
  const v = baseView();
  v.me.meet = { foe: true, f: 'mma', n: 3, name: 'Bone Spear', at: v.me.at };
  const meet = clear(v).find((l) => l.id === 'war:meet');
  assert.ok(meet);
  assert.equal(meet.number, 3);
  assert.equal(meet.unit, 'ships');

  v.me.meet = null;
  v.war.front = [v.me.at];
  // the numbers are written here by hand, and not made by the formula of clear.js
  v.map.places[v.me.at].own = 'exu';
  v.me.here.ships = [{ own: 'jsn' }, { own: 'gfd' }, { own: 'uic', wreck: true }];
  v.war.wars = [['exu', 'spc'], ['gfd', 'jsn'], ['uic', 'gfd'], ['asi', 'mma']];
  const front = clear(v).find((l) => l.id === `war:front:${v.me.at}`);
  assert.ok(front);
  assert.equal(front.number, 2, 'exu against spc, and gfd against jsn');
  assert.equal(front.unit, 'wars');
  v.war.wars = [['asi', 'mma']];
  const quiet = clear(v).find((l) => l.id === `war:front:${v.me.at}`);
  assert.equal(quiet.number, 1);
  assert.equal(quiet.unit, 'front', 'no war is known here, so no war is counted');

  v.war.front = [];
  const own = v.map.places[v.me.at]?.own;
  if (own) {
    v.me.standing[own] = { n: -62, rel: 'war' };
    const host = clear(v).find((l) => l.id === `war:hostile:${own}`);
    assert.ok(host);
    assert.equal(host.number, -62);
    assert.equal(host.unit, 'standing');
  }
});

test('orders running out: promise, timed quest, rotting wreck, and yard job appear accurately', () => {
  const v = baseView();
  v.supply.stores = [{ id: 'supplies', name: 'Water and air', kg: 1000, tank: 1000, share: 1, days: 60 }];
  v.leaders.promises = [{ f: 'jsn', by: v.day + 4, do: 'deliver parts', not: null, to: null }];
  v.quests.running = [{ key: 'q1', title: 'Urgent Haul', step: 'Carry ore to station', due: v.day + 6 }];
  v.me.here.rots = { w9: 3 };
  v.yard.jobs = [{ what: 'refit', at: v.me.at, end: v.day + 2 }];

  const lines = clear(v);
  checkShape(lines);
  const pr = lines.find((l) => l.id === 'order:promise:jsn');
  assert.ok(pr);
  assert.equal(pr.number, 4);
  assert.equal(pr.until, v.day + 4);
  const wr = lines.find((l) => l.id === 'order:wreck:w9');
  assert.ok(wr);
  assert.equal(wr.number, 3);
  const qu = lines.find((l) => l.id === 'order:quest:q1');
  assert.ok(qu);
  assert.equal(qu.number, 6);
  const yj = lines.find((l) => l.id === `order:yard:${v.me.at}`);
  assert.ok(yj);
  assert.equal(yj.number, 2);
});

test('rivals and secrets: rival scene shows why without numeric feel, secrets are excluded from recent()', () => {
  const v = baseView();
  v.day = 100;
  v.supply.stores = [{ id: 'supplies', name: 'Water and air', kg: 1000, tank: 1000, share: 1, days: 60 }];
  v.rivals = {
    ...v.rivals,
    list: [
      { id: 'r1', name: 'Captain Soren', ship: 's99', kind: 'trader', from: 'exu', mood: 'grudge', level: 0, scar: 0, why: 'You left me at Tar Heel on day 40.', feel: { grudge: 99, debt: -50 } },
    ],
    scene: {
      id: 'sc1', name: 'Captain Soren', kind: 'debt', mood: 'debt',
      line: 'You owe me an answer.',
      why: 'You left me at Tar Heel on day 40.',
      choices: ['take', 'more'], face: true, feel: { grudge: 99, debt: -50 },
    },
    log: [],
  };
  v.kilo.news = [
    { day: 95, f: 'exu', what: 'finished relay', secret: true },
    { day: 92, f: 'jsn', what: 'opened array', secret: false },
  ];
  v.me.log = [
    { day: 90, won: 0, foe: 'Red Talon', f: 'exu', at: v.me.at },
    { day: 20, won: 1, foe: 'Old Ghost', f: 'mma', at: v.me.at },
  ];
  v.crew.news = [
    { day: 98, say: 'Payday: 1,500 of 1,500 credits paid.' },
  ];

  const lines = clear(v);
  checkShape(lines);
  const rv = lines.find((l) => l.id === 'rival:scene:sc1');
  assert.ok(rv);
  assert.equal(rv.number, 2);
  assert.equal(rv.unit, 'choices');
  assert.match(rv.says, /Captain Soren/);
  assert.match(rv.cause, /Tar Heel/);
  for (const secret of ['feel', 'grudge', '99', '-50']) assert.ok(!JSON.stringify(lines).includes(secret), `${secret} leaked`);
  assert.ok(!summary(v).includes('99'), 'the page tells no number of a feeling');

  const evs = recent(v, 30);
  assert.ok(evs.length >= 3);
  assert.ok(evs.every((e) => e.day >= 70 && e.day <= 100 && e.cause.length > 0));
  assert.ok(!evs.some((e) => /finished relay/.test(e.says)), 'secret kilo news leaked');
  assert.ok(!evs.some((e) => /Old Ghost/.test(e.says)), 'event older than 30 days included');
  assert.ok(evs.some((e) => /Red Talon/.test(e.says)));
});
