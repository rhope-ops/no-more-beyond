"""Pictures of the firing solution test (previews/westerlund/lock.html), played by a simple hand. TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture."""
import base64
import functools
import http.server
import os
import re
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

CLOCK = """(() => { let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (dt = 33) => { T += dt; const l = list; list = []; for (const f of l) f(T); }; })();"""
# plays until one of the moments in `want` comes, draws it, and gives its name back. Between the moments nothing is drawn
PLAY = """(want) => { const S = window.lock, st = S.stage, draw = st.C.render, f = S.f; st.C.render = () => {}; const old = (window.__old ??= []); let name = null;
  for (let i = 0; i < 2600 && !name; i++) { __go(33); if (S.over || f.over) { name = 'end'; break; } const near = f.pass.mid - f.u, th = f.threat, L = f.s[f.cur].L;
    if (S.brush) { const p = st.see(f.at(f.painting.k)), a = (performance.now() - S.brush.from) / 1000; S.cur = { x: p.x - 150 + Math.min(300, Math.max(0, a - .7) * 190), y: p.y + 30 - Math.min(60, Math.max(0, a - .7) * 40) }; if (a > .7 && !S.brush.down && !S.brush.done) S.strokeOn(); if (want.includes('paint') && a > 1.3) name = 'paint'; else if (want.includes('trail') && a > 2) name = 'trail'; continue; }
    const m = st.see(f.mark(f.s[f.cur].gone ? f.foes[0].k : f.cur)); S.cur = { x: S.cur.x + (m.x - S.cur.x) * .3, y: S.cur.y + (m.y - S.cur.y) * .3 };
    if (want.includes('flare') && th && th.flare.hit - f.t < .2 && th.flare.hit - f.t > .08) name = 'flare'; else if (want.includes('full') && f.pass.all && f.line.length > 1 && near < .16 && near > .05 && L > .6) name = 'full'; else if (want.includes('early') && f.t > 2.2) name = 'early'; else if (want.includes('shots') && window.__fired && f.t - window.__fired > .22) name = 'shots'; else if (want.includes('hits') && window.__fired && f.t - window.__fired > 1.15) name = 'hits'; else if (want.includes('kick') && window.__rolled && f.t - window.__rolled > .1) name = 'kick'; else if (want.includes('roll') && window.__rolled && f.t - window.__rolled > .45) name = 'roll'; else if (want.includes('beaten') && f.s.some((s) => s.gone) && (window.__dead ??= f.t) < f.t - .5) name = 'beaten';
    if (name) break; if (th && !th.missed && th.flare.hit - f.t < .02) { if (window.__miss) { window.__miss = false; th.missed = true; } else { S.press('dodge'); window.__rolled = f.t; } } else if (f.pass.all && f.line.length && Math.abs(near) < .02 && L > .5) { S.press('fire'); window.__fired = f.t; }
    if (window.__face) { S.press(window.__face); window.__face = null; } }
  st.C.render = draw; __go(16); return [name || 'none', f.t]; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def show(p, name):
    data = base64.b64encode(p.screenshot(type="jpeg", quality=86)).decode()
    print(f"@@{name}.jpg")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the firing solution: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    # the same moments as the picture was at its cheapest before this round (old), as it was at its best (best), and as it is now
    runs = [("a", 1, 5, "own", "", "guns", ["early", "full", "shots"], (1920, 1080), "old"), ("a", 1, 5, "own", "", "guns", ["early", "full", "shots"], (1920, 1080), "best"), ("a", 1, 5, "own", "", "guns", ["early", "full", "shots"], (1920, 1080), "now"),
            ("b", 1, 5, "own", "", "guns", ["full"], (2560, 1440), "old"), ("b", 1, 5, "own", "", "guns", ["full"], (2560, 1440), "now"),
            ("c", 3, 4, "capital", "port", "guns", ["early", "full", "shots", "flare"], (1366, 768), "now"), ("d", 2, 8, "own", "star", "guns", ["full", "paint", "trail"], (1366, 768), "now")]
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for run, fight, seed, ship, face, order, want, (wide, high), look in runs:
            p = b.new_page(viewport={"width": wide, "height": high})
            p.set_default_timeout(900_000)
            p.add_init_script(CLOCK)
            p.on("pageerror", lambda e: print("lock Error page", str(e)[:900], (getattr(e, "stack", "") or "")[:900], flush=True))
            p.on("console", lambda e: print("lock console", e.text[:900], flush=True) if e.type == "error" else None)
            p.route(re.compile("^never"), lambda r: r.abort())
            t0 = time.time()
            if look != "now":
                p.route("**/lock-stage.js", lambda r: r.fulfill(content_type="text/javascript", body=(ROOT / "previews/westerlund/lock-stage.js").read_text(encoding="utf-8").replace("veil: .4, wide: .55, thick: .7", "veil: 1, wide: 1, thick: 1").replace("dust: .16, size: 1024", "dust: .5, size: 768")))
            try:
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html?go&fine&fight={fight}&seed={seed}&ship={ship}")
                p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
                p.evaluate("([f, o]) => { window.__face = f || null; window.__miss = false; window.lock.f.prefer = o; }", [face, order])
                p.evaluate("""(look) => { const st = window.lock.stage; if (!st.pace) st.tune(16); const q = st.pace; q.hold = true; q.step = 0; if (look === 'old') { q.ratio = .55; Object.defineProperty(q, 'now', { value: { samples: 0, gas: 1, dust: 120, glow: 1, map: 2048, shade: true } }); } st.apply(); }""", look)
                left = list(want)
                while left:
                    name, t = p.evaluate(PLAY, left)
                    print(f"lock run {run} {name} at {t:.1f} s, real {time.time() - t0:.0f} s", flush=True)
                    show(p, f"{run}-{name}-{look}")
                    if name not in left:
                        break
                    left.remove(name)
                if run == "c":
                    p.evaluate("() => { document.hasFocus(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); for (let i = 0; i < 3; i++) __go(33); }")
                    show(p, f"{run}-pause")
            except Exception as e:  # the other fights still count
                print("lock Error", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
