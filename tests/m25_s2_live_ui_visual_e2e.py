#!/usr/bin/env python3
"""M2.5 S2 "Player core" live-UI test: a player reaches each S2 feature from the radial menu.

Usage:
  python3 tests/m25_s2_live_ui_visual_e2e.py            # headless Chromium on v2.html, prints S2 LIVE UI PASS / FAIL
  python3 tests/m25_s2_live_ui_visual_e2e.py --headed   # watch it

It opens v2.html from a local server, skips the intro with the keyboard, picks the first Directive with the
mouse, then opens the radial menu with Q at the Core and the Overrides sub-menu with the mouse. It clicks
Manifest Avatar, Reabsorb Avatar, Focal Coherence, Quorum Call, Living Chain and Whip-Sling and reads the
engine state after each click. The debug hook window.__nmb is used only to read state and to grant what the
test needs (resources, the Low-Orbit unlock, Energy, and player probes at the Core for the helpers and chain
links). It never calls an S2 engine method. It also checks that the menu lists exactly the 2 Strategic
Overrides (Cannibalize, Decapitation) when M2.5 is on.
A pass means the menu rows exist and each click changed the live engine; it does not measure balance or FPS.
--target and --out-dir are accepted (and ignored) so the file runs under .github/workflows/browser.yml if renamed.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402  pylint: disable=wrong-import-position

S2_ROWS = ["Focal Coherence", "Quorum Call", "Manifest Avatar", "Reabsorb Avatar", "Avatar Stance", "Living Chain", "Whip-Sling"]

RADIAL_OPEN = "document.getElementById('radial').classList.contains('open')"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Static files from the repo root, no request log."""

    def log_message(self, format, *args):  # noqa: A002  pylint: disable=redefined-builtin
        """Suppress the per-request log."""


def engine_state(page):
    """Read the S2 state of the live engine (read only)."""
    return page.evaluate(
        """() => {
      const e = window.__nmb.getEngine();
      const m = e.m25, pr = m.presence, co = m.coop, pl = m.player, ch = m.chains;
      let open = 0, avatarSlots = 0;
      for (let s = 0; s < 16; s++) {
        if (co.asmState[s] !== 0) { if (pl && pl.asmKind[s] === 2) avatarSlots++; else open++; }
      }
      let chains = 0, links = 0, charging = 0, cd = 0;
      for (let c = 0; c < 16; c++) if (ch.active[c] && ch.faction[c] === 0) {
        chains++; if (ch.linkCount[c] >= links) { links = ch.linkCount[c]; charging = ch.slingCharging[c]; cd = ch.slingCd[c]; }
      }
      return { phase: e.phase, m25: Boolean(m.enabled), fcActive: pr.fcActive[0], open, avatarSlots,
               avAlive: co.avAlive[0], prAvAlive: pr.avAlive[0], chains, links, charging, cd,
               launched: ch.lastLaunchEvent ? ch.lastLaunchEvent.launched : 0 };
    }"""
    )


GRANT_JS = """() => {
      const e = window.__nmb.getEngine();
      Object.assign(e.resources, { common: 400, uncommon: 80, rare: 40, exotic: 40, nevenite: 20 });
      e.energy = e.energyCap; e.lowOrbitUnlocked = true; e.phaseTime = Math.min(e.phaseTime, 5);
    }"""


def grant(page):
    """Grant resources, Energy and the Low-Orbit unlock; keep the window open (test setup only)."""
    page.evaluate(GRANT_JS)


def grant_at_click(page):
    """Grant now and again in the same browser task as the next click, so no sim step can spend it in between."""
    grant(page)
    page.evaluate(f"() => window.addEventListener('click', {GRANT_JS}, {{ capture: true, once: true }})")


def wait_ui(page, what, expr, frames=120):
    """Wait until a page expression holds, for at most `frames` drawn frames (or 60 s); fails with the UI state.

    The limit counts frames, not seconds. The software GPU of a CI runner blocks the page for 4 to 7 s in one frame
    soon after load, so a 5 s limit ended before the page could answer although Q had already opened the menu.
    """
    done = page.evaluate(
        """async ([expr, frames]) => {
      const test = new Function('return (' + expr + ')');
      const end = performance.now() + 60000;
      for (let i = 0; i < frames && performance.now() < end && !test(); i++) await new Promise(requestAnimationFrame);
      return Boolean(test());
    }""",
        [expr, frames],
    )
    if not done:
        state = page.evaluate(
            """() => ({ phase: window.__nmb.getEngine().phase, radial: document.getElementById('radial').className,
              dialogs: [...document.querySelectorAll('[id^=modal]')].filter(m => !m.hidden).map(m => m.id) })"""
        )
        raise AssertionError(f"{what}: not true after {frames} frames or 60 s; {state}")


