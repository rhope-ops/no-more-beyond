"""The living new game (previews/westerlund/new-game.html), at three sizes of the window.

Usage: python3 tests/westerlund_new_game_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks in headless Chromium on a local server:
- Held first frame (rAF paused before frame 0): zero overlapping words in both live mode and stills fallback.
- Three sizes (1366x768, 1920x1080, 2560x1440): clean layout, zero overlaps, text >= 15 px, no horizontal scroll.
- All six Union job places (dock, pier, survey, yard, harbour, arrivals) with clickable docked ships, 4 callouts, Back/Esc, and custom ship-builder yard.
- Rendered corner budget <= 3,000,000 corners across capital, all six job places, and tunnel mouth.
- Deep Transit audio starts on name/self and fades smoothly to 0 when the bay opens (job).
- All nine factions (exu, spc, mma, gfd, jsn, nmb, uic, cng, asi) open with their own live 3D view, backgrounds, and ships.
- Sandbox wiring: embedded in far-union.html and game.html, posting { start } cleanly into both sandboxes.
Exit 0 only when every check passes. With --out-dir it saves screenshots there.
"""
import argparse
import functools
import http.server
import re
import struct
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

SILENT_WAV = (
    b"RIFF" + struct.pack("<I", 36 + 160) + b"WAVEfmt "
    + struct.pack("<IHHIIHH", 16, 1, 1, 8000, 8000, 1, 8)
    + b"data" + struct.pack("<I", 160) + b"\x80" * 160
)

