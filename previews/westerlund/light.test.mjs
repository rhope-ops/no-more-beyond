// The switch "Light: now / new" (stage.js, newLight): each state draws its own picture, "now" comes back exactly, and nothing is loaded twice.
//   THREE_DIR=…/node_modules/three node --test light.test.mjs      No THREE_DIR: skipped, not passed. The real page needs the npm package playwright too (NODE_PATH or beside this folder)
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const DIR = process.env.THREE_DIR; let chromium = null; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* the page test is skipped */ }
if (!DIR) test('light', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { library } = await import('./plan-models.mjs'); await library(DIR);
  const THREE = await import('three'), { addLights, newLight, flat } = await import('./stage.js');
  const make = (draw = () => {}) => {
    const scene = new THREE.Scene(), l = addLights(scene, 16), read = () => [l.sun.intensity, l.sun.color.getHex(), l.fill.intensity, l.back.intensity, scene.environmentIntensity, scene.backgroundIntensity, scene.userData.dim ?? 1], seen = [];
    const R = { toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, render(...a) { seen.push(read()); draw(R, ...a); } }, bloom = { strength: .32, radius: .55, threshold: .82, enabled: true };
    return { scene, l, read, seen, R, bloom, light: newLight(R, bloom), cam: new THREE.PerspectiveCamera() };
  };
  test('new: the lamps change for the draw only, and follow what a film does with them', () => {
    const m = make(), a = m.read(); m.R.render(m.scene, m.cam); assert.deepEqual(m.seen[0], a); m.light.set(true); m.R.render(m.scene, m.cam); const n = m.seen[1];
    assert.ok(n[0] > a[0] && n[2] < a[2] * .2 && n[3] === 0 && n[4] < a[4] && n[5] < a[5] && n[6] < 1, 'one strong star, almost no other light'); assert.deepEqual(m.read(), a);
    m.l.sun.intensity = a[0] / 2; m.l.fill.intensity = 0; m.R.render(m.scene, m.cam); assert.ok(Math.abs(m.seen[2][0] - n[0] / 2) < 1e-9); assert.equal(m.seen[2][2], 0, 'a film that puts the light out stays dark');
  });
  test('now again: the lens is as it was', () => {
    const m = make(), a = [m.R.toneMapping, m.R.toneMappingExposure, { ...m.bloom }]; m.light.set(false); m.light.set(true); m.light.set(true); assert.notDeepEqual([m.R.toneMapping, m.R.toneMappingExposure, { ...m.bloom }], a); m.light.set(false); assert.deepEqual([m.R.toneMapping, m.R.toneMappingExposure, { ...m.bloom }], a); m.R.render(m.scene, m.cam); assert.deepEqual(m.seen[0], m.read());
  });
  test('a draw inside a draw does not count twice, and an error gives the lamps back', () => {
    let deep = 0; const m = make((R, s, c) => { if (deep++ < 1) R.render(s, c); else throw Error('stop'); }), a = m.read(); m.light.set(true); assert.throws(() => m.R.render(m.scene, m.cam), /stop/); assert.deepEqual(m.seen[0], m.seen[1]); assert.deepEqual(m.read(), a);
  });
  test('a flat instrument picture is flat, a glass pane is not', () => { assert.ok(flat(new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000))); assert.ok(!flat(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))); assert.ok(!flat(new THREE.PerspectiveCamera())); });

  test('the real page: both states draw a ship, and the switch loads nothing', { skip: chromium ? false : 'playwright is not there', timeout: 3e5 }, async () => {
    const { createServer } = await import('node:http'), { readFile } = await import('node:fs/promises'), { extname, resolve } = await import('node:path'), here = new URL('.', import.meta.url).pathname, TYPE = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
    const srv = createServer(async (q, r) => { try { const f = resolve(here, `.${decodeURIComponent(q.url.split('?')[0])}`); if (!f.startsWith(here)) throw 0; const d = await readFile(f); r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1'); await new Promise((ok) => srv.once('listening', ok));
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      const p = await b.newPage({ viewport: { width: 900, height: 560 } }), errors = []; let asked = 0; p.setDefaultTimeout(2e5); p.on('pageerror', (e) => errors.push(e.message)); p.on('request', () => asked++);
      await p.route('https://cdn.jsdelivr.net/npm/three@*/**', async (r) => r.fulfill({ body: await readFile(resolve(DIR, new URL(r.request().url()).pathname.split('/').slice(3).join('/'))), contentType: 'text/javascript' })); await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
      await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#ships`); await p.waitForFunction(() => window.wl?.show); await p.evaluate(() => { wl.go({ f: 'f2-uic', kind: 'ship', view: 'one', n: '2' }); }); await p.waitForFunction(() => wl.shown.length === 1 && document.getElementById('load').hidden); await p.waitForTimeout(1500);
      // one picture by hand, with all that moves held still: the mean of the ship's pixels, the number of programs, textures and shapes on the card
      const look = (l) => p.evaluate((l) => { document.querySelector(`#light [data-light=${l}]`).click(); wl.composer.render(); const c = document.createElement('canvas'); c.width = 180; c.height = 112; const x = c.getContext('2d'); x.drawImage(wl.R.domElement, 0, 0, 180, 112); const d = x.getImageData(0, 0, 180, 112).data; let sum = 0, lit = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; sum += v; if (v > 240) lit++; } return { sum: sum / d.length, lit, programs: wl.R.info.programs.length, textures: wl.R.info.memory.textures, shapes: wl.R.info.memory.geometries, kept: JSON.parse(localStorage.getItem('wl-state')).light, pressed: document.querySelector('#light [aria-pressed=true]').dataset.light }; }, l);
      await p.evaluate(() => { wl.orbit.turn = false; }); await p.waitForTimeout(500); await look('now'); const first = await look('new'), was = asked, now = await look('now'), neu = await look('new'), again = await look('now');
      assert.deepEqual(errors, []); assert.ok(now.lit > 100 && neu.lit > 40, `a ship stands in both pictures: ${now.lit}, ${neu.lit}`); assert.ok(neu.sum < now.sum * .93, `the new light is another picture: ${neu.sum} against ${now.sum}`); assert.ok(Math.abs(again.sum - now.sum) < now.sum * .03, 'now is as before');
      assert.equal(asked, was, 'no request'); assert.equal(neu.programs, first.programs); assert.equal(again.programs, first.programs, 'no new program after the first time'); assert.equal(again.textures, now.textures); assert.equal(again.shapes, now.shapes); assert.deepEqual([now.pressed, neu.pressed, neu.kept], ['now', 'new', 'new']);
      await look('new'); await p.reload(); await p.waitForFunction(() => window.wl?.show); assert.equal(await p.evaluate(() => document.querySelector('#light [aria-pressed=true]').dataset.light), 'new', 'the browser remembers it');
    } finally { await b.close(); srv.close(); }
  });
}
