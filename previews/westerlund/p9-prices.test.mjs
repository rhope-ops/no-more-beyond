// Red-before-fix test for P9: price or chance shown on protection, escort, ransom, Buy results, rival Pay, spy, sabotage, steal buttons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { TABS, gang, around } from './game-panels.js';

function buttonTexts(html) {
  return [...html.matchAll(/<button[^>]*data-do="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(([, d, t]) => ({ do: d, text: t }));
}

function findBtn(btns, re) {
  const b = btns.find((x) => re.test(x.do));
  assert.ok(b, `missing button for ${re}`);
  return b;
}

test('P9: every listed button shows its price or chance number', () => {
  const g = create({ seed: 1 });
  const v = g.view();
  const ui = { form: {} };

  v.pirates = {
    ...(v.pirates || {}),
    met: { group: 'g1', leader: 'Ada', ships: [{}], choices: [] },
    deals: {
      hot: [],
      dens: [],
      protect: [],
      bait: null,
      escort: null,
      ransoms: [{ id: 'r1', faction: 'exu', people: 2, cr: 2400, until: 999 }],
      policy: { prey: 'any', captives: 'ransom', rep: 0 },
    },
    wanted: [],
  };
  const gBtns = buttonTexts(gang(v, ui));
  const lBtns = buttonTexts(TABS.find((t) => t.id === 'law').html(v, ui));
  assert.match(findBtn(gBtns, /^x\|pirates\|protect\|/).text, /4,000/, 'protection button must show price');
  assert.match(findBtn(gBtns, /^x\|pirates\|escort\|/).text, /1,500/, 'escort button must show price');
  assert.match(findBtn(gBtns, /^x\|pirates\|escort\|/).text, /15%/, 'escort button must show turn risk');
  assert.match(findBtn(lBtns, /^x\|pirates\|ransom\|/).text, /2,400/, 'ransom button must show price');

  v.rivals = {
    list: [],
    scene: { id: 'sc1', name: 'Mara Voss', kind: 'report', mood: 'grudge', line: 'Pay up.', why: 'You broke my ship.', choices: ['fight', 'pay', 'sorry'], face: true },
    log: [],
  };
  const aBtns = buttonTexts(around(v, ui));
  assert.match(findBtn(aBtns, /^x\|rivals\|answer\|.*pay/).text, /1,000/, 'rival Pay button must show price');

  v.kilo = {
    ally: null,
    leads: [],
    notes: [],
    news: [],
    structures: [{ id: 'k1', f: 'exu', by: 'exu', name: 'Ear', word: 'Listening', state: 'run', good: 0.5, share: 0, buyCost: 160000 }],
  };
  const kHtml = TABS.find((t) => t.id === 'kilo').html(v, ui);
  const kBtns = buttonTexts(kHtml);
  assert.match(findBtn(kBtns, /^x\|kilo\|buy\|/).text, /160,000/, 'Buy results button must show price');
  assert.match(findBtn(kBtns, /^x\|kilo\|spy\|/).text, /70%/, 'Spy button must show chance');
  assert.match(findBtn(kBtns, /^x\|kilo\|spy\|/).text, /15%/, 'Spy button must show caught risk');
  assert.match(findBtn(kBtns, /^x\|kilo\|sabotage\|/).text, /50%/, 'Sabotage button must show chance');
  assert.match(findBtn(kBtns, /^x\|kilo\|sabotage\|/).text, /40%/, 'Sabotage button must show caught risk');
  assert.match(findBtn(kBtns, /^x\|kilo\|steal\|/).text, /50%/, 'Steal results button must show chance');
  assert.match(findBtn(kBtns, /^x\|kilo\|steal\|/).text, /35%/, 'Steal results button must show caught risk');
});
