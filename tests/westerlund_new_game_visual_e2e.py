"""The new game on one screen (previews/westerlund/new-game.html), at three sizes of the window.

Usage: python3 tests/westerlund_new_game_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Goes through all six lives, the yard and the last picture in a headless browser on a local server. Each time, at 1280 x 720, 1920 x 1080 and 2560 x 1440: no words on other
words or on a picture of the strip, none outside the window, no text under 15 px, no picture that is missing. Then a skill with the pointer and with the keys, a trait, the
arrow keys in the strip, a reload that keeps the captain, the message to the page around it, and no error on the page. The rules alone: previews/westerlund/start-self.test.mjs.
Exit 0 only when every check passes. With --out-dir it writes the pictures there.
"""
import argparse
import functools
import http.server
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

SIZES = [(1920, 1080), (1280, 720), (2560, 1440)]  # the size that most people have goes first
LIVES = ["officer", "volunteer", "surveyor", "tow", "delegate", "custom"]
LOOK = """() => {
  const root = document.querySelector('#new'), bad = [], words = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const t = walk.currentNode, p = t.parentElement; if (!t.data.trim() || p.closest('title') || !p.getClientRects().length) continue; const s = getComputedStyle(p); if (s.visibility === 'hidden') continue;
    if (parseFloat(s.fontSize) < 14.9) bad.push(`small: ${t.data.slice(0, 30)}`); const r = document.createRange(); r.selectNodeContents(t);
    for (const b of r.getClientRects()) { if (b.width < 1) continue; words.push([b, t.data.trim().slice(0, 28), p]); if (!p.closest('.mine,.shop') && (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)) bad.push(`outside: ${t.data.slice(0, 30)}`); } }
  const over = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
  words.forEach(([a, x], i) => { for (const [b, y] of words.slice(i + 1)) { const [w, h] = over(a, b); if (w > 2 && h > a.height * .3) bad.push(`over: ${x} | ${y}`); } });
  for (const e of root.querySelectorAll('.life img, .act')) if (e.getClientRects().length) for (const [a, x, p] of words) { if (e.contains(p)) continue; const [w, h] = over(a, e.getBoundingClientRect()); if (w > 3 && h > 6) bad.push(`on a picture: ${x}`); }
  for (const i of root.querySelectorAll('img')) if (i.getClientRects().length && (!i.complete || !i.naturalWidth)) bad.push(`no picture: ${i.getAttribute('src')}`); return [...new Set(bad)]; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund new game: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    fails, errors = [], []
    if args.out_dir:
        Path(args.out_dir).mkdir(parents=True, exist_ok=True)

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    def visit(browser, w, h):
        p = browser.new_page(viewport={"width": w, "height": h})
        p.set_default_timeout(12_000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)

        def look(name):
            p.wait_for_timeout(1000)
            bad = p.evaluate(LOOK)
            check(f"{w}: {name}: words and pictures", not bad, "; ".join(bad[:6]))
            if args.out_dir:
                p.screenshot(path=str(Path(args.out_dir) / f"{name}-{w}.png"))

        captain = lambda k: p.evaluate(f"() => newGame.c.{k}")  # noqa: E731
        p.goto(f"http://127.0.0.1:{srv.server_port}/previews/westerlund/new-game.html")
        for life in LIVES:
            p.click(f'[data-do="life|{life}"]')
            p.wait_for_selector(".pic:last-child .full.here")
            check(f"{w}: {life}: can start at once", p.is_enabled('[data-do="start"]'))
            look(life)
        # the empty hull and the yard
        p.click('[data-do="ship|blank"]')
        p.wait_for_selector(".yard")
        for part in ("drive2", "reactor1", "bridge1", "folder1", "berths", "berths", "berths", "rad2", "rad2", "rail"):
            p.click(f'[data-do="buy|{part}"]')
        look("yard")
        p.keyboard.press("Escape")
        check(f"{w}: the ship from the yard can fly", p.is_enabled('[data-do="start"]') and p.evaluate("() => newGame.person().ship.id") == "blank")
        # a skill with the pointer: pull the corner to the edge of the chart, then with the keys
        p.click('[data-do="life|officer"]')
        grip, rim = p.locator('.grip[data-k="gunnery"] .ball').bounding_box(), p.locator('.web.rim').last.bounding_box()
        p.mouse.move(grip["x"] + grip["width"] / 2, grip["y"] + grip["height"] / 2)
        p.mouse.down()
        p.mouse.move(rim["x"] + rim["width"], rim["y"] + rim["height"] * .25, steps=8)
        p.mouse.up()
        check(f"{w}: pull a skill up", captain("points.gunnery") == 4 and p.evaluate("() => Object.values(newGame.c.points).reduce((a, b) => a + b)") == 8)
        # near the middle the corners lie on each other: the way of the first move decides
        ball = p.locator('.grip[data-k="trade"] .ball').bounding_box()
        others = p.evaluate("() => newGame.c.points.science")
        p.mouse.move(ball["x"] + ball["width"] / 2, ball["y"] + ball["height"] / 2)
        p.mouse.down()
        p.mouse.move(ball["x"] + ball["width"] / 2, ball["y"] + ball["height"] / 2 + rim["height"] * .22, steps=8)
        p.mouse.up()
        check(f"{w}: pull a skill that has nothing", captain("points.trade") == 2 and captain("points.science") <= others, str(captain("points")))
        p.focus('.grip[data-k="trade"]')
        was = captain("points.trade")
        p.keyboard.press("ArrowUp")
        check(f"{w}: a skill with the keys", captain("points.trade") == was + 1)
        p.click('[data-do="trait|kind"]')
        check(f"{w}: a trait", "kind" in captain("person") and len(captain("person")) == 2)
        p.focus('[data-do="life|officer"]')
        p.keyboard.press("ArrowRight")
        check(f"{w}: the strip with the keys", captain("life") == "volunteer")
        kept = captain("points")
        p.reload()
        p.wait_for_selector(".pic .full.here")
        check(f"{w}: a reload keeps the captain", captain("life") == "volunteer" and captain("points") == kept)
        p.click('[data-do="start"]')
        look("last")
        p.click('[data-do="again"]')
        check(f"{w}: back from the last picture", p.is_visible('[data-do="start"]'))
        p.close()

    def frame(browser):  # the page around it gets the captain
        p = browser.new_page(viewport={"width": 1280, "height": 720})
        p.goto(f"http://127.0.0.1:{srv.server_port}/fonts/")
        p.evaluate("() => new Promise((r) => { onmessage = (e) => { globalThis.got = e.data; }; document.body.innerHTML = '<iframe style=\"width:1200px;height:680px\" src=\"/previews/westerlund/new-game.html\"></iframe>'; document.querySelector('iframe').onload = r; })")
        p.frame_locator("iframe").locator('[data-do="start"]').click()
        p.wait_for_function("() => globalThis.got")
        check("the page around it gets the captain", p.evaluate("() => got.start.ok && got.start.ship.name") == "Jackal")
        p.close()

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        for w, h in SIZES:
            visit(browser, w, h)
        frame(browser)
        browser.close()
    srv.shutdown()
    check("no error on the page", not errors, "; ".join(errors[:4]))
    print(f"tests/westerlund_new_game_visual_e2e.py: {len(fails)} FAIL")
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(main())
