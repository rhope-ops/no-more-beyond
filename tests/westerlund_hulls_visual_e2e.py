"""The tab Hulls of the shipyard in a real browser: open it, walk through several hulls, and check that each one is drawn with its marks and words and that the page reports no error."""
import functools
import http.server
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

# the hull, and how many ships stand in the picture
WALK = [({"f": "exu", "size": "Small", "id": "exu-P-role1"}, 1), ({"id": "exu-P-role1", "special": "prototype"}, 2), ({"id": "exu-P-role1", "special": "production"}, 2),
        ({"f": "uic", "size": "Small", "pick": "Small Samples"}, 2), ({"f": "spc", "size": "Sovereign", "pick": "Everybody Home"}, 2), ({"f": "jsn", "size": "Large"}, 1), ({"f": "mma", "size": "Large"}, 1)]
GO = """async (q) => { const h = wl.hulls; if (q.f) await h.go({ f: q.f, size: q.size }); if (q.pick) { const x = h.row().find((r) => r.ships?.some((s) => s.name === q.pick)); await h.go({ id: x.id, ship: x.ships.findIndex((s) => s.name === q.pick) }); }
  else if (q.id) await h.go({ id: q.id, special: q.special || '' }); return h.hull.id; }"""
# drawn: the marks are there, the names of a pair are there, and no word waits in the corner where it was made
DRAWN = """(n) => { const L = [...document.querySelectorAll('#hull .hw>button')].filter((e) => !e.classList.contains('hid')); return wl.shown.length === n && document.querySelectorAll('#hull svg .eye').length > 0 && (n < 2 || document.querySelectorAll('#hull svg text').length >= 2) && L.length > 0 && L.every((e) => /translate/.test(e.style.transform)); }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def walk(pw, port):
    """Return the faults, in words."""
    b = launch(pw.chromium, headless=True)
    p = b.new_page(viewport={"width": 1024, "height": 640})
    p.set_default_timeout(90_000)
    faults = set()
    p.on("pageerror", lambda e: faults.add(f"page: {str(e)[:300]}"))
    try:
        p.goto(f"http://127.0.0.1:{port}/previews/westerlund/index.html#hulls")
        p.wait_for_function("window.wl?.hulls?.g")
        for q, ships in WALK:
            who = p.evaluate(GO, q)
            try:
                p.wait_for_function(DRAWN, arg=ships, timeout=30_000)
            except Exception as e:
                faults.add(f"{who} {q.get('special', '')}: not drawn with its marks and words ({type(e).__name__})")
            if any(f.startswith("page:") for f in faults):
                break  # one page error is enough, and a page in error can draw without end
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
