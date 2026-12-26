"""The fight of two ships (previews/westerlund/duel.html), played as a person plays it.

Usage: python3 tests/westerlund_duel_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: both ships stand in the 3D space, the three choices open one list at a
time and change the order, a turn plays as a film and can be skipped, the crew can fight to the end, a new fight starts,
and nothing is wider than a phone. The laws without a page: previews/westerlund/duel.test.mjs.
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
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

LIT = """() => { duel.stage.dirty = true; duel.stage.draw(); const c = document.createElement('canvas'); c.width = 240; c.height = 150;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""
WIDE = "() => document.documentElement.scrollWidth - innerWidth"
SEEN = "() => [0, 1].every((k) => { const [x, y, front] = duel.stage.spot(duel.b.s[k].p); return front && x > 0 && x < innerWidth && y > 40 && y < innerHeight - 150; })"
INSIDE = "(q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund duel: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    three, fails, errors, out = os.environ.get("THREE_DIR"), [], [], Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    def shot(p, name):
        if out:
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=45)

    def turn(p):
        p.click("[data-act=run]")
        p.wait_for_function("() => duel.stage.run")
        p.click("[data-act=skip]")
        p.wait_for_function("() => !duel.busy")

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("phone", (390, 844)), ("laptop", (1366, 768))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.set_default_timeout(90_000)
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "fonts" not in m.text and "ERR_FAILED" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/duel.html")
                p.wait_for_function("() => window.duel?.ready")
                p.evaluate("() => duel.begin(4)")
                p.wait_for_function("() => duel.ready")
                check(f"{name}: the first words fit", p.evaluate(INSIDE, "#start"))
                shot(p, f"{name}-start")
                p.click("[data-act=go]")
                check(f"{name}: both ships are in the picture", p.evaluate(SEEN))
                check(f"{name}: the picture shows something", p.evaluate(LIT) > 20, str(p.evaluate(LIT)))
                check(f"{name}: the main button fits", p.evaluate(INSIDE, "[data-act=run]"))
                for what in ("go", "face", "fire"):
                    p.click(f"[data-open={what}]")
                    check(f"{name}: one list at a time, {what}", p.locator(".list").count() == 1 and p.evaluate(INSIDE, ".list"))
                    shot(p, f"{name}-{what}")
                p.click("[data-open=face]")
                p.click("[data-face=left]")
                check(f"{name}: a choice changes the order", p.evaluate("() => duel.d.face") == "left" and p.locator("[data-act=advice]").count() == 1)
                turn(p)
                check(f"{name}: a turn has passed", p.evaluate("() => duel.b.turns") == 1 and "Turn 2" in p.inner_text("#where"), p.inner_text("#where"))
                turn(p)
                check(f"{name}: both ships are still in the picture", p.evaluate(SEEN))
                shot(p, f"{name}-turn3")
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                p.click("[data-act=auto]")
                p.locator("[data-act=hurry]").click()
                p.locator("[data-act=again]").wait_for()
                check(f"{name}: the crew fights to the end", p.evaluate("() => !!duel.b.over"), p.inner_text("#end")[:160].replace("\n", " "))
                shot(p, f"{name}-end")
                p.click("[data-act=again]")
                p.wait_for_function("() => duel.ready && duel.b.turns === 0")
                check(f"{name}: a new fight starts", p.locator("[data-act=go]").count() == 1)
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund duel, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
