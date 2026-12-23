// Opens each version of the show room in a browser and waits until it has drawn for a while. Exit 1 when one stops.
// A light computer is forced (the light level), because it takes other paths than a fast one.
// Usage: node walk.mjs <folder of the npm package three> [text in "element-version", for example intel-] [page folder]
// It needs the package playwright with its Chromium. A whole walk takes a long time without a graphics card.
import { createServer } from 'node:http';
import { readFile } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const [three, only = '', page = dirname(fileURLToPath(import.meta.url))] = process.argv.slice(2);
if (!three) { console.error('usage: node walk.mjs <three folder> [element-version] [page folder]'); process.exit(2); }
const need = createRequire(join(execFileSync('npm', ['root', '-g']).toString().trim(), 'x')), { chromium } = need('playwright');
const TYPE = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', jpg: 'image/jpeg', mp3: 'audio/mpeg' };
const server = createServer((q, r) => { const f = join(resolve(page), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
await new Promise((ok) => server.listen(0, ok));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1400, height: 800 } }), errors = [];
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await p.route('https://cdn.jsdelivr.net/**', (r) => r.fulfill({ path: join(resolve(three), r.request().url().split('three@0.187.0/')[1]), contentType: 'text/javascript' }));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await p.goto(`http://localhost:${server.address().port}/`);
await p.waitForFunction(() => window.wl, null, { timeout: 240000 });
let stopped = 0, seen = 0;
for (const tab of ['combat', 'world', 'interface']) {
  await p.click(`#tabs [data-tab=${tab}]`); await p.waitForSelector('.showtabs button', { timeout: 120000 });
  const count = await p.$$eval('.showtabs button', (l) => l.length);
  for (let i = 0; i < count; i++) {
    await p.$$eval('.showtabs button', (l, n) => l[n].click(), i);
    const { id, versions } = await p.evaluate(() => ({ id: wl.show.e.id, versions: Object.keys(wl.show.e.versions) }));
    for (const v of versions.filter((x) => `${id}-${x}`.includes(only))) {
      const before = errors.length; seen++;
      await p.evaluate((x) => { wl.show.S.lite = true; wl.show.late = 0; wl.show.pick(x); }, v);
      await p.waitForFunction(() => !document.querySelector('.face.big > .wait'), null, { timeout: 240000, polling: 200 }).catch(() => errors.push('still starting'));
      // 45 pictures: past the first of the calls that come each 60 pictures
      await p.waitForFunction(() => (wl.show.late || 0) > 45 || document.querySelector('.face.big > .bad'), null, { timeout: 90000, polling: 200 }).catch(() => errors.push('draws too few pictures'));
      const bad = await p.$('.face.big > .bad');
      if (bad || errors.length > before) { stopped++; console.log(`${id}-${v}: ${errors.slice(before).join(' | ').slice(0, 200) || 'stopped'}`); }
    }
  }
}
console.log(`${seen} versions, ${stopped} with an error`);
await browser.close(); server.close();
process.exit(stopped || !seen ? 1 : 0);
