"""Pictures of the fight page (previews/westerlund/duel.html) while it is built. TEMPORARY, and not a check of the game.

Usage: python3 tests/aa_duel_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Only a manual run (workflow_dispatch) draws. It prints pictures as base64 lines and then stops the job on purpose with
exit code 3, because the other browser tests are not part of such a run. Every other run prints SKIP and exits 0.
"""
import argparse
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


def dump(name, data):
    print(f"@@{name}")
    for i in range(0, len(data), 3000):
        print(data[i:i + 3000])
    print("@@END", flush=True)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    ap.parse_args(argv)
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the fight: only a manual run draws them")
        return 0
    from playwright.sync_api import sync_playwright

    plan = json.loads((ROOT / "tests/aa_duel_plan.json").read_text())
    row = plan[int(os.environ["GITHUB_RUN_NUMBER"]) % len(plan)]
    if "e2e" in row:  # pictures of another browser test
        import subprocess
        out = Path("/tmp/aa_shots")
        q = subprocess.run([sys.executable, str(ROOT / "tests" / row["e2e"]), "--out-dir", str(out)], capture_output=True, text=True, check=False)
        print("westerlund js", "\n".join("westerlund js " + x for x in (q.stdout + q.stderr).splitlines()[-60:]), flush=True)
        for f in sorted(out.glob("*.jpg")):
            dump(f.name, base64.b64encode(f.read_bytes()).decode())
        return 3
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, "--js-flags=--max-old-space-size=6144")
        p = b.new_page(viewport={"width": row["w"], "height": row["h"]}, has_touch=row["w"] < 600)
        p.set_default_timeout(45000)
        p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:900], flush=True))
        p.on("console", lambda m: print("westerlund Error console", m.text[:900], flush=True) if m.type == "error" else None)
        if "sounds" in row:  # the page with sound files beside it: each of them is two seconds of a tone here
            wav = b"RIFF" + (36 + 32000).to_bytes(4, "little") + b"WAVEfmt " + bytes([16, 0, 0, 0, 1, 0, 1, 0, 0x80, 0x3E, 0, 0, 0, 0x7D, 0, 0, 2, 0, 16, 0]) + b"data" + (32000).to_bytes(4, "little") + bytes(32000)
            rows = [{"sound": f, "file": f + ".mp3", "seconds": 1, "pack": "one", "at": [0, len(wav)]} for f in row["sounds"]]
            p.route("**/audio/pack.json", lambda r: r.fulfill(body=json.dumps(rows), content_type="application/json"))
            p.route("**/audio/pack/one.mp3", lambda r: r.fulfill(body=wav, content_type="audio/mpeg"))
            html = (ROOT / "previews/westerlund/duel.html").read_text().replace("<body>", "<body data-sound>")
            p.route("**/duel.html*", lambda r: r.fulfill(body=html, content_type="text/html"))
        t0 = time.monotonic()
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/duel.html")
        p.wait_for_function("() => window.duel?.ready")
        print("westerlund opened in", round(time.monotonic() - t0), "s", flush=True)
        n = 0

        def shot(name):
            nonlocal n
            n += 1
            dump(f"{n:02d}-{name}.jpg", base64.b64encode(p.screenshot(type="jpeg", quality=82)).decode())

        for step in row["steps"]:
            t1 = time.monotonic()
            try:
                if "js" in step:
                    print("westerlund js", str(p.evaluate(step["js"]))[:900], flush=True)
                if "goto" in step:  # a page that a line of code names
                    p.goto(p.evaluate(step["goto"]))
                    p.wait_for_function("() => window.duel?.ready")
                if "click" in step:
                    p.click(step["click"])
                if "wait" in step:
                    p.wait_for_function(step["wait"])
                if "film" in step:  # pictures of the turn that runs, at these seconds of the rules
                    p.wait_for_function("() => duel.stage.run")
                    p.evaluate("() => { duel.stage.hold = true; }")
                    print("westerlund log", p.evaluate("() => JSON.stringify(duel.last.log.map((e) => [Math.round(e.t), e.k, e.kind, e.what || e.id || '', e.sec || '']))")[:2500], flush=True)
                    print("westerlund cuts", p.evaluate("() => JSON.stringify(duel.stage.cuts)")[:1500], flush=True)
                    for t in step["film"]:
                        p.evaluate("(t) => { const s = duel.stage; if (t < 0) { const c = s.cuts[-t - 1]; if (!c) return; t = c.how === 'gun' ? c.t + 2.2 : c.t + 4.6; } s.t = t; s.gl = null; s.draw(); }", t)
                        shot(f"t{t}")
                    p.evaluate("() => { duel.stage.hold = false; duel.stage.finish(); }")
                    p.wait_for_function("() => !duel.busy")
                if "shot" in step:
                    p.wait_for_timeout(1500)
                    shot(step["shot"])
            except Exception as x:
                print("westerlund Error step", json.dumps(step)[:200], str(x)[:900], flush=True)
            print("westerlund step", json.dumps(step)[:120], round(time.monotonic() - t1), "s", flush=True)
        b.close()
    print("westerlund picture run: the job stops here on purpose, the other tests did not run")
    return 3


if __name__ == "__main__":
    sys.exit(main())
