"""The new game (previews/westerlund/new-game.html), at three sizes of the window.

Usage: python3 tests/westerlund_new_game_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Plays it in a headless browser on a local server: a name, two traits, each of the six jobs, a ship, and the last picture; then "Someone else" with an own past, skills with the
pointer and the keys, and the yard. Each time, at 1280 x 720, 1920 x 1080 and 2560 x 1440: no words on other words or on a button, none outside the window, no text under 15 px, no
picture that is missing; both ships are drawn. Then a reload that keeps the captain, the message to the page around it, and no error on the page. The rules alone: start-self.test.mjs.
Exit 0 only when every check passes. With --out-dir it writes the pictures there.
"""
import argparse
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

SIZES = [(1920, 1080), (1280, 720), (2560, 1440)]  # the size that most people have goes first
LIVES = ["officer", "volunteer", "surveyor", "tow", "delegate"]
# a slow computer draws a ship only now and then, and its picture can be read only in the same frame: so this looks at each frame, for at most five seconds
DRAWN = """() => Promise.all([...document.querySelectorAll('.berth canvas')].map((e) => { const o = document.createElement('canvas'); o.width = o.height = 40; const g = o.getContext('2d', { willReadFrequently: true }), end = performance.now() + 5000;
  return new Promise((r) => { const f = () => requestAnimationFrame(() => { g.clearRect(0, 0, 40, 40); g.drawImage(e, 0, 0, 40, 40); const n = g.getImageData(0, 0, 40, 40).data.filter((x, i) => i % 4 === 3 && x > 60).length; if (n > 30 || performance.now() > end) r(n); else f(); }); f(); }); }))"""
