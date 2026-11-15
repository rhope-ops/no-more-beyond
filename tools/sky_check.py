#!/usr/bin/env python3
"""Node Previewer backdrop check: red hue, arena contrast, cost per frame, seed determinism, screenshots.

  python3 tools/sky_check.py                          # 1280x720, 1920x1080, 2560x1440 + busy case, all checks
  python3 tools/sky_check.py --views 1920x1080 --no-busy
  python3 tools/sky_check.py --file node-field.html   # check the in-game copy instead (served from the repo root)
  python3 tools/sky_check.py --out <dir> --json r.json

It loads the page (default previews/node-previewer.html, served with game/ -> repo root, fonts/, sfx/ like the
artifact), then calls the page's own top-level functions: buildSky()/drawSky(t) for the backdrop and draw(t) for
the whole frame. A new backdrop must keep those names; it may expose window.SKY (its config) and SKY.enabled.

Numbers:
- RED: share of backdrop-only pixels (drawSky, no arena) with saturation >= --sat, brightness >= --val and a hue
  inside the danger band. The band is GAME.palette.danger's hue (12 deg today) minus --below / plus --above
  degrees (default 345..30). FAIL if any pixel is in the band. Danger red belongs to enemy projectiles/telegraphs.
- CONTRAST: relative luminance (WCAG), worst of t = 0/45/90/135 s, under the arena floor (radius ARENA, inside the lit rim). 'sky p99' is drawSky
  alone and is the gate: <= --cap (0.040) gives GAME.palette.danger >= 3.5:1. 'arena p99' adds the arena floor (glass
  disc, engraved rings) with no fighting (fx, rounds, enemies, OVR and CLR charge cleared); it is info, because the
  engraved rings alone reach about .035 and they are arena chrome, not backdrop. Ratios use arena p99 (conservative).
  Enemy bodies (obsidian) cannot reach 3:1 on any dark backdrop; they read by their lit edges, so they are not gated.
- COST: ms per call of drawSky(t) and of draw(t), each call followed by a 1-pixel readback so the software GPU
  finishes the work (the readback cost is in both numbers; compare before/after, not to the 16.7 ms budget).
  bake = first drawSky after a resize (the offscreen layer build). Headless SwiftShader numbers are for comparing
  code changes only; the Administrator's Shift+B is the real-device check.
- SEED: sha256 of the backdrop at t=0 on two separate page loads; SAME or DIFFERENT.
- FLICKER: share of backdrop pixels under the arena whose luminance moves > 0.01 between t=10 s and t=10.1 s
  (info only: twinkle must stay out of the arena; slow rotation moves a few pixels).
"""
import argparse, asyncio, colorsys, hashlib, json, os, socket, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from browser import launch

ROOT = Path(__file__).resolve().parents[1]
PALETTE = ['danger', 'dangerCore', 'bone', 'sys', 'violet', 'obsidian', 'obsidianHi']


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


HOOK = ("window.__P=new Proxy({},{has:(_,k)=>{if(typeof k!=='string'||k in window)return false;try{eval(k);return true}catch(e){return false}},"
        "get:(_,k)=>typeof k==='string'?eval(k):undefined,set:(_,k,v)=>{window.__v=v;eval(k+'=window.__v');return true}});\n")


def serve_dir(file):
    """Temp dir that mirrors the repo root plus game/ -> root (the artifact layout previews expect), and a copy of
    the page with a debug hook: window.__P reads/writes the page's private (IIFE) bindings by name."""
    p = (ROOT / file).resolve()
    d = Path(tempfile.mkdtemp(prefix='skycheck-'))
    for e in ROOT.iterdir():
        if e.name != '.git':
            (d / e.name).symlink_to(e)
    (d / 'game').symlink_to(ROOT)
    src = p.read_text()
    i = src.rindex('})();')
    (d / '__sky_page.html').write_text(src[:i] + HOOK + src[i:])
    return d, '__sky_page.html'


def lum(r, g, b):
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)


