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
# the cards of this round wait: all others get an invented Yes
# name, tab, what to set, how far to scroll
SHOTS = [
    ('requests', 'now', "[...document.querySelectorAll('#now .showtabs button')].at(-1).click()", 0),
    ('pending', 'pending', "", 0),
    ('card-story', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 0; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-duel', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 1; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-cruiser', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 4; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-depth', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 9; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-ship', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 12; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-song', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 16; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-link', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 25; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('card-sounds', 'pending', "(async () => { [...document.querySelectorAll('#pending .p-bar .go')][0].click(); for (let i = 0; i < 33; i++) { [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === 'Next').click(); await new Promise((r) => setTimeout(r, 60)); } })()", 0),
    ('answered', 'pending', "[...document.querySelectorAll('#pending .p-bar button')].find((b) => /^Answered/.test(b.textContent)).click()", 0),
    ('ships-union', 'ships', "wl.go({ f: 'f2-exu', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Corvette' }, type: { ...wl.S.type, ship: '' } })", 0),
    ('ships-guild', 'ships', "wl.go({ f: 'f2-spc', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Dreadnought' }, type: { ...wl.S.type, ship: '' } })", 0),
    ('ships-uic', 'ships', "wl.go({ f: 'f2-uic', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Sovereign' }, type: { ...wl.S.type, ship: '' } })", 0),
    ('ships-nmb', 'ships', "wl.go({ f: 'f2-nmb', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Sovereign' }, type: { ...wl.S.type, ship: '' } })", 0),
    ('ships-new', 'ships', "wl.go({ f: 'f2-agf', kind: 'ship', view: 'nine', size: { ...wl.S.size, ship: 'Craft' }, type: { ...wl.S.type, ship: '' } })", 0),
    ('hulls', 'hulls', "wl.hulls.go({ f: 'uic', size: 'Sovereign' })", 0),
    ('structures', 'structures', "", 0),
    ('combat', 'combat', "", 0),
    ('search', 'ships', "(async () => { const b = document.getElementById('find'); b.focus(); await new Promise((r) => setTimeout(r, 3000)); b.value = 'knife'; b.dispatchEvent(new Event('input')); })()", 0),
    ('search-ship', 'ships', "(async () => { const b = document.getElementById('find'); b.focus(); await new Promise((r) => setTimeout(r, 3000)); b.value = 'full disc'; b.dispatchEvent(new Event('input')); })()", 0),
    ('music', 'music', "", 0),
    ('sounds', 'sounds', "", 0),
]

for ship in ("Herse", "Helike", "Erinome", "Viaticum"):  # through its card: Next until it comes, then "Turn it in 3D"
    SHOTS.append((f"turn-{ship.lower()}", "pending", """(async () => { document.querySelector('#pending .p-bar .go').click(); const has = () => (document.querySelector('.p-big h3')?.textContent || '').startsWith('SHIP'), press = (t) => [...document.querySelectorAll('.p-big button')].find((b) => b.textContent === t).click();
      for (let i = 0; i < 40 && !has(); i++) { press('Next'); await new Promise((r) => setTimeout(r, 60)); } press('Turn it in 3D'); })()""".replace("SHIP", ship), 0))

ONLY = set()  # populated from YARD_LAYOUT when explicitly asked; empty when YARD_LAYOUT=all draws all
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
    want = os.environ.get("YARD_LAYOUT", "").strip()
    if not want:
        print("[SKIP] pictures of the shipyard: only when YARD_LAYOUT is set")
        return 0
    only = set() if want in ("1", "all", "*") else {s.strip() for s in want.split(",") if s.strip()}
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
        if three := os.environ.get("THREE_DIR"):
            p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
        p.goto(f"{url}#now")
        p.wait_for_function("window.wl?.show")
        p.evaluate("""async () => { const { PENDING } = await import('./pending.js'), { LATEST } = await import('./pending-new.js'), t = Date.now(); localStorage.setItem('wl-picks', JSON.stringify(Object.fromEntries(PENDING.filter((d) => !LATEST.includes(d)).map((d) => [`pend-${d.id}`, { r: 'y', rt: t, n: 'an invented note', nt: t }])))); }""")
        for name, tab, do, end in SHOTS:
            if only and name not in only:
                continue
            try:
                p.goto("about:blank")
                p.goto(f"{url}#{tab}")
                p.wait_for_function("window.wl?.show")
                if tab in FILMS:
                    if name == "combat":
                        print("yard loading", p.evaluate("() => document.getElementById('show').innerText")[:200], flush=True)
                    p.wait_for_selector("#show .showmenu summary")
                    print("yard films", name, p.evaluate("() => Math.round(performance.now())"), "ms", flush=True)
                p.wait_for_timeout(1500)
                if do:
                    p.evaluate(f"async () => {{ await ({do}); }}")
                if tab in ("ships", "structures", "hulls") or name.startswith("turn-"):
                    p.wait_for_timeout(1500)
                    p.wait_for_function("document.getElementById('load').hidden")
                p.wait_for_timeout(8000 if tab in FILMS else 3000)
                if end:
                    p.evaluate("() => { document.querySelector('#fx').lastElementChild.open = true; document.querySelector('#fx').lastElementChild.scrollIntoView(); }")
                    p.wait_for_timeout(300)
                out(name, p.screenshot(type="jpeg", quality=72))
                print(f"@@TEXT {name} " + json.dumps(p.evaluate("() => document.body.innerText"))[:60000], flush=True)
                if name in ("music", "sounds", "card-song", "card-sounds", "card-duel"):
                    for i in range(3 if tab != "pending" else p.locator(".p-big button.play").count()):
                        play = p.locator(".p-big button.play" if tab == "pending" else f"#{tab} button.play:visible").nth(i)
                        play.click()
                        p.wait_for_timeout(700)
                        print("yard play", name, i, p.evaluate("() => { const a = document.getElementById('au'); return [a.paused, a.currentTime > 0, a.error?.message || '', document.getElementById('saved').textContent]; }"), flush=True)
            except Exception as e:  # the other pictures still count
                print("yard Error", name, str(e)[:900], flush=True)
        # an answer by the key Y goes to the next card and is saved; the arrow goes back; then a small window and a phone
        p.goto("about:blank")
        p.goto(f"{url}#pending")
        p.wait_for_function("window.wl?.show")
        p.wait_for_timeout(1500)
        p.locator("#pending .p-bar .go").click()
        said = "() => [document.querySelector('.p-big .p-n').textContent, document.querySelector('.p-big h3')?.textContent || document.querySelector('.p-big .p-ask')?.textContent, document.querySelector('.p-big .p-rate [aria-pressed=true]')?.textContent || '']"
        print("yard step", p.evaluate(said), flush=True)
        p.keyboard.press("y")
        p.wait_for_timeout(300)
        print("yard step", p.evaluate(said), flush=True)
        p.keyboard.press("ArrowLeft")
        p.wait_for_timeout(300)
        print("yard step", p.evaluate(said), p.evaluate("() => JSON.parse(localStorage.getItem('wl-picks'))['pend-congress-reason']?.r"), flush=True)
        for name, w, h in (("small-card", 1024, 640), ("phone-card", 390, 844)):
            p.set_viewport_size({"width": w, "height": h})
            for _ in range(2 if name == "small-card" else 1):
                p.keyboard.press("ArrowRight")
            p.wait_for_timeout(1500)
            out(name, p.screenshot(type="jpeg", quality=72))
            print("yard wide", name, p.evaluate("() => { const e = document.querySelector('.p-big'); return [e.scrollWidth, innerWidth]; }"), flush=True)
        p.keyboard.press("Escape")
        p.wait_for_timeout(500)
        out("phone-pending", p.screenshot(type="jpeg", quality=72))
        # the head on a phone, on a page with text and on the pages with a model or films, at the top and after a push up
        for tab in ("now", "pending", "ships", "combat", "music"):
            p.goto("about:blank")
            p.goto(f"{url}#{tab}")
            p.wait_for_function("window.wl?.show")
            p.wait_for_timeout(6000)
            out(f"phone-{tab}", p.screenshot(type="jpeg", quality=72))
            print("yard head", tab, p.evaluate("() => { const h = document.querySelector('header').getBoundingClientRect(), t = document.querySelector('#tabs'); return [Math.round(h.height), t.scrollWidth, t.clientWidth, document.documentElement.scrollWidth, innerWidth]; }"), flush=True)
            if tab == "pending":
                p.mouse.move(195, 600)
                p.mouse.wheel(0, 700)
                p.wait_for_timeout(800)
                out("phone-pending-down", p.screenshot(type="jpeg", quality=72))
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
