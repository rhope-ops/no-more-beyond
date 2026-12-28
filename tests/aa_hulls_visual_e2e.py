"""Pictures of the tab Hulls of the shipyard (previews/westerlund/hull-view.js), and a try of its keys. TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture."""
import base64
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import westerlund_hulls_visual_e2e  # noqa: E402
from browser import launch  # noqa: E402

# name, the hull, a place to press (kind) or nothing
SHOTS = [("jackal", {"f": "exu", "size": "Small", "id": "exu-P-role1"}, ""), ("place", {"id": "exu-P-role1"}, "railgun"), ("prototype", {"id": "exu-P-role1", "special": "prototype"}, ""),
         ("prototype-alone", {"id": "exu-P-role1", "special": "prototype", "alone": 1}, ""), ("production", {"id": "exu-P-role1", "special": "production"}, "any weapon"), ("pair", {"f": "uic", "size": "Small", "pick": "Small Samples"}, ""),
         ("pair-large", {"f": "spc", "size": "Sovereign", "pick": "Everybody Home"}, ""), ("guild", {"f": "spc", "size": "Capital", "pick": "Hundred Cousins"}, "all"), ("navy-large", {"f": "jsn", "size": "Large"}, ""),
         ("feddie", {"f": "gfd", "size": "Capital", "pick": "Thousand Swords"}, ""), ("congress-pair", {"f": "cng", "size": "Capital", "beside": 1}, ""), ("reach", {"f": "mma", "size": "Large"}, ""), ("uic", {"f": "uic", "size": "Small"}, "all")]
GO = """async ([q, press]) => { const h = wl.hulls, { pick, alone, ship = 0, special = '', ...to } = q; h.S.all = press === 'all'; if (to.f) await h.go({ f: to.f, size: to.size });
  if (pick) { const x = h.row().find((r) => r.ships?.some((s) => s.name === pick)); await h.go({ id: x.id, ship: x.ships.findIndex((s) => s.name === pick) }); } else await h.go({ id: to.id && h.row().some((r) => r.id === to.id) ? to.id : h.S.id, ship, special }); if (alone) { h.S.pair = false; await h.load(); }
  if (to.beside) { h.S.pair = true; await h.load(); }
  if (press && press !== 'all') h.choose(h.list.find((p) => p[0] === press)); return h.gap ? 'gap' : h.hull.ships[h.S.ship || 0].name; }"""
CHECK = """() => { const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, name = (e) => e.textContent.slice(0, 26), L = [...document.querySelectorAll('#hull .hw>button')], hid = L.filter((e) => e.classList.contains('hid')).map(name), E = [...document.querySelectorAll('#hull>.ht>*,#hull>.hn>*,#hull>.hs>*,#hull>.hl>*,#hull>.hd>button')], bad = [];
  const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 2; const all = [...L.filter((e) => !e.classList.contains('hid')), ...E].filter((e) => e.offsetWidth); all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (hit(box(a), box(b))) bad.push(name(a) + ' / ' + name(b)); }));
  const out = all.filter((e) => { const b = box(e); return b[0] < 0 || b[2] > innerWidth || b[3] > innerHeight + 1; }).map(name); return JSON.stringify({ hid, bad, out, marks: document.querySelectorAll('#hull svg *').length }); }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def show(name, data, note=""):
    text = base64.b64encode(data).decode()
    print(f"@@{name}.jpg {note}")
    for j in range(0, len(text), 3000):
        print(text[j:j + 3000])
    print("@@END", flush=True)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the hulls: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        faults = westerlund_hulls_visual_e2e.walk(pw, srv.server_address[1])
        print("hulls", "Error " + "; ".join(faults) if faults else "walk PASS", flush=True)
        if any(f.startswith("page:") for f in faults):
            return 1  # no pictures of a page in error
        b = launch(pw.chromium, headless=True)
        for w, h in ((1280, 720), (1920, 1080)):
            p = b.new_page(viewport={"width": w, "height": h})
            p.set_default_timeout(120_000)
            errors = set()
            p.on("pageerror", lambda e, seen=errors: (str(e) in seen) or seen.add(str(e)) or print("hulls Error page", str(e)[:900], flush=True))
            p.on("console", lambda e: print("hulls console", e.text[:900], flush=True) if e.type == "error" else None)
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/index.html#hulls")
            p.wait_for_function("window.wl?.hulls?.g")
            for name, q, press in SHOTS:
                try:
                    who = p.evaluate(GO, [q, press])
                    p.wait_for_timeout(2500)
                    note = p.evaluate(CHECK)
                    show(f"{w}-{name}", p.screenshot(type="jpeg", quality=80), json.dumps(who) + " " + note)
                except Exception as e:  # the other pictures still count
                    print("hulls Error", name, str(e)[:900], flush=True)
            try:  # the keys and a press on the ship leave the marks and the tab Ships alone
                p.evaluate(GO, [{"f": "exu", "size": "Small", "id": "exu-P-role1"}, ""])
                before = p.evaluate("() => JSON.stringify([wl.picks, wl.S.f, wl.S.view, wl.S.n, wl.S.size])")
                for key in ("y", "1", "n"):
                    p.keyboard.press(key)
                p.mouse.click(w / 2, h * .45)
                p.wait_for_timeout(800)
                after = p.evaluate("() => JSON.stringify([wl.picks, wl.S.f, wl.S.view, wl.S.n, wl.S.size])")
                was = p.evaluate("() => wl.hulls.S.id")
                p.evaluate("() => document.activeElement?.blur()")
                p.keyboard.press("ArrowRight")
                p.wait_for_timeout(1500)
                print("hulls keys", "same" if before == after else "Error the marks or the tab Ships changed", was, "->", p.evaluate("() => wl.hulls.S.id"), "fight", p.evaluate("() => !!wl.shown[0]?.userData.fight"), flush=True)
                p.click("#hull .rate button[data-r=y]")
                p.evaluate("async () => { const id = wl.hulls.S.id; await wl.hulls.go({ id: 'exu-P-role1' }); await wl.hulls.go({ id }); }")
                print("hulls stored Yes shows", p.get_attribute("#hull .rate button[data-r=y]", "aria-pressed"), flush=True)
                print("hulls mark", p.evaluate("() => JSON.stringify(Object.keys(wl.picks))"), p.inner_text("#saved"), flush=True)
                p.click("#tabs [data-tab=ships]")
                p.wait_for_function("wl.shown.length > 1 && document.getElementById('load').hidden", timeout=240_000)
                p.wait_for_timeout(3000)
                show(f"{w}-ships-after", p.screenshot(type="jpeg", quality=70))
            except Exception as e:
                print("hulls Error keys", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
