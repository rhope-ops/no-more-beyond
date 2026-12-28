"""Pictures of the shipyard, from the packed copy that goes to the private page. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
import base64
import functools
import http.server
import os
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

BUDGET = 15 * 60


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the shipyard: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    began, out = time.monotonic(), "/tmp/shipyard"
    subprocess.run(["npm", "--prefix", "/tmp/pack", "install", "--ignore-scripts", "rollup@5.2.1"], check=True)
    subprocess.run(["node", str(ROOT / "previews/westerlund/pack-page.mjs"), "/tmp/pack", out, "--no-bench"], check=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=out))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        p.set_default_timeout(120_000)
        p.on("pageerror", lambda e: print("PAGE ERROR", str(e)[:500], flush=True))
        p.on("console", lambda m: print("CONSOLE", m.text[:300], flush=True) if m.type == "error" else None)
        n = 0

        def shot(name, wait=1500):
            nonlocal n
            n += 1
            p.wait_for_timeout(wait)
            data = base64.b64encode(p.screenshot(type="jpeg", quality=62)).decode()
            print(f"@@{n:02d}-{name}.jpg")
            for i in range(0, len(data), 3000):
                print(data[i:i + 3000])
            print("@@END", f"{time.monotonic() - began:.0f} s", flush=True)

        def ship(fleet, no, view="one"):
            p.evaluate("([f, n, view]) => wl.go({ tab: 'ships', kind: 'ship', f, view, n })", [fleet, str(no), view])
            p.wait_for_function("(one) => (one ? wl.shown.length === 1 : wl.shown.length > 1) && document.getElementById('load').hidden", arg=view == "one")
            print("SHOWS", fleet, no, p.evaluate("() => wl.shown.map((g) => g.userData.name).join(' | ')"), "light", p.evaluate("() => wl.S.light"))
            shot(f"{fleet}-{no}-{view}")

        try:
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html#ships")
            p.wait_for_function("() => window.wl?.show")
            shot("start", 8000)
            for tab in ("now", "pending", "combat"):
                p.locator(f"[data-tab={tab}]").first.dispatch_event("click")
                shot(tab, 5000)
            p.locator("[data-tab=ships]").first.dispatch_event("click")
            p.wait_for_timeout(1000)
            todo = [("f2-agf", i, "one") for i in (22, 1, 4, 10, 12, 2, 3, 5, 6, 7, 8, 9, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21)]
            for f, i, view in [("f2-agf", 1, "nine"), ("f2-cng", 1, "nine"), ("f2-cng", 6, "one"), *todo, ("f2-uic", 2, "one")]:
                if time.monotonic() - began > BUDGET:
                    print("OUT OF TIME before", f, i)
                    break
                try:
                    ship(f, i, view)
                except Exception as e:  # one picture that fails must not hide the others
                    print("NO PICTURE", f, i, str(e)[:300], flush=True)
        finally:
            b.close()
            srv.shutdown()
    return 1


if __name__ == "__main__":
    sys.exit(main())
