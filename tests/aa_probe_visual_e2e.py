"""TEMPORARY: what makes the new-game page heavy without a graphics chip. It ends red on purpose."""
import argparse
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--target")
ap.add_argument("--out-dir")
ap.parse_args()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/previews/westerlund/"
CSS = {
    "base": "", "no-3d": "", "one-ship": ".berth[data-side='1'] canvas{display:none!important}", "no-hall": ".hall{display:none!important}", "no-mask": ".room{mask:none!important}", "no-blend": ".room{background-blend-mode:normal!important}",
    "no-pulse": ".berth *{animation:none!important}", "no-shadow": ".ng,.ng *{text-shadow:none!important}", "no-pulse-shadow": ".berth *{animation:none!important}.ng,.ng *{text-shadow:none!important}",
}
TURN = """async () => { const said = [], { Turn } = await import('./turn.js'); for (const [w, h, fine] of [[424, 210, 1], [424, 210, .55], [565, 280, 1]]) for (const id of ['role1', 'craft2']) { const c = document.createElement('canvas'); c.style.cssText = `width:${w}px;height:${h}px;display:block`; document.body.append(c); let a = performance.now(); const t = new Turn(c), made = performance.now() - a; a = performance.now(); await t.show(id); const load = performance.now() - a; t.fine = fine; const one = () => { const b = performance.now(); t.busy = null; t.angle += .05; t.draw(); t.g.readPixels(0, 0, 1, 1, t.g.RGBA, t.g.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - b; }; const first = one(), l = []; for (let i = 0; i < 6; i++) l.push(one()); said.push(`${id} ${w} x${fine}: made ${made.toFixed(0)}, loaded ${load.toFixed(0)}, first ${first.toFixed(0)}, then ${l.map((x) => x.toFixed(0)).join(' ')} ms, ${t.n / 3} triangles`); c.remove(); } return said; }"""
MAKE = """async ([life, step]) => { const r = await import('./start-self.js'); let c = r.called(r.fresh(), 'Mara Voss'); if (step === 'job') { c = r.trait(r.trait(c, 'curious'), 'kind'); if (life) c = r.live(c, life); } localStorage.setItem('nmb-new-game-2', JSON.stringify({ c, step })); }"""
RATE = "() => new Promise((r) => { const a = performance.now(), l = []; let was = a, gap = 0; const f = () => { const t = performance.now(); gap = Math.max(gap, t - was); was = t; l[Math.floor((t - a) / 1000)] = (l[Math.floor((t - a) / 1000)] || 0) + 1; if (t - a > 9000) r(`${[...l].map((x) => x || 0).join(' ')}, longest wait ${gap.toFixed(0)} ms`); else requestAnimationFrame(f); }; requestAnimationFrame(f); })"

from playwright.sync_api import sync_playwright  # noqa: E402

with sync_playwright() as pw:
    browser = launch(pw.chromium, headless=True)
    p = browser.new_page()
    p.goto(URL.replace("previews/westerlund/", "fonts/"))
    try:
        for line in p.evaluate(TURN.replace("./turn.js", "/previews/westerlund/turn.js")):
            print("probe turn", line, flush=True)
    except Exception as e:  # noqa: BLE001
        print("probe turn", str(e)[:300], flush=True)
    p.close()
    for step, life in (("job", "officer"),):
        for kind, css in CSS.items():
            p = browser.new_page(viewport={"width": 1920, "height": 1080})
            try:
                if kind == "no-3d":
                    p.add_init_script("const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return k === 'webgl2' ? null : g.call(this, k, o); };")
                p.goto(URL + "new-game.css")
                p.goto(URL + "new-game.html")
                p.evaluate(MAKE, [life, step])
                p.reload()
                if css:
                    p.add_style_tag(content=css)
                p.wait_for_timeout(1500)
                if step == "self":
                    p.evaluate("() => document.querySelector('.step:not(.off) [data-id=curious]').click()")
                rate = p.evaluate(RATE)
                t = time.monotonic()
                p.screenshot(timeout=60_000)
                print(f"probe {step} {life or '-'} {kind}: pictures in each second {rate}, picture {time.monotonic() - t:.1f} s", flush=True)
            except Exception as e:  # noqa: BLE001
                print(f"probe {step} {life or '-'} {kind}: {str(e)[:120]!r}", flush=True)
            p.close()
    browser.close()
sys.exit(1)
