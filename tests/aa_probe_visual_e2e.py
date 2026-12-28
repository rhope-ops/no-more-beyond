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
    "base": "", "no-shadow": ".ng,.ng *{text-shadow:none!important}", "no-spark": ".spark{display:none!important}", "no-mask": ".room{mask:none!important}",
    "no-room": ".room{display:none!important}", "no-hall": ".hall{display:none!important}", "no-words": ".step{display:none!important}", "no-3d": "", "layers": ".word{will-change:transform}.hall{will-change:transform}",
}
MAKE = """async ([life, step]) => { const r = await import('./start-self.js'); let c = r.called(r.fresh(), 'Mara Voss'); if (step === 'job') { c = r.trait(r.trait(c, 'curious'), 'kind'); if (life) c = r.live(c, life); } localStorage.setItem('nmb-new-game-2', JSON.stringify({ c, step })); }"""
RATE = "() => new Promise((r) => { let n = 0; const a = performance.now(); const f = () => { n++; const t = performance.now() - a; if (t > 2000) r(n / t * 1000); else requestAnimationFrame(f); }; requestAnimationFrame(f); })"

from playwright.sync_api import sync_playwright  # noqa: E402

with sync_playwright() as pw:
    browser = launch(pw.chromium, headless=True)
    for step, life in (("self", ""), ("job", ""), ("job", "officer")):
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
                p.wait_for_timeout(1500)
                rate = p.evaluate(RATE)
                t = time.monotonic()
                p.screenshot(timeout=60_000)
                print(f"probe {step} {life or '-'} {kind}: {rate:.1f} frames a second, picture {time.monotonic() - t:.1f} s", flush=True)
            except Exception as e:  # noqa: BLE001
                print(f"probe {step} {life or '-'} {kind}: {str(e)[:120]!r}", flush=True)
            p.close()
    browser.close()
sys.exit(1)
