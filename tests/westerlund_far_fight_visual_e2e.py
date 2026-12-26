"""The long fight in real space (previews/westerlund/far-fight.html), played as a person plays it.

Usage: python3 tests/westerlund_far_fight_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser without a graphics card: the space opens with the sky and both hull models, few words stand
on the page at rest, a target and a second for one gun, all weapons together, the free point under the finger, a turn of 60 s, a
dodge on one press, the end, three against three, an ambush, and no error. The phone size stops after its first turn.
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
import time
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402


LIT = """() => { far.space.dirty = true; far.space.step(performance.now()); const c = document.createElement('canvas'); c.width = 240; c.height = 150;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund fight in space: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    three, fails, errors, out = os.environ.get("THREE_DIR"), [], [], Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    t0 = time.monotonic()

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else "") + f" [{time.monotonic() - t0:.0f} s]", flush=True)
        if not ok:
            fails.append(name)

    def shot(p, name):
        if out:
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=50, timeout=60_000)

    def hold(p, secs):  # the film runs so long, then the picture stands for the camera
        p.wait_for_timeout(secs * 1000)

    def panel(p, what):  # on a phone the three buttons come back when the open panel is done
        if p.locator("[data-act=shut]").count():
            p.click("[data-act=shut]")
        p.click(f"[data-open={what}]")

    def play(p, name):
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-fight.html")
        p.wait_for_function("() => window.far?.ready || /does not open/.test(document.getElementById('where').textContent)", timeout=200_000)
        check(f"{name}: the space opens", p.evaluate("() => far.ready"), p.inner_text("#where") + " " + "; ".join(errors)[:900])
        p.evaluate("() => far.begin(5)")
        p.wait_for_function("() => far.ready")
        hold(p, 1.5)
        shot(p, f"{name}-01-start")
        check(f"{name}: the picture shows something", p.evaluate(LIT) > 40, str(p.evaluate(LIT)))
        check(f"{name}: manual, crew or flee", p.locator(".how button").count() == 3)
        p.click("[data-act=manual]")
        hold(p, 1)
        shot(p, f"{name}-02-rest")
        words = len(p.evaluate("() => document.body.innerText").split())
        check(f"{name}: few words at rest", words < 75, f"{words} words")
        check(f"{name}: one main button, three others", p.locator(".main:visible").count() == 1 and p.locator("#orders button").count() == 3)
        panel(p, "weapons")
        hold(p, 1)
        shot(p, f"{name}-03-weapons")
        p.locator("[data-open^='gun.']").first.click()
        p.click("[data-do='part.1']")
        hold(p, 2.5)
        shot(p, f"{name}-04-part")
        at = p.evaluate("() => { const l = []; for (let y = 60; y < innerHeight; y += 6) for (let x = 6; x < innerWidth; x += 6) { const h = far.marks.hit(x, y); if (h?.part != null && document.elementFromPoint(x, y)?.id === 'gl') return [x, y, h.part]; } return null; }")
        check(f"{name}: parts of the enemy to tap", bool(at))
        if at:
            p.mouse.click(at[0], at[1])
            check(f"{name}: a tap on a part is the target of this gun", p.evaluate("(i) => Object.values(far.d.guns).filter((g) => g.aim === i).length", at[2]) == 1)
        if name == "phone":  # the same page: the laptop goes the whole way, the small screen its first turn (the job has 20 minutes)
            p.click("[data-act=shut]")
            p.click("[data-act=play]")
            p.click("[data-act=skip]")
            p.wait_for_function("() => !far.busy")
            check(f"{name}: one turn is 60 s", abs(p.evaluate("() => far.b.t") - 60) < .01)
            hold(p, 1.5)
            shot(p, f"{name}-08-comes")
            check(f"{name}: the page fits", p.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 0)
            return
        p.click("[data-do='when.at']")
        p.locator("#sheet input[type=range]").fill("30")
        check(f"{name}: the panel tells the second", "30 s" in p.inner_text("[data-says]"), p.inner_text("[data-says]"))
        p.click("#sheet [data-open=weapons]")
        p.click("[data-open=missiles]")
        p.click("[data-do='n.8']")
        p.click("[data-do='wave.20']")
        p.click("#sheet [data-open=weapons]")
        p.click("[data-do='land.0']")
        check(f"{name}: arrive together", p.evaluate("() => Object.values(far.d.guns).every((g) => g.t > 0)"))
        panel(p, "move")
        p.click("[data-do='move.point']")
        hold(p, 2.5)
        shot(p, f"{name}-05-point")
        grip = p.evaluate("() => { const s = far.space, d = far.d.to, q = s.spot([d[0], d[2], d[1]]); return [q[0], q[1], d[2]]; }")
        p.mouse.move(grip[0], grip[1])
        p.mouse.down()
        p.mouse.move(grip[0], grip[1] - 50, steps=4)
        p.mouse.up()
        check(f"{name}: the free point goes up under the finger", p.evaluate("() => far.d.to[2]") > grip[2] + 1000, str(grip))
        p.click("[data-act=shut]")
        if p.inner_text("#eye") == "Back to my ship":
            p.click("#eye")
        p.click("#eye")
        hold(p, 2.5)
        shot(p, f"{name}-06-space")
        both = p.evaluate("() => far.b.sides.map((S) => far.space.spot([S.at[0], S.y, S.at[1]])).every(([x, y, front]) => front && x > 0 && x < innerWidth && y > 0 && y < innerHeight - far.space.pad)")
        check(f"{name}: the whole space holds both ships", both)
        p.click("#eye")
        hold(p, 1)
        p.click("[data-act=play]")
        for n in range(3):
            hold(p, 4)
            shot(p, f"{name}-07-turn-{n}")
        p.evaluate("() => { if (far.busy) far.space.skip = true; }")
        p.wait_for_function("() => !far.busy")
        check(f"{name}: one turn is 60 s", abs(p.evaluate("() => far.b.t") - 60) < .01)
        check(f"{name}: the ship went to the point", p.evaluate("() => far.b.sides[0].y") > 2000)
        panel(p, "move")
        p.click("[data-do='move.close']")
        p.click("[data-act=shut]")
        hold(p, 1.5)
        shot(p, f"{name}-08-comes")
        check(f"{name}: what comes is one line", "in " in p.inner_text("#threat"), p.inner_text("#threat"))
        for _ in range(3):
            if p.locator("#threat [data-do^='dodge.']").count():
                break
            p.click("[data-act=play]")
            p.click("[data-act=skip]")
            p.wait_for_function("() => !far.busy")
        if p.locator("#threat [data-do^='dodge.']").count():
            p.click("#threat [data-do^='dodge.']")
            check(f"{name}: a dodge on one press", p.evaluate("() => far.d.dodge?.of != null") and "You dodge" in p.inner_text("#threat"), p.inner_text("#threat"))
        p.click("[data-act=play]")
        hold(p, 7)
        shot(p, f"{name}-09-hit")
        p.click("[data-act=skip]")
        p.wait_for_function("() => !far.busy")
        panel(p, "more")
        hold(p, 1)
        shot(p, f"{name}-10-more")
        p.click("[data-act=auto]")
        p.click("[data-act=hurry]")
        p.wait_for_function("() => far.b.over && !far.busy")
        hold(p, 1.5)
        shot(p, f"{name}-11-end")
        check(f"{name}: the end has words", len(p.inner_text("#end")) > 12, p.inner_text("#end"))
        check(f"{name}: the page fits", p.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 0)

    def group(p):  # three against three: own ships have their orders on their marks, and an ambush starts with shells in flight
        p.evaluate("() => { far.set.group = '1'; far.begin(4); }")
        p.wait_for_function("() => far.ready", timeout=200_000)
        p.click("[data-act=manual]")
        panel(p, "fleet")
        hold(p, 2)
        shot(p, "group-1-fleet")
        p.click("#sheet [data-open='ship.1']")
        p.click("[data-do='tactic.1.near']")
        p.click("[data-do='direct.1.fire']")
        hold(p, 2)
        shot(p, "group-2-ship")
        check("group: an order and a direct order", p.evaluate("() => far.f.ships[0].tactic === 'near' && far.f.ships[0].now === 'fire'"))
        p.click("[data-act=play]")
        p.click("[data-act=skip]")
        p.wait_for_function("() => !far.busy")
        check("group: the turn runs", p.evaluate("() => far.b.turns") == 1)
        p.evaluate("() => { far.set.group = '0'; far.set.ambush = 'me'; far.begin(4); }")
        p.wait_for_function("() => far.ready", timeout=200_000)
        hold(p, 1.5)
        shot(p, "ambush")
        check("ambush: the shells are on the way", "hiding" in p.inner_text("#start"), p.inner_text("#start")[:200])

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("laptop", (1366, 768)), ("phone", (390, 844))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "fonts" not in m.text and "ERR_FAILED" not in m.text and not re.search(r"GPU stall|KHR_parallel", m.text) else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                try:
                    play(p, name)
                    if name == "laptop":
                        group(p)
                except Exception as e:  # what the player saw is worth more than the line of the test
                    check(f"{name}: the way goes on", False, str(e)[:400])
                    try:
                        shot(p, f"{name}-stopped")
                    except Exception as e2:
                        print("no picture", str(e2)[:200])
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:3000])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund fight in space, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
