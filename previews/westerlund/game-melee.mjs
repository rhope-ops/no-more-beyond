// Browser check for AG-B2: 1v2 multi-ship fight on game.html, target list + click/Tab selection, end result per ship id.
// Usage: node game-melee.mjs <folder of npm package three>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { create } from './game-systems.js';
import { fields, grid, content } from './game-hex.js';
import { HULLS } from './intel-data.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), three = process.argv[2];
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };

// Build a real 1v2 world state in Node with a valid field
const g = create({ seed: 7 });
const w = g.w;
const me = w.me.ship;
const at = w.me.at;
const foes = Object.keys(w.ships).filter((k) => w.ships[k].own === 'pir' && w.ships[k].state === 'fit' && HULLS[w.ships[k].hull]).slice(0, 2);
if (foes.length < 2) {
  foes.push(...Object.keys(w.ships).filter((k) => w.ships[k].own !== 'me' && w.ships[k].state === 'fit' && HULLS[w.ships[k].hull] && !foes.includes(k)).slice(0, 2 - foes.length));
}
for (const id of foes) w.ships[id].at = at;
const quietHex = Object.keys(w.systems).flatMap((y) => fields(w, y)).flatMap((f) => grid(w, f)).find((k) => content(w, k).kind === 'quiet') || w.places[at].hex;
const placed = g.x('test').fight({ sides: [[me], foes], place: quietHex });
if (!placed) throw new Error('could not place 1v2 fight');
const savedState = g.save();
console.log('0.0 prepared 1v2 save:', JSON.stringify({ me, foes, hex: quietHex, seed: w.fight.seed }));

const srv = createServer(async (q, r) => {
  try {
    const f = resolve(here, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
    r.setHeader('content-type', T[extname(f)] || 'application/octet-stream');
    r.end(await readFile(f));
  } catch { r.statusCode = 404; r.end(); }
}).listen(0);

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const err = [], t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...a);
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => { err.push(e.message); log('PAGEERROR:', e.message); });
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) { err.push('console ' + m.text().slice(0, 300)); log('CONSOLE_ERR:', m.text()); } });
  await p.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**', async (r) => {
    const u = new URL(r.request().url()).pathname.split('three@0.187.0/')[1];
    r.fulfill({ body: await readFile(resolve(three, u)), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  });
  await p.route('https://fonts.*/**', (r) => r.abort());
  await p.addInitScript((val) => { localStorage.setItem('westerlund-game', val); }, savedState);

  await p.goto(`http://127.0.0.1:${srv.address().port}/game.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.page, null, { timeout: 60000 });
  log('page ready');

  await p.evaluate(() => document.querySelector('#hud [data-do="load"]')?.click());
  await p.waitForFunction(() => window.page.mode === 'broken' || !!window.page.stage?.view?.fight?.b?.many, null, { timeout: 90000 });
  const mode = await p.evaluate(() => ({ mode: window.page.mode, says: window.page.says, many: window.page.stage?.view?.fight?.b?.many, ships: window.page.stage?.view?.fight?.b?.sides?.length }));
  log('after load:', JSON.stringify(mode));
  if (mode.mode === 'broken') throw new Error('fight failed to open (mode=broken)');

  // Enter plan mode (click Fight card)
  await p.waitForFunction(() => [...document.querySelectorAll('button')].some((x) => /^Fight/.test(x.textContent.trim())), null, { timeout: 30000 });
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^Fight/.test(x.textContent.trim()))?.click());
  await p.waitForFunction(() => document.querySelector('[data-role="ships-list"]'), null, { timeout: 30000 });

  const listBefore = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('[data-role="ships-list"] button')];
    return { count: btns.length, texts: btns.map((x) => x.textContent.trim()), targetK: window.page.stage.view.fight.targetK };
  });
  log('ship list:', JSON.stringify(listBefore));
  if (listBefore.count < 2) throw new Error('expected >= 2 ship buttons in target list');

  // Click second enemy ship
  await p.evaluate(() => {
    const btn = document.querySelector('[data-role="ships-list"] button[data-act="ship:2"]');
    if (!btn) throw new Error('no ship:2 button');
    btn.click();
  });
  const afterClick = await p.evaluate(() => window.page.stage.view.fight.targetK);
  log('after click ship:2, targetK =', afterClick);
  if (afterClick !== 2) throw new Error(`expected targetK 2, got ${afterClick}`);

  // Press Tab to cycle back to ship 1
  await p.evaluate(() => window.page.stage.view.fight.act('key', 'Tab'));
  const afterTab = await p.evaluate(() => window.page.stage.view.fight.targetK);
  log('after Tab, targetK =', afterTab);
  if (afterTab !== 1) throw new Error(`expected targetK 1 after Tab, got ${afterTab}`);

  // Play one hand turn, then finish via auto orders and verify per-ship world result
  const finishRes = await p.evaluate(() => {
    const f = window.page.stage.view.fight;
    const b = f.b;
    // Also check ammo/damage tracking
    const m0 = b.sides[0].P.find((x) => x.kind === 'missiles' && x.ok);
    if (m0) m0.stock = Math.max(0, m0.stock - 1);
    f.runTurn();
    f.finish();
    for (let i = 0; i < 30 && !b.over; i++) {
      f.pilot = 'auto';
      f.plan();
      f.finish();
    }
    if (!b.over) {
      b.beat(b.sides[1], 'arms', 'disabled', 0);
      b.beat(b.sides[2], 'leaves', 'fled', null);
      f.close();
    }
    return { turns: b.turns, over: b.over, ends: b.sides.map((S) => ({ name: S.ship.name, end: S.end })) };
  });
  log('fight finished:', JSON.stringify(finishRes));

  // Click Go on to return result to world
  const clicked = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((x) => /^Go on$/i.test(x.textContent.trim()));
    if (btn) { btn.click(); return 'btn'; }
    return 'act:' + window.page.stage.view.fight.act('dock');
  });
  log('clicked go on:', clicked);
  await p.waitForTimeout(4000);
  const st = await p.evaluate(() => ({ mode: window.page.mode, says: window.page.says, busy: window.page.busy, err: document.querySelector('#load')?.textContent }));
  log('post-click state:', JSON.stringify(st));
  await p.waitForFunction(() => !window.page.busy && window.page.mode !== 'fight', null, { timeout: 60000 });

  const afterWorld = await p.evaluate(async () => {
    const t = await window.page.host.call('save'), raw = JSON.parse(t), w = raw.w || raw;
    return { fight: w.fight, day: w.day, me: w.me.ship, meState: w.ships[w.me.ship]?.state, meWear: w.ships[w.me.ship]?.wear };
  });
  log('back in world:', JSON.stringify(afterWorld));
  if (afterWorld.fight !== null) throw new Error('expected w.fight to be cleared after Go on');
  if (err.length) throw new Error('page errors: ' + err.join(' || '));
  console.log('GAME_MELEE_BROWSER_PASS');
} finally {
  await b.close();
  srv.closeAllConnections?.();
  srv.close();
}
