"""The test page of one hex (previews/westerlund/far-hex.html), played as a person plays it.

Usage: python3 tests/westerlund_hex_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Checks, in a headless browser on a local server: the 3D picture runs and shows the ships, the player flies to the buoy,
reads its log, flies to the wreck, meets the ship of The Congress, fights it on the page of the fight and comes back to the hex,
a tap on the picture picks a thing or a free place, and nothing is wider than a phone. The rules without a page:
previews/westerlund/hex-sense.test.mjs and hex-scene.test.mjs.
The page takes three from its public address; with THREE_DIR=.../node_modules/three it comes from that folder.
Exit 0 only when every check passes. With --out-dir it writes pictures there. The numbers are not performance numbers.
"""
import argparse
import functools
import http.server
import os
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

LIT = """() => { hex.V.dirty = true; hex.V.draw(0); const c = document.createElement('canvas'); c.width = 240; c.height = 150;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"""
BESIDE = """() => { const [x, y] = hex.V.spot(hex.V.items.get('buoy').p), r = document.getElementById('card').getBoundingClientRect();
  return Math.hypot(Math.max(r.left - x, x - r.right, 0), Math.max(r.top - y, y - r.bottom, 0)) < 60 && r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight - 60; }"""
WIDE = "() => document.documentElement.scrollWidth - innerWidth"
MODEL = "(id) => { const o = hex.V.items.get(id); return !!o && o.node.children.some((c) => !c.isSprite); }"

SEVEN = """async () => { const { pack } = await import('./own-ship.js'), { design, LIVES } = await import('./start-union.js'), l = [];
  for (const [id, q] of Object.entries({ ...LIVES.officer.ships, ...LIVES.volunteer.ships })) l.push([id, { id, ...q }]);
  for (const id of ['fight', 'haul', 'explore']) if (!l.some((x) => x[0] === id)) l.push([id, { id, name: id, design: design(id), people: 12 }]);
  return l.map(([id, ship]) => [id, pack('hex', { ship, how: 'manual', ambush: 'none', captain: 2, gunnery: .4 })]); }"""


