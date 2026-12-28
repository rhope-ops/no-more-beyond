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
    import subprocess
    subprocess.run([sys.executable, str(ROOT / "tests/westerlund_shields_visual_e2e.py"), "--out-dir", "/tmp/shield"], check=False)
    for f in sorted(Path("/tmp/shield").glob("*.jpg")):
        print(f"@@{f.name}\n{base64.b64encode(f.read_bytes()).decode()}\n@@END", flush=True)
    if int(os.environ.get("GITHUB_RUN_NUMBER", "1")) % 3 == 0:  # the whole sandbox as its own test plays it
        subprocess.run([sys.executable, str(ROOT / "tests/westerlund_union_visual_e2e.py"), "--out-dir", "/tmp/union"], check=False)
        for f in sorted(Path("/tmp/union").glob("*.jpg"), key=lambda f: f.stat().st_mtime):
            data = base64.b64encode(f.read_bytes()).decode()
            print(f"@@{f.name}")
            for i in range(0, len(data), 3000):
                print(data[i:i + 3000])
            print("@@END", flush=True)
        return 1
    odd = int(os.environ.get("GITHUB_RUN_NUMBER", "1")) % 3 == 1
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
            if odd:
                run(.2, "ship")
                act("voyage.look('all', 3)")
                for i in range(3):
                    run(1, "out")
                run(2, "map")
                act("voyage.choose('buoy')")
                for i in range(22):
                    r = run(1.2, "fly")
                    if r["left"] == 0 and i > 4:
                        break
                run(3, "there")
                act("voyage.act('buoy', 'log')")
                run(3, "log")
            else:
                act("(voyage.choose('buoy'), [1, 2, 3, 4, 5, 6].map(() => voyage.flying() && voyage.skip()), voyage.v.log.length)")
                run(4, "site")
                act("voyage.act('buoy', 'log')")
                run(3, "log")
                act("voyage.choose('wreck')")
                for i in range(12):
                    r = run(1.2, "near")
                    if r["over"]:
                        break
                    if p.evaluate("() => voyage.held"):
                        run(2, "sight")
                        p.evaluate("() => document.querySelector('[data-act=on]').click()")
                run(2, "foe")
                act("(voyage.choose('wreck'), voyage.choose('wreck'), voyage.skip(), voyage.skip(), 1)")
                run(3, "turns")
                act("(voyage.v.settle({ won: true, min: 20 }), voyage.look('site', 1))")
                run(2, "after")
                act("voyage.choose('wreck')")
                act("(voyage.skip(), voyage.skip(), 1)")
                run(4, "wreck")
                act("voyage.look('me', 1)")
                run(2, "me")
                act("voyage.home()")
                run(4, "it")
                run(3, "it2")
        except Exception as e:
            print("westerlund Error test", str(e)[:1500], flush=True)
        print("INFO", p.evaluate("() => JSON.stringify(window.voyage?.V?.info())"), flush=True)
        b.close()
    srv.shutdown()
    print(f"film: {n} pictures, {round(time.time() - begun)} s")
    return 1


if __name__ == "__main__":
    sys.exit(main())
