"""The new game screen of the Union (previews/westerlund/far-start.html), used as a person uses it.

Usage: python3 tests/westerlund_start_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: a full character can be made, the button stays off until nothing is
missing, the ship shows in 3D (a ready design, a ship built from an empty hull, a ship of a yard), and nothing is wider
than a phone. The rules without a page: previews/westerlund/start-union.test.mjs.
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

LIT = """() => { start.V.dirty = true; start.V.draw(0); const c = document.createElement('canvas'); c.width = 240; c.height = 150;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 260) n++; return n; }"""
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
        print("[SKIP] westerlund start: runs on the server target")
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
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-start.html")
                try:
                    p.wait_for_function("() => window.start?.V?.now", timeout=60_000)
                except Exception:
                    check(f"{name}: the ship is built", False, "; ".join(errors)[:900] + p.evaluate("() => ` V ${!!window.start?.V} key ${window.start?.V?.key}`"))
                    continue
                go, on = "[data-act=ready]", "[data-act=next]"
                check(f"{name}: nine factions, one can be played", p.locator("[data-act=faction]").count() == 9 and p.locator("[data-act=faction]:not(:disabled)").count() == 1)
                shot(p, f"{name}-1-faction")
                p.click(on)
                shot(p, f"{name}-2-life")
                p.click(on)
                check(f"{name}: no way on without a character", p.is_disabled(on), p.inner_text("#bar p"))
                for v in ("kind", "curious"):
                    p.click(f"[data-act=person][data-v={v}]")
                check(f"{name}: opposite sides are off", p.is_disabled("[data-act=person][data-v=ruthless]"))
                shot(p, f"{name}-3-character")
                p.click(on)
                for act, v in (("good", "engineer"), ("good", "freight"), ("bad", "wound")):
                    p.click(f"[data-act={act}][data-v={v}]")
                shot(p, f"{name}-4-past")
                p.click(on)
                for skill, n in (("captain", 3), ("gunnery", 3), ("science", 2)):
                    for _ in range(n):
                        p.click(f"[data-act=more][data-v={skill}]")
                shot(p, f"{name}-5-skills")
                p.click(on)
                p.wait_for_timeout(1500)
                check(f"{name}: the ready ship shows", p.evaluate(LIT) > 150, str(p.evaluate(LIT)))
                shot(p, f"{name}-6-ship")
                check(f"{name}: a full character can start", p.is_enabled(go), p.inner_text("#bar"))
                p.click("[data-act=ship][data-v=blank]")
                check(f"{name}: an empty hull cannot", p.is_disabled(go), p.inner_text("#bar"))
                for part in "drive2 reactor1 bridge1 folder1 berths berths berths rad2 rad2 sensor laser flak rail".split():
                    p.click(f"[data-act=add][data-v={part}]")
                check(f"{name}: the built ship can", p.is_enabled(go), p.inner_text("#bar"))
                p.wait_for_function("() => start.V.now && start.V.key.includes('rail')")
                p.wait_for_timeout(400)
                check(f"{name}: the built ship shows", p.evaluate(LIT) > 150, str(p.evaluate(LIT)))
                shot(p, f"{name}-build")
                p.click(go)
                check(f"{name}: the summary opens", p.is_visible("#ready"), p.inner_text("#ready")[:160].replace("\n", " "))
                shot(p, f"{name}-ready")
                p.click("[data-act=shut]")
                for life, ship in (("officer", "watch"), ("volunteer", "ilmenite")):
                    while p.locator("[data-act=life]:visible").count() == 0:
                        p.click("[data-act=back]")
                    p.click(f"[data-act=life][data-v={life}]")
                    p.click(on)
                    p.click(f"[data-act=ship][data-v={ship}]")
                    p.wait_for_function(f"() => start.V.now && start.V.key === '{ship}'")
                    p.wait_for_timeout(400)
                    check(f"{name}: {ship} shows and can start", p.is_enabled(go) and p.evaluate(LIT) > 150, str(p.evaluate(LIT)))
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund start, {len(fails)} failed")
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
