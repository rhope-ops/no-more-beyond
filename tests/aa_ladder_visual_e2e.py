"""The difficulty test (previews/westerlund/ladder.html) in a real browser. TEMPORARY, not a check: only a manual run, and it stops the job on purpose so that the log can be read. It takes the page as page.cjs builds it, goes on with a kept run so that eight ships come at once, lets them lock on to the player, loses, answers, and reads the results."""
import functools
import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from aa_lock_visual_e2e import BLACK, CLOCK, Quiet, show  # noqa: E402
from browser import launch  # noqa: E402

STORE = "window.claude = { use: async (n) => (n === 'db' ? { doc: (p) => ({ set: async (d) => { (window.__docs ??= {})[p] = JSON.parse(JSON.stringify(d)); } }) } : null) };"
KEPT = """async () => { const { Climb } = await import('./ladder.js'), c = new Climb({ seed: 7 }), one = { won: true, secs: 12, hull: .95, left: .95, harm: [{ name: 'Point of Order', ship: 'escort', hits: 1, hull: .05, shield: .5 }], took: { full: 1, grazes: 0 }, dodges: { perfect: 4, close: 0, early: 0, missed: 1 }, off: [12, -20, 31, 8], shots: { all: 5, perfect: 3, wide: 0 }, best: 6, gun: 0, mostLocks: 1, perMin: 22, told: { missiles: [3, 1], mend: [2, 2], back: [1, 0] }, fixed: 1, unused: ['burn'], kills: [] };
  for (let i = 0; i < 3; i++) c.done({ ...one, word: 'right' }); localStorage.setItem('nmb-ladder', JSON.stringify({ v: 1, rules: '27k', id: 'run-e2e', when: new Date().toISOString(), level: 'normal', seed: 7, done: false, stopped: false, limit: { n: 9, low: 6, high: 14 }, fights: c.fights })); }"""
# steps of the fight with nothing drawn between them. The ship can't die yet, and nobody dodges
RUN = """([secs, dies]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; let n = 0, most = 0; const end = f.t + secs; while (n++ < 4000 && !S.over && f.t < end) { window.__full ??= f.me.full; if (!dies) f.me.hull = f.me.full = 1e6; else { f.me.full = window.__full; f.me.hull = Math.min(f.me.hull, f.me.full * .2); } const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); most = Math.max(most, f.foes.filter((s) => s.grasp).length); } st.C.render = draw; window.__go(16); return { t: f.t, over: !!S.over, most, ships: f.foes.length, drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, runs: f.foes.map((s) => (s.grasp ? s.run : -1)) }; }"""
# on until the marks are drawn again (a hard hit takes them away for its slow scene) and two ships or more have him, at most 40 s
HELD = """() => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; let n = 0; const good = () => !f.painting && !st.paint && !st.take && f.rate > .5 && f.foes.filter((s) => s.grasp).length > 1 && (S.hud?.boxes || []).length > 3; while (n++ < 2500 && !S.over && !f.over && !good()) { f.me.hull = f.me.full = 1e6; const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); } st.C.render = draw; window.__go(16); return { good: good(), t: +f.t.toFixed(1), held: f.foes.filter((s) => s.grasp).map((s) => [s.k, s.run]), boxes: (S.hud?.boxes || []).length, over: f.over, wrecks: { ...st.wrecks }, adrift: { ...st.adrift }, seen: st.reel.ships.map((A) => A.g.visible), at: f.s.map((s) => { if (s.gone) return null; const m = st.see(f.mark(s.k || 1)); return [s.k, Math.round(m.x), Math.round(m.y), +(s.far || 0).toFixed(1)]; }) }; }"""
# his picks of 2026-12-29: LOCKED left of the ring, a mark over the ship that Tab holds, one small red chevron on the line of each ship that has a lock on him. n ships, all alive. On until a red moon is half way in from this side of the ring. From the left hardly one ever comes, so there the angle is made
PICKS = """([n, side, weak]) => { const S = window.lock, f = S.f, st = S.stage, h = S.hud, draw = st.C.render, turn = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x))), to = { right: 0, above: -Math.PI / 2, left: Math.PI }[side], U = innerHeight / 810; f.foes.slice(n).forEach((s) => { s.absent = s.gone = true; s.flare = null; s.grasp = false; st.reel.ships[s.k].g.visible = false; }); if (side === 'left') h.way = () => Math.PI; st.C.render = () => {}; let i = 0; const good = () => i > 30 && !f.painting && !st.paint && !st.take && f.rate > .5 && f.fixed === f.cur && (!weak || f.duo && f.band.on) && f.foes.some((s) => s.grasp && s.run > 1) && h.shots.some((q) => q.lock && turn(q.a - to) < .6 && q.out > 14 * U && q.out < 40 * U);
  while (i++ < 9000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full = 1e6; for (const s of f.foes) { const w = weak && f.fixed === s.k; s.hull = s.full * (w ? .3 : 1); if (w) { s.sh = 0; s.down = f.t + 9; s.L = 1; } } if (f.t > 2 && !f.fixed && !f.painting && !f.s[f.cur].gone) f.fix(f.cur); const m = st.see(f.mark(f.fixed || f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); } const ok = good(); st.C.render = draw; window.__go(1); const b = h.boxes.filter((q) => q.text === 'LOCKED' || q.name === 'over'), m = h.spots[f.cur].m, R = h.size[f.cur] + 46 * U, on = h.shots.filter((q) => q.lock).map((q) => { let hit = 0; for (let z = -.3; z <= .3; z += .03) { const x = m.x + Math.cos(q.a + z) * (R + q.out), y = m.y + Math.sin(q.a + z) * (R + q.out); if (b.some((o) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1)) hit++; } return [+q.a.toFixed(2), Math.round(q.out), hit]; }); return { ok, duo: h.at.kill && h.at.spare ? f.into || 'between' : null, ships: f.foes.length, t: +f.t.toFixed(1), locks: f.foes.filter((s) => s.grasp).map((s) => s.run), word: h.wordOn == null ? null : +h.wordOn.toFixed(2), mark: b.some((q) => q.name === 'over'), 'chevrons [ship, px along its line, brightness]': h.chevrons.map((c) => [c.k, Math.round(c.at), +c.bright.toFixed(2)]), 'red moons [angle, px, points under a mark]': on }; }"""
