"""Pictures of the whole sandbox in order. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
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



class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the sandbox: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    phone = int(os.environ["GITHUB_RUN_NUMBER"]) % 2
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 390, "height": 844} if phone else {"width": 1366, "height": 768})
        p.set_default_timeout(100_000)
        p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:500], flush=True))
        for page in ("far-union.html", "duel.html"):
            html = (ROOT / "previews/westerlund" / page).read_text().replace("<body", "<body data-sound", 1)
            p.route(f"**/{page}*", lambda r, _, h=html: r.fulfill(body=h, content_type="text/html"))
        p.route("**/audio/pack.json", lambda r: r.fulfill(body="[]", content_type="application/json"))
        n = 0

        def shot(name, wait=1200):
            nonlocal n
            n += 1
            p.wait_for_timeout(wait)
            data = base64.b64encode(p.screenshot(type="jpeg", quality=80)).decode()
            print(f"@@{n:02d}-{name}.jpg")
            for i in range(0, len(data), 3000):
                print(data[i:i + 3000])
            print("@@END", flush=True)

        def note(*x):
            print("westerlund", *x, flush=True)

        try:
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-union.html")
            f = p.frame_locator("#place iframe")
            go = f.locator("[data-act=next]")
            go.wait_for()
            shot("new-game-faction", 5000)
            go.click()
            shot("new-game-life")
            go.click()
            for v in ("kind", "curious"):
                f.locator(f"[data-act=person][data-v={v}]").click()
            shot("new-game-character")
            go.click()
            for act, v in (("good", "engineer"), ("good", "spine"), ("bad", "enemy")):
                f.locator(f"[data-act={act}][data-v={v}]").click()
            shot("new-game-past")
            go.click()
            for skill, k in (("captain", 3), ("gunnery", 3), ("diplomacy", 2)):
                for _ in range(k):
                    f.locator(f"[data-act=more][data-v={skill}]").click()
            shot("new-game-skills")
            go.click()
            shot("new-game-ship", 6000)
            f.locator("[data-act=ready]").click()
            shot("new-game-summary")
            f.locator("[data-act=leave]").click()
            p.wait_for_selector("[data-id=crew]")
            shot("the-order")
            p.click("[data-id=crew]")
            shot("the-crew-speaks")
            p.click("[data-id=undock]")
            p.locator("#map g.can.next").click()
            shot("map-of-hexes")
            for _ in range(4):
                p.click("[data-id=listen]")
            shot("map-near-the-place")
            p.locator("#map g.goal.me").click()
            f.locator("[data-do=go]").wait_for()
            shot("hex-first-look", 6000)

            def press(sel):
                f.locator(sel).first.dispatch_event("click")
                p.wait_for_timeout(60)
                for _ in range(80):
                    if f.locator("[data-act=skip]").count() == 0:
                        return
                    f.locator("[data-act=skip]").first.dispatch_event("click", timeout=5_000)
                    p.wait_for_timeout(120)

            press("[data-do=go]")
            press("[data-do=log]")
            shot("hex-the-log-of-the-buoy", 2500)

            def fight(tag, by_hand):
                g = f.frame_locator("#fight iframe")
                g.locator("[data-act=go]").wait_for()
                fr = next(x for x in p.frames if "duel.html" in x.url)
                fr.wait_for_function("() => window.duel?.ready")
                shot(f"{tag}-opening", 3000)
                g.locator("[data-act=go]").click()
                if by_hand:
                    for one, name in (("go", "place"), ("face", "facing"), ("fire", "weapons")):
                        g.locator(f"[data-open={one}]").click()
                        shot(f"{tag}-pick-{name}", 2000)
                        g.locator(f"[data-open={one}]").click()
                    shot(f"{tag}-plan-ready", 2000)
                for turn in range(1, 6 if by_hand else 2):
                    if g.locator("[data-act=run]").count() == 0:
                        break
                    if turn == 4:
                        shot(f"{tag}-turn-4-plan", 2500)
                    g.locator("[data-act=run]").click()
                    if turn in (1, 4):
                        fr.wait_for_function("() => duel.stage.run")
                        fr.evaluate("() => { duel.stage.hold = true; }")
                        note("cuts", tag, turn, fr.evaluate("() => JSON.stringify(duel.stage.cuts)")[:900])
                        for t in ((-1, 24) if turn == 1 else (-1, 40)):
                            fr.evaluate("(t) => { const s = duel.stage; if (t < 0) { const c = s.cuts[-t - 1]; if (!c) t = 10; else t = c.how === 'gun' ? c.t + 2.2 : c.t + 4.6; } s.t = t; s.gl = null; s.draw(); }", t)
                            shot(f"{tag}-turn-{turn}-{'close' if t < 0 else 'second-' + str(t)}", 800)
                        fr.evaluate("() => { duel.stage.hold = false; duel.stage.finish(); }")
                    else:
                        g.locator("[data-act=skip]").click()
                    fr.wait_for_function("() => !duel.busy")
                    note("turn", turn, fr.evaluate("() => JSON.stringify([duel.b.d, duel.b.s.map((s) => [Math.round(s.hull), Math.round(s.heat)]), duel.b.over])"))
                if g.locator("[data-act=auto]").count():
                    g.locator("[data-act=auto]").click()
                g.locator("[data-act=hurry],[data-act=leave]").first.wait_for()
                if g.locator("[data-act=hurry]").count():
                    g.locator("[data-act=hurry]").click()
                g.locator("[data-act=leave]").wait_for()
                shot(f"{tag}-end", 2500)
                g.locator("[data-act=leave]").click()

            for _ in range(24):
                press("[data-pick=wreck]")
                if f.locator("[data-act=manual]").count():
                    shot("hex-the-congress-comes")
                    f.locator("[data-act=manual]").click()
                    fight("fight", True)
                    p.wait_for_timeout(1500)
                    shot("hex-after-the-fight")
                    continue
                if f.locator("[data-do=board]:not(:disabled)").count():
                    break
                press("[data-do=go]")
            press("[data-do=look]")
            press("[data-do=call]")
            shot("hex-at-the-wreck", 2500)
            press("[data-do=board]")
            w = f.frame_locator("#site iframe")
            w.locator("[data-less=tow]").click()
            w.locator("[data-more=search]").click()
            shot("wreck-who-does-what", 5000)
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
            shot("wreck-something-comes", 2000)
            w.locator("[data-visit=jump]").click()
            w.locator("[data-visit=listen]").click()
            shot("wreck-what-you-hear", 1500)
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
            shot("wreck-everyone-is-back", 1500)
            w.locator("[data-act=back]").click()
            p.wait_for_timeout(500)
            for _ in range(12):
                if f.locator("#fight iframe").count():
                    break
                f.locator("[data-act=meet]").click()
            fight("cold-thing", False)
            p.wait_for_selector("[data-id=a],[data-id=home]")
            if p.locator("[data-id=home]").count():
                p.click("[data-id=home]")
            shot("harrow-asks")
            for _ in range(3):
                p.click("[data-id=a]")
            p.wait_for_selector("[data-id=veteran]")
            shot("rating-and-choice-of-reward")
            p.click("[data-id=veteran]")
            shot("first-reward-and-next-order")
        except Exception as x:
            print("westerlund Error step", str(x)[:900], flush=True)
            shot("stopped-here")
        b.close()
    print("westerlund picture run: the job stops here on purpose")
    return 3


if __name__ == "__main__":
    sys.exit(main())
