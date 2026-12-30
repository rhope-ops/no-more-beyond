"""The light of the real shipyard page (previews/westerlund/index.html), against the old light. The page has no switch any more: wl.lamp(true) is only for this check.

Usage: python3 tests/westerlund_light_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: both lights draw a ship, "new" is another and darker picture, "now"
comes back as it was, a change loads nothing and leaves nothing on the graphics card, and the page starts in the new light,
also for a browser that still remembers the old one.
The rules of the lamps without a page: previews/westerlund/light.test.mjs.
The page takes three from its public address; with THREE_DIR=.../node_modules/three it comes from that folder.
Exit 0 only when every check passes. --out-dir is accepted for the CI loop over tests/*_visual_e2e.py; this check
writes nothing. The numbers are not performance numbers.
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

# One picture by hand, with all that moves held still: the mean of its pixels, and the number of programs, textures and shapes on the card.
LOOK = """(l) => {
  if (l) wl.lamp(l === 'now'); wl.composer.render();
  const c = document.createElement('canvas'); c.width = 180; c.height = 112;
  const x = c.getContext('2d'); x.drawImage(wl.R.domElement, 0, 0, 180, 112);
  const d = x.getImageData(0, 0, 180, 112).data; let sum = 0, lit = 0;
  for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; sum += v; if (v > 240) lit++; }
  return { sum: sum / d.length, lit, programs: wl.R.info.programs.length, textures: wl.R.info.memory.textures, shapes: wl.R.info.memory.geometries };
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund light: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    three, fails, errors, asked = os.environ.get("THREE_DIR"), [], [], []

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""))
        if not ok:
            fails.append(name)

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            p = browser.new_page(viewport={"width": 900, "height": 560})
            p.set_default_timeout(200_000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on("request", lambda r: asked.append(r.url))
            if three:
                p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                    body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
            p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/index.html#ships")
            p.wait_for_function("() => window.wl?.show")
            p.evaluate("() => { wl.go({ f: 'f2-uic', kind: 'ship', view: 'one', n: '2' }); }")
            p.wait_for_function("() => wl.shown.length === 1 && document.getElementById('load').hidden")
            p.wait_for_timeout(1500)
            p.evaluate("() => { wl.orbit.turn = false; }")
            p.wait_for_timeout(500)
            start = p.evaluate(LOOK, "")
            p.evaluate(LOOK, "now")
            first, was = p.evaluate(LOOK, "new"), len(asked)
            now, new, again = p.evaluate(LOOK, "now"), p.evaluate(LOOK, "new"), p.evaluate(LOOK, "now")
            check("no page error", errors == [], "; ".join(errors)[:300])
            check("a ship stands in both pictures", now["lit"] > 100 and new["lit"] > 40, f"{now['lit']}, {new['lit']}")
            check("the new light is another picture", new["sum"] < now["sum"] * .93, f"{new['sum']:.1f} against {now['sum']:.1f}")
            check("now is as before", abs(again["sum"] - now["sum"]) < now["sum"] * .03, f"{again['sum']:.1f} against {now['sum']:.1f}")
            check("the switch asks for no file", len(asked) == was, str(asked[was:])[:300])
            check("no new program after the first time", first["programs"] == new["programs"] == again["programs"], str(again["programs"]))
            check("no texture and no shape stays behind", (again["textures"], again["shapes"]) == (now["textures"], now["shapes"]))
            check("the page starts in the new light", abs(start["sum"] - new["sum"]) < new["sum"] * .03, f"{start['sum']:.1f} against {new['sum']:.1f}")
            check("the old switch is gone", p.evaluate("() => !document.getElementById('light')"))
            p.evaluate("() => { localStorage.setItem('wl-state', JSON.stringify({ ...JSON.parse(localStorage.getItem('wl-state') || '{}'), light: 'now' })); }")
            p.reload()
            p.wait_for_function("() => window.wl?.shown.length > 0 && document.getElementById('load').hidden")
            p.evaluate("() => { wl.orbit.turn = false; }")
            p.wait_for_timeout(500)
            again = p.evaluate(LOOK, "")
            check("an old choice in the browser changes nothing", abs(again["sum"] - p.evaluate(LOOK, "new")["sum"]) < again["sum"] * .03)
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund light, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
