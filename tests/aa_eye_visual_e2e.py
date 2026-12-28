"""The fight with firing windows (previews/westerlund/duel.html), played as a person plays it: at the first line, at the best moment, never.

Usage: python3 tests/westerlund_duel_visual_e2e.py [--target server|bundle] [--out-dir DIR]

The test owns the clock of the page: every picture is 1/20 s later than the one before, however slow the computer is. So the
moment of a strike is exact, and the way of the eye can be measured: it never cuts and never swings, also from turn to turn.
The laws without a page: previews/westerlund/pass.test.mjs. three comes from its public address, or from THREE_DIR.
Exit 0 only when every check passes. With --out-dir it writes pictures there.
"""
import argparse
import functools
import http.server
import json
import os
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

CLOCK = """(() => { let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (n = 1, dt = 50) => { for (let i = 0; i < n; i++) { T += dt; const l = list; list = []; for (const f of l) f(T); } }; })();"""
# without pictures until a moment comes: until(state) stops it. It returns the way of the eye, one entry for each picture
RUN = """([stop, hand]) => { const s = pass.stage, draw = s.C.render, skip = () => {}, out = []; s.C.render = skip; const q = () => { const c = s.cam; c.updateMatrixWorld(); const e = c.matrixWorld.elements, spot = (k) => { const g = s.reel.ships[k].g.position.clone().project(c); return [g.x, g.y, g.z < 1]; }, w = pass.win;
    return { D: s.dir.toArray().map((x) => +x.toFixed(4)), X: s.eye2.x.map((x) => +x.toFixed(3)), O: s.eye2.off.toArray().map((x) => +x.toFixed(1)), v2: +s.v2.toFixed(3), R: +(s.reach || 0).toFixed(1), M: +(s.room || 0).toFixed(4), S: s.scene(), P: [0, 1, 2].map((i) => s.reel.ships[i] ? s.reel.ships[i].g.position.toArray().map((x) => +x.toFixed(1)) : 0), L: !!s.live, dt: s.dt, t: s.t, k: s.k, p: [e[12], e[13], e[14]], f: [-e[8], -e[9], -e[10]], win: w ? (performance.now() - w.from) / 1000 : null, red: w && w.g.foe, save: !!w?.save, shots: s.reel.r.shots.map((x) => [x.k, x.t0]), me: spot(0), foe: spot(s.to) }; };
  try { for (let i = 0; i < 1900; i++) { s.C.render = i % 24 ? skip : draw; __go(); out.push(q()); const w = pass.win, T = w && (performance.now() - w.from) / 1000; if (w && (stop === 'win' ? !w.save && T >= w.g.best - .06 : stop === 'save' && w.save && T >= w.g.best - .06)) break; if (w && (hand === 'best' ? T >= w.g.best - .026 : hand === 'early' && T > .4 && __sum(w.g, T).n)) pass.press(w.from + (hand === 'best' ? w.g.best : T) * 1000); if (!pass.busy) break; } } finally { s.C.render = draw; } return out; }"""