def fight(g, shot=None):  # one fight on the page of the fight (duel.html), to its end
    g.locator("[data-act=go],[data-act=skip],[data-act=leave]").first.wait_for()
    if g.locator("[data-act=go]").count():
        g.locator("[data-act=go]").click()
        g.locator("[data-act=auto]").click()
    g.locator("[data-act=hurry],[data-act=leave]").first.wait_for()
    if shot:
        shot()
    if g.locator("[data-act=hurry]").count():
        g.locator("[data-act=hurry]").click()
    g.locator("[data-act=leave]").wait_for()
    g.locator("[data-act=leave]").click()


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund hex: runs on the server target")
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
            p.screenshot(path=str(out / f"{name}.jpg"), type="jpeg", quality=45)

    def press(p, what):
        p.evaluate("(q) => document.querySelector(q).click()", what)
        p.evaluate("() => document.querySelector('[data-act=skip]')?.click()")
        p.wait_for_function("() => !hex.busy")

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for name, size in (("phone", (390, 844)), ("laptop", (1366, 768))):
                p = browser.new_page(viewport={"width": size[0], "height": size[1]})
                p.set_default_timeout(150_000)
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "fonts" not in m.text and "ERR_FAILED" not in m.text else None)
                if three:
                    p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                        body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
                p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/far-hex.html")
                p.wait_for_function("() => window.hex?.V")
                p.evaluate("() => hex.begin(7)")
                p.wait_for_function(MODEL, arg="me")
                p.wait_for_timeout(600)
                for _ in range(40):  # a slow computer needs longer for its first lit picture
                    if (lit := p.evaluate(LIT)) > 20:
                        break
                    p.wait_for_timeout(500)
                check(f"{name}: the picture shows something", lit > 20, str(lit))
                shot(p, f"{name}-start")
                check(f"{name}: the choices stand at the thing", p.evaluate(BESIDE), str(p.evaluate(BESIDE)))
                press(p, "[data-do=go]")
                press(p, "[data-do=log]")
                check(f"{name}: the buoy gives the place of the wreck", p.evaluate("() => !!hex.s.best.get('wreck')?.mark"))
                at = p.evaluate("() => { for (let y = innerHeight - 180; y > 100; y -= 20) for (let x = 40; x < innerWidth - 140; x += 20) if (document.elementFromPoint(x, y)?.id === 'gl' && !hex.V.at(x, y, 40) && hex.V.ground(x, y)) return [x, y]; return [5, 300]; }")
                p.mouse.click(*at)
                p.wait_for_timeout(200)
                check(f"{name}: a tap on the picture answers", p.evaluate("() => !!document.querySelector('[data-act=fly]') || !!document.querySelector('#card .steps')"))
                for _ in range(16):
                    if p.evaluate("() => !!hex.s.over"):
                        break
                    p.evaluate("() => document.querySelector('[data-pick=wreck]').click()")
                    press(p, "[data-do=go]")
                over = p.evaluate("() => hex.s.over")
                check(f"{name}: the ship of The Congress comes and it is a fight", bool(over) and over["ambush"] == "none", str(over))
                p.wait_for_timeout(2500)
                shot(p, f"{name}-raider")
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                if name == "laptop":  # the phone goes the whole way (the job has 20 minutes)
                    p.close()
                    continue
                p.click("[data-act=auto]")
                fight(p.frame_locator("#fight iframe"), lambda: shot(p, f"{name}-fight"))
                p.wait_for_function("() => !hex.s.over && document.getElementById('fight').hidden")
                check(f"{name}: after the fight the hex goes on", True, p.evaluate("() => hex.s.log.at(-1).text"))
                for _ in range(16):
                    if p.evaluate("() => !hex.s.choices('wreck').find((c) => c.id === 'look')?.why && hex.s.choices('wreck').length > 1"):
                        break
                    p.evaluate("() => document.querySelector('[data-pick=wreck]').click()")
                    press(p, "[data-do=go]")
                p.evaluate("() => document.querySelector('[data-pick=wreck]').click()")
                press(p, "[data-do=look]")
                press(p, "[data-do=call]")
                check(f"{name}: the wreck answers", "Nine times" in p.evaluate("() => hex.s.log.map((e) => e.text).join()"))
                press(p, "[data-do=board]")
                w = p.frame_locator("#site iframe")
                w.locator("[data-less=strip]").click()
                w.locator("[data-more=search]").click()
                w.locator("[data-act=hour]").click()
                w.locator("[data-act=call]").click()
                w.locator("[data-act=minute]").click()
                w.locator("[data-act=go]").click()
                w.locator("[data-act=back]").click()
                p.wait_for_function("() => document.getElementById('site').hidden")
                t = p.evaluate("() => hex.s.t")
                press(p, "[data-do=wait]" if p.query_selector("[data-do=wait]") else "[data-act=wait]")
                press(p, "[data-pick=wreck]")
                press(p, "[data-do=board]")
                left = w.locator("#card").inner_text()
                check(f"{name}: the work goes on where it stopped", "11.0 h left" in left or w.locator("#where").inner_text().startswith("1:"), left[:120].replace("\n", " "))
                w.locator("[data-act=go]").click()
                w.locator("[data-act=back]").click()
                p.wait_for_function("() => document.getElementById('site').hidden")
                check(f"{name}: time passed", p.evaluate("() => hex.s.t") > t)
                p.click("[data-eye=me]")
                p.wait_for_function(MODEL, arg="wreck")
                p.wait_for_timeout(1500)
                shot(p, f"{name}-wreck")
                check(f"{name}: the page fits", p.evaluate(WIDE) <= 0, f"{p.evaluate(WIDE)} px")
                p.close()
            # a premade ship, the one with the odd model, and one of the builder open the fight page and play one turn
            p = browser.new_page(viewport={"width": 390, "height": 844})
            p.set_default_timeout(60_000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            if three:
                p.route("https://cdn.jsdelivr.net/npm/three@*/**", lambda r: r.fulfill(
                    body=(Path(three) / "/".join(urlparse(r.request.url).path.split("/")[3:])).read_bytes(), content_type="text/javascript"))
            p.route(re.compile(r"fonts\.(googleapis|gstatic)"), lambda r: r.abort())
            base = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/"
            p.goto(base + "far-start.html")
            links = p.evaluate(SEVEN)
            check("seven ships to fight with", len(links) == 7, str(len(links)))
            for n, (ship, link) in enumerate([q for q in links if q[0] in ("jackal", "ilmenite", "fight")]):
                p.goto(f"{base}duel.html?n={n}{link}")
                p.wait_for_function("() => window.duel?.ready")
                p.click("[data-act=go]")
                p.click("[data-act=run]")
                p.wait_for_function("() => duel.stage.run")
                p.click("[data-act=skip]")
                p.wait_for_function("() => !duel.busy")
                check(f"{ship}: one turn of the fight in space", p.evaluate("() => duel.b.turns") == 1)
            p.close()
            check("no page error", errors == [], "; ".join(errors)[:500])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund hex, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
