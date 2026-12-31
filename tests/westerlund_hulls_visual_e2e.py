"""The tab Hulls of the shipyard in a real browser: open it, walk through several hulls, and check that each one is drawn with its marks and words and that the page reports no error."""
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

# the hull, and how many ships stand in the picture
WALK = [({"f": "exu", "size": "Corvette", "id": "exu-P-role1"}, 1), ({"id": "exu-P-role1", "special": "prototype"}, 2), ({"id": "exu-P-role1", "special": "production"}, 2),
        ({"f": "uic", "size": "Craft", "pick": "Steno"}, 2), ({"f": "spc", "size": "Dreadnought", "pick": "Alexandria"}, 2), ({"f": "jsn", "size": "Cruiser"}, 1), ({"f": "mma", "size": "Frigate"}, 1),
        ({"f": "cng", "size": "Dreadnought", "id": "cng-O-carrier1"}, 1), ({"f": "cng", "size": "Dreadnought", "id": "cng-O-ship3", "beside": 1}, 2),
        ({"f": "gfd", "size": "Sovereign"}, 1)]
GO = """async (q) => { const h = wl.hulls; if (q.f) await h.go({ f: q.f, size: q.size }); if (q.pick) { const x = h.row().find((r) => r.ships?.some((s) => s.name === q.pick)); await h.go({ id: x.id, ship: x.ships.findIndex((s) => s.name === q.pick) }); }
  else if (q.id) await h.go({ id: q.id, special: q.special || '' }); if (q.beside) { h.S.pair = true; await h.load(); } return h.hull.id; }"""
# drawn: the marks are there, the names of a pair are there, and no word waits in the corner where it was made
DRAWN = """(n) => { const L = [...document.querySelectorAll('#hull .hw>button')].filter((e) => !e.classList.contains('hid')); return wl.shown.length === n && document.querySelectorAll('#hull svg .eye').length > 0 && (n < 2 || document.querySelectorAll('#hull svg text').length >= 2) && L.length > 0 && L.every((e) => /translate/.test(e.style.transform)); }"""

# two ships: both inside the picture, and the first does not hide the second (their middles are apart by a good part of their size)
APART = """() => { const V = wl.cam.position.constructor, box = (g) => { const b = g.userData.box, X = [], Y = []; for (let i = 0; i < 8; i++) { const v = new V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(g.matrixWorld).project(wl.cam); X.push(v.x); Y.push(v.y); } return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
  const [a, b] = wl.shown.map(box), over = (i) => (Math.min(a[i + 2], b[i + 2]) - Math.max(a[i], b[i])) / Math.min(a[i + 2] - a[i], b[i + 2] - b[i]); return [a, b].every((r) => r.every((x) => Math.abs(x) < 1.02)) && Math.min(over(0), over(1)) < .5; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def walk(pw, port):
    """Return the faults, in words."""
    b = launch(pw.chromium, headless=True)
    p = b.new_page(viewport={"width": 1024, "height": 640})
    p.set_default_timeout(200_000)
    faults = set()
    p.on("pageerror", lambda e: faults.add(f"page: {str(e)[:300]}"))
    p.on("console", lambda m: faults.add(f"page: {m.text[:300]}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
    if three := os.environ.get("THREE_DIR"):
        p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
            body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
    try:
        p.goto(f"http://127.0.0.1:{port}/previews/westerlund/index.html#hulls")
        p.wait_for_function("window.wl?.hulls?.g")
        for q, ships in WALK:
            who = p.evaluate(GO, q)
            try:
                p.wait_for_function(DRAWN, arg=ships, timeout=120_000)
                if ships == 2 and not p.evaluate(APART):
                    faults.add(f"{who} {q.get('special', '')}: one ship hides the other, or a ship is out of the picture")
            except Exception as e:
                faults.add(f"{who} {q.get('special', '')}: not drawn with its marks and words ({type(e).__name__})")
            if faults:
                break  # one fault is enough, and a page in error can draw without end
    except Exception as e:
        faults.add(f"stopped: {str(e)[:300]}")
    b.close()
    return sorted(faults)


def main():
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        faults = walk(pw, srv.server_address[1])
    srv.shutdown()
    for f in faults:
        print("[FAIL]", f)
    print(f"[{'FAIL' if faults else 'PASS'}] shipyard, tab Hulls: {len(WALK)} hulls", flush=True)
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main())
