"""The fight as a film, picture by picture. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
import base64
import functools
import http.server
import json
import os
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

CLOCK = """(() => { window.__real = performance.now.bind(performance); let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (n = 1, dt = 50) => { for (let i = 0; i < n; i++) { T += dt; const l = list; list = []; for (const f of l) f(T); } }; })();"""
# some pictures without drawing, then one that is drawn. how: what the hand does in a window
STEP = """([n, how]) => { const s = pass.stage, C = s.C, r = C.render; let worst = 0; for (let i = 0; i < n; i++) { if (i < n - 1) C.render = () => {}; else delete C.render, C.render = r; const w = pass.win; if (w && how !== 'none') { const T = (performance.now() - w.from) / 1000, aim = how === 'early' ? (window.__sum && T > .4 && __sum(w.g, T + .02).n ? T + .02 : 99) : w.g.best; if (T >= aim - .026) pass.press(w.from + aim * 1000); } const t0 = __real(); __go(1); if (i < n - 1) worst = Math.max(worst, __real() - t0); } C.render = r;
  const w = pass.win; return { t: +s.t.toFixed(1), k: +s.k.toFixed(2), busy: pass.busy, over: !!pass.b.over, win: w ? (w.save ? 'save' : 'strike') : '', T: w ? +((performance.now() - w.from) / 1000).toFixed(2) : 0, hit: pass.hit?.word || '', how: s.scene(), where: document.getElementById('where').innerText.replace(/\\n/g, ' '), eye: s.reel.ships.map((q, k) => { const v = q.g.position.clone().project(s.cam); return [k, +(v.x * .5 + .5).toFixed(2), +(.5 - v.y * .5).toFixed(2), v.z < 1 ? Math.round(2 * s.wide(k)) : -1, k && pass.busy ? Math.round(pass.b.flight.d(s.t, k)) : 0]; }), programs: s.R.info.programs.length, ms: +worst.toFixed(1), calls: s.R.info.render.calls, tris: s.R.info.render.triangles }; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the fight as a film: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    odd = int(os.environ.get("GITHUB_RUN_NUMBER", "1")) % 2
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    begun = time.time()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1120, "height": 630})
        p.set_default_timeout(200_000)
        p.add_init_script(CLOCK)
        def look(route):
            r = route.fetch()
            t = r.text()
            a = "u.setValue( gl, v.value, textures );"
            print("westerlund patch", t.count(a), flush=True)
            route.fulfill(response=r, body=t.replace(a, "try { u.setValue( gl, v.value, textures ); } catch ( e ) { console.error( 'UNIFORM', u.id, u.size, v.value && v.value.length, Object.keys( values ).join() ); throw e; }"))

        p.route("**/three.module.js", look)
        p.route("**/three.core.js", lambda route: route.continue_())
        p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:900], flush=True))
        p.on("console", lambda m: print("westerlund Error console", m.text[:1500], flush=True) if m.type in ("error", "warning") and "fonts" not in m.text and "GPU stall" not in m.text else None)
        n = 0

        def shot(name):
            nonlocal n
            n += 1
            data = base64.b64encode(p.screenshot(type="jpeg", quality=62)).decode()
            print(f"@@{n:03d}-{name}.jpg")
            for i in range(0, len(data), 3000):
                print(data[i:i + 3000])
            print("@@END", flush=True)

        try:
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/duel.html")
            p.wait_for_function("() => window.pass?.ready", polling=300)
            if odd:
                p.evaluate("() => { pass.nth = 1; pass.start(4); }")
                p.wait_for_function("() => pass.ready && pass.b.s.length === 3", polling=300)
            p.evaluate("async () => { window.__sum = (await import('./gate.js')).sum; __go(3); }")
            shot("start")
            p.evaluate("() => document.querySelector('[data-act=go]').click()")
            p.evaluate("() => __go(30)")
            shot("orders")
            p.evaluate("() => document.querySelector('[data-face=port]').click()")
            p.evaluate("() => __go(1)")
            shot("orders-port")
            p.evaluate("() => { document.querySelector('[data-range=close]').click(); document.querySelector('[data-act=arms]').click(); }")
            p.evaluate("() => __go(1)")
            shot("orders-weapons")
            for turn, (face, range_, how) in enumerate((("bow", "gun", "best"), ("bow", "gun", "early"), ("port", "close", "best"))):
                p.evaluate(f"() => pass.orders({{ face: '{face}', range: '{range_}' }})")
                p.evaluate("() => __go(20)")
                shot(f"t{turn + 1}-orders")
                p.evaluate("() => pass.engage()")
                last = ""
                for i in range(400):
                    q = p.evaluate(STEP, [4 if last else 9, how])
                    print("westerlund", turn + 1, json.dumps(q), flush=True)
                    shot(f"t{turn + 1}-{q['t']:05.1f}-{q['win'] or q['how']}{q['T'] if q['win'] else ''}")
                    last = q["win"] or q["hit"]
                    if not q["busy"] or time.time() - begun > 1020:
                        break
                if q["over"] or time.time() - begun > 1020:
                    break
        except Exception as e:  # the pictures up to here still count
            print("westerlund Error", str(e)[:900], flush=True)
        finally:
            b.close()
            srv.shutdown()
    print("westerlund the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
