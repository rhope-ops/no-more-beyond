#!/usr/bin/env python3
"""Live entry check (M2.5 wiring S1): the site root opens the v2 game and a new game there runs M2.5.

Usage:
  python3 tests/live_entry_visual_e2e.py [--target server] [--out-dir DIR]

Serves the repo on a free local port, opens it in headless Chromium (tools/browser.py launch()) and checks:
  1. the site root "/" lands on v2.html (index.html redirects; truth audit finding 5);
  2. a fresh v2 game (empty localStorage) has engine.m25.enabled true, config.m25 true and an R62-HW tier cap
     (decision 2A; truth audit finding 1);
  3. an old flag-off save (config without m25) still loads flag-off;
  4. /index.html by name still loads the old twin-stick game, which its tools use.
Exit 0 only when every check passes. --out-dir is accepted for the CI loop over tests/*_visual_e2e.py; this check
writes nothing. The numbers are not performance numbers.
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


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] live entry: the redirect and the boot config need the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    fails = []

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""))
        if not ok:
            fails.append(name)

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(base + "/", timeout=60_000)
            page.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60_000)
            check("site root opens v2.html", page.url.split("?")[0].endswith("/v2.html"), page.url)
            st = page.evaluate("""() => { const e = window.__nmb.getEngine();
              return { on: Boolean(e.m25 && e.m25.enabled), cfg: e.config.m25, cap: e.config.maxProbes, tier: e.config.hwTier }; }""")
            check("fresh v2 game runs M2.5", st["on"] is True and st["cfg"] is True, str(st))
            check("fresh v2 game has an R62-HW tier cap", isinstance(st["cap"], int) and bool(st["tier"]), str(st))

            saved = page.evaluate("""async () => {
              const { GAME } = await import('./src/catalog.js');
              const E = window.__nmb.getEngine().constructor;
              const raw = JSON.parse(new E(4242, { ...GAME.presets.standard }).serialize());
              delete raw.m25;
              return { key: GAME.saveKey, json: JSON.stringify(raw) };
            }""")
            ctx.close()

            # A new context with only the old save in localStorage (pagehide would overwrite it on a reload).
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            ctx.add_init_script(f"localStorage.setItem({saved['key']!r}, {saved['json']!r});")
            page = ctx.new_page()
            page.goto(base + "/v2.html", timeout=60_000)
            page.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60_000)
            old = page.evaluate("() => { const e = window.__nmb.getEngine(); return { seed: e.seed, on: Boolean(e.m25 && e.m25.enabled) }; }")
            check("old flag-off save loads flag-off", old["seed"] == 4242 and old["on"] is False, str(old))
            ctx.close()

            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(base + "/index.html", wait_until="domcontentloaded", timeout=60_000)
            page.wait_for_timeout(500)
            legacy = page.evaluate("() => ({ path: location.pathname, start: Boolean(document.getElementById('start')) })")
            check("index.html by name keeps the old game", legacy["path"] == "/index.html" and legacy["start"], str(legacy))
            ctx.close()
        finally:
            browser.close()
            srv.shutdown()
    print(f"\n{'FAIL' if fails else 'PASS'}: live entry {5 - len(fails)}/5")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