def core_screen(page):
    """Screen position of the player Core (read only)."""
    return page.evaluate(
        """() => {
      const api = window.__nmb, e = api.getEngine(), r = api.renderer, c = e.bivouacs[0];
      const p = r.worldToScreen(c.x, c.y, 0.002);
      const rect = document.querySelector('canvas').getBoundingClientRect();
      return { x: rect.left + p.x, y: rect.top + p.y, visible: p.visible !== false };
    }"""
    )


def open_overrides(page):
    """Open the radial menu with Q at the Core and its Overrides sub-menu with the mouse."""
    if page.evaluate(f"() => {RADIAL_OPEN}"):
        if page.is_visible("#radialOverrideSub"):
            return
        page.keyboard.press("Space")  # close, then reopen at the Core
        wait_ui(page, "Space closes the radial menu", f"!({RADIAL_OPEN})")
    pos = core_screen(page)
    page.mouse.move(pos["x"], pos["y"])
    page.keyboard.press("q")
    wait_ui(page, "Q opens the radial menu", RADIAL_OPEN)
    page.click("#radial [data-rad='overrides']")
    wait_ui(page, "the Overrides sub-menu shows its rows", "document.querySelector('#radialOverrideSub .sub-item')?.checkVisibility()")


def click_row(page, name, before=None):
    """Click one sub-menu row by its name (waits until it is enabled); `before(page)` runs just before the click."""
    open_overrides(page)
    row = page.locator("#radialOverrideSub .sub-item", has_text=name).first
    wait_ui(page, f"row {name}", f"[...document.querySelectorAll('#radialOverrideSub .sub-item')].some(b => b.textContent.includes({name!r}) && b.checkVisibility())")
    page.wait_for_function(
        """(n) => [...document.querySelectorAll('#radialOverrideSub .sub-item')]
          .some(b => b.textContent.includes(n) && !b.disabled)""",
        arg=name,
        timeout=60000,
    )
    if before:
        before(page)
    row.click()


def wait_state(page, expr, timeout_s=90.0):
    """Wait until a predicate over engine_state() holds, granting setup each poll."""
    t_end = time.time() + timeout_s
    st = engine_state(page)
    while time.time() < t_end:
        st = engine_state(page)
        if expr(st):
            return st
        grant(page)
        time.sleep(0.25)
    raise AssertionError(f"timeout; last state {st}")