def hexlum(h):
    h = h.lstrip('#')
    return lum(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


# In-page helpers. They read the page's top-level bindings (classic-script globals).
JS_PREP = """async () => {
  for (let i = 0; i < 200 && !window.__P; i++) await new Promise(r => setTimeout(r, 50));
  with (window.__P) {
  for (let i = 0; i < 200 && !(typeof skyBuilt !== 'undefined' && skyBuilt); i++) { await new Promise(r => setTimeout(r, 50)); }
  window.__sky = {
    ellipse(R) {                      // arena floor on screen (inside the lit rim): sample points, device px
      basis(); R = R || ARENA; const s = S() * DPR, c = toScreen(0, 0), pts = [];
      for (let k = 0; k < 6000; k++) { const a = k * 2.39996, r = R * Math.sqrt((k + .5) / 6000);
        const x = r * Math.cos(a), y = r * Math.sin(a), q = proj(x, y);
        pts.push([Math.round(c.X * DPR + q.X * s), Math.round(c.Y * DPR + q.Y * s)]); }
      return pts; },
    quiet() { fxs.length = 0; rounds.length = 0; enemies.length = 0; if (typeof shards !== 'undefined') shards.length = 0;
      if (typeof missiles !== 'undefined') missiles.length = 0; ovr = 0; charge = null; },
    pixels() { const d = ctx.getImageData(0, 0, cv.width, cv.height).data; return d; },
  };
  return { w: cv.width, h: cv.height, dpr: DPR, danger: GAME.palette.danger,
           palette: Object.fromEntries(%s.map(k => [k, GAME.palette[k]])), hasSKY: typeof SKY !== 'undefined' };
} }""" % json.dumps(PALETTE)

JS_BACKDROP = """async (t) => { with (window.__P) {   // backdrop only at time t; returns RGBA as a base64 string for hashing and hue tests
  basis(); drawSky(t); const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
  let s = ''; const CH = 0x8000; for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
  return btoa(s);
} }"""

JS_ARENA = """async (t) => { with (window.__P) {      // luminance under the arena: sky alone, then sky + arena floor (no fighting)
  window.__sky.quiet(); const pts = window.__sky.ellipse(), grab = () => { const d = ctx.getImageData(0, 0, cv.width, cv.height).data, o = [];
    for (const [x, y] of pts) { if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) continue; const i = (y * cv.width + x) * 4; o.push([d[i], d[i + 1], d[i + 2]]); } return o; };
  basis(); drawSky(t); const sky = grab(); drawArena(t); return { sky, comp: grab() };
} }"""

JS_COST = """async (n) => { with (window.__P) {
  const one = () => ctx.getImageData(0, 0, 1, 1);
  window.__P.skyDirty = true;
  let t0 = performance.now(); basis(); drawSky(0); one(); const bake = performance.now() - t0;
  for (let i = 0; i < 10; i++) { drawSky(i * 16.7); one(); }
  t0 = performance.now(); for (let i = 0; i < n; i++) { basis(); drawSky(1000 + i * 16.7); one(); } const sky = (performance.now() - t0) / n;
  t0 = performance.now(); for (let i = 0; i < n; i++) { draw(1000 + i * 16.7); one(); } const full = (performance.now() - t0) / n;
  t0 = performance.now(); for (let i = 0; i < n; i++) { one(); } const rb = (performance.now() - t0) / n;
  // rAF intervals over 3 s with the page's own loop running
  const iv = await new Promise(res => { const a = []; let last = 0, end = performance.now() + 3000;
    const f = ts => { if (last) a.push(ts - last); last = ts; if (ts < end) requestAnimationFrame(f); else res(a); }; requestAnimationFrame(f); });
  iv.sort((a, b) => a - b);
  return { bake, sky, full, readback: rb, rafMed: iv[iv.length >> 1], rafP95: iv[Math.floor(iv.length * .95)] };
} }"""

JS_BUSY = """async () => { with (window.__P) {   // own every real node at max rank so the weapon demo runs everything
  for (const n of NODES) if (!n.ghost) st.owned.set(n.id, n.max || 1);
  st.budget = 1e6; try { ui(); } catch (e) {}
} }"""


def hsv_band(h, lo, hi):
    return (lo <= h <= hi) if lo <= hi else (h >= lo or h <= hi)


def red_scan(raw, w, hh, o, dhue):
    lo, hi = (dhue - o.below) % 360, (dhue + o.above) % 360
    bad, worst = 0, None
    for i in range(0, len(raw), 4):
        r, g, b = raw[i] / 255, raw[i + 1] / 255, raw[i + 2] / 255
        mx = max(r, g, b)
        if mx < o.val:
            continue
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        if s >= o.sat and hsv_band(h * 360, lo, hi):
            bad += 1
            if worst is None or s * v > worst[0]:
                px = i // 4
                worst = (s * v, px % w, px // w, '#%02x%02x%02x' % (raw[i], raw[i + 1], raw[i + 2]))
    return bad, (lo, hi), worst


async def run_view(pw, url, view, o, busy=False):
    w, h = map(int, view.split('x'))
    b = await launch(pw.chromium)
    pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=o.dpr)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.goto(url)
    info = await pg.evaluate(JS_PREP)
    await pg.wait_for_timeout(1500)
    if busy:
        await pg.evaluate(JS_BUSY)
        await pg.wait_for_timeout(o.busy_ms)
    res = {'view': view, 'busy': busy, 'canvas': [info['w'], info['h']], 'dpr': info['dpr'], 'hasSKY': info['hasSKY']}
    shot = Path(o.out) / f'sky-{view}{"-busy" if busy else ""}.png'
    bb = await pg.locator('#screen').bounding_box()
    await pg.screenshot(path=str(shot), clip=bb, timeout=120000)
    res['shot'] = str(shot)
    if not busy:
        import base64
        raw0 = base64.b64decode(await pg.evaluate(JS_BACKDROP, 0))
        res['digest'] = hashlib.sha256(raw0).hexdigest()[:16]
        dh = colorsys.rgb_to_hsv(*[int(info['danger'][i:i + 2], 16) / 255 for i in (1, 3, 5)])[0] * 360
        bad, band, worst = red_scan(raw0, info['w'], info['h'], o, dh)
        res['red'] = {'pixels': bad, 'share': bad / (len(raw0) // 4), 'band': band, 'worst': worst}
        a = base64.b64decode(await pg.evaluate(JS_BACKDROP, 10000))
        c = base64.b64decode(await pg.evaluate(JS_BACKDROP, 10100))
        ell = await pg.evaluate('() => window.__sky.ellipse()')
        moved = tot = 0
        for x, y in ell:
            if 0 <= x < info['w'] and 0 <= y < info['h']:
                i = (y * info['w'] + x) * 4; tot += 1
                if abs(lum(*[v / 255 for v in a[i:i + 3]]) - lum(*[v / 255 for v in c[i:i + 3]])) > .01:
                    moved += 1
        res['flicker'] = moved / max(1, tot)
        Ls = L = None   # the streams flow, so the worst of four flow phases counts
        for t in (0, 45000, 90000, 135000):
            A = await pg.evaluate(JS_ARENA, t)
            ls = sorted(lum(r / 255, g / 255, bb / 255) for r, g, bb in A['sky'])
            lc = sorted(lum(r / 255, g / 255, bb / 255) for r, g, bb in A['comp'])
            if Ls is None or ls[int(len(ls) * .99)] > Ls[int(len(Ls) * .99)]:
                Ls = ls
            if L is None or lc[int(len(lc) * .99)] > L[int(len(L) * .99)]:
                L = lc
        p99 = L[int(len(L) * .99)]
        res['arena'] = {'p50': L[len(L) // 2], 'p99': p99, 'max': L[-1], 'skyP50': Ls[len(Ls) // 2], 'skyP99': Ls[int(len(Ls) * .99)], 'skyMax': Ls[-1],
                        'ratios': {k: (hexlum(v) + .05) / (p99 + .05) for k, v in info['palette'].items() if v}}
    res['cost'] = await pg.evaluate(JS_COST, o.frames)
    res['errors'] = errors[:5]
    await b.close()
    return res


async def seed_check(pw, url, view, o):
    import base64
    w, h = map(int, view.split('x'))
    out = []
    for _ in range(2):
        b = await launch(pw.chromium)
        pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=o.dpr)
        await pg.goto(url); await pg.evaluate(JS_PREP); await pg.wait_for_timeout(800)
        out.append(hashlib.sha256(base64.b64decode(await pg.evaluate(JS_BACKDROP, 0))).hexdigest()[:16])
        await b.close()
    return out


async def main(o):
    Path(o.out).mkdir(parents=True, exist_ok=True)
    d, name = serve_dir(o.file)
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(d)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(.8)
    url = f'http://127.0.0.1:{port}/{name}?tier=high'  # auto tiers would cut quality on a slow headless clock
    results, ok = [], True
    try:
        async with async_playwright() as pw:
            for v in o.views.split(','):
                results.append(await run_view(pw, url, v, o))
            if o.busy:
                results.append(await run_view(pw, url, o.views.split(',')[1 if ',' in o.views else 0], o, busy=True))
            seeds = await seed_check(pw, url, o.views.split(',')[0], o)
    finally:
        srv.terminate()
    print(f'{"view":<12}{"red px":>8}{"sky p99":>9}{"arena p99":>11}{"danger":>8}{"bone":>7}{"sys":>7}{"flick":>7}{"bake":>8}{"sky ms":>8}{"draw ms":>9}{"rb ms":>7}{"raf p95":>9}')
    for r in results:
        c = r['cost']
        if r['busy']:
            print(f'{r["view"]+" busy":<12}{"":>8}{"":>9}{"":>11}{"":>8}{"":>7}{"":>7}{"":>7}{c["bake"]:>8.0f}{c["sky"]:>8.2f}{c["full"]:>9.2f}{c["readback"]:>7.2f}{c["rafP95"]:>9.1f}')
            continue
        a, R = r['arena'], r['arena']['ratios']
        print(f'{r["view"]:<12}{r["red"]["pixels"]:>8}{a["skyP99"]:>9.4f}{a["p99"]:>11.4f}{R["danger"]:>8.2f}{R["bone"]:>7.2f}{R["sys"]:>7.2f}{r["flicker"]:>7.3f}{c["bake"]:>8.0f}{c["sky"]:>8.2f}{c["full"]:>9.2f}{c["readback"]:>7.2f}{c["rafP95"]:>9.1f}')
        if r['red']['pixels']:
            ok = False
            print(f'  RED FAIL {r["view"]}: {r["red"]["pixels"]} px ({r["red"]["share"]:.2%}) in hue band {r["red"]["band"][0]:.0f}..{r["red"]["band"][1]:.0f}; worst {r["red"]["worst"]}')
        if a['skyP99'] > o.cap:
            ok = False
            print(f'  CONTRAST FAIL {r["view"]}: backdrop p99 luminance under the arena {a["skyP99"]:.4f} > cap {o.cap}')
        for e in r['errors']:
            print('  page error:', e)
    same = seeds[0] == seeds[1]
    ok &= same
    print(f'SEED {"SAME" if same else "DIFFERENT"} {seeds[0]} {seeds[1]}')
    print('screenshots:', ', '.join(r['shot'] for r in results))
    if o.json:
        Path(o.json).write_text(json.dumps({'results': results, 'seeds': seeds}, indent=1))
    print('SKY CHECK', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--file', default='previews/node-previewer.html')
    ap.add_argument('--views', default='1280x720,1920x1080,2560x1440')
    ap.add_argument('--dpr', type=float, default=1)
    ap.add_argument('--busy', action=argparse.BooleanOptionalAction, default=True, help='also run every weapon at once (second view)')
    ap.add_argument('--busy-ms', type=int, default=6000)
    ap.add_argument('--frames', type=int, default=60, help='calls per cost sample')
    ap.add_argument('--cap', type=float, default=.040, help='max backdrop p99 luminance under the arena')
    ap.add_argument('--sat', type=float, default=.25)
    ap.add_argument('--val', type=float, default=.12)
    ap.add_argument('--below', type=float, default=27, help='band starts this many degrees below the danger hue')
    ap.add_argument('--above', type=float, default=18, help='band ends this many degrees above the danger hue')
    ap.add_argument('--out', default=os.path.join(tempfile.gettempdir(), 'sky-check'))
    ap.add_argument('--json')
    sys.exit(asyncio.run(main(ap.parse_args())))
