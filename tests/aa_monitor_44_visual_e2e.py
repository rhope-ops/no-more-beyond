"""Pictures and a check of the page with the old and the new Monitor 44 (docs/reviews/2026-12-28-own-ships/monitor-44), and of the 15 new ships on their cards in the shipyard. TEMPORARY: only a manual run draws, and then it stops the job on purpose, as aa_own_ships does."""
import base64
import functools
import http.server
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

PAGE, CARDS = False, False  # a full run has 20 minutes: draw the page of Monitor 44 in one run and the cards in another one
URL = "docs/reviews/2026-12-28-own-ships/monitor-44/index.html"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def show(name, data):
    data = base64.b64encode(data).decode()
    print(f"@@{name}.jpg []")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


def look(b, port, name, width, height, touch):
    """Open the page, turn both ships, zoom, and switch the side engines on. Return the faults."""
    faults = []
    c = b.new_context(viewport={"width": width, "height": height}, has_touch=touch)
    p = c.new_page()
    p.set_default_timeout(240_000)
    p.on("pageerror", lambda e: faults.append(f"{name}: {str(e)[:300]}"))
    p.on("console", lambda m: faults.append(f"{name}: {m.text[:300]}") if m.type == "error" and "favicon" not in m.text and "404" not in m.text else None)
    state = "JSON.stringify(pair.state())"
    try:
        p.goto(f"http://127.0.0.1:{port}/{URL}")
        p.wait_for_function("window.pair")
        p.wait_for_timeout(1500)
        show(f"{name}-rest", p.screenshot(type="jpeg", quality=86))
        first = p.evaluate("pair.state()")
        if first["jets"] != [[4, 2], [4, 2]]:
            faults.append(f"{name}: side engines {first['jets']}")
        p.click("#work")
        p.wait_for_function("pair.state().work === 1")
        p.wait_for_timeout(1500)
        show(f"{name}-work", p.screenshot(type="jpeg", quality=86))
        x, y = width * .25, height * .4
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x - width * .22, y + height * .08, steps=6)
        p.mouse.up()
        p.mouse.wheel(0, -400)
        p.wait_for_function("(a) => { const s = pair.state(); return Math.hypot(...s.at.map((v, i) => v - a.at[i])) > a.d * .2 && s.d < a.d * .98; }", arg=first)
        p.wait_for_timeout(2500)
        show(f"{name}-turned", p.screenshot(type="jpeg", quality=86))
        wide = p.evaluate("document.documentElement.scrollWidth - innerWidth")
        if wide > 0:
            faults.append(f"{name}: {wide} px too wide")
    except Exception as e:
        faults.append(f"{name}: {str(e)[:300]} {p.evaluate(state) if p.evaluate('!!window.pair') else 'not loaded'}")
    c.close()
    return faults


NEW = {"o2": "Standard Deviation", "o3": "Pasithee", "o4": "Warm Welcome", "o8": "Laying On", "o9": "Daily Bread", "o10": "Grace Before", "o11": "Just Borrowing", "o14": "Sample Size", "o16": "Signed For", "o18": "Long Live", "o19": "Silver Service", "r2": "Peer Guard", "r11": "Bonded Courier", "r12": "Sample Return", "r13": "Privy Purse"}
CARD = """async (key) => { const { catalog } = await import('./data.js'), l = catalog('agf'), i = l.findIndex((q) => (q.key ?? q.c) === key), q = l[i]; wl.go({ f: 'f2-agf', kind: 'ship', view: 'one', size: { ...wl.S.size, ship: q.size }, type: { ...wl.S.type, ship: '' }, n: String(i + 1) }); wl.orbit.turn = false; }"""


def cards(b, port):
    """Open the card of each new ship in the shipyard and take its picture."""
    faults = []
    p = b.new_page(viewport={"width": 1100, "height": 640})
    p.set_default_timeout(120_000)
    p.on("pageerror", lambda e: faults.append(f"card: {str(e)[:300]}"))
    try:
        p.goto(f"http://127.0.0.1:{port}/previews/westerlund/index.html#ships")
        p.wait_for_function("() => window.wl?.show")
        for key, name in NEW.items():
            p.evaluate(CARD, key)
            p.wait_for_function("(n) => wl.shown.length === 1 && wl.shown[0].userData.name.startsWith(n) && document.getElementById('load').hidden", arg=name)
            p.wait_for_timeout(900)
            show(f"card-{key}", p.screenshot(type="jpeg", quality=80))
    except Exception as e:
        faults.append(f"card {key}: {str(e)[:300]} {p.evaluate('JSON.stringify([wl.S.f, wl.S.n, wl.shown.map((g) => g.userData.name)])')}")
    p.close()
    return faults


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the page of Monitor 44: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        port, faults = srv.server_address[1], []
        if PAGE:
            faults += look(b, port, "m44-wide", 1280, 720, False) + look(b, port, "m44-phone", 390, 844, True)
        if CARDS:
            faults += cards(b, port)
        b.close()
    srv.shutdown()
    print("own", f"PASS page {PAGE} cards {CARDS}" if not faults else f"Error {faults}")
    return 0 if not faults else 1


if __name__ == "__main__":
    sys.exit(main())