def run(headed):
    """Run the scenario; returns a list of failures."""
    fails = []
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=not headed)
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        # The live page builds an M2.5 world because GAME.m25Live is true (the Administrator, 2026-12-12, PR #117).
        catalog = (ROOT / "src" / "catalog.js").read_text(encoding="utf-8")
        assert "m25Live: true," in catalog, "S2 needs the live page to start with M2.5 on (GAME.m25Live)"
        page.goto(f"http://127.0.0.1:{srv.server_port}/v2.html", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_function("() => Boolean(window.__nmb && window.__nmb.renderer)", timeout=30000)

        def check(name, cond, detail=""):
            print(("ok    " if cond else "FAIL  ") + name + (f"  ({detail})" if detail and not cond else ""))
            if not cond:
                fails.append(name)

        # Start a game: skip the intro (Space), choose the first Directive (mouse)
        page.mouse.move(640, 360)
        page.keyboard.press("Space")
        page.wait_for_selector("#directiveGrid button", state="visible", timeout=30000)
        page.click("#directiveGrid button >> nth=0")
        page.evaluate("""() => {
          const e = window.__nmb.getEngine();
          if (e.phase === 'introspection') {
            e.confirmIntrospectionPools();
            const m = document.getElementById('modalIntrospection');
            if (m) m.hidden = true;
          }
        }""")
        page.wait_for_function("() => window.__nmb.getEngine().phase === 'accumulation'", timeout=30000)
        st = engine_state(page)
        check("live world runs with M2.5 on", st["m25"], str(st))

        # Setup: resources, unlock, and 200 player probes at the Core (helpers, chain links)
        grant(page)
        page.evaluate(
            """() => { const e = window.__nmb.getEngine(), c = e.bivouacs[0];
              for (let i = 0; i < 200; i++) e.spawnProbe(c.x + 0.004, c.y + 0.002, 0, 1, 0); }"""
        )

        open_overrides(page)
        names = page.evaluate(
            "() => [...document.querySelectorAll('#radialOverrideSub .sub-item')].filter(b => !b.hidden)"
            ".map(b => b.querySelector('.sub-row span:first-child')?.textContent || '')"
        )
        # R26: the menu also offers Quarantine Smelter when an un-upgraded Field Cache is within 0.12 of the menu point (the
        # Core). The probes can build one before this line on a slow machine; without such a cache the row is a failure.
        near_cache = page.evaluate(
            """() => { const e = window.__nmb.getEngine(), c = e.bivouacs[0];
              return (e.caches || []).some(k => k && !k.isQuarantine && Math.hypot(((k.x - c.x + 3) % 2) - 1, k.y - c.y) < 0.13); }"""
        )
        strategic = [n for n in names if n not in S2_ROWS and not (near_cache and n == "Quarantine Smelter")]
        check("menu lists exactly 2 Strategic Overrides", strategic == ["Cannibalize Infrastructure", "Decapitation Strike"], str(names))
        check("menu lists every S2 row", all(n in names for n in S2_ROWS), str(names))

        click_row(page, "Manifest Avatar")
        st = engine_state(page)
        check("Manifest Avatar opens the Avatar assembly", st["avatarSlots"] == 1 or st["avAlive"] == 1, str(st))
        try:
            st = wait_state(page, lambda s: s["avAlive"] == 1)
            check("Avatar manifests (coop and presence avAlive = 1)", st["avAlive"] == 1 and st["prAvAlive"] == 1, str(st))
        except AssertionError as exc:
            check("Avatar manifests (coop and presence avAlive = 1)", False, str(exc))

        click_row(page, "Reabsorb Avatar")
        st = engine_state(page)
        check("Reabsorb Avatar clears avAlive", st["avAlive"] == 0 and st["prAvAlive"] == 0, str(st))

        click_row(page, "Focal Coherence")
        st = engine_state(page)
        check("Focal Coherence sets fcActive = 1", st["fcActive"] == 1, str(st))

        # The open event is logged in the same engine call that opens the slot (a slot count can change on its own).
        n_before = page.evaluate("() => window.__nmb.getEngine().events.filter(v => /^QUORUM CALL .* ASSEMBLY OPEN$/.test(v.msg)).length")
        diag = page.evaluate("""() => { const e = window.__nmb.getEngine();
          const row = [...document.querySelectorAll('#radialOverrideSub button')].find(b => b.textContent.includes('Quorum Call'));
          return { afford: [1, 2, 3, 4].map(t => e._canAffordRepTier(t)), rowDisabled: row ? row.disabled : 'none',
                   radialOpen: document.getElementById('radial').classList.contains('open'), res: { ...e.resources } }; }""")
        # The 200 test probes spend Common on replication within about 1 s: refill in the click itself.
        click_row(page, "Quorum Call", before=grant_at_click)
        n_after = page.evaluate("() => window.__nmb.getEngine().events.filter(v => /^QUORUM CALL .* ASSEMBLY OPEN$/.test(v.msg)).length")
        st = engine_state(page)
        check("Quorum Call opens an assembly", n_after == n_before + 1, f"open events {n_before} -> {n_after}; before click {diag}; {st}")

        click_row(page, "Living Chain")
        st = engine_state(page)
        check("Living Chain seeds a chain", st["chains"] == 1, str(st))
        try:
            st = wait_state(page, lambda s: s["links"] >= 96)
            check("chain grows to 96 links through the game loop", st["links"] >= 96, str(st))
        except AssertionError as exc:
            check("chain grows to 96 links through the game loop", False, str(exc))

        click_row(page, "Whip-Sling")
        st = engine_state(page)
        check("Whip-Sling starts the charge", st["charging"] == 1 or st["launched"] > 0, str(st))
        try:
            st = wait_state(page, lambda s: s["launched"] > 0, 30.0)
            check("Whip-Sling launches", st["launched"] > 0 and st["cd"] > 0, str(st))
        except AssertionError as exc:
            check("Whip-Sling launches", False, str(exc))

        check("no page errors", not errors, "; ".join(errors[:3]))
        browser.close()
    srv.shutdown()
    return fails


def main():
    """Parse flags, run, print the result line."""
    ap = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    ap.add_argument("--headed", action="store_true", help="show the browser window")
    ap.add_argument("--target", default="server", help="accepted for browser.yml; only the server target exists")
    ap.add_argument("--out-dir", default="", help="accepted for browser.yml; unused")
    args = ap.parse_args()
    fails = run(args.headed)
    print("S2 LIVE UI " + ("PASS" if not fails else f"FAIL ({len(fails)}: {', '.join(fails)})"))
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