OVERLAP = """() => {
  const b = [...document.querySelectorAll('.step:not(.off) button, .step:not(.off) input, .step:not(.off) h1, .step:not(.off) p, .step:not(.off) .skill, .tags .tag.on b, .calls .call.on b, .calls .call.on span')]
    .filter((e) => {
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden' || +s.opacity < 0.05) return false;
      const r = e.getBoundingClientRect();
      return r.width > 2 && r.height > 2;
    })
    .filter((e, _, a) => !a.some((o) => o !== e && e.contains(o)));
  const hit = [];
  for (let i = 0; i < b.length; i++) {
    const r = b[i].getBoundingClientRect();
    if (r.right > innerWidth + 4 || r.bottom > innerHeight + 4 || r.left < -4 || r.top < -4) {
      hit.push(`out:${b[i].textContent.trim().slice(0, 22)}(${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)})`);
    }
    for (let j = i + 1; j < b.length; j++) {
      const q = b[j].getBoundingClientRect();
      const ox = Math.min(r.right, q.right) - Math.max(r.left, q.left);
      const oy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (ox > 4 && oy > 4) hit.push(`${b[i].textContent.trim().slice(0, 16)}<>${b[j].textContent.trim().slice(0, 16)}`);
    }
  }
  const small = [...document.querySelectorAll('.step:not(.off) :is(h1,h2,p,button,input,span,b), .tags .tag.on b, .calls .call.on :is(b,span)')]
    .filter((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && +s.opacity > 0.05 && r.width > 2 && r.height > 2 && e.textContent.trim(); })
    .map((e) => [e.textContent.trim().slice(0, 18), parseFloat(getComputedStyle(e).fontSize)])
    .filter(([, s]) => s < 14.95);
  return { hit, small, wide: document.documentElement.scrollWidth - innerWidth };
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def stub_routes(page):
    import os
    from urllib.parse import urlparse
    three = os.environ.get("THREE_DIR", "")
    if three:
        page.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
            body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
    page.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
    page.route("**/audio/music/song-the-long-way-down.mp3", lambda r: r.fulfill(body=SILENT_WAV, content_type="audio/wav"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund new game: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/previews/westerlund/"
    fails, errors, out = [], [], Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    def shot(p, name):
        if out:
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=80, animations="disabled")

    def clean_layout(p, label):
        r = p.evaluate(OVERLAP)
        check(f"{label}: no overlap, fits, text >= 15px", not r["hit"] and not r["small"] and r["wide"] <= 0, f"hit={r['hit'][:4]} small={r['small'][:4]} wide={r['wide']}")

    def open_page(browser, w, h, calm=True):
        p = browser.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce" if calm else "no-preference")
        p.set_default_timeout(60_000)
        p.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        p.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" and "fonts" not in m.text and "ERR_FAILED" not in m.text else None)
        p.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)
        stub_routes(p)
        return p

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            # 1. Held first frame + stills reload/skills/keyboard + non-Union stills completion
            p = open_page(browser, 1366, 768, calm=True)
            p.add_init_script("window.requestAnimationFrame = () => 0;")
            p.goto(base + "new-game.html?stills")
            p.wait_for_function("() => globalThis.newGame", polling=100)
            p.evaluate("() => { newGame.c = { ...newGame.c, captain: 'Mara Voss' }; newGame.go('self'); }")
            clean_layout(p, "held-first-frame stills self")
            p.evaluate("() => { newGame.c = { ...newGame.c, person: ['curious', 'kind'], life: 'custom' }; newGame.go('good'); }")
            clean_layout(p, "held-first-frame stills good")
            p.evaluate("() => { newGame.act('past|intel'); newGame.act('past|freight'); newGame.go('bad'); }")
            clean_layout(p, "held-first-frame stills bad")
            # Skills +/- single-step, reload persistence, and Back preserving own past
            p.evaluate("() => { newGame.act('past|papers'); newGame.go('skills'); newGame.act('more|gunnery'); newGame.act('more|gunnery'); newGame.act('less|gunnery'); }")
            pts_before = p.evaluate("() => ({ ...newGame.c.points })")
            check("stills skills +/- moves exactly one point", pts_before["gunnery"] == 1 and sum(pts_before.values()) == 1, str(pts_before))
            p.reload()
            p.wait_for_function("() => globalThis.newGame", polling=100)
            reloaded = p.evaluate("() => ({ cap: newGame.c.captain, step: newGame.step, gun: newGame.c.points.gunnery })")
            check("reload keeps captain, step, and half-finished skills", reloaded["cap"] == "Mara Voss" and reloaded["step"] == "skills" and reloaded["gun"] == 1, str(reloaded))
            # Non-Union stills flow completes cleanly (selectable ship buttons in stills mode)
            p.goto(base + "new-game.html?faction=spc&stills")
            p.wait_for_function("() => globalThis.newGame", polling=100)
            p.evaluate("() => { newGame.c = { ...newGame.c, captain: 'Nora Hale', person: ['curious', 'bold'] }; newGame.go('job'); }")
            p.wait_for_timeout(1050)
            p.locator(".step.job .fac-ships button").first.click()
            check("non-Union stills mode lets player pick a ship and Take command", p.locator('.step.job [data-do="start"]').is_enabled())
            p.close()

            # 2. Full Union live walkthrough: all 6 job places, clickable ships, 4 callouts, corner budget <= 3M, Deep Transit audio fade
            p = open_page(browser, 1366, 768, calm=True)
            p.goto(base + "new-game.html")
            p.wait_for_function("() => globalThis.newGame?.live?.city", timeout=60_000)
            p.evaluate("() => { window.requestAnimationFrame = () => 0; newGame.live.a.scale = 0.75; newGame.live.w.draw(40); }")
            clean_layout(p, "1366 live name")
            shot(p, "01-exu-name")

            # Deep Transit audio unlocks on user input on name step
            p.fill(".step:not(.off) input", "Mara Voss")
            p.keyboard.press("Enter")
            p.wait_for_selector(".step.self:not(.off)")
            p.evaluate("() => { newGame.live.still('capital'); newGame.live.w.draw(40); }")
            cap_corners = p.evaluate("() => newGame.live.a.count.corners")
            check("capital corners <= 3M", cap_corners <= 3_000_000, f"{cap_corners:,}")
            aud_self = p.evaluate("() => newGame.audio.state()")
            check("Deep Transit active on name/self", aud_self["unlocked"] and aud_self["wants"] and aud_self["target"] > 0, str(aud_self))
            clean_layout(p, "1366 live self")
            shot(p, "02-exu-capital")

            p.wait_for_timeout(1050)
            p.click('.step:not(.off) [data-id="curious"]', force=True)
            p.click('.step:not(.off) [data-id="kind"]', force=True)
            p.click('.step:not(.off) [data-do="next"]', force=True)
            p.wait_for_selector(".step.job:not(.off)")
            aud_job = p.evaluate("() => newGame.audio.state()")
            check("Deep Transit fades smoothly to 0 when bay opens", (not aud_job["wants"]) and aud_job["target"] == 0, str(aud_job))

            # Visit all 6 Union job places and inspect clickable ships + corners
            union_places = [
                ("officer", "dock", "watch"),
                ("volunteer", "pier", "calm"),
                ("surveyor", "survey", "look"),
                ("tow", "yard", "haul"),
                ("delegate", "harbour", "watch"),
            ]
            for life_id, place_id, ship_berth in union_places:
                p.evaluate(f"async () => {{ newGame.act('life|{life_id}'); await newGame.live.ensure('{place_id}'); newGame.live.still('{place_id}'); newGame.live.w.draw(40); newGame.place(); }}")
                corners = p.evaluate("() => newGame.live.a.count.corners")
                tags = p.locator(".tags .tag.on").count()
                check(f"place {place_id} ({life_id}): <= 3M corners & clickable ship tags", corners <= 3_000_000 and tags == 2, f"{corners:,} corners, {tags} tags")
                clean_layout(p, f"1366 {place_id}")
                shot(p, f"03-exu-{place_id}")

            # Click a docked ship (Mare Imbrium in harbour) -> zooms close with 4 callouts & card
            p.evaluate("() => { newGame.act('near|watch'); newGame.live.still('harbour:watch'); newGame.live.w.draw(40); newGame.place(); }")
            calls = p.locator(".calls .call.on").count()
            check("harbour:watch close-up shows 4 part callouts and ship card", calls == 4 and "Mare Imbrium" in p.inner_text(".step.job .card"), f"{calls} callouts")
            clean_layout(p, "1366 harbour:watch")
            shot(p, "04-exu-harbour-watch")

            # Check hub tunnel mouth corners (previously 19.5M!)
            mouth_corners = p.evaluate("() => { const w = newGame.live.w; w.eye = [400, 36, -22]; w.here = 'harbour'; w.draw(40); return newGame.live.a.count.corners; }")
            check("tunnel mouth corners <= 3M", mouth_corners <= 3_000_000, f"{mouth_corners:,}")
            shot(p, "05-exu-mouth")

            # Check custom ("Someone else") -> arrivals hall + empty hull slipway & yard builder (via real past/skills actions)
            p.evaluate("""async () => {
              newGame.act('life|custom');
              newGame.act('past|intel');
              newGame.act('past|freight');
              newGame.go('bad');
              newGame.act('past|papers');
              newGame.go('skills');
              for (const k of ['captain', 'captain', 'gunnery', 'gunnery', 'engineering', 'engineering', 'trade', 'science']) newGame.act('more|' + k);
              newGame.act('skilled');
              await newGame.live.ensure('arrivals');
              newGame.live.still('arrivals');
              newGame.live.w.draw(40);
              newGame.place();
            }""")
            arr_corners = p.evaluate("() => newGame.live.a.count.corners")
            arr_tags = p.locator(".tags .tag.on").count()
            check("arrivals hall (custom): <= 3M corners & 4 berth tags", arr_corners <= 3_000_000 and arr_tags == 4, f"{arr_corners:,} corners, {arr_tags} tags")
            shot(p, "06-exu-arrivals")
            p.evaluate("() => { newGame.act('take|blank'); }")
            check("custom blank hull opens ship-builder yard", p.locator(".yard").count() == 1)
            p.keyboard.press("Escape")
            check("Escape closes yard", p.locator(".yard").count() == 0)
            p.close()

            # 3. Live held-first-frame + additional viewport sizes (1280x720, 1920x1080, 2560x1440) reusing one page
            p = open_page(browser, 1280, 720, calm=True)
            p.add_init_script("window.requestAnimationFrame = () => 0;")
            p.goto(base + "new-game.html")
            p.wait_for_function("() => globalThis.newGame?.live?.on", polling=100, timeout=60_000)
            for w, h in ((1280, 720), (1920, 1080), (2560, 1440)):
                p.set_viewport_size({"width": w, "height": h})
                p.evaluate("() => { newGame.c = { ...newGame.c, captain: '', person: [], life: 'officer' }; newGame.go('name'); }")
                clean_layout(p, f"{w}x{h} held-live name")
                p.evaluate("() => { newGame.c = { ...newGame.c, captain: 'Mara Voss' }; newGame.go('self'); }")
                clean_layout(p, f"{w}x{h} held-live self")
                p.evaluate("() => { newGame.c = { ...newGame.c, person: ['curious', 'kind'], life: 'officer' }; newGame.go('job'); }")
                clean_layout(p, f"{w}x{h} held-live job")
            p.close()

            # 4. All 8 other factions (spc, mma, gfd, jsn, nmb, uic, cng, asi): live 3D capital, continuous flight, & clickable ships
            for fac in ("spc", "mma", "gfd", "jsn", "nmb", "uic", "cng", "asi"):
                p = open_page(browser, 1366, 768, calm=True)
                p.add_init_script("window.requestAnimationFrame = () => 0;")
                p.goto(base + f"new-game.html?faction={fac}")
                p.wait_for_function("() => globalThis.newGame?.live?.all", polling=100, timeout=60_000)
                if fac == "spc":
                    jump = p.evaluate("() => { const w = newGame.live.w; const a = [...w.eye]; w.go('capital', 4.5, 10); const p0 = w.fly.path(0); return Math.hypot(p0[0]-a[0], p0[1]-a[1], p0[2]-a[2]); }")
                    check("non-Union home->capital flight starts continuously at A.eye (no cut)", jump < 1e-3, f"delta={jump}")
                p.evaluate("() => { newGame.live.a.scale = 0.75; newGame.c = { ...newGame.c, captain: 'Nora Hale', person: ['curious', 'bold'] }; newGame.go('self'); newGame.live.still('capital'); newGame.live.w.draw(40); }")
                c_cap = p.evaluate("() => newGame.live.a.count.corners")
                shot(p, f"07-fac-{fac}-capital")
                p.evaluate("() => { newGame.go('job'); newGame.live.still('bay'); newGame.live.w.draw(40); newGame.place(); }")
                c_bay = p.evaluate("() => newGame.live.a.count.corners")
                n_tags = p.locator(".tags .tag.on").count()
                n_jobs = p.locator(".step.job .jobs button").count()
                check(f"faction {fac}: live 3D capital & bay ({n_jobs} backgrounds, {n_tags} ships)", c_cap > 0 and c_cap <= 3_000_000 and c_bay <= 3_000_000 and n_tags >= 2 and n_jobs >= 2, f"cap={c_cap:,} bay={c_bay:,}")
                clean_layout(p, f"faction {fac} job")
                if fac in ("spc", "mma"):
                    shot(p, f"08-fac-{fac}-bay")
                p.close()

            # 5. Sandbox wiring: embedded in far-union.html AND game.html (with real { start } handoff + single menu audio owner!)
            p = open_page(browser, 1366, 768, calm=True)
            p.goto(base + "far-union.html")
            f = p.frame_locator("#place iframe")
            f.locator(".step.name input").wait_for()
            check("far-union embeds locked Union start screen", f.locator(".factions").count() == 0)
            p.frames[1].wait_for_function("() => globalThis.newGame")
            p.frames[1].evaluate("() => { newGame.c = { ...newGame.c, captain: 'Mara Voss', person: ['curious', 'kind'], life: 'officer', ship: 'watch' }; newGame.go('job'); newGame.act('start'); }")
            p.wait_for_function("() => document.querySelector('#place').hidden && document.querySelector('#where').textContent.includes('Mare Imbrium')", timeout=20_000)
            check("far-union launches mission from live start screen", "Mare Imbrium" in p.inner_text("#where"))
            p.close()

            p = open_page(browser, 1366, 768, calm=True)
            p.goto(base + "game.html")
            p.wait_for_function("() => window.page")
            p.locator("#face iframe.start-live").wait_for()
            parent_menu = p.evaluate("() => window.page.ears.want(window.page, null, null)")
            check("game.html yields menu music to live start iframe (no double track)", parent_menu == [], str(parent_menu))
            p.frames[1].wait_for_function("() => globalThis.newGame")
            p.frames[1].evaluate("() => { newGame.c = { ...newGame.c, captain: 'Mara Voss', person: ['curious', 'kind'], life: 'officer', ship: 'watch' }; newGame.go('job'); newGame.act('start'); }")
            p.wait_for_function("() => window.page.mode !== 'start' && !document.querySelector('#face iframe.start-live')", timeout=30_000)
            launched = p.evaluate("() => ({ mode: window.page.mode, says: window.page.says, bg: window.page.v?.story?.bg })")
            check("game.html launches sandbox with chosen background from live start screen", launched["mode"] != "start" and "Mara Voss" in launched["says"] and launched["bg"] == "exu.officer", str(launched))
            p.close()

            check("no console/page/HTTP errors", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()

    print(f"{'FAIL' if fails else 'PASS'}: westerlund new game, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
