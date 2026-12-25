// AG-G1: People matter each day (food by kind/service/traits, and work.js in makers matching hub plan). Run: node --test previews/westerlund/ag-g1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { Crew, KIND } from './people.js';
import { known } from './traits.js';
import { load, put, save } from './ship-rules.js';
import { make } from './eco-supply.js';

const FOOD = { person: 1.8, cyborg: 2.1, xeno: 2.6, tissue: 2.6 };
const EATS = { frugal: .85, old: .9, young: 1.1, greedy: 1.1 };
const near = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${m}: ${a} !== ${b}`);

function withCrew(seed, kind, n, daysServed = 0) {
  const g = create({ seed });
  const s = g.w.me.ship;
  const c = new Crew('exu', seed * 101 + 7, true);
  c.serve = 'exu';
  for (let i = 0; i < n; i++) {
    c.add(kind, i % 3 === 0 ? 'engineering' : i % 3 === 1 ? 'deck' : 'command');
    c.days[i] = daysServed;
  }
  g.w.sys.crew.crews[s] = c.save();
  g.w.ships[s].crew = n;
  return { g, s, c };
}

test('AG-G1: crew kind and years of service set daily food, and machines eat nothing', () => {
  const expected = (c) => Math.round([...c.id.keys()].filter((i) => c.out[i] >= 0).reduce((sum, i) =>
    sum + (FOOD[KIND[c.kind[i]]] || 0) * (1.1 - .25 * Math.min(1, c.days[i] / 1095)) *
    known(c.id[i], c.days[i]).reduce((m, t) => m * (EATS[t] || 1), 1), 0) * 10) / 10;

  const cases = [
    ['person', 0],
    ['person', 1095],
    ['cyborg', 0],
    ['xeno', 0],
    ['tissue', 0],
    ['machine', 0],
  ];
  const rates = {};
  for (const [kind, yrs] of cases) {
    const { g, s, c } = withCrew(1, kind, 8, yrs);
    const f = g.ask('crew', 'food', { ship: s });
    assert.equal(typeof f, 'number', `${kind}/${yrs}: crew.food must return a number`);
    near(f, expected(c), 1e-6, `${kind}/${yrs}`);
    rates[`${kind}_${yrs}`] = f;
    // Put ship in open space and check actual daily food consumption
    g.w.ships[s].at = g.w.me.at = 'y1.o:3,3';
    g.w.sys.me.meet = null;
    const before = g.w.ships[s].hold.food || 0;
    g.day();
    const used = before - (g.w.ships[s].hold.food || 0);
    near(used, f, 1e-3, `daily consumed food for ${kind}/${yrs}`);
    // View stores must remain finite even for all-machine crew
    const v = g.view();
    for (const st of v.supply.stores) assert.ok(Number.isFinite(st.days), `${kind}: store ${st.id} days not finite: ${st.days}`);
    if (kind === 'machine') {
      if (g.w.ships[s].hold.food) g.x('test').use(s, 'food', g.w.ships[s].hold.food, 'test');
      assert.deepEqual(g.ask('supply', 'state', {}).empty, [], 'all-machine ship does not flag food empty');
      assert.equal(g.act('supply', 'help').ok, false, 'all-machine ship with full other tanks refuses tug');
    }
  }
  assert.ok(rates.person_0 > rates.person_1095, 'recruits eat more than 3-year veterans');
  assert.ok(rates.xeno_0 > rates.cyborg_0 && rates.cyborg_0 > rates.person_0, 'xeno > cyborg > person');
  assert.equal(rates.machine_0, 0, 'machines eat nothing');
});

test('AG-G1: who works at a maker sets daily output, and hub plan matches the day', () => {
  const setup = (kind) => {
    const { g, s } = withCrew(2, kind, 10, 400);
    const S = g.w.ships[s];
    let d = load(S.mods[0]);
    d = { ...d, n: Math.max(d.n, 20) };
    d = put(d, 'fab', 'person');
    assert.ok(d, 'fab module fits');
    g.x('test').fit(s, [save(d)]);
    g.x('test').make(s, 'plate', 5000, 'test');
    g.x('test').make(s, 'rare', 5000, 'test');
    g.x('test').make(s, 'gas', 5000, 'test');
    g.drain();
    const id = d.parts.map(([p, x, t = 0]) => `${p}.${x}.${t}`).find((k) => k.startsWith('fab.'));
    assert.ok(g.act('supply', 'work', { id, on: true }).ok);
    return { g, s, id };
  };

  const A = setup('machine');
  const B = setup('person');
  const hA = A.g.ask('hub', 'plan', {}).work[A.id];
  const hB = B.g.ask('hub', 'plan', {}).work[B.id];
  assert.ok(hA && hB, 'hub plan knows the fab module');
  assert.ok(hA.speed > hB.speed || hA.waste < hB.waste, `robots better at electronics: ${JSON.stringify(hA)} vs ${JSON.stringify(hB)}`);

  const mA = A.g.ask('supply', 'makers', {}).find((m) => m.id === A.id);
  const mB = B.g.ask('supply', 'makers', {}).find((m) => m.id === B.id);
  assert.ok(mA.out?.electronics > mB.out?.electronics, `machines make more electronics than humans: ${mA.out?.electronics} vs ${mB.out?.electronics}`);
  const vA = A.g.view().supply.makers.find((m) => m.id === A.id);
  near(vA.out.electronics, mA.out.electronics, 1e-6, 'view matches ask makers');

  // Verify the exact make() formula using hub plan numbers matches actual day output
  const expA = make({ step: 'electronics', form: 0, tonnes: 110, tech: 'master', crew: hA.good, speed: hA.speed });
  const beforeA = A.g.w.ships[A.s].hold.electronics || 0;
  const beforeB = B.g.w.ships[B.s].hold.electronics || 0;
  A.g.day();
  B.g.day();
  const madeA = (A.g.w.ships[A.s].hold.electronics || 0) - beforeA;
  const madeB = (B.g.w.ships[B.s].hold.electronics || 0) - beforeB;
  near(madeA, mA.out.electronics, 1e-5, 'day output matches makers ask');
  near(madeA, expA.out.electronics, 1e-5, 'day output matches hub plan work()');
  assert.ok(madeA > madeB, `actual day output differs by crew: ${madeA} vs ${madeB}`);
  assert.ok(A.g.balance() < 1e-9, `books close: ${A.g.balance()}`);
  assert.ok(B.g.balance() < 1e-9, `books close: ${B.g.balance()}`);

  // Save/load determinism
  const snap = open(A.g.save());
  A.g.day();
  snap.day();
  assert.equal(A.g.save(), snap.save(), 'deterministic after save/load');
});
