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
# plays until the next moment in `want` comes, draws it, and gives its name back. Between the moments nothing is drawn. A strike is made perfect by hand, so that the scene comes soon
PLAY = """([want, px, py, kill]) => { const S = window.lock, st = S.stage, draw = st.C.render, f = S.f; st.C.render = () => {}; let name = null;
  const AT = { pick: (K) => K.phase === 'pick' && K.t > .45, ride1: (K) => K.phase === 'ride' && K.q > .42, ride2: (K) => K.phase === 'ride' && K.q > .62, ride3: (K) => K.phase === 'ride' && K.q > .84, hit1: (K) => K.phase === 'hit' && K.t > .05, hit2: (K) => K.phase === 'hit' && K.t > .28, home: (K) => K.phase === 'home' && K.t > .2 };
  for (let i = 0; i < 4000 && !name; i++) { __go(16); if (S.over) { name = 'end'; break; } const K = S.take, w = want[0].replace('s-', '');
    if (K) { if (want[0].startsWith('s-') === K.brief && AT[w]?.(K)) { name = want[0]; break; } if (K.picks) { const c = st.see(f.at(st.run1.k)); S.cur = { x: c.x + px, y: c.y + py }; if (K.phase === 'pick' && K.t > .6) S.tapped(); } continue; }
    if (w === 'after' && window.__was) { name = want[0]; break; } const s = f.s[f.cur]; if (s.gone) continue; const m = st.see(f.mark(f.cur)); S.cur = { x: S.cur.x + (m.x - S.cur.x) * .3, y: S.cur.y + (m.y - S.cur.y) * .3 }; s.L = 1; s.jink = 9; for (const x of f.foes) { x.T = Math.min(x.T, .8); x.flare = null; if (!kill) x.hull = Math.max(x.hull, 300); }
    const B = f.band; if (B?.on && f.guns.filter((g) => f.bears(g, f.cur)).length > 1 && Math.abs(f.u - f.pass.mid - B.c) < B.h * .5) { if (kill) s.hull = 4; window.__was = true; S.press('fire'); } if (window.__face) { S.press(window.__face); window.__face = null; } }
  st.C.render = draw; __go(8); return [name || 'none', f.t]; }"""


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
    full, short = ["pick", "ride1", "ride2", "ride3", "hit1", "hit2", "home"], ["s-ride1", "s-ride3", "s-hit1"]
    runs = [("a", 1, 5, "own", "port", (0, -170, 0), full + short, (1920, 1080)), ("b", 3, 4, "capital", "port", (170, 0, 0), full, (1366, 768)), ("c", 1, 3, "small", "", (0, 0, 1), ["pick", "ride2", "hit1", "hit2", "after"], (1366, 768)), ("d", 2, 8, "own", "", (-120, 60, 0), ["pick", "ride2", "hit2"], (1366, 768))]
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for run, fight, seed, ship, face, (px, py, kill), want, (wide, high) in runs:
            p = b.new_page(viewport={"width": wide, "height": high})
            p.set_default_timeout(900_000)
            p.add_init_script(CLOCK)
            p.on("pageerror", lambda e: print("lock Error page", str(e)[:900], (getattr(e, "stack", "") or "")[:900], flush=True))
            p.on("console", lambda e: print("lock console", e.text[:900], flush=True) if e.type == "error" else None)
            p.route(re.compile("^never"), lambda r: r.abort())
            t0 = time.time()
            try:
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html?go&fine&fight={fight}&seed={seed}&ship={ship}")
                p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
                p.evaluate("([f, o]) => { window.__face = f || null; window.lock.f.prefer = o; }", [face, "guns"])
                p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
                left = list(want)
                while left:
                    name, t = p.evaluate(PLAY, [left, px, py, kill])
                    print(f"lock run {run} {name} at {t:.1f} s, real {time.time() - t0:.0f} s", flush=True)
                    show(p, f"{run}-{name}")
                    if name not in left:
                        break
                    left.remove(name)
            except Exception as e:  # the other fights still count
                print("lock Error", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
