"""Pictures of the guided way. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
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
        print("[SKIP] pictures of the way: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        p.set_default_timeout(100_000)
        p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:500], flush=True))
        n = 0

        def shot(name, wait=1200):
            nonlocal n
            n += 1
            p.wait_for_timeout(wait)
            data = base64.b64encode(p.screenshot(type="jpeg", quality=70)).decode()
            print(f"@@{n:02d}-{name}.jpg")
            for i in range(0, len(data), 3000):
                print(data[i:i + 3000])
            print("@@END", flush=True)

        def press(where, sel):
            where.locator(sel).first.dispatch_event("click")
            p.wait_for_timeout(300)

        try:
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-union.html")
            f = p.frame_locator("#place iframe")
            press(f, "[data-act=next]")
            press(f, "[data-act=life][data-v=officer]")
            press(f, "[data-act=next]")
            press(f, "[data-act=ready]")
            press(f, "[data-act=leave]")
            p.wait_for_selector("[data-id=crew]")
            shot("relay")
            press(p, "[data-id=crew]")
            press(p, "[data-id=undock]")
            shot("map")
            for _ in range(4):
                press(p, "[data-id=listen]")
            press(p, "[data-id=enter]")
            f.locator("[data-do=go]").first.wait_for()
            shot("hex", 6000)
            fought = False
            for step in range(60):
                if f.locator("#fight:not([hidden]) iframe").count():
                    g = f.frame_locator("#fight iframe")
                    g.locator("[data-act=go]").wait_for()
                    if fought:
                        shot("visitor", 3000)
                        press(g, "[data-act=go]")
                        shot("visitor-orders", 2000)
                        press(g, "[data-act=auto]")
                        for k in range(4):
                            shot(f"visitor-goes-{k + 1}", 6000)
                        break
                    shot("fight-start", 4000)
                    press(g, "[data-act=learn]")
                    for k in range(3):
                        shot(f"fight-lesson-{k + 1}", 500)
                        press(g, "[data-act=learn]" if k < 2 else "[data-act=go]")
                    shot("fight-orders", 2500)
                    press(g, "[data-act=auto]")
                    for k in range(6):
                        shot(f"fight-goes-{k + 1}", 5000)
                    press(g, "[data-act=hurry]")
                    g.locator("[data-act=leave]").wait_for()
                    shot("fight-end")
                    press(g, "[data-act=leave]")
                    fought = True
                    continue
                if f.locator("#site:not([hidden]) iframe").count():
                    w = f.frame_locator("#site iframe")
                    w.locator("#bar button").first.wait_for()
                    shot("wreck", 6000)
                    for _ in range(14):
                        if w.locator("[data-act=back]").count():
                            break
                        if w.locator("#call:visible").count():
                            shot("wreck-comes", 500)
                        press(w, "#bar .main:not(:disabled)")
                        p.wait_for_timeout(500)
                    shot("wreck-left")
                    press(w, "[data-act=back]")
                    continue
                before = f.locator("#next").inner_text()
                if f.locator("#card:visible .main:not(:disabled)").count():
                    press(f, "#card .main:not(:disabled)")
                elif f.locator("#bar .main").count():
                    if f.locator("[data-act=manual]").count():
                        shot("who-fights")
                    press(f, "#bar .main")
                print("westerlund", step, before, flush=True)
                if "comes here" in before and step % 2:
                    shot("it-comes", 300)
        except Exception as e:  # the pictures up to here still count
            print("westerlund Error", str(e)[:900], flush=True)
            shot("stopped", 100)
        finally:
            b.close()
            srv.shutdown()
    print("westerlund the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
