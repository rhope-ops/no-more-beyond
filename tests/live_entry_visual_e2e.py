#!/usr/bin/env python3
"""Live entry check (M2.5 wiring S1): the site root opens the v2 game and a new game there runs M2.5.

Usage:
  python3 tests/live_entry_visual_e2e.py [--target server] [--out-dir DIR]

Serves the repo on a free local port, opens it in headless Chromium (tools/browser.py launch()) and checks:
  1. the site root "/" lands on v2.html (index.html redirects; truth audit finding 5);
  2. a fresh v2 game (empty localStorage) runs with M2.5 on (GAME.m25Live true, the Administrator 2026-12-12), and a
     save with M2.5 on loads as it is, with no backup (decision 2A; truth audit finding 1);
  3. an old flag-off save (config without m25) still loads flag-off;
  4. /index.html by name still loads the old twin-stick game, which its tools use;
  5. a save from 10 hours ago reloads at most GAME.memory.maxOfflineWindows windows later with at most 1 queued
     draft (the Administrator, 2026-12-12: an old save had reloaded at window 61 with 5 drafts);
  6. a tab hidden for 10 minutes does not advance the game when it is shown again (the sim pauses while hidden);
  7. a save from an older build with 4 queued drafts loads with at most 1 (the drafts had opened one after another);
  8. the same save from 10 hours ago: the catch-up can add a draft, but at most 1 draft (open or queued) waits.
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
            check("fresh v2 game runs with M2.5 on", st["on"] is True and st["cfg"] is True, str(st))

            swarm = page.evaluate("""async () => {
              const { GAME } = await import('./src/catalog.js');
              const E = window.__nmb.getEngine().constructor;
              return { key: GAME.saveKey, json: new E(7373, { ...GAME.presets.standard, m25: true }).serialize() };
            }""")
            ctx.close()
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            ctx.add_init_script(f"if (!sessionStorage.getItem('seeded')) {{ localStorage.setItem({swarm['key']!r}, {swarm['json']!r}); sessionStorage.setItem('seeded', '1'); }}")
            page = ctx.new_page()
            page.goto(base + "/v2.html", timeout=60_000)
            page.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60_000)
            arch = page.evaluate(f"""() => {{ const e = window.__nmb.getEngine();
              const keys = Object.keys(localStorage).filter(k => k.startsWith({swarm['key']!r} + '.m25-backup-'));
              const kept = keys.length === 1 && localStorage.getItem(keys[0]) === {swarm['json']!r};
              return {{ on: Boolean(e.m25 && e.m25.enabled), seed: e.seed, backups: keys.length, kept }}; }}""")
            check("a save with M2.5 on loads as it is (no backup while GAME.m25Live is true)",
                  arch["on"] is True and arch["seed"] == 7373 and arch["backups"] == 0, str(arch))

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

            # 5. A save from 10 hours ago, made in Accumulation of window 1.
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(base + "/v2.html", timeout=60_000)
            page.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60_000)
            stale = page.evaluate("""async () => {
              const { GAME } = await import('./src/catalog.js');
              const E = window.__nmb.getEngine().constructor;
              const e = new E(5151, { ...GAME.presets.standard, m25: Boolean(GAME.m25Live) });
              for (let i = 0; i < 200 && e.phase !== 'accumulation'; i++) {
                if (e.phase === 'contemplation' && e.chooseDirective) e.chooseDirective('collection');
                e.step(0.1);
              }
              for (let i = 0; i < 300; i++) e.step(0.1);
              const raw = JSON.parse(e.serialize());
              raw.savedAt = Date.now() - 10 * 3600 * 1000;
              // 7. The same game saved just now by an older build, with 4 queued drafts.
              const queued = JSON.parse(e.serialize());
              queued.bankedDraftQueue = [1, 1, 1, 1].map(w => ({ windowNum: w, era: 'early' }));
              queued.bankedIntrospections = 4;
              // 8. That save from 10 hours ago.
              const queuedOld = { ...queued, savedAt: Date.now() - 10 * 3600 * 1000 };
              return { key: GAME.saveKey, json: JSON.stringify(raw), queuedJson: JSON.stringify(queued),
                       queuedOldJson: JSON.stringify(queuedOld),
                       phase: e.phase, win: e.windowNum,
                       cap: GAME.memory.maxOfflineWindows ?? 1 };
            }""")
            ctx.close()
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            ctx.add_init_script(f"if (!sessionStorage.getItem('seeded')) {{ localStorage.setItem({stale['key']!r}, {stale['json']!r}); sessionStorage.setItem('seeded', '1'); }}")
            page = ctx.new_page()
            page.goto(base + "/v2.html", timeout=60_000)
            page.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60_000)
            back = page.evaluate("() => { const e = window.__nmb.getEngine(); return { seed: e.seed, win: e.windowNum, banked: e.bankedIntrospections }; }")
            gain = back["win"] - stale["win"]
            check("10-hour-old save reloads near where it was left",
                  stale["phase"] == "accumulation" and back["seed"] == 5151 and 0 <= gain <= stale["cap"] and back["banked"] <= 1,
                  f"saved at window {stale['win']}, reloaded at {back['win']}, queued drafts {back['banked']}")
            ctx.close()

            for label, save_json in (("a save with 4 queued drafts loads with at most 1", stale["queuedJson"]),
                                      ("a 10-hour-old save with 4 queued drafts has at most 1 draft waiting",
                                       stale["queuedOldJson"])):
                ctx = browser.new_context(viewport={"width": 1280, "height": 720})
                ctx.add_init_script(f"if (!sessionStorage.getItem('seeded')) {{ localStorage.setItem({stale['key']!r}, {save_json!r}); sessionStorage.setItem('seeded', '1'); }}")
                page = ctx.new_page()
                page.goto(base + "/v2.html", timeout=60_000)
                page.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60_000)
                q = page.evaluate("() => { const e = window.__nmb.getEngine(); const queue = (e.bankedDraftQueue || []).length; return { seed: e.seed, banked: e.bankedIntrospections, queue, phase: e.phase, waiting: queue + (e.phase === 'introspection' ? 1 : 0) }; }")
                check(label, q["seed"] == 5151 and q["banked"] <= 1 and q["waiting"] <= 1, str(q))
                ctx.close()

            # 6. A fresh game in Accumulation (no sheet open): hide the tab for 10 minutes (fake clock), then show it.
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(base + "/v2.html", timeout=60_000)
            page.wait_for_function("() => { const m = document.getElementById('modalDirective'); return m && !m.hidden; }", timeout=60_000)
            page.click("#directiveGrid > *")
            # Phase C (R96): Orientation transitions to Introspection before Accumulation; confirm pools if open
            page.evaluate("""() => {
              const e = window.__nmb.getEngine();
              if (e.phase === 'introspection') {
                for (const p of ['accumulation', 'hivemind', 'blueprint']) {
                  const list = e.introspectionPools?.[p] || [];
                  const picks = e.introspectionPicks?.[p] || [];
                  for (let i = 0; i < list.length && picks.length < Math.min(2, list.length); i++) {
                    if (!picks.includes(i)) e.pickPoolCard(p, i);
                  }
                }
                e.confirmIntrospectionPools();
                const m = document.getElementById('modalIntrospection');
                if (m) m.hidden = true;
              }
            }""")
            page.wait_for_function("() => window.__nmb.getEngine().phase === 'accumulation'", timeout=30_000)
            hidden = page.evaluate("""() => {
              const e = window.__nmb.getEngine();
              const before = { phase: e.phase, win: e.windowNum, t: e.totalTime };
              const realNow = Date.now;
              let hiddenFlag = true;
              Object.defineProperty(document, 'hidden', { configurable: true, get: () => hiddenFlag });
              document.dispatchEvent(new Event('visibilitychange'));
              Date.now = () => realNow() + 600000;
              hiddenFlag = false;
              document.dispatchEvent(new Event('visibilitychange'));
              Date.now = realNow;
              return { phase: before.phase, before, after: { win: e.windowNum, t: e.totalTime } };
            }""")
            check("10 minutes in a hidden tab do not advance the game",
                  hidden["phase"] == "accumulation" and hidden["after"]["win"] == hidden["before"]["win"]
                  and hidden["after"]["t"] - hidden["before"]["t"] < 1.0,
                  str(hidden))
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
    print(f"\n{'FAIL' if fails else 'PASS'}: live entry {9 - len(fails)}/9")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