FITS = """() => { const l = []; for (const e of document.querySelectorAll('#start h1,#start p,#start button,#start span,#end p,#end button,#end dt,#end dd')) { if (!e.textContent || !e.checkVisibility()) continue; const q = e.getBoundingClientRect(); if (q.left < -1 || q.right > innerWidth + 1) l.push(e.textContent.slice(0, 40)); } return l; }"""


ONLY = os.environ.get("LADDER_RUNS", "").split()  # a short part: windows (six ships, the two windows of a weakened one), picks, small, big, start (only the start screen). Empty: all of it


def play(b, home, size, wrong, picks=0):
    tag, t0 = f"ladder-{size[0]}", time.time()
    p = b.new_page(viewport={"width": size[0], "height": size[1]})
    p.set_default_timeout(300_000)
    p.add_init_script(CLOCK)
    p.add_init_script(STORE)
    p.on("pageerror", lambda e: wrong.append(f"{tag} page error {str(e)[:600]}"))
    p.goto(home)
    p.wait_for_selector("#start h1")
    p.wait_for_timeout(700)

    def look(name):
        show(p, f"{tag}-{name}")
        bad = p.evaluate(FITS)
        if bad:
            wrong.append(f"{name} {size[0]} too wide: {bad}")
        print(f"ladder {tag} {name}, real {time.time() - t0:.0f} s", flush=True)

    look("start")
    if picks is None:
        p.close()
        return
    p.evaluate(KEPT)
    p.goto(home)
    p.click("text=Go on with your last run")
    p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
    p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
    if picks:
        for side in ("right", "above", "left"):
            s = p.evaluate(PICKS, [picks, side]) if "windows" not in ONLY else None
            if s:
                print("ladder picks", picks, side, json.dumps(s), flush=True)
                look(f"picks{picks}-{side}")
                if not s["ok"] or s["ships"] != picks:
                    wrong.append(f"picks {picks} {side}: {s}")
            if picks != 6:
                continue
            s = p.evaluate(PICKS, [picks, side, True])
            print("ladder windows", picks, side, json.dumps(s), flush=True)
            look(f"windows{picks}-{side}")
            if not s["ok"] or not s["duo"]:
                wrong.append(f"windows {picks} {side}: {s}")
        p.close()
        return
    if size[0] < 2000:
        print("ladder", p.evaluate(RUN, [1.4, False]), flush=True)
        look("begins")
        s = p.evaluate(RUN, [9, False])
        print("ladder", s, flush=True)
        look("hit")
        print("ladder held", p.evaluate(HELD), flush=True)
        look("locks")
        if not p.evaluate("() => document.getElementById('start').hidden"):
            wrong.append("the start lies over the fight")
        if s["ships"] != 8 or s["drawn"] != 8 or s["most"] < 2:
            wrong.append(f"eight ships: {s}")
        p.evaluate("() => { const f = window.lock.f; for (const s of f.foes.slice(2)) { f.s[s.k].hull = 0; f.ends(s, 'hull'); } for (const s of f.foes) { s.sh = 0; s.down = f.t + 99; s.hull = s.full * .3; s.flare = null; s.T = 0; s.rest = 3; } }")
        p.evaluate(RUN, [1.2, False])
        look("beaten")
        print("ladder why", p.evaluate("() => { const S = window.lock, f = S.f; return { over: f.over, painting: !!f.painting, me: f.me.hull / f.me.full, here: f.here.length, foes: f.foes.map((s) => [s.k, +(s.hull / s.full).toFixed(2), +s.sh.toFixed(1)]), all: f.s.map((s) => [s.k, !!s.absent, !!s.gone]), seen: S.stage.reel.ships.map((A) => A.g.visible), start: document.getElementById('start').hidden }; }"), flush=True)
        if not p.evaluate("() => !document.getElementById('early').hidden"):
            wrong.append("the word for the next fight did not come")
        p.evaluate("() => { for (const s of window.lock.f.foes) { s.rest = 0; s.harm = 200; } }")
    s = p.evaluate(RUN, [60, True])
    print("ladder", s, flush=True)
    for _ in range(400):
        if p.evaluate("() => { window.__go(33); return window.lock.over; }"):
            break
    p.wait_for_timeout(300)
    look("after")
    p.evaluate("() => window.__go(600)")
    p.keyboard.press("3")
    p.evaluate("() => window.__go(600)")
    look("fair")
    p.keyboard.press("2")
    p.wait_for_function("() => !window.lock.over", polling=300)
    p.evaluate("() => { window.__go(33); document.dispatchEvent(new Event('x')); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); window.__go(33); }")
    p.click("#wait [data-act=setup]")
    p.wait_for_timeout(400)
    look("results")
    d = p.evaluate("() => Object.values(window.__docs || {})[0]")
    print("ladder saved", json.dumps({k: v for k, v in (d or {}).items() if k != "fights"}), len((d or {}).get("fights", [])), "fights", flush=True)
    if not d or len(d["fights"]) != 4 or d["fights"][3].get("word") != "too hard" or d["fights"][3].get("fair") != "cheap":
        wrong.append("not stored as answered")
    p.close()


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the difficulty test: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    out = Path(tempfile.mkdtemp()) / "page"
    made = subprocess.run(["node", "--expose-internals", str(ROOT / "previews" / "westerlund" / "page.cjs"), str(out), "ladder"], capture_output=True, text=True, timeout=120, check=False)
    print("ladder", (made.stdout + made.stderr).strip()[:900], flush=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(out)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    wrong = []
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for name, size, picks in (("windows", (1366, 768), 6), ("windows", (2560, 1263), 6), ("picks", (2560, 1263), 8), ("small", (1366, 768), 0), ("big", (2560, 1440), 0), ("start", (1366, 768), None), ("start", (2560, 1440), None)):
            if ONLY and name not in ONLY:
                continue
            try:
                play(b, f"http://127.0.0.1:{srv.server_address[1]}/index.html?fine", size, wrong, picks)  # fine: the full picture without a graphics chip; without it there is no st.pace
            except Exception as e:  # the other size still counts
                wrong.append(f"{size[0]} {picks} {str(e)[:900]}")
        b.close()
    srv.shutdown()
    print("ladder FAULTS", (wrong + [f"black: {n}" for n in BLACK]) or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
