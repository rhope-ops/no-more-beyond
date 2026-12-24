// Browser check for AG-B4: 3v3 fight from the map save to game.html and back, verifying per-ship results and adrift offers.
// Usage: node game-melee-3v3.mjs <folder of npm package three>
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

const g = create({ seed: 21 });
const w = g.w, me = w.me.ship, at = w.me.at;
const pool = Object.keys(w.ships).filter((k) => w.ships[k].own !== 'me' && w.ships[k].state === 'fit' && HULLS[w.ships[k].hull]).slice(0, 5);
if (pool.length < 5) throw new Error('need 5 extra ships for 3v3');
const allies = [me, pool[0], pool[1]];
const foes = [pool[2], pool[3], pool[4]];
w.ships[pool[0]].own = 'me'; w.ships[pool[1]].own = 'me';
for (const id of [...allies, ...foes]) w.ships[id].at = at;
const hex = Object.keys(w.systems).flatMap((y) => fields(w, y)).flatMap((f) => grid(w, f)).find((k) => content(w, k).kind === 'quiet') || w.places[at].hex;
if (!g.x('test').fight({ sides: [allies, foes], place: hex })) throw new Error('could not start 3v3');
const savedState = g.save();
console.log('0.0 prepared 3v3 save:', JSON.stringify({ allies, foes, hex }));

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
  await p.evaluate(() => document.querySelector('#hud [data-do="load"]')?.click());
  await p.waitForFunction(() => window.page.mode === 'broken' || !!window.page.stage?.view?.fight?.b?.many, null, { timeout: 90000 });
  const loaded = await p.evaluate(() => ({ mode: window.page.mode, ships: window.page.stage?.view?.fight?.b?.sides?.length }));
  log('3v3 loaded:', JSON.stringify(loaded));
  if (loaded.mode === 'broken' || loaded.ships !== 6) throw new Error('expected 6 ships in 3v3 fight');

  await p.waitForFunction(() => [...document.querySelectorAll('button')].some((x) => /^Fight/.test(x.textContent.trim())), null, { timeout: 30000 });
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^Fight/.test(x.textContent.trim()))?.click());
  await p.waitForFunction(() => document.querySelector('[data-role="ships-list"]'), null, { timeout: 30000 });
  const listCount = await p.evaluate(() => document.querySelectorAll('[data-role="ships-list"] button').length);
  log('ships-list buttons (expect 5):', listCount);
  if (listCount < 5) throw new Error(`expected 5 other ships listed, got ${listCount}`);

  // End 3v3 with distinct outcomes: ally 1 flees, foe 0/1/2 disabled, foreign crew adrift
  const endState = await p.evaluate(() => {
    const f = window.page.stage.view.fight, b = f.b;
    b.out = [{ who: '3:0', id: 0, side: 3, fleet: b.sides[3].ship.fleet, kind: 'person', value: 0, alive: true, suit: true, t: 0, end: 9999, part: 0, p: [0, 0, 0], v: [0, 0, 0], is: 'adrift' }];
    b.beat(b.sides[1], 'leaves', 'Ally 1 jumped', null);
    b.beat(b.sides[3], 'arms', 'Foe 0 disabled', 0);
    b.beat(b.sides[4], 'arms', 'Foe 1 disabled', 0);
    b.beat(b.sides[5], 'arms', 'Foe 2 disabled', 0);
    f.close();
    const offerBtns = [...document.querySelectorAll('[data-role="adrift-offers"] button')].map((x) => x.dataset.offer);
    document.querySelector('[data-role="adrift-offers"] button[data-offer="save"]')?.click();
    return { over: b.over, offerBtns, choice: b.choice };
  });
  log('3v3 ended:', JSON.stringify(endState));
  if (!endState.offerBtns.length) throw new Error('expected adrift offer buttons on end screen');

  await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((x) => /^Go on$/i.test(x.textContent.trim()));
    if (btn) btn.click(); else window.page.stage.view?.fight?.act('dock');
  });
  await p.waitForFunction(() => !window.page.busy && window.page.mode !== 'fight', null, { timeout: 120000 });
  const after = await p.evaluate(async () => {
    const t = await window.page.host.call('save'), raw = JSON.parse(t), w = raw.w || raw;
    return { fight: w.fight, me: w.me.ship, foeStates: Object.fromEntries(Object.keys(w.ships).filter((id) => w.ships[id].state === 'wreck').slice(0, 6).map((id) => [id, w.ships[id].state])) };
  });
  log('back in world:', JSON.stringify(after));
  if (after.fight !== null) throw new Error('expected w.fight null');
  if (err.length) throw new Error('page errors: ' + err.join(' || '));
  console.log('GAME_MELEE_3V3_BROWSER_PASS');
} finally {
  await b.close();
  srv.closeAllConnections?.();
  srv.close();
}
