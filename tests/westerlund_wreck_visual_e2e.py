"""The test page of the work on a wreck (previews/westerlund/far-wreck.html), played as a person plays it.

Usage: python3 tests/westerlund_wreck_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: the 3D picture shows the wreck, the player splits the crew, works until
something comes, calls the people back, waits and leaves, and nothing is wider than a phone. The rules without a page:
previews/westerlund/wreck-work.test.mjs.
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

LIT = """() => { wreck.V.dirty = true; wreck.V.draw(0); const c = document.createElement('canvas'); c.width = 240; c.height = 150;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""
WIDE = "() => document.documentElement.scrollWidth - innerWidth"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund wreck: runs on the server target")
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

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("phone", (390, 844)), ("laptop", (1366, 768))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.set_default_timeout(150_000)
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-wreck.html")
                p.wait_for_function("() => window.wreck?.V?.own")
                p.evaluate("() => wreck.begin(7)")
                p.click("[data-less=strip]")
                p.click("[data-more=salvage]")
                check(f"{name}: the crew is split", p.evaluate("() => wreck.s.outside().length") == 12)
                p.wait_for_timeout(3800)
                check(f"{name}: the picture shows something", p.evaluate(LIT) > 60, str(p.evaluate(LIT)))
                shot(p, f"{name}-work")
                for _ in range(20):
                    if p.query_selector("[data-visit=hail]"):
                        break
                    p.click("[data-act=on]")
                    p.evaluate("() => document.querySelector('[data-act=skip]')?.click()")
                    p.wait_for_function("() => !document.querySelector('[data-act=skip]')")
                check(f"{name}: somebody comes", p.is_visible("#call"), p.inner_text("#call"))
                check(f"{name}: the people behind the door are found", p.evaluate("() => wreck.s.got.length") == 9)
                p.click("[data-act=call]")
                shot(p, f"{name}-comes")
                p.click("[data-visit=hail]")
                for _ in range(30):
                    if p.evaluate("() => !!wreck.end || !wreck.s.outside().length"):
                        break
                    p.click("[data-act=minute]")
                if not p.evaluate("() => !!wreck.end"):
                    p.click("[data-act=go]")
                check(f"{name}: it comes to an end", p.evaluate("() => !!wreck.end"), p.evaluate("() => wreck.end.lines.join(' | ')")[:300])
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund wreck, {len(fails)} failed")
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
