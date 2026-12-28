"""The map of the first order as a film. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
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


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the map as a film: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    begun = time.time()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1280, "height": 720})
        p.set_default_timeout(400_000)
        p.add_init_script("localStorage.setItem('nmb-hex-level', '3')")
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

        def run(s, name=None):
            r = p.evaluate("(s) => { voyage.step(s); const v = voyage.v; return { t: Math.round(v.t), left: Math.round(v.left()), over: v.over && v.over.how, D: +voyage.V.cam.D.toPrecision(3), say: document.querySelector('#say').textContent, next: document.querySelector('#next').textContent }; }", s)
            print("STATE", name, round(time.time() - begun), json.dumps(r), flush=True)
            if name:
                shot(name)
            return r

        def act(code):
            print("ACT", code, json.dumps(p.evaluate(f"() => {{ const r = {code}; return r === undefined ? null : JSON.parse(JSON.stringify(r ?? null)); }}")), flush=True)

        try:
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-map.html")
            p.wait_for_function("() => document.body.classList.contains('ready') || document.body.classList.contains('flat')", polling=300)
            p.evaluate("() => voyage.hold(true)")
            print("READY", round(time.time() - begun), p.evaluate("() => JSON.stringify(voyage.V?.info())"), flush=True)
            p.wait_for_timeout(1500)
            part = int(os.environ.get("GITHUB_RUN_NUMBER", "1")) % 2
            eye = "(k) => document.querySelector(`[data-eye=${k}]`).click()"
            if part:
                run(.2, "ship")
                act("voyage.choose('buoy')")
                for i in range(16):
                    r = run(1.0 if i < 5 else 3.0, "fly")
                    if r["left"] == 0 and i > 6:
                        break
                run(5, "there")
                act("voyage.act('buoy', 'log')")
                run(2, "log")
                act("voyage.choose('wreck')")
                for i in range(12):
                    r = run(1.5, "near")
                    if p.evaluate("() => voyage.held"):
                        run(3, "sight")
                        p.evaluate("() => document.querySelector('[data-act=on]').click()")
                    if r["over"]:
                        break
            else:
                act("voyage.choose('buoy')")
                run(16, "way")
                p.evaluate(eye, "me")
                run(4, "hull")
                for i in range(4):
                    run(1.5, "hull-fly")
                act("(voyage.V.turn(1.6, .1), 1)")
                run(1, "hull-star")
                run(1.5, "hull-star2")
                act("(voyage.V.zoom(420, 640, 360), 1)")
                run(1, "hull-back")
                for k, q in (("ring", [118, .5, 30]), ("edge", [-71, .4, -97]), ("dark", [-37, .4, -114])):
                    act(f"(voyage.v.stop(), voyage.v.rest(), voyage.v.me.p = voyage.v.flat({q}), voyage.F.jump(true), voyage.go({{ p: voyage.v.flat([{q[0]} + 60, 1, {q[2]} + 40]) }}), 1)")
                    p.evaluate(eye, "me")
                    run(9, k)
                    act("(voyage.V.turn(2.4, 0), 1)")
                    run(1.5, k + "-turned")
        except Exception as e:
            print("westerlund Error test", str(e)[:1500], flush=True)
        print("INFO", p.evaluate("() => JSON.stringify(window.voyage?.V?.info())"), flush=True)
        b.close()
    srv.shutdown()
    print(f"film: {n} pictures, {round(time.time() - begun)} s")
    return 1


if __name__ == "__main__":
    sys.exit(main())
