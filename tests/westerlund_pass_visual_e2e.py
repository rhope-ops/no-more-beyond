"""The firing window (previews/westerlund/pass.html), played as a person plays it: too early, at the best moment, never.

Usage: python3 tests/westerlund_pass_visual_e2e.py [--target server|bundle] [--out-dir DIR]

The test owns the clock of the page: every picture is 1/20 s later than the one before, however slow the computer is. So the
moment of a strike is exact, and the way of the eye can be measured: it never cuts and never swings, also from turn to turn.
The laws without a page: previews/westerlund/pass.test.mjs. three comes from its public address, or from THREE_DIR.
Exit 0 only when every check passes. With --out-dir it writes pictures there.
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

CLOCK = """(() => { let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (n = 1, dt = 50) => { for (let i = 0; i < n; i++) { T += dt; const l = list; list = []; for (const f of l) f(T); } }; })();"""
# without pictures until a moment comes: until(state) stops it. It returns the way of the eye, one entry for each picture
RUN = """([stop, off]) => { const s = pass.stage, draw = s.C.render, out = []; s.C.render = () => {}; const q = () => { const c = s.cam; c.updateMatrixWorld(); const e = c.matrixWorld.elements, spot = (k) => { const g = s.reel.ships[k].g.position.clone().project(c); return [g.x, g.y, g.z < 1]; };
    return { t: s.t, k: s.k, p: [e[12], e[13], e[14]], f: [-e[8], -e[9], -e[10]], win: pass.win ? performance.now() - pass.win.best : null, shots: s.reel.r.shots.map((x) => [x.k, x.t0]), me: spot(0), foe: spot(1) }; };
  try { for (let i = 0; i < 900; i++) { __go(); out.push(q()); if (pass.win && off != null && performance.now() - pass.win.best >= off * 1000 - 25) { pass.strike(pass.win.best + off * 1000); off = null; } if (stop === 'win' ? pass.win && performance.now() >= pass.win.best - 60 : !pass.busy) break; } } finally { s.C.render = draw; } return out; }"""
LIT = """() => { pass.stage.draw(); const c = document.createElement('canvas'); c.width = 240; c.height = 150; const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150);
  const d = x.getImageData(0, 0, 240, 150).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""
INSIDE = "(q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }"
WIDE = "() => document.documentElement.scrollWidth - innerWidth"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def swing(way):
    """The largest turn of the eye in degrees a second, and the largest change of that from one picture to the next."""
    import math
    turn = [math.degrees(math.acos(max(-1, min(1, sum(x * y for x, y in zip(a["f"], b["f"], strict=True)))))) * 20 for a, b in zip(way, way[1:], strict=False)]
    return max(turn), max(abs(b - a) for a, b in zip(turn, turn[1:], strict=False))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund pass: runs on the server target")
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
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=60)

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("laptop", (1366, 768)), ("desktop", (1920, 1080))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.set_default_timeout(90_000)
                p.add_init_script(CLOCK)
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "fonts" not in m.text and "ERR_FAILED" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/pass.html")
                p.wait_for_function("() => window.pass?.ready", polling=200)
                p.evaluate("() => { pass.start(4); }")
                p.wait_for_function("() => pass.ready", polling=200)
                p.evaluate("() => __go(3)")
                check(f"{name}: the picture shows something", p.evaluate(LIT) > 20, str(p.evaluate(LIT)))
                check(f"{name}: six choices and one main button, all on the screen", p.locator("#orders button").count() == 7 and p.evaluate(INSIDE, "#engage") and p.evaluate(INSIDE, "#orders"))
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                shot(p, f"{name}-orders")
                if name == "desktop":  # the large screen: that the page fits it. The fight itself is played once, on the laptop
                    p.close()
                    continue
                p.click("[data-face=port]")
                p.click("[data-range=close]")
                check(f"{name}: two clicks give both orders", p.locator("[aria-pressed=true]").evaluate_all("(l) => l.map((x) => x.dataset.face || x.dataset.range).join()") == "port,close", p.inner_text("#orders p"))
                whole = []
                for turn, (off, word) in enumerate(((-.7, "Too early"), (0, "Perfect"), (None, "Your gunners fire"))):
                    if turn:
                        p.click("[data-face=bow]" if turn == 2 else "[data-face=port]")
                    p.click("#engage")
                    way = []
                    if turn == 1:
                        way = p.evaluate(RUN, ["win", None])
                        p.evaluate("() => __go(1)")
                        check(f"{name}: the crescents are on the picture", p.evaluate("() => { const c = document.getElementById('marks'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 90) n++; return n; }") > 1500)
                        shot(p, f"{name}-window")
                    way += p.evaluate(RUN, ["end", off])
                    mine = p.evaluate("() => pass.film.mine")
                    check(f"{name}: turn {turn + 1}, {word}", mine["word"] == word, f"{mine['got']:.2f} at {mine['d']:.0f} km")
                    open_ = [q for q in way if q["win"] is not None]
                    check(f"{name}: turn {turn + 1}, time slows down for the window and runs again", min(q["k"] for q in open_) < .2 and max(q["k"] for q in way) > .9, f"{len(open_) / 20:.1f} s")
                    check(f"{name}: turn {turn + 1}, the enemy does not fire into it", not any(k == 1 and open_[0]["t"] - 1 < t < open_[-1]["t"] + 6 for k, t in way[-1]["shots"]))
                    check(f"{name}: turn {turn + 1}, both ships are in the picture at the window", all(abs(q[w][0]) < 1 and abs(q[w][1]) < 1 and q[w][2] for q in open_[8:] for w in ("me", "foe")), str([[round(x, 2) for x in open_[-1][w][:2]] for w in ("me", "foe")]))
                    whole += way
                fast, jump = swing(whole)
                check(f"{name}: the eye never cuts and never swings", fast < 40 and jump < 12, f"{fast:.1f} degrees a second, change {jump:.1f}")
                check(f"{name}: three turns, then the end", p.locator("#end li").count() == 3 and p.evaluate(INSIDE, "#end [data-act=again]"), p.inner_text("#end")[:200].replace("\n", " "))
                p.evaluate("() => __go(2)")
                shot(p, f"{name}-end")
                p.click("[data-act=again]")
                p.wait_for_function("() => pass.ready && pass.b.turns === 0", polling=200)
                p.evaluate("() => __go(3)")
                p.click("#engage")
                p.evaluate(RUN, ["win", None])
                p.mouse.click(size[0] / 2, size[1] * .6)
                check(f"{name}: a click anywhere strikes", p.evaluate("() => !pass.win && !!pass.film.mine"))
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund pass, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