LOOK = """() => {
  const root = document.querySelector('#new'), bad = [], words = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const t = walk.currentNode, p = t.parentElement; if (!t.data.trim() || p.closest('title') || !p.getClientRects().length) continue; const s = getComputedStyle(p); if (s.visibility === 'hidden' || p.closest('.step.off') || (root.classList.contains('busy') && !p.closest('.yard'))) continue;
    if (parseFloat(s.fontSize) < 14.9) bad.push(`small: ${t.data.slice(0, 30)}`); const r = document.createRange(); r.selectNodeContents(t);
    for (const b of r.getClientRects()) { if (b.width < 1) continue; words.push([b, t.data.trim().slice(0, 28), p]); if (!p.closest('.mine,.shop') && (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)) bad.push(`outside: ${t.data.slice(0, 30)}`); } }
  const over = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
  words.forEach(([a, x], i) => { for (const [b, y] of words.slice(i + 1)) { const [w, h] = over(a, b); if (w > 2 && h > a.height * .3) bad.push(`over: ${x} | ${y}`); } });
  for (const e of root.querySelectorAll('.act')) if (e.getClientRects().length && !(root.classList.contains('busy') && !e.closest('.yard'))) for (const [a, x, p] of words) { if (e.contains(p)) continue; const [w, h] = over(a, e.getBoundingClientRect()); if (w > 3 && h > 6) bad.push(`on a button: ${x}`); }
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
        p.set_default_timeout(60_000)  # without a graphics chip a step can take long to come
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)

        def look(name):
            p.wait_for_timeout(2200)
            bad = p.evaluate(LOOK)
            check(f"{w}: {name}: words and pictures", not bad, "; ".join(bad[:6]))
            if args.out_dir:
                t = time.monotonic()
                p.screenshot(path=str(Path(args.out_dir) / f"{name}-{w}.png"), timeout=60_000)  # without a graphics chip the hall takes long to draw
                check(f"{w}: {name}: the picture comes in time", time.monotonic() - t < 40, f"{time.monotonic() - t:.1f} s")

        now = ".step:not(.off) "
        captain = lambda k: p.evaluate(f"() => newGame.c.{k}")  # noqa: E731
        p.goto(f"http://127.0.0.1:{srv.server_port}/previews/westerlund/new-game.html")
        p.fill(now + "input", "Mara Voss")
        look("name")
        p.keyboard.press("Enter")
        p.wait_for_timeout(1300)  # a new step takes no press while it comes
        p.click(now + '[data-id="curious"]', force=True)
        p.mouse.move(w * .4, h * .7)
        look("self")
        check(f"{w}: one trait, and the line waits for the second", captain("person") == ["curious"] and p.evaluate("() => newGame.step") == "self")
        if w == 1280:  # the graphics driver starts again in the middle of a step: the page goes on
            p.evaluate("() => { globalThis.gl = [...document.querySelectorAll('.berth canvas')].map((e) => e.getContext('webgl2')?.getExtension('WEBGL_lose_context')); for (const e of gl) e?.loseContext(); }")
            p.wait_for_timeout(500)
            p.evaluate("() => { for (const e of gl) e?.restoreContext(); }")
            p.wait_for_timeout(1500)
            where = "() => [globalThis.gl.filter(Boolean).length, document.querySelector('.step:not(.off) .word').style.transform]"
            was = p.evaluate(where)
            p.wait_for_timeout(1500)
            check(f"{w}: the words still move after the graphics driver started again", was[0] == 2 and p.evaluate(where)[1] != was[1], str(was))
        p.click(now + '[data-id="kind"]', force=True)
        p.wait_for_function("() => newGame.step === 'job'", polling=200)
        p.wait_for_timeout(1200)  # a new step takes no press while it comes
        look("job")
        check(f"{w}: no ship before the job", not p.is_visible(".berths"))
        for life in LIVES:
            p.click(now + f'[data-do="life|{life}"]')
            p.wait_for_function(f"() => document.querySelector('.pic.here img')?.currentSrc.includes('{life}')", polling=200)
            look(life)
            drawn = p.evaluate(DRAWN)
            check(f"{w}: {life}: both ships are there", len(drawn) == 2 and min(drawn) > 30, str(drawn))
            check(f"{w}: {life}: a ship is still to pick", not p.query_selector(now + '[data-do="start"]'))
            p.locator('.berth[data-side="1"] .ship').click()
            check(f"{w}: {life}: can start", p.is_enabled(now + '[data-do="start"]'))
        p.focus(now + '[data-do="life|officer"]')
        p.keyboard.press("ArrowRight")
        check(f"{w}: the jobs with the keys", captain("life") == "volunteer")
        # somebody else: two strengths, a burden, the skills, and a hull from the yard
        p.click(now + '[data-do="life|custom"]')
        p.wait_for_timeout(1300)  # a new step takes no press while it comes
        p.click(now + '[data-id="intel"]', force=True)
        look("good")
        p.click(now + '[data-id="assembly"]', force=True)
        p.wait_for_function("() => newGame.step === 'bad'", polling=200)
        look("bad")
        p.click(now + '[data-id="enemy"]', force=True)
        p.wait_for_function("() => newGame.step === 'skills'", polling=200)
        look("skills")
        grip, rim = p.locator('.grip[data-k="gunnery"] .ball').bounding_box(), p.locator(".web.rim").last.bounding_box()
        p.mouse.move(grip["x"] + grip["width"] / 2, grip["y"] + grip["height"] / 2)
        p.mouse.down()
        p.mouse.move(rim["x"] + rim["width"], rim["y"] + rim["height"] * .25, steps=8)
        p.mouse.up()
        check(f"{w}: pull a skill up", captain("points.gunnery") == 4 and p.evaluate("() => Object.values(newGame.c.points).reduce((a, b) => a + b)") == 8)
        p.focus('.grip[data-k="trade"]')
        was = captain("points.trade")
        p.keyboard.press("ArrowUp")
        check(f"{w}: a skill with the keys", captain("points.trade") == was + 1)
        p.click(now + '[data-do="skilled"]')
        look("custom")
        p.click('[data-do="other|1"]')
        check(f"{w}: the next ready ship", p.inner_text('.berth[data-side="0"] b') == "Hauler 40")
        p.click('[data-do="ship|blank"]')
        p.wait_for_selector(".yard")
        for part in ("drive2", "reactor1", "bridge1", "folder1", "berths", "berths", "berths", "rad2", "rad2", "rail"):
            p.click(f'[data-do="buy|{part}"]')
        look("yard")
        p.keyboard.press("Escape")
        check(f"{w}: the ship from the yard can fly", p.is_enabled(now + '[data-do="start"]') and p.evaluate("() => newGame.person().ship.id") == "blank")
        # Back out of the questions of "Someone else": nothing is lost
        kept, past = captain("points"), captain("good")
        p.click(now + '[data-do="again|good"]')
        p.wait_for_timeout(600)
        p.reload()
        p.wait_for_selector(".pic.here")
        check(f"{w}: a reload in the middle of the questions keeps the captain from before them", captain("points") == kept and captain("good") == past and captain("ship") == "blank")
        p.wait_for_timeout(1200)
        p.click(now + '[data-do="again|good"]')
        p.wait_for_timeout(600)
        p.click('[data-do="back"]')
        check(f"{w}: Back keeps the own past", p.evaluate("() => newGame.step") == "job" and captain("good") == past)
        p.reload()
        p.wait_for_selector(".pic.here")
        check(f"{w}: a reload keeps the captain", captain("captain") == "Mara Voss" and captain("life") == "custom" and captain("points") == kept)
        p.wait_for_timeout(1200)
        p.click(now + '[data-do="start"]')
        look("gone")
        p.close()

    def frame(browser):  # the page around it gets the captain
        p = browser.new_page(viewport={"width": 1280, "height": 720})
        p.goto(f"http://127.0.0.1:{srv.server_port}/fonts/")
        p.evaluate("() => new Promise((r) => { onmessage = (e) => { globalThis.got = e.data; }; document.body.innerHTML = '<iframe style=\"width:1200px;height:680px\" src=\"/previews/westerlund/new-game.html\"></iframe>'; document.querySelector('iframe').onload = r; })")
        f = p.frames[1]
        f.fill("input", "Mara Voss")
        f.press("input", "Enter")
        for sel in ('[data-id="curious"]', '[data-id="kind"]', '[data-do="life|officer"]', '[data-do="ship|jackal"]', '[data-do="start"]'):
            if "life" in sel:
                f.wait_for_selector(".step.job:not(.off)")  # the hall comes a moment after the second trait
            p.wait_for_timeout(1300)  # a new step takes no press while it comes
            f.locator(f".step:not(.off) {sel}, .berths {sel}").click(timeout=12_000, force=True)
        p.wait_for_function("() => globalThis.got", polling=200)
        check("the page around it gets the captain", p.evaluate("() => got.start.ok && got.start.captain + ', ' + got.start.ship.name") == "Mara Voss, Hellas Planitia")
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