LIT = """() => { pass.stage.draw(); const c = document.createElement('canvas'); c.width = 240; c.height = 150; const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150);
  const d = x.getImageData(0, 0, 240, 150).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""
INSIDE = "(q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }"
WIDE = "() => document.documentElement.scrollWidth - innerWidth"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def swing(way):
    """The largest turn of the eye in degrees a second, and the largest change of that from one picture to the next."""
    import math
    turn = [math.degrees(math.acos(max(-1, min(1, sum(x * y for x, y in zip(a["f"], b["f"], strict=True)))))) * 20 for a, b in zip(way, way[1:], strict=False)]
    jump, i = max((abs(b - a), i) for i, (a, b) in enumerate(zip(turn, turn[1:], strict=False)))
    return max(turn), jump, f"at second {way[i + 1]['t']:.1f} of a turn"


def main(argv=None):
    if os.environ.get('GITHUB_EVENT_NAME') != 'workflow_dispatch':
        return 0
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund duel: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    three, fails, errors, out = os.environ.get("THREE_DIR"), [], [], Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    def shot(p, name):
        if out:
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=60)

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("laptop", (1366, 768)), ("desktop", (1920, 1080))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.set_default_timeout(90_000)
                p.add_init_script(CLOCK)
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "fonts" not in m.text and "ERR_FAILED" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/duel.html")
                p.wait_for_function("() => window.pass?.ready", polling=200)
                p.evaluate("async () => { window.__sum = (await import('./gate.js')).sum; }")
                p.evaluate("() => { pass.nth = 1; pass.start(4); }")
                p.wait_for_function("() => pass.ready", polling=200)
                p.evaluate("() => __go(3)")
                check(f"{name}: the picture shows something", p.evaluate(LIT) > 20, str(p.evaluate(LIT)))
                p.click("[data-act=go]")
                p.evaluate("() => __go(1)")
                check(f"{name}: six orders, what they give, two enemies, one main button, all on the screen", p.locator("#orders .set button").count() == 6 and p.locator("#orders .tell").count() == 3 and p.locator("#orders [data-open]").count() == 0 and p.locator("#foe [data-match]").count() == 2 and all(p.evaluate(INSIDE, q) for q in ("#engage", "#orders", "#foe", "#coach")))
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                shot(p, f"{name}-orders")
                p.click("[data-act=arms]")
                check(f"{name}: the weapons come when they are asked for", p.locator("#orders [data-open]").count() == 5 and p.evaluate(INSIDE, "#orders"))
                p.click("[data-open=slug2]")
                check(f"{name}: a weapon opens its list of targets on the screen", p.evaluate(INSIDE, ".list") and p.locator(".list [data-aim]").count() == 12)
                shot(p, f"{name}-targets")
                p.click(".list [data-aim='2-engines']")
                check(f"{name}: the weapon keeps its own target", "engines" in p.inner_text("[data-open=slug2]"), p.inner_text("[data-open=slug2]").replace("\n", " "))
                if name == "desktop":  # the large screen: that the page fits it. The fight itself is played once, on the laptop
                    p.close()
                    continue
                p.click("[data-match='2']")
                p.click("[data-face=port]")
                p.click("[data-range=close]")
                check(f"{name}: three clicks give the ship to match and both orders", p.locator("#orders .set [aria-pressed=true]").evaluate_all("(l) => l.map((x) => x.dataset.face || x.dataset.range).join()") == "port,close" and p.locator("#foe [aria-pressed=true]").get_attribute("data-match") == "2")
                whole, made = [[]], p.evaluate("() => pass.stage.R.info.programs.length")
                for turn, (off, word) in enumerate((("early", " of "), ("best", "Perfect strike"), (None, "Too slow"))):
                    check(f"{name}: turn {turn + 1}, the fight still runs", p.evaluate("() => !pass.b.over"), p.evaluate("() => JSON.stringify(pass.b.over)"))
                    p.evaluate("() => { for (const s of pass.b.s) s.hull = s.spec.hull * 3; }")  # nobody loses while the test looks at three turns
                    if turn:
                        p.click("[data-face=bow]")
                        p.click("[data-match='1']")
                    p.click("#engage")
                    way = []
                    if turn == 1:
                        way = p.evaluate(RUN, ["win", None])
                        p.evaluate("() => __go(1)")
                        whole[-1] += way
                        whole.append([])  # one picture is not written down here, so the measure starts again
                        check(f"{name}: the lines of the weapons are on the picture", p.evaluate("() => { const c = document.getElementById('marks'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 90) n++; return n; }") > 1500)
                        shot(p, f"{name}-window")
                    later = p.evaluate(RUN, ["end", off])
                    whole[-1] += later
                    way += later
                    mine = p.evaluate("() => pass.film.mine")
                    check(f"{name}: turn {turn + 1}, {word.strip()}", word in f" {mine['word']} ", f"{mine['word']}, {mine['got']:.2f} at {mine['d']:.0f} km")
                    check(f"{name}: turn {turn + 1}, three windows between the orders", p.evaluate("() => pass.film.w.filter((w) => w.gate).length") == 3)
                    open_ = [q for q in way if q["win"] is not None and not q["save"]]
                    check(f"{name}: turn {turn + 1}, time slows down for the window and runs again", min(q["k"] for q in open_) < .2 and max(q["k"] for q in way) > .9, f"{len(open_) / 20:.1f} s")
                    first = [q for q in open_ if q["t"] <= open_[0]["t"] + 5]  # the first window of the turn
                    calm = [q["t"] for q in first if q["red"] is None or q["win"] < q["red"] - .1]
                    check(f"{name}: turn {turn + 1}, no enemy fires before the red line is in the gate", not any(k and calm[0] < t < calm[-1] for k, t in way[-1]["shots"]))
                    check(f"{name}: turn {turn + 1}, both ships are in the picture at the window", all(abs(q[w][0]) < 1 and abs(q[w][1]) < 1 and q[w][2] for q in open_[8:] for w in ("me", "foe")), str([[round(x, 2) for x in open_[-1][w][:2]] for w in ("me", "foe")]))
                import math as _m
                for w_ in whole:
                    tn = [_m.degrees(_m.acos(max(-1, min(1, sum(x * y for x, y in zip(a["f"], b["f"], strict=True)))))) * 20 for a, b in zip(w_, w_[1:], strict=False)]
                    for i_ in sorted(range(len(tn) - 1), key=lambda z: -abs(tn[z + 1] - tn[z]))[:2]:
                        for z in range(max(0, i_ - 4), min(len(w_), i_ + 6)):
                            print("EYE", z - i_, round(tn[z], 1) if z < len(tn) else None, json.dumps({k_: w_[z][k_] for k_ in ("t", "k", "dt", "S", "L", "D", "X", "O", "v2", "R", "M", "P")}), flush=True)
                fast, jump, where = max((swing(q) for q in whole if len(q) > 3), key=lambda q: q[1])
                fast = max(swing(q)[0] for q in whole if len(q) > 3)
                check(f"{name}: the eye never cuts and never swings", fast < 60 and jump < 14, f"{fast:.1f} degrees a second, change {jump:.1f} {where}")
                now = p.evaluate("() => pass.stage.R.info.programs.length")
                check(f"{name}: no effect is made in the middle of the fight", now - made <= 1, f"{made}, then {now}")  # one: the edges of the picture
                check(f"{name}: after three turns the page asks for new orders or shows the end", p.evaluate("() => pass.b.turns === 3 && (!document.getElementById('orders').hidden || !document.getElementById('end').hidden)"))
                p.evaluate("() => { pass.nth = 2; pass.start(6); }")
                p.wait_for_function("() => pass.ready && pass.b.turns === 0", polling=200)
                p.evaluate("() => __go(3)")
                p.click("[data-act=go]")
                p.click("#engage")
                p.evaluate(RUN, ["save", "best"])
                p.evaluate("() => __go(1)")
                check(f"{name}: the defense has its own moment", p.evaluate("() => !!pass.win?.save || !!pass.film.w.find((w) => w.k && w.done)"))
                shot(p, f"{name}-defense")
                p.mouse.click(size[0] / 2, size[1] * .6)
                check(f"{name}: a click anywhere is the trigger", p.evaluate("() => !pass.win"))
                p.evaluate("() => { while (!pass.b.over && pass.b.turns < 30) pass.b.run({ face: 'bow', range: 'off', match: pass.b.match }); }")
                p.evaluate(RUN, ["end", None])
                p.evaluate("() => __go(2)")
                check(f"{name}: the end offers the next fight", p.evaluate(INSIDE, "#end [data-act=next]"), p.inner_text("#end")[:200].replace("\n", " "))
                shot(p, f"{name}-end")
                # the timing of a strike does not depend on the speed of the computer: the same hand at 60 and at 30 pictures a second
                got = [p.evaluate("""async (ms) => { const s = pass.stage; pass.nth = 0; await pass.start(3); const S = pass.stage, draw = S.C.render; S.C.render = () => {}; __go(2, ms); document.querySelector('[data-act=go]').click(); pass.engage(); let q = null; for (let i = 0; i < 3000 && !pass.film?.mine; i++) { __go(1, ms); const w = pass.win; if (w && performance.now() >= w.from + w.g.best * 1000 + 60) pass.press(w.from + w.g.best * 1000 + 60); } q = pass.film.mine.got; S.C.render = draw; return q; }""", ms) for ms in (1000 / 60, 1000 / 30)]
                check(f"{name}: a strike is as good at 30 pictures a second as at 60", abs(got[0] - got[1]) < .001 , str(got))
                # the picture for slow computers: fewer pixels, no glow, no shadows. It still shows the fight
                p.evaluate("() => { const s = pass.stage; s.pace = { ratio: .55, plain: true, frame: () => null }; s.plainly(); s.draw(); }")
                check(f"{name}: the simple picture shows the fight too", p.evaluate(LIT) > 20, str(p.evaluate(LIT)))
                shot(p, f"{name}-simple")
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund duel, {len(fails)} failed")
    return 1


if __name__ == "__main__":
    sys.exit(main())
