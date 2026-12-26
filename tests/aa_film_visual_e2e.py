"""Pictures of the firing window as a film. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
import base64
import functools
import http.server
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from browser import launch  # noqa: E402
from westerlund_duel_visual_e2e import CLOCK, QuietHandler  # noqa: E402


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] film of the firing window: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1366, "height": 768})
        p.set_default_timeout(100_000)
        p.add_init_script(CLOCK)
        p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:500], flush=True))
        n = 0

        def shot(tag):
            nonlocal n
            n += 1
            data = base64.b64encode(p.screenshot(type="jpeg", quality=62)).decode()
            print(f"@@{n:03d}-{tag}.jpg")
            for i in range(0, len(data), 3000):
                print(data[i:i + 3000])
            print("@@END", flush=True)

        try:
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/duel.html")
            p.wait_for_function("() => window.pass?.ready", polling=200)
            for nth, seed, turns in ((3, 8, (("port", "gun", 2, 0), ("star", "close", 1, 0))), (0, 5, (("bow", "gun", 1, 0), ("port", "close", 1, 0)))):
                p.evaluate(f"() => {{ pass.nth = {nth}; pass.start({seed}); }}")
                p.wait_for_function("() => pass.ready", polling=200)
                p.evaluate("() => __go(3)")
                shot(f"f{nth}-start")
                p.click("[data-act=go]")
                p.evaluate("() => __go(6)")
                shot(f"f{nth}-orders")
                p.click("[data-open=slug2]")
                p.evaluate("() => __go(1)")
                shot(f"f{nth}-targets")
                p.click(".list [data-aim='1-guns']")
                for turn, (f, r, m, off) in enumerate(turns):
                    if p.evaluate("() => !!pass.b.over || document.getElementById('orders').hidden"):
                        break
                    if p.locator(f"[data-match='{m}']:not([disabled])").count():
                        p.click(f"[data-match='{m}']")
                    p.click(f"[data-face={f}]")
                    p.click(f"[data-range={r}]")
                    p.evaluate("() => __go(30)")
                    shot(f"f{nth}-t{turn + 1}-orders")
                    p.click("#engage")
                    for _ in range(300):
                        s = p.evaluate("([n, off]) => { const S = pass.stage, d = S.C.render; S.C.render = () => {}; for (let i = 0; i < n - 1; i++) { __go(1, 50); if (off != null && pass.win && performance.now() - pass.win.best >= off * 1000 - 25) pass.press(pass.win.best + off * 1000); } S.C.render = d; __go(1, 50); return [pass.busy, !!pass.win, Math.round(pass.stage.t * 10) / 10]; }", [5, off])
                        shot(f"f{nth}-t{turn + 1}-{s[2]}{'-window' if s[1] else ''}")
                        if not s[0]:
                            break
            p.evaluate("() => __go(2)")
            shot("end")
            p.evaluate("() => { const s = pass.stage; s.pace = { ratio: 1, plain: true, frame: () => null }; s.soft = false; s.plainly(); s.draw(); }")
            shot("plain")
            p.evaluate("() => { const s = pass.stage; s.pace = { ratio: 1.01, plain: false, frame: () => null }; s.draw(); }")
            shot("full")
        finally:
            b.close()
            srv.shutdown()
    print("westerlund the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
