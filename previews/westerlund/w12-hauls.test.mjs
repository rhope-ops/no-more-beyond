// node --test previews/westerlund/w12-hauls.test.mjs   W12: hauls table matches real cut days and worth within 20% and renders on the Wrecks tab
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { BASE } from './eco-data.js';
import { TABS } from './game-panels.js';

test('W12a: hauls load prediction is within 20% of real cut days and worth, and shows on Wrecks tab', () => {
  let result = null;
  for (let s = 1; s <= 15 && !result; s++) {
    const g0 = create({ seed: s });
    for (let d = 0; d < 25; d++) g0.day();
    const wks = Object.keys(g0.w.ships).filter((id) => g0.w.ships[id].state === 'wreck' && g0.w.ships[id].at != null && g0.w.places[g0.w.ships[id].at]);
    for (const wk of wks) {
      const g = create({ seed: s });
      for (let d = 0; d < 25; d++) g.day();
      const w = g.w, M = w.ships[w.me.ship];
      if (!w.ships[wk]) continue;
      M.at = w.me.at = w.ships[wk].at;
      w.sys.me.meet = null;
      if (!g.act('salvage', 'survey', { ship: wk }).ok) continue;
      const port = Object.keys(w.places).find((p) => p !== w.me.at && w.places[p].own && w.places[p].kind !== 'gate');
      const hauls = g.ask('salvage', 'hauls', { ship: wk, to: port });
      const hLoad = hauls.find((h) => h.way === 'load');
      const tab = TABS.find((t) => t.id === 'wrecks');
      const html = tab.html(g.view(), { form: {} });
      assert.ok(html.includes('Ways home'), `expected Ways home hauls table on Wrecks tab, got: ${html.slice(0, 200)}`);
      const hold0 = { ...M.hold }, day0 = w.day;
      g.act('salvage', 'cut', { ship: wk, days: 60, careful: true, want: 'parts' });
      const stop = w.sys.salvage.news?.why || '';
      if (w.sys.me.meet || stop.includes('comes:') || stop.includes('exploded')) continue;
      const realDays = w.day - day0;
      let realWorth = 0;
      for (const k of Object.keys(M.hold)) {
        const dk = (M.hold[k] || 0) - (hold0[k] || 0);
        if (dk > 0) realWorth += dk * (BASE[k] || 0);
      }
      if (realWorth < 1000) continue;
      result = { s, wk, hLoad, realDays, realWorth: Math.round(realWorth), stop };
      break;
    }
  }
  assert.ok(result, 'expected at least one uninterrupted salvage cut in seeds 1..15');
  const { hLoad, realDays, realWorth } = result;
  const dayErr = Math.abs(hLoad.days - realDays) / Math.max(1, realDays);
  const worthErr = Math.abs(hLoad.worth - realWorth) / Math.max(1, realWorth);
  assert.ok(dayErr <= 0.2, `days prediction off by ${Math.round(dayErr * 100)}%: predicted ${hLoad.days}, real ${realDays}`);
  assert.ok(worthErr <= 0.2, `worth prediction off by ${Math.round(worthErr * 100)}%: predicted ${hLoad.worth}, real ${realWorth}`);
});
