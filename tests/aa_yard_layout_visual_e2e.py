"""Pictures and the words of every tab of the shipyard (previews/westerlund/index.html). TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture.
The sounds of the page are not in the repository: the two lists come from docs/reviews/2026-12-29-shipyard-text/lists, and each sound file is silence in the form of MP3 frames, so a press on a button really loads and plays something."""
import base64
import functools
import gzip
import http.server
import json
import os
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

LISTS = ROOT / "docs/reviews/2026-12-29-shipyard-text/lists"
SILENCE = (b"\xff\xfb\x90\x00" + bytes(413)) * 5200  # frames of 417 bytes, 128 kbit/s: 2.1 MB, longer than every pack
WAIT = ["scales-c3", "surge-c3", "surge-l1", "surge-l2", "surge-a1"]  # the cards that he has not answered: all others get an invented Yes
# name, tab, what to set, how far to scroll, the section whose words count
SHOTS = [("now", "now", "", 0), ("requests", "now", "[...document.querySelectorAll('#now .showtabs button')].at(-1).click()", 0), ("pending", "pending", "", 0), ("answered", "pending", "[...document.querySelectorAll('#pending .p-bar button')].find((b) => /answered/.test(b.textContent)).click()", 0),
         ("ships-guild", "ships", "wl.go({ f: 'f2-spc', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Sovereign' }, type: { ...wl.S.type, ship: '' } })", 0), ("ships-uic", "ships", "wl.go({ f: 'f2-uic', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Cruiser' }, type: { ...wl.S.type, ship: '' } })", 0), ("ships-navy", "ships", "wl.go({ f: 'f2-jsn', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Dreadnought' }, type: { ...wl.S.type, ship: '' } })", 0),
         ("ships-archive", "ships", "wl.go({ f: 'f2-old', kind: 'ship', view: 'nine' })", 0), ("hulls", "hulls", "wl.hulls.go({ f: 'gfd', size: 'Dreadnought' })", 0), ("structures", "structures", "", 0), ("combat", "combat", "", 0), ("world", "world", "[...document.querySelectorAll('#show .showtabs button')].find((b) => /Their look/.test(b.textContent)).click()", 0),
         ("interface", "interface", "", 0), ("music", "music", "", 0), ("sounds", "sounds", "", 0), ("sounds-end", "sounds", "", 1), ("archive", "archive", "", 0)]

ONLY = {"requests", "ships-archive", "combat", "world", "interface", "music", "archive"}  # what this run draws; empty: all
FILMS = ("combat", "world", "interface", "archive")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def sound(route):
    name = urlparse(route.request.url).path.rsplit("/", 1)[-1]
    if name.endswith(".json"):
        route.fulfill(body=gzip.decompress((LISTS / f"{name}.gz").read_bytes()), content_type="application/json")
    else:
        route.fulfill(body=SILENCE, content_type="audio/mpeg")


def out(name, data):
    print(f"@@{name}.jpg {{}}")
    text = base64.b64encode(data).decode()
    for j in range(0, len(text), 3000):
        print(text[j:j + 3000])
    print("@@END", flush=True)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the shipyard: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/index.html"
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1440, "height": 900})
        p.set_default_timeout(120_000)
        p.on("pageerror", lambda e: print("yard Error page", str(e)[:900], flush=True))
        p.on("console", lambda e: print("yard console", e.text[:900], flush=True) if e.type == "error" else None)
        p.route("**/audio/**", sound)
        p.goto(f"{url}#now")
        p.wait_for_function("window.wl?.show")
        p.evaluate("""async (wait) => { const { PENDING } = await import('./pending.js'), t = Date.now(); localStorage.setItem('wl-picks', JSON.stringify(Object.fromEntries(PENDING.filter((d) => !wait.includes(d.id)).map((d) => [`pend-${d.id}`, { r: 'y', rt: t, n: '', nt: 0 }])))); }""", WAIT)
        for name, tab, do, end in SHOTS:
            if ONLY and name not in ONLY:
                continue
            try:
                p.goto("about:blank")
                p.goto(f"{url}#{tab}")
                p.wait_for_function("window.wl?.show")
                if tab in FILMS:
                    if name == "combat":
                        print("yard loading", p.evaluate("() => document.getElementById('show').innerText")[:200], flush=True)
                    p.wait_for_selector("#show .showtabs button")
                    print("yard films", name, p.evaluate("() => Math.round(performance.now())"), "ms", flush=True)
                p.wait_for_timeout(1500)
                if do:
                    p.evaluate(f"async () => {{ await ({do}); }}")
                if tab in ("ships", "structures", "hulls"):
                    p.wait_for_timeout(1500)
                    p.wait_for_function("document.getElementById('load').hidden")
                p.wait_for_timeout(8000 if tab in FILMS else 3000)
                if end:
                    p.evaluate("() => { document.querySelector('#fx').lastElementChild.open = true; document.querySelector('#fx').lastElementChild.scrollIntoView(); }")
                    p.wait_for_timeout(300)
                out(name, p.screenshot(type="jpeg", quality=72))
                print(f"@@TEXT {name} " + json.dumps(p.evaluate("() => document.body.innerText"))[:60000], flush=True)
                if name in ("music", "sounds"):
                    for i in range(3):
                        play = p.locator(f"#{tab} button.play:visible").nth(i)
                        play.click()
                        p.wait_for_timeout(700)
                        print("yard play", name, i, p.evaluate("() => { const a = document.getElementById('au'); return [a.paused, a.currentTime > 0, a.error?.message || '', document.getElementById('saved').textContent]; }"), flush=True)
            except Exception as e:  # the other pictures still count
                print("yard Error", name, str(e)[:900], flush=True)
        p.set_viewport_size({"width": 1024, "height": 640})
        p.goto("about:blank")
        p.goto(f"{url}#world")
        p.wait_for_selector("#show .showtabs button")
        p.wait_for_timeout(8000)
        out("small-world", p.screenshot(type="jpeg", quality=72))
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
