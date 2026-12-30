"""Esc menu check for the live game (v2.html): Esc opens a menu with New Game and Settings.

Usage: python3 tests/esc_menu_visual_e2e.py [--target server|bundle] [--out-dir DIR]

The Administrator, 2026-12-12: "there needs to be a menu when i press esc with new game and settings available."
Checks, in a headless browser on a local server:
  1. Esc in Accumulation opens the menu, with Resume focused;
  2. the sim does not advance while the menu is open;
  3. Settings shows the audio sliders; the music slider drives the audio mixer value;
  4. the Performance Readout button toggles the F8 readout;
  5. Esc goes back from Settings to the menu (also with a slider focused), ? does not open the Field Manual under
     the menu, and Esc again closes the menu; the sim runs again;
  5b. M still mutes with the menu open, and the 5 bottom HUD buttons stay visible at 1280x720;
  5c. the New Game confirm ends with its label: after 3 s the button says New Game again, and a click only arms it
     (the label stayed, and the click it asked for did nothing);
  6. New Game asks to confirm after window 1, then starts a new world at window 1 with a new seed;
  6b. a slow frame: a click later than 3 s still confirms while the button shows its confirm label;
  7. the menu sits above the card draft and World Parameters sits above the card draft;
  8. Esc with World Parameters open closes it and does not open the menu.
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
        print("[SKIP] esc menu: runs on the server target")
        return 0
    from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    fails = []

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""))
        if not ok:
            fails.append(name)

    def shown(page, sel):
        return page.evaluate(f"() => {{ const m = document.querySelector({sel!r}); return Boolean(m && !m.hidden); }}")

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            def finish_m4_intro():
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

            page.goto(base + "/v2.html", timeout=60_000)
            page.wait_for_function("() => { const m = document.getElementById('modalDirective'); return m && !m.hidden; }", timeout=60_000)
            page.click("#directiveGrid > *")
            finish_m4_intro()
            page.wait_for_function("() => window.__nmb.getEngine().phase === 'accumulation'", timeout=30_000)
            page.mouse.click(640, 360)
            page.keyboard.press("Escape")
            focus = page.evaluate("() => document.activeElement && document.activeElement.id")
            check("Esc opens the menu with Resume focused", shown(page, "#modalMenu") and focus == "btnMenuResume", f"focus {focus}")

            t0 = page.evaluate("() => window.__nmb.getEngine().totalTime")
            page.wait_for_timeout(1500)
            t1 = page.evaluate("() => window.__nmb.getEngine().totalTime")
            check("the sim pauses while the menu is open", t1 == t0, f"{t0} -> {t1}")

            page.click("#btnMenuSettings")
            focus = page.evaluate("() => document.activeElement && document.activeElement.id")
            page.evaluate("() => { const s = document.getElementById('menuMusicVol'); s.value = '40'; s.dispatchEvent(new Event('input')); }")
            vol = page.evaluate("() => document.getElementById('cfgMusicVol').value")
            check("Settings shows the sliders and drives the mixer",
                  shown(page, "#menuSettings") and not shown(page, "#menuMain") and vol == "40", f"mixer music {vol}, focus {focus}")
            page.keyboard.press("Escape")
            back_from_slider = shown(page, "#menuMain") and shown(page, "#modalMenu")

            page.click("#btnMenuSettings")
            before = page.inner_text("#btnMenuDebug")
            page.click("#btnMenuDebug")
            after = page.inner_text("#btnMenuDebug")
            check("Performance Readout toggles", before != after, f"{before!r} -> {after!r}")

            page.keyboard.press("Escape")
            back = shown(page, "#menuMain") and shown(page, "#modalMenu")
            page.keyboard.press("?")
            no_guide = not shown(page, "#modalGuide")
            page.keyboard.press("Escape")
            closed = not shown(page, "#modalMenu")
            t2 = page.evaluate("() => window.__nmb.getEngine().totalTime")
            page.wait_for_timeout(1500)
            t3 = page.evaluate("() => window.__nmb.getEngine().totalTime")
            check("Esc goes back (also from a slider), ? is ignored, Esc closes; the sim runs again",
                  back_from_slider and back and no_guide and closed and t3 > t2,
                  f"from slider {back_from_slider}, back {back}, no guide {no_guide}, closed {closed}, {t2} -> {t3}")

            page.keyboard.press("Escape")
            page.keyboard.press("m")
            muted = page.evaluate("() => document.getElementById('btnMute').getAttribute('aria-pressed')")
            page.keyboard.press("m")
            page.keyboard.press("Escape")
            hud = page.evaluate("""() => ['btnOpenRadial', 'btnChronHint', 'btnDormancy', 'btnNewWorld', 'btnTutorial'].map(id => {
              const r = document.getElementById(id).getBoundingClientRect();
              const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              return Boolean(hit && (hit.id === id || hit.closest('#' + id)));
            })""")
            check("M mutes with the menu open; the 5 HUD buttons stay visible", muted == "true" and all(hud), f"mute {muted}, hud {hud}")

            seed0 = page.evaluate("() => { const e = window.__nmb.getEngine(); e.windowNum = 3; return e.seed; }")
            page.keyboard.press("Escape")
            # Click, read the label and move the clock in one browser task: a slow frame cannot end the confirm in between.
            asked = page.evaluate("""() => {
              const b = document.getElementById('btnMenuNewGame');
              b.click();
              const label = b.textContent, t = performance.now() + 3100;
              performance.now = () => t;
              return label;
            }""")
            try:
                page.wait_for_function("() => document.getElementById('btnMenuNewGame').textContent === 'New Game'", timeout=15_000)
            except PlaywrightTimeout:
                pass  # the check below reports the label it stopped at
            page.evaluate("() => { delete performance.now; }")
            ended = page.inner_text("#btnMenuNewGame")
            check("the New Game confirm ends with its label", asked.lower().startswith("confirm") and ended.lower() == "new game",
                  f"{asked!r} -> {ended!r}")
            # The game keeps the button armed for 3 s of performance.now(). Freeze that clock over the two clicks and
            # move it by 1 s between them: a slow machine cannot let the arm expire, and a much shorter arm still fails.
            page.evaluate("() => { const t = performance.now(); performance.now = () => t; }")
            try:
                page.click("#btnMenuNewGame")
                armed = page.inner_text("#btnMenuNewGame")
                first = page.evaluate("() => { const e = window.__nmb.getEngine(); return { seed: e.seed, win: e.windowNum }; }")
                still = first == {"seed": seed0, "win": 3} and shown(page, "#modalMenu")
                if still:
                    page.evaluate("() => { const t = performance.now() + 1000; performance.now = () => t; }")
                    page.click("#btnMenuNewGame")
            finally:
                page.evaluate("() => { delete performance.now; }")
            if still:
                try:
                    page.wait_for_function("""seed0 => { const e = window.__nmb.getEngine();
                      return e.seed !== seed0 && e.windowNum === 1 && document.getElementById('modalMenu').hidden; }""",
                                           arg=seed0, timeout=30_000)
                except PlaywrightTimeout:
                    pass  # the check below reports the state it stopped in
            ng = page.evaluate("() => { const e = window.__nmb.getEngine(); return { seed: e.seed, win: e.windowNum }; }")
            check("New Game confirms, then starts a new world",
                  armed.lower().startswith("confirm") and still and ng["seed"] != seed0 and ng["win"] == 1 and not shown(page, "#modalMenu"),
                  f"label {armed!r}, first click only arms {still}, {ng}")

            # The clock moves past the 3 s and the click comes in the same browser task, before a frame can end the label.
            late = page.evaluate("""() => {
              const e = window.__nmb.getEngine(), b = document.getElementById('btnMenuNewGame');
              e.windowNum = 3;
              window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
              b.click();
              const label = b.textContent, t = performance.now() + 3100;
              performance.now = () => t;
              try { b.click(); } finally { delete performance.now; }
              const n = window.__nmb.getEngine();
              return { label, started: n !== e && n.windowNum === 1 };
            }""")
            check("a late click on a visible confirm label still confirms", late["label"].startswith("Confirm") and late["started"], str(late))

            z = page.evaluate("""() => { const zi = id => Number(getComputedStyle(document.getElementById(id)).zIndex);
              return { menu: zi('modalMenu'), world: zi('modalWorld'), draft: zi('modalIntrospection') }; }""")
            check("menu and World Parameters sit above the card draft", z["menu"] > z["draft"] and z["world"] > z["draft"], str(z))

            page.wait_for_function("() => { const m = document.getElementById('modalDirective'); return m && !m.hidden; }", timeout=30_000)
            page.click("#directiveGrid > *")
            finish_m4_intro()
            page.wait_for_function("() => window.__nmb.getEngine().phase === 'accumulation'", timeout=30_000)
            page.keyboard.press("w")
            opened = shown(page, "#modalWorld")
            page.keyboard.press("Escape")
            check("Esc closes World Parameters without the menu",
                  opened and not shown(page, "#modalWorld") and not shown(page, "#modalMenu"), f"world opened {opened}")
            check("no page errors", not errors, "; ".join(errors[:3]))
            ctx.close()
        finally:
            browser.close()
            srv.shutdown()
    print(f"\n{'FAIL' if fails else 'PASS'}: esc menu {12 - len(fails)}/12")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
