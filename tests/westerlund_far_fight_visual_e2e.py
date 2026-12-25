"""The test page of the long fight (previews/westerlund/far-fight.html), played as a person plays it.

Usage: python3 tests/westerlund_far_fight_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: a fight goes from 1,000 km to its end by the buttons of the page, with
no page error; guns, missiles, aim, move and dodge change the orders; the map shows something; the crew can fight alone
to the end; nothing is wider than a phone and no button is too small for a finger. The laws without a page:
previews/westerlund/far-battle.test.mjs and far-desk.test.mjs.
Exit 0 only when every check passes. With --out-dir it writes pictures there. The numbers are not performance numbers.
"""
import argparse
import functools
import http.server
import re
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

LIT = """() => { const c = document.getElementById('map'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 120) n++; return n; }"""
SMALL = """() => [...document.querySelectorAll('button,select')].filter((q) => q.offsetParent && (q.offsetHeight < 44 || q.offsetWidth < (q.dataset.dodge ? 32 : 44)))
  .map((q) => q.textContent.trim().slice(0, 30))"""
WIDE = "() => document.documentElement.scrollWidth - innerWidth"
STATE = "() => ({ t: far.b.t, turns: far.b.turns, d: far.b.d, over: far.b.over, busy: far.busy })"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund long fight: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    fails, errors, out = [], [], Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""))
        if not ok:
            fails.append(name)

    def shot(p, name):
        if out:
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=45, full_page=True)

    def play(p, skip=True):
        p.click("[data-act=play]")
        if skip:
            p.click("[data-act=skip]")
        p.wait_for_function("() => !far.busy")

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("phone", (390, 844)), ("laptop", (1366, 768))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.set_default_timeout(60_000)
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-fight.html")
                p.wait_for_function("() => window.far")
                shot(p, f"{name}-start")
                check(f"{name}: the start fits", p.evaluate(WIDE) <= 0 and not p.evaluate(SMALL), str(p.evaluate(SMALL)))
                p.click("[data-act=begin]")
                p.evaluate("() => far.begin(7)")
                s = p.evaluate(STATE)
                check(f"{name}: the fight begins at 1,000 km", abs(s["d"] - 1e6) < 1 and s["turns"] == 0, str(s))
                p.select_option("#msl", "8")
                p.select_option("#wave", "10")
                p.select_option("#aim", "drive")
                p.click("[data-pace='20']")
                p.click("[data-key=move] [data-v=circle]")
                p.click("[data-key=move] [data-v=close]")
                d = p.evaluate("() => far.d")
                check(f"{name}: the controls set the orders", d["missiles"]["n"] == 8 and d["missiles"]["second"] == 10
                      and d["aim"] == "drive" and d["move"] == "close" and max(g["t"] for g in d["guns"].values()) == 40, str(d))
                play(p, skip=name == "laptop")
                s = p.evaluate(STATE)
                check(f"{name}: one turn is 60 s", abs(s["t"] - 60) < .2 and s["turns"] == 1, str(s))
                check(f"{name}: the map shows the fight", p.evaluate(LIT) > 300, str(p.evaluate(LIT)))
                shot(p, f"{name}-turn")
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0 and not p.evaluate(SMALL), f"{p.evaluate(WIDE)} px, {p.evaluate(SMALL)}")
                picked = 0
                for _ in range(40):
                    if p.evaluate("() => !!far.b.over"):
                        break
                    q = p.query_selector("[data-dodge]")
                    if q:
                        q.click()
                        picked += bool(p.evaluate("() => far.d.dodge"))
                    play(p)
                s = p.evaluate(STATE)
                check(f"{name}: the fight comes to its end", bool(s["over"]) and p.is_visible("#end") and len(p.inner_text("#end")) > 10,
                      f"turn {s['turns']}, {p.inner_text('#end')!r}")
                check(f"{name}: a shell can be picked for a dodge", picked > 0, str(picked))
                shot(p, f"{name}-end")
                p.click("[data-act=again]")
                check(f"{name}: the same fight again", p.evaluate(STATE)["turns"] == 0)
                p.click("[data-act=auto]")
                p.wait_for_function("() => far.b.over && !far.busy")
                check(f"{name}: the crew fights to the end", p.is_visible("#end"), p.inner_text("#end").replace("\n", " "))
                p.close()
            check("no page error", errors == [], "; ".join(errors)[:400])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund long fight, {len(fails)} failed")
    if out:  # TEMPORARY: the pictures in the log, to look at the layout
        import base64
        for f in sorted(out.glob("*.jpg")):
            t = base64.b64encode(f.read_bytes()).decode()
            print(f"@@{f.name} {len(t)}")
            for i in range(0, len(t), 4000):
                print(t[i:i + 4000])
        print("@@END")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
