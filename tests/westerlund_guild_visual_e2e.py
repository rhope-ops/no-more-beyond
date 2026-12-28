"""One visit to the station of the Spacers Guild (previews/westerlund/guild.html), at three sizes of the window.

Usage: python3 tests/westerlund_guild_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Plays the whole visit in a headless browser on a local server: the queue, the berth, a deal, the yard, the crew hall and the office. On each place, at 1280 x 720,
1920 x 1080 and 2560 x 1440: no words on other words, none outside the window, none that hides, no text under 15 px, no picture that is missing. Then the bead with
the pointer and with the keys, prices that move, Esc for the way back, and no error on the page. The rules alone: previews/westerlund/guild-port.test.mjs.
Exit 0 only when every check passes. With --out-dir it writes the pictures there.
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

SIZES = [(1920, 1080), (1280, 720), (2560, 1440)]  # the size that most people have goes first
# words that lie on others, leave the window, hide or are too small. Each block of words is one rectangle
LOOK = """() => {
  const W = innerWidth, H = innerHeight, bad = [], all = [...document.querySelectorAll('.ff .corner:not(.void)>*, .ff .lb, .ff .col')].filter((e) => e.offsetWidth), rect = (e) => { const r = document.createRange(); r.selectNodeContents(e); const a = e.matches('.act') ? e.getBoundingClientRect() : r.getBoundingClientRect(); return [a.left, a.top, a.right, a.bottom]; }, name = (e) => e.innerText.replace(/\\s+/g, ' ').slice(0, 40);
  const R = all.map((e) => [e, rect(e)]); for (const [e, a] of R) { if (getComputedStyle(e).visibility === 'hidden') { bad.push(`hides: ${name(e)}`); continue; } if (a[0] < 0 || a[1] < 0 || a[2] > W || a[3] > H) bad.push(`outside: ${name(e)} ${a.map(Math.round)}`); }
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const [e, a] = R[i], [f, b] = R[j]; if (e.contains(f) || f.contains(e)) continue; const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (x > 1 && y > 1) bad.push(`on each other: ${name(e)} / ${name(f)}`); }
  for (const e of document.querySelectorAll('.ff .corner *, .ff .lb, .ff .lb *, .ff .col *')) if (e.offsetWidth && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14.99) bad.push(`small: ${name(e)}`);
  for (const i of document.querySelectorAll('.ff .pic img')) if (!i.complete || !i.naturalWidth) bad.push(`no picture: ${i.getAttribute('src')}`); return bad; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund guild: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    fails, errors = [], []
    if args.out_dir:
        Path(args.out_dir).mkdir(parents=True, exist_ok=True)

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    def visit(browser, w, h):
        p = browser.new_page(viewport={"width": w, "height": h})
        p.set_default_timeout(12_000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("console", lambda m: errors.append(m.text) if m.type == "error" and "favicon" not in m.text else None)
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/guild.html")
        p.wait_for_function("() => window.guild && document.fonts.status === 'loaded'", timeout=60_000)
        p.evaluate("() => guild.hold(true)")
        step = 0

        def see(name):
            nonlocal step
            step += 1
            p.wait_for_function("() => document.querySelectorAll('.ff .pic').length === 1 && !document.querySelector('.ff .pic.new')", timeout=30_000)
            p.wait_for_timeout(1700 if name in ("queue", "pier", "later") else 250)
            bad = p.evaluate(LOOK)
            check(f"{w}x{h} {name}: every word has its place", bad == [], "; ".join(bad)[:900])
            if args.out_dir:
                p.screenshot(path=str(Path(args.out_dir) / f"{w}-{step:02d}-{name}.jpg"), type="jpeg", quality=74 if w == 1920 else 60, timeout=60_000)

        def do(what):
            try:
                p.click(f'.ff [data-do="{what}"]:visible', timeout=6_000)
            except Exception as e:  # one word that nobody can press is one fault; the visit goes on
                check(f"{w}x{h} {what} can be pressed", False, str(e).splitlines()[0][:200])
                p.evaluate("(a) => guild.k.call(...a.split('|'))", what)

        see("queue")
        p.evaluate("async () => { await Promise.all(Object.keys(guild.W.sheets).map((id) => guild.W.load(id))); }")
        sheets = p.evaluate("() => Object.keys(guild.W.sheets)")
        check(f"{w}x{h} every sheet of a ship loads", p.evaluate("() => Object.keys(guild.W.sheets).every((id) => guild.W.ready(id))"), str(sheets))
        if "aunt-sela" in sheets:
            p.evaluate("() => { guild.pass(Math.max(0, 9 - guild.V.G.t)); guild.k.draw(); }")
            see("leaving")
            check(f"{w}x{h} a ship that leaves is not on the pier too", p.locator('.ff .cut.here[data-cut="aunt-sela"]').count() == 0 and p.locator(".ff canvas.ways").count() == 1)
            do("over")
        do("go|deck")
        see("deck")
        do("pad|nevenite")
        p.focus('[data-bead="nevenite"]')
        for _ in range(8):
            p.keyboard.press("ArrowDown")
        p.wait_for_timeout(1200)
        see("deck-ask")
        check(f"{w}x{h} asking alone convinces nobody", p.locator(".ff .cord.yes").count() == 0 and p.locator('.ff [data-do="close"]').is_disabled())
        do("pad|rare")
        p.focus('[data-bead="rare"]')
        for _ in range(10):
            p.keyboard.press("ArrowUp")
        do("pad|plate")
        p.focus('[data-bead="plate"]')
        p.keyboard.press("Home")
        p.wait_for_timeout(1200)
        see("deck-give")
        do("settle")
        p.wait_for_timeout(1200)
        check(f"{w}x{h} with enough on the deck all four agree", p.locator(".ff .cord.yes").count() == 4)
        see("deck-agree")
        do("close")
        check(f"{w}x{h} the deal on the deck is done", p.evaluate("() => guild.V.G.hold.nevenite") > 38)
        p.wait_for_timeout(1200)
        see("deck-done")
        p.evaluate("() => guild.k.call('back')")
        do("over")
        do("skip")
        check(f"{w}x{h} a favor puts you first", "Pay Dirt" not in p.inner_text(".ff .br"))
        p.evaluate("() => { guild.pass(16); guild.k.draw(); }")
        do("dock")
        if "own" in sheets:
            check(f"{w}x{h} no door is open before the ship lies still", p.locator('.ff [data-do="go|market"]').count() == 0)
            print("ms for a picture of the way:", p.evaluate("() => { const t = performance.now(); for (let i = 0; i < 120; i++) { guild.V.comes.s = 9 - i / 14; guild.sail(); } return ((performance.now() - t) / 120).toFixed(2); }"), flush=True)
            for s in (8.4, 6, 5, 4.3, 3.6, 2.8, 1):
                p.evaluate("(s) => { guild.V.comes.s = s; guild.sail(); }", s)
                see(f"dock-{s}")
            p.mouse.click(w * .5, h * .85)
        p.wait_for_function("() => !guild.V.comes")
        p.wait_for_timeout(500)
        own = "() => Object.keys(guild.k.shot.cuts).filter((id) => id.startsWith('own')).length"
        check(f"{w}x{h} your ship lies at the pier with its holes", p.locator('.ff .cut.here[data-cut^="own"]').count() == p.evaluate(own), str(p.evaluate(own)))
        see("pier")
        p.evaluate("() => guild.pass(70)")
        do("pick|rust-bucket")
        see("later")
        p.keyboard.press("Escape")
        do("go|market")
        see("market")
        before = p.inner_text('[data-live="rate.nevenite"]')
        p.evaluate("() => guild.pass(20)")
        check(f"{w}x{h} prices move", p.inner_text('[data-live="rate.nevenite"]') != before, before)
        b = p.locator('[data-bead="nevenite"] .ball').bounding_box()
        p.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
        p.mouse.down()
        p.mouse.move(b["x"] + b["width"] / 2, b["y"] + 60 * h / 1080, steps=4)
        p.mouse.up()
        got = p.evaluate("() => guild.V.G.plan.nevenite || 0")
        check(f"{w}x{h} a bead pulled down takes", got < 0, str(got))
        do("pick|Varga")
        p.focus('[data-bead="electronics"]')
        for _ in range(12):
            p.keyboard.press("ArrowUp")
        got = p.evaluate("() => guild.V.G.plan.electronics || 0")
        check(f"{w}x{h} the keys give", got > 0, str(got))
        see("deal")
        do("tab|1")
        see("tab")
        do("tab|0")
        p.keyboard.press("i")
        see("hold")
        there = "() => document.querySelectorAll('.ff .lay.here').length"
        n = p.evaluate(there)
        check(f"{w}x{h} the goods of the ship stand in the hold", n > 8, str(n))
        lost = p.evaluate("async () => (await Promise.all(Object.values(guild.k.shots).flatMap((s) => s.layers || []).map(({ src }) => fetch(src).then((r) => (r.ok ? '' : src))))).filter(Boolean)")
        check(f"{w}x{h} every layer of containers is there", lost == [], str(lost))
        do("good|parts")
        b = p.locator('[data-bead="parts"] .ball').bounding_box()
        p.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
        p.mouse.down()
        p.mouse.move(b["x"] + b["width"] / 2, b["y"] + 30 * h / 1080, steps=3)
        p.mouse.up()
        check(f"{w}x{h} the bead in the hold follows the pointer", p.evaluate("() => guild.V.G.plan.parts || 0") < 0)
        p.focus('[data-bead="parts"]')
        for _ in range(6):
            p.keyboard.press("ArrowDown")
        check(f"{w}x{h} what you take comes into the hold", p.evaluate(there) > n)
        see("hold-take")
        p.focus('[data-bead="parts"]')
        p.keyboard.press("Delete")
        do("good|plate")
        do("table|all")
        check(f"{w}x{h} a good from the hold lies on the table", p.evaluate("() => guild.V.place + guild.V.pick + guild.V.G.plan.plate") == "marketCastellane40000")
        see("from-hold")
        p.keyboard.press("i")
        p.wait_for_timeout(900)
        p.keyboard.press("Escape")
        check(f"{w}x{h} Esc closes the hold and the deal stays", p.evaluate("() => guild.V.place + guild.V.G.plan.plate") == "market40000")
        p.evaluate("() => { guild.V.G.put('plate', 0); guild.k.draw(); }")
        do("pick|Varga")
        have = p.evaluate("() => guild.V.G.hold.nevenite")
        do("shake")
        check(f"{w}x{h} the deal is done", p.evaluate("() => guild.V.G.hold.nevenite") > have)
        see("done")
        p.keyboard.press("Escape")
        check(f"{w}x{h} Esc goes back to the pier", p.evaluate("() => guild.V.place") == "berth")
        p.wait_for_timeout(800)
        do("go|yard")
        see("yard")
        check(f"{w}x{h} what is broken shows on the hull", p.locator(".ff .cut.here").count() == p.evaluate("() => guild.V.G.places.filter((q) => q.hurt).length"))
        do("pick|rads")
        see("radiators")
        do("fix|rads")
        if p.evaluate("() => !!guild.V.film"):
            p.wait_for_selector(".ff .film.on")
            p.evaluate("async () => { const v = document.querySelector('.ff .film'), b = await (await fetch(v.src)).blob(); v.pause(); v.onended = null; v.src = URL.createObjectURL(b); await new Promise((r) => { v.onloadeddata = r; }); }")  # the small server of this test knows no ranges, so a film of it can't be wound
            for t in (1, 3.5, 6, 8, 10.5):
                p.evaluate("(t) => new Promise((r) => { const v = document.querySelector('.ff .film'); v.pause(); v.onseeked = () => r(); v.currentTime = t; setTimeout(r, 4000); })", t)
                see(f"work-{t}")
            check(f"{w}x{h} nothing but the film while they work", p.locator(".ff .corner button:visible, .ff .lb:visible").count() == 0)
            p.keyboard.press("Escape")
        p.wait_for_function("() => !guild.V.film")
        p.wait_for_timeout(1000)
        check(f"{w}x{h} the film is gone", p.locator(".ff .film").count() == 0)
        check(f"{w}x{h} a repaired part is whole again", p.locator(".ff .cut.here[data-cut=rads]").count() == 0)
        p.evaluate("() => { guild.V.G.credits -= 9000; guild.k.draw(); }")
        see("short")
        check(f"{w}x{h} the yard repairs as much as the money covers", "as much as" in p.inner_text(".ff .br"))
        p.evaluate("() => { guild.V.G.credits += 9000; guild.k.draw(); }")
        # the drydock: another gun on top, set to turn less, then all they sell, one more thing in the belly, and the work
        near = p.evaluate("() => !!guild.k.shots['near.top']")
        shelf = p.evaluate("async () => (await import('./guild-yard.js')).OPEN")
        if shelf:
            money = p.evaluate("() => { const m = guild.V.G.credits; guild.V.G.credits = 60000; guild.k.draw(); return m; }")
            do("pick|top")
            p.wait_for_timeout(700)
            see("dock-top")
            check(f"{w}x{h} the modules that fit lie along the lower edge", p.locator(".ff .thing").count() == 6)
            laser = p.evaluate("() => guild.V.dock.goes('top').find((q) => q.part === 'laser').i")
            do(f"fit|{laser}")
            for turn in ("fixed", "narrow", "wide"):
                do(f"set|{turn}")
                p.wait_for_timeout(1200)
                see(f"dock-laser-{turn}")
                check(f"{w}x{h} the laser stands on the hull, {turn}", not near or p.locator(f".ff .cut.here[data-cut=laser-spc-{turn}]").count() == 1)
            check(f"{w}x{h} nothing is paid before the work", p.evaluate("() => guild.V.G.credits") == 60000)
            do("pick|")
            p.wait_for_timeout(1200)
            see("dock-plan")
            check(f"{w}x{h} the modules go with their place", p.locator(".ff .thing").count() == 0)
            do("shop")
            see("dock-shop")
            do("leaf|1")
            do(f"hand|{p.evaluate('() => guild.V.dock.goes(`cells`).find((q) => q.odd && q.i > 5 && q.i < 12).i')}")
            see("dock-hand")
            p.locator(".ff .on button[data-do='put|cells']").click()
            p.wait_for_timeout(1500)
            see("dock-odd")
            left = p.evaluate("() => guild.V.G.credits - guild.V.dock.sum().cr")
            do("build")
            p.wait_for_timeout(1200)
            see("dock-built")
            check(f"{w}x{h} the work is done and paid", p.evaluate("() => guild.V.G.credits") == left and p.evaluate("() => guild.V.dock.now('top').part") == "laser")
            check(f"{w}x{h} the new gun stays on the picture of the whole ship", not near or p.locator(".ff .cut.here[data-cut='fit.top.laser-spc-wide']").count() == 1)
            p.evaluate("(m) => { guild.V.G.credits = m; guild.k.draw(); }", max(money, 15000))
        do("fix|all")
        films = p.evaluate("() => guild.V.film?.ids.length || 0")
        for i in range(films):
            check(f"{w}x{h} film {i + 1} of {films}", p.evaluate("() => guild.V.film?.i") == i)
            p.mouse.click(w * .5, h * .5)
            p.wait_for_timeout(300)
        p.wait_for_function("() => !guild.V.film")
        check(f"{w}x{h} after the last film all is whole", p.locator(".ff .cut.here:not(.fit)").count() == 0)
        do("back")
        p.wait_for_timeout(800)
        do("go|hall")
        see("hall")
        do("pick|lioly")
        see("lioly")
        do("vouch|lioly")
        do("back")
        do("back")
        p.wait_for_timeout(800)
        if p.evaluate("async () => (await import('./bar-shots.js')).OPEN"):
            do("go|bar")
            see("bar")
            do("say|tamune|saw")
            do("say|tamune|wrong")
            see("bar-tamune")
            do("pick|brenwyn")
            see("bar-brenwyn")
            do("say|brenwyn|lead")
            see("bar-raein")
            do("pick|koa")
            do("say|koa|how")
            see("bar-koa")
            do("say|koa|quiet")
            check(f"{w}x{h} what you said in the bar stays", p.evaluate("() => JSON.stringify([guild.V.G.bar.truth, guild.V.G.bar.raein, guild.V.G.bar.koa])") == '["wrong","lead","quiet"]')
            do("back")
            do("back")
            p.wait_for_timeout(800)
        do("go|office")
        see("office")
        do("ask")
        see("asked")
        do("take")
        do("pick|Varga")
        see("family")
        do("pick|rule")
        see("rule")
        p.close()

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            for w, h in SIZES:
                try:
                    visit(browser, w, h)
                except Exception as e:
                    check(f"{w}x{h} the visit goes to its end", False, str(e).splitlines()[0][:300])
            check("no error on the page", errors == [], "; ".join(errors)[:900])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund guild, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
