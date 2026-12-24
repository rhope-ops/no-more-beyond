// Real-play AG-C2 20-wreck table: plays 20 real wrecks using salvage survey/cut and trade sell acts (no price * full hold).
// Usage: node previews/westerlund/ag-c2-table.mjs
import { create } from './game-systems.js';
import { HULLS } from './intel-data.js';
import { hexAt, fields, grid, content, placesAt } from './game-hex.js';
import { room } from './game-me.js';

const SHIP_TYPES = [
  { label: 'small warship', hull: 'exu-P-role1', tags: [] },
  { label: 'start ship', hull: null, tags: [] },
  { label: 'hauler', hull: 'exu-P-role5', tags: ['role:trader'] },
];

// Generate 20 deterministic small/medium wrecks (10 cls 0, 10 cls 1) using real hull definitions
const smallHulls = Object.keys(HULLS).filter((h) => HULLS[h].cls === 0 && HULLS[h].fleet !== 'xft').slice(0, 10);
const medHulls = Object.keys(HULLS).filter((h) => HULLS[h].cls === 1 && HULLS[h].fleet !== 'xft').slice(0, 10);
const WRECK_HULLS = [...smallHulls, ...medHulls];

function runShipType({ label, hull, tags }) {
  let totalCr = 0, totalDays = 0, totalKg = 0, doneCount = 0;
  const rows = [];
  for (let i = 0; i < WRECK_HULLS.length; i++) {
    const g = create({ seed: 100 + i });
    const w = g.w, x = g.x('test');
    const port = Object.keys(w.places).find((p) => w.places[p].own && w.places[p].kind !== 'gate' && w.places[p].own === w.me.faction) || w.me.at;
    const quiet = fields(w, 'y1').flatMap((f) => grid(w, f)).find((k) => content(w, k).kind === 'quiet' && !placesAt(w, k).length) || port;
    if (hull) {
      const S = w.ships[w.me.ship];
      S.hull = hull;
      S.tags = [...tags];
      S.mods = [];
      S.hold = { nevenite: 200 };
    }
    const wkHull = WRECK_HULLS[i];
    const wk = x.ship({ hull: wkHull, own: HULLS[wkHull].fleet, at: quiet, crew: 0, state: 'wreck', wear: 0.7 });
    w.ships[w.me.ship].at = w.me.at = quiet;
    w.sys.me.meet = null;
    w.sys.me.trip = null;
    const capT = Math.round(room(w.ships[w.me.ship]) / 1000);
    g.act('salvage', 'survey', { ship: wk });
    w.sys.me.meet = null;
    const hold0 = { ...w.ships[w.me.ship].hold };
    const day0 = w.day;
    // Cut using real salvage.cut act (60 day cap per cut call)
    g.act('salvage', 'cut', { ship: wk, days: 60, careful: true, want: 'parts' });
    while (w.sys.salvage.job && w.day - day0 < 60) {
      w.sys.me.meet = null;
      g.day();
    }
    const days = w.day - day0;
    const gained = {};
    let kg = 0;
    for (const [k, n] of Object.entries(w.ships[w.me.ship].hold)) {
      if (k === 'nevenite') continue;
      const d = Math.max(0, n - (hold0[k] || 0));
      if (d > 0) { gained[k] = d; kg += d; }
    }
    // Dock at port and sell via real trade.sell act
    w.ships[w.me.ship].at = w.me.at = port;
    w.sys.me.meet = null;
    const cr0 = w.money.me;
    for (const [k, n] of Object.entries(gained)) {
      g.act('trade', 'sell', { good: k, kg: n });
    }
    const earned = Math.round(w.money.me - cr0);
    totalCr += earned;
    totalDays += days;
    totalKg += kg;
    if (kg > 0) doneCount++;
    rows.push({ i: i + 1, hull: wkHull, capT, days, t: Math.round(kg / 1000), cr: earned, stop: w.sys.salvage.news?.why || 'done' });
    void hexAt;
  }
  return { label, wrecks: doneCount, totalDays, totalT: Math.round(totalKg / 1000), totalCr, rows };
}

for (const st of SHIP_TYPES) {
  const res = runShipType(st);
  console.log(`${res.label}: ${res.wrecks}/20 wrecks cut, ${res.totalT} t, ${res.totalDays} days, ${res.totalCr.toLocaleString('en-US')} cr`);
}
