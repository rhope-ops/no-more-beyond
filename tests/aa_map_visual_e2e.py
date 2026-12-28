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
                print("RECTS", p.evaluate("""() => JSON.stringify([innerHeight, visualViewport.height, ...['#sky', '#gl', '#say', '#bar', 'footer', 'main'].map((k) => { const e = document.querySelector(k), r = e.getBoundingClientRect(), c = getComputedStyle(e); return [k, r.y, r.height, c.position, c.inset, c.backgroundColor, c.backgroundImage.slice(0, 60)]; })])"""), flush=True)
                act("(voyage.look('me', 1), voyage.V.zoom(1, 640, 360), 1)")
                run(1.5, "start")
                act("(voyage.V.move({ f: [0, 0, 0], D: 1150, pit: 1.0, yaw: .7 }, 1), 1)")
                run(2, "whole")
                act("(voyage.V.move({ f: [120, 0, 120], D: 330, pit: .8, yaw: .7 }, 1), 1)")
                run(2, "half")
                act("voyage.choose('w0')")
                for i in range(9):
                    r = run(1.0 if i < 2 else 3.0, "stop")
                    if r["left"] == 0 and i > 3:
                        break
                run(5, "stop-there")
                act("voyage.act('w0', 'ask')")
                run(2, "stop-asked")
                p.evaluate(eye, "me")
                act("voyage.choose('buoy')")
                p.evaluate(eye, "me")
                run(6, "hull")
                run(3, "hull-fly")
                act("(voyage.V.turn(1.6, .1), 1)")
                run(3, "hull-star")
                for k in ("w5", "w6", "w4", "w8", "w10", "w11", "w9", "w7"):
                    act(f"(voyage.v.rest(), voyage.v.me.p = voyage.v.get('{k}').p.map((x, i) => x + [-900, 250, 500][i]), voyage.F.jump(true), voyage.v.tick(), voyage.choose('{k}'), 1)")
                    run(7, k)
                    act(f"(voyage.V.near('{k}', 1), 1)")
                    run(2.5, k + "-near")
        except Exception as e:
            print("westerlund Error test", str(e)[:1500], flush=True)
        print("INFO", p.evaluate("() => JSON.stringify(window.voyage?.V?.info())"), flush=True)
        b.close()
    srv.shutdown()
    print(f"film: {n} pictures, {round(time.time() - begun)} s")
    return 1


if __name__ == "__main__":
    sys.exit(main())
