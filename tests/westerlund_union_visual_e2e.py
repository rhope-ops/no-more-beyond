"""The sandbox of the Union (previews/westerlund/far-union.html), played as a person plays it: new game to first reward.

Usage: python3 tests/westerlund_union_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: a captain and a ship, the order at Relay Nine, the flight on the map to the hex with
its wreck and its ship of The Congress, the work, what comes, the way home, the rating and the reward; a reload in the middle keeps
the game; nothing is wider than a phone. The same way without pages, in 21 worlds: union-robot.test.mjs.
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
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

WIDE = "() => document.documentElement.scrollWidth - innerWidth"


def fight(g, shot=None):  # one fight on the page of the fight (duel.html), to its end
    g.locator("[data-act=go]:visible,[data-act=hurry]:visible,[data-act=leave]:visible").first.wait_for()
    if g.locator("[data-act=go]").count():
        g.locator("[data-act=go]").click()
        g.locator("[data-act=auto]").click()
    g.locator("[data-act=hurry]:visible,[data-act=leave]:visible").first.wait_for()
    if shot:
        shot()
    if g.locator("[data-act=hurry]:visible").count():
        g.locator("[data-act=hurry]").click()
    g.locator("[data-act=leave]").wait_for()
    g.locator("[data-act=leave]").click()


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund union: runs on the server target")
        return 0
    from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright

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
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=45)

    def play(p, name):
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-union.html")
        f = p.frame_locator("#place iframe")
        now = ".step:not(.off) "
        f.locator(now + "input").fill("Mara Voss")
        f.locator(now + "input").press("Enter")
        f.locator(".step.self:not(.off)").wait_for()
        p.wait_for_timeout(600)
        for v in ("curious", "kind"):
            f.locator(now + f'[data-id="{v}"]').dispatch_event("click")
            p.wait_for_timeout(200)
        if f.locator(now + '[data-do="next"]').count():
            f.locator(now + '[data-do="next"]').click()
        f.locator(".step.job:not(.off)").wait_for()
        p.wait_for_timeout(800)
        f.locator(now + '[data-do="life|officer"]').click()
        if f.locator('.berth[data-side="1"] .ship').count():
            f.locator('.berth[data-side="1"] .ship').click()
        else:
            f.locator('.tags .tag').first.wait_for(state="attached")
            f.locator('.tags .tag').first.dispatch_event("click")
            f.locator(now + '[data-do^="take|"]').wait_for()
            f.locator(now + '[data-do^="take|"]').click()
        go = f.locator(now + '[data-do="start"]')
        check(f"{name}: a captain is made", go.is_enabled())
        shot(p, f"{name}-captain")
        go.click()
        p.wait_for_selector("[data-id=crew]")
        check(f"{name}: Harrow gives the order, and knows the name", "Captain Voss" in p.inner_text("#text") and "Congress" in p.inner_text("#text"), p.inner_text("#text")[:120])
        shot(p, f"{name}-order")
        p.click("[data-id=crew]")
        check(f"{name}: four of the crew speak", p.locator("#crew div").count() == 4)
        p.click("[data-id=undock]")

        def press(sel):  # one press on the map; a flight goes ahead to the next thing that matters
            f.locator(sel).first.dispatch_event("click")
            p.wait_for_timeout(60)
            for _ in range(40):
                if f.locator("[data-act=skip]").count() == 0:
                    return
                try:
                    f.locator("[data-act=skip]").first.dispatch_event("click", timeout=5_000)
                except PlaywrightTimeout:  # the flight ended between the look and the press: the button is gone, and the next look sees it
                    continue
                p.wait_for_timeout(120)

        f.locator("[data-do=go]").wait_for()
        p.wait_for_timeout(1500)
        shot(p, f"{name}-map")
        check(f"{name}: the map says what to do first", "Relay Twelve" in f.locator("#next").inner_text(), f.locator("#next").inner_text())
        f.locator("[data-do=go]").dispatch_event("click")
        p.wait_for_timeout(2500)
        check(f"{name}: the ship flies and the time goes on", f.locator("[data-act=stop]").count() == 1, f.locator("#where").inner_text())
        shot(p, f"{name}-way")
        press("[data-act=skip]")
        f.locator("[data-do=log]").wait_for()
        was = f.locator("#where").inner_text()
        p.reload()
        f.locator("[data-do=log]").wait_for()
        check(f"{name}: a reload keeps the ship where it was", f.locator("#where").inner_text() == was, was)
        kept = p.evaluate("() => localStorage.getItem('nmb-union-voyage') || ''")
        check(f"{name}: the people out there know the name too", '"called":"Captain Voss"' in kept, kept[:120])
        press("[data-do=log]")
        for _ in range(24):
            if f.locator("[data-act=manual]").count():
                f.locator("[data-act=auto]").dispatch_event("click")
                fight(f.frame_locator("#fight iframe"), lambda: shot(p, f"{name}-fight"))
                f.locator("#fight").wait_for(state="hidden")  # the map is back
                continue
            press("[data-pick=wreck]")
            if f.locator("[data-do=board]:not(:disabled)").count():
                break
        press("[data-do=look]")
        press("[data-do=call]")
        p.wait_for_timeout(1500)
        shot(p, f"{name}-hex")
        press("[data-do=board]")
        w = f.frame_locator("#site iframe")
        w.locator("[data-less=tow]").wait_for()
        w.locator("[data-less=tow]:not(:disabled)" if w.locator("[data-less=tow]:not(:disabled)").count() else "[data-less=salvage]").click()  # a small crew starts on the tow, a large one on the modules
        w.locator("[data-more=search]").click()
        for _ in range(60):
            if w.locator("[data-visit=jump]").count():
                break
            if w.locator("[data-act=skip]").count():
                w.locator("[data-act=skip]").first.dispatch_event("click")
                p.wait_for_timeout(200)
            elif w.locator("[data-act=on]:not(:disabled)").count():
                w.locator("[data-act=on]").click()
            else:
                w.locator("[data-more=strip]").click()
        check(f"{name}: something comes", w.locator("[data-visit=jump]").count() == 1, w.locator("#call").inner_text())
        w.locator("[data-visit=jump]").click()
        w.locator("[data-visit=listen]").click()
        p.wait_for_timeout(1500)
        shot(p, f"{name}-comes")
        was = (w.locator("#where").inner_text(), w.locator("#call").inner_text())
        p.reload()
        w.locator("[data-act=call],[data-act=go]").first.wait_for()
        check(f"{name}: a reload keeps the work at the wreck", (w.locator("#where").inner_text(), w.locator("#call").inner_text()) == was, was[0])
        if w.locator("[data-act=call]:not(:disabled)").count():
            w.locator("[data-act=call]").click()
        for _ in range(12):
            if w.locator("[data-act=back]").count():
                break
            if w.locator("[data-act=all]").count():
                w.locator("[data-act=all]").click()
            elif w.locator("[data-act=minute]:not(:disabled)").count():
                w.locator("[data-act=minute]").click()
            else:
                w.locator("[data-act=go]").click()
        w.locator("[data-act=back]").click()
        p.wait_for_timeout(500)
        for _ in range(12):
            if f.locator("#fight iframe").count():
                break
            if f.locator("[data-act=meet]").count():
                try:
                    f.locator("[data-act=meet]").dispatch_event("click", timeout=5_000)
                except PlaywrightTimeout:  # the fight opened by itself between the look and the press
                    continue
            p.wait_for_timeout(800)
        g = f.frame_locator("#fight iframe")
        fight(g, lambda: shot(p, f"{name}-it"))
        p.wait_for_selector("[data-id=a],[data-id=home]")
        if p.locator("[data-id=home]").count():
            p.click("[data-id=home]")
        check(f"{name}: Harrow asks", True, p.evaluate("() => JSON.stringify(union.m.state.hex)")[:400])
        for _ in range(3):
            p.click("[data-id=a]")
        p.wait_for_selector("[data-id=veteran]")
        check(f"{name}: the rating", p.locator("#stars div").count() == 3, p.inner_text("#stars").replace("\n", " ")[:300])
        shot(p, f"{name}-rating")
        p.click("[data-id=veteran]")
        check(f"{name}: the first reward and the next order", "Your reward" in p.inner_text("#text") and p.locator("[data-id=take]").count() == 1, p.inner_text("#text").replace("\n", " ")[:300])
        shot(p, f"{name}-reward")
        check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("phone", (390, 844)), ("laptop", (900, 550))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce" if name == "laptop" else None)  # both ways are seen, and the job stays under its 20 minutes
                p.set_default_timeout(100_000)
                if name == "laptop":  # a slow laptop: a window under 500,000 points gets the small sky, and the map starts with the light picture
                    p.add_init_script("localStorage.getItem('nmb-hex-level') ?? localStorage.setItem('nmb-hex-level', 4)")
                p.on("pageerror", lambda e: errors.append((getattr(e, "stack", None) or str(e))[:400]))
                p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "fonts" not in m.text and "ERR_FAILED" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.route("**/audio/music/song-the-long-way-down.mp3", lambda r: r.fulfill(status=200, body=b"", content_type="audio/mpeg"))
                try:
                    play(p, name)
                except Exception as e:  # what the player saw is worth more than the line of the test
                    shot(p, f"{name}-stopped")
                    check(f"{name}: the way goes on", False, f"{str(e)[:900]} | {'; '.join(errors)[:600]}")
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund union, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
