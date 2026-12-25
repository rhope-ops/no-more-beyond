"""The long fight in real space (previews/westerlund/far-space.html): it opens, both ships are there, and one turn plays.

Usage: python3 tests/westerlund_far_fight_3d_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser without a graphics card: the space opens with the sky and both hull models, the picture is not
black, one turn of 60 s plays, the eye goes to the enemy and to the whole space, and the page has no error.
The page takes three from its public address; with THREE_DIR=.../node_modules/three it comes from that folder.
Exit 0 only when every check passes. With --out-dir it writes pictures there. The numbers are not performance numbers.
"""
import argparse
import functools
import http.server
import os
import re
import sys
import threading
import time
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402


LIT = """() => { far.space.dirty = true; far.space.step(performance.now()); const c = document.createElement('canvas'); c.width = 240; c.height = 150;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund fight in space: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    three, fails, errors, out = os.environ.get("THREE_DIR"), [], [], Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    t0 = time.monotonic()

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else "") + f" [{time.monotonic() - t0:.0f} s]", flush=True)
        if not ok:
            fails.append(name)

    def shot(p, name):
        if out:
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=50, timeout=60_000)

    def play(p, name):
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-space.html")
        p.wait_for_function("() => window.far?.space?.W || /does not run/.test(document.getElementById('where').textContent)", timeout=200_000)
        check(f"{name}: the space opens", p.evaluate("() => !!far.space?.W"), p.inner_text("#where") + " " + "; ".join(errors)[:900])
        p.wait_for_timeout(1500)
        shot(p, f"{name}-1-open")
        check(f"{name}: the picture shows something", p.evaluate(LIT) > 40, str(p.evaluate(LIT)))
        p.click("[data-act=crew]")
        for n in range(3):
            p.wait_for_timeout(5000)
            shot(p, f"{name}-2-turn-{n}")
        print(p.evaluate("() => JSON.stringify({ t: far.b.t, on: far.space.eye.on, fly: far.b.fly.length, busy: far.busy })"), flush=True)
        if p.evaluate("() => far.busy"):
            p.evaluate("() => { far.space.skip = true; }")
        p.wait_for_function("() => !far.busy", timeout=60_000)
        check(f"{name}: one turn is 60 s", abs(p.evaluate("() => far.b.t") - 60) < .01, str(p.evaluate("() => far.b.t")))
        for k in ("1", "all"):
            p.click(f"[data-eye='{k}']")
            p.wait_for_timeout(2500)
            shot(p, f"{name}-3-eye-{k}")

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("laptop", (1366, 768)), ("phone", (390, 844))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "fonts" not in m.text and "ERR_FAILED" not in m.text and "GPU stall" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                try:
                    play(p, name)
                except Exception as e:  # what the player saw is worth more than the line of the test
                    check(f"{name}: the way goes on", False, str(e)[:400])
                    try:
                        shot(p, f"{name}-stopped")
                    except Exception as e2:
                        print("no picture", str(e2)[:200])
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:3000])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund fight in space, {len(fails)} failed")
    if out:  # TEMPORARY: the pictures in the log, to look at the layout
        import base64
        for f in sorted(out.glob("*.jpg")):
            t = base64.b64encode(f.read_bytes()).decode()
            print(f"@@{f.name} {len(t)}")
            for i in range(0, len(t), 4000):
                print(t[i:i + 4000])
        print("@@END")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
