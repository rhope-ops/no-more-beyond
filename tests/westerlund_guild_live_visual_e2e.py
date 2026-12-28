"""What moves at the station of the Spacers Guild (previews/westerlund/guild.html), drawn live over its pictures.

Usage: python3 tests/westerlund_guild_live_visual_e2e.py [--target server|bundle] [--out-dir DIR] [--size WxH] [--part rest,smooth,leave,dock,work,guest]

In a headless browser: your ship comes in, docks and is held; a ship leaves its berth; the ship at rest looks like the stored one; the repairs run at the real holes.
It prints how long one picture takes. That is a software renderer: the numbers compare changes of the code and say nothing about a real graphics card.
Exit 0 only when every check passes. With --out-dir it writes the pictures there.
"""
import argparse
import base64
import functools
import http.server
import json
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

DOCK = [1.5, 4, 6, 7.5, 9, 10.5, 12.5, 14.5, 16.4, 17.2, 18.6, 19.6, 20.6, 21.45]
LEAVE = [1, 2.4, 5, 7.5, 9.5, 11.5, 14, 15.6]
WORK = [0, .09, .2, .33, .5, .66, .84, .94, .99]
# the ship at rest: live over the picture of the station, and the stored one. How far apart they are where the ship is, 0 to 255
SAME = """async () => {
  const { k, L } = guild, s = k.shot, W = L.W, H = L.H, load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = src; }), page = (f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(base, 0, 0, W, H); f(x); return [c, x.getImageData(0, 0, W, H).data]; }, base = await load(s.src);
  const cuts = await Promise.all(Object.entries(s.cuts).filter(([id]) => id === 'own' || id.startsWith('own.')).sort((a, b) => b[1].far - a[1].far).map(async ([, c]) => [await load(c.src), c.box]));
  const [, o] = page(() => {}), [b, B] = page((x) => { for (const [i, q] of cuts) x.drawImage(i, q[0] * W, q[1] * H, q[2] * W, q[3] * H); }), [a, A] = page((x) => { L.draw([{ id: 'own', n: 1, s: 21.499, comes: true }], 3.7); x.drawImage(L.canvas, 0, 0); }), d = [], sum = [0, 0]; let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < A.length; i += 4) { const m = Math.max(...[0, 1, 2].map((j) => Math.abs(B[i + j] - o[i + j]))); if (m < 12) continue; const x = i / 4 % W, y = Math.floor(i / 4 / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); d.push((Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3); sum[0] += A[i] + A[i + 1] + A[i + 2]; sum[1] += B[i] + B[i + 1] + B[i + 2]; }
  d.sort((p, q) => p - q); const w = x1 - x0 + 40, h = y1 - y0 + 40, z = Math.max(1, Math.min(4, 1800 / w)), c = document.createElement('canvas'); c.width = w * z; c.height = h * z * 2 + 8; const x = c.getContext('2d'); x.drawImage(a, x0 - 20, y0 - 20, w, h, 0, 0, w * z, h * z); x.drawImage(b, x0 - 20, y0 - 20, w, h, 0, h * z + 8, w * z, h * z);
  return { mean: d.reduce((p, q) => p + q, 0) / d.length, high: d[Math.floor(d.length * .95)], light: sum[0] / sum[1], n: d.length, img: c.toDataURL('image/jpeg', .88) }; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    ap.add_argument("--size", default="1280x720")
    ap.add_argument("--part", default="rest,smooth,leave,dock,work")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund guild live: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    w, h = map(int, args.size.split("x"))
    part = args.part.split(",")
    out = Path(args.out_dir) if args.out_dir else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    fails, errors = [], []

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": w, "height": h})
        p.set_default_timeout(240_000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("console", lambda m: (errors.append(m.text) if m.type == "error" and "favicon" not in m.text else print("note", m.text[:900], flush=True) if m.type in ("info", "warning") and "GL Driver" not in m.text else None))

        def settle():  # the canvas came over the stored ship; now that one goes
            p.wait_for_timeout(450)
            p.evaluate("() => guild.sail()")
            p.wait_for_timeout(400)

        def see(name):
            if out:
                p.screenshot(path=str(out / f"live-{name}.jpg"), type="jpeg", quality=80, timeout=240_000)

        def guest(esc):
            """A visitor who only clicks and presses keys, while the clock of the page runs: nothing is held and nothing is set by the test but the size of the canvas."""
            who = "a guest who skips with Esc" if esc else "a guest who watches"
            g = b.new_page(viewport={"width": 1280, "height": 720})
            g.set_default_timeout(150_000)
            g.on("pageerror", lambda e: errors.append(str(e)))
            begun, at = time.time(), "start"
            press = lambda what: g.click(f'.ff [data-do="{what}"]:visible')  # noqa: E731
            try:
                g.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/guild.html{'?work' if 'work' in part else ''}")
                g.wait_for_function("() => window.guild?.L?.pace.known && guild.L.ships.own && guild.quiet")
                g.evaluate("() => guild.L.force(false, .16)")  # else a computer without a graphics card only sees the pictures change
                saw = {}
                at = "queue"
                press("over")
                press("skip")
                press("wait")
                g.wait_for_function("() => guild.L.busy")
                saw["a ship leaves live"] = round(time.time() - begun)
                if esc:
                    g.keyboard.press("Escape")
                at = "berth"
                g.wait_for_selector('.ff [data-do="dock"]:visible')
                press("dock")
                at = "docking"
                g.wait_for_function("() => guild.V.comes?.on && guild.L.busy")
                saw["the docking plays live"] = round(time.time() - begun)
                if esc:
                    g.wait_for_timeout(2500)
                    g.keyboard.press("Escape")
                start = time.time()
                g.wait_for_selector('.ff [data-do="go|market"]:visible')
                saw["the doors open"] = round(time.time() - begun)
                check(f"{who}: the docking takes its time", (time.time() - start < 6) if esc else 10 < time.time() - start < 40, f"{time.time() - start:.1f} s")
                g.wait_for_function("() => !guild.V.comes && !guild.L.busy")
                for door in ("market", "hall", "yard", "office", "yard"):
                    at = door
                    press(f"go|{door}")
                    g.wait_for_function("(d) => guild.V.place === d", arg=door)
                    if door == "yard" and g.locator('.ff [data-do="fix|all"]:visible').count():
                        press("fix|all")
                        if esc:
                            g.wait_for_timeout(1500)
                            g.keyboard.press("Escape")
                        g.wait_for_function("() => !guild.V.film")
                        saw["the repairs are over"] = round(time.time() - begun)
                    g.wait_for_timeout(700)
                    while g.evaluate("() => guild.V.place") != "berth":
                        g.keyboard.press("Escape")
                        g.wait_for_timeout(700)
                check(f"{who} comes to the end", g.evaluate("() => guild.V.place") == "berth", json.dumps(saw))
            except Exception as e:
                state = g.evaluate("() => { const { V, L } = guild; return { place: V.place, t: V.G.t, fast: V.fast, comes: V.comes, film: V.film, busy: L?.busy, slow: L?.slow, dead: L?.dead, quiet: guild.quiet }; }")
                check(f"{who} comes to the end", False, f"{at}: {str(e).splitlines()[0][:200]} {json.dumps(state)}")
                if out:
                    g.screenshot(path=str(out / f"live-guest-{'esc' if esc else 'watch'}.jpg"), type="jpeg", quality=80)
            g.close()

        try:
            if "guest" in part:
                guest(True)
                guest(False)
            if part in (["guest"], ["guest", "work"]):
                raise StopIteration
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/guild.html?work")
            p.wait_for_function("() => window.guild && document.fonts.status === 'loaded'")
            if not p.evaluate("() => !!guild.k.shots.berth.depth"):
                print("[SKIP] westerlund guild live: the pictures have no depth yet")
                return 0
            p.evaluate("() => guild.hold(true)")
            p.wait_for_function("() => guild.L")
            took = p.evaluate("async () => { const a = await guild.L.need('own'), b = await guild.L.need('aunt-sela'); return { ok: a && b, took: guild.L.took, pace: guild.L.pace, info: guild.L.R.info.render }; }")
            print("BUILT", json.dumps(took), flush=True)
            check("both hulls are built", took["ok"])
            for fine in (True, False) if "rest" in part else ():
                ms = p.evaluate("""(fine) => { const { L } = guild, gl = L.R.getContext(), px = new Uint8Array(4), l = [], js = []; L.force(fine, 1); for (let i = 0; i < 7; i++) { const t = performance.now(); L.draw([{ id: 'own', n: 1, s: 6 + i, comes: true }], i); js.push(performance.now() - t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); } const mid = (a) => Math.round(a.slice(1).sort((x, y) => x - y)[3] * 10) / 10; return { whole: mid(l), script: mid(js), calls: L.R.info.render.calls, triangles: L.R.info.render.triangles }; }""", fine)
                print(f"TIME for a picture, {'full' if fine else 'simple'} hull, ms:", json.dumps(ms), flush=True)
                if not p.evaluate("() => !!guild.k.shots.berth.cuts['gear.1']"):
                    print("the stored ships have their old gear: not compared")
                    continue
                r = p.evaluate(SAME)
                img = r.pop("img")
                if out:
                    (out / f"live-same-{'full' if fine else 'simple'}.jpg").write_bytes(base64.b64decode(img.split(",", 1)[1]))
                check(f"the {'full' if fine else 'simple'} ship at rest looks like the stored one", r["mean"] < 16 and .8 < r["light"] < 1.25, json.dumps(r))
            p.evaluate("() => { guild.L.rest(); }")
            # every picture of the whole docking, 60 a second: what the page itself needs for one. The canvas is tiny, because this computer has no graphics card
            if "smooth" in part:
                ms = p.evaluate("""() => { const { L } = guild, gl = L.R.getContext(), px = new Uint8Array(4), js = [], all = [], mid = (a, q) => +[...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)].toFixed(2); L.force(true, .08);
                  for (let i = 0; i < 21.5 * 60; i++) { const t = performance.now(); L.draw([{ id: 'own', n: 1, s: i / 60, comes: true }], i / 60); js.push(performance.now() - t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); all.push(performance.now() - t); }
                  return { pictures: js.length, script: { median: mid(js, .5), p99: mid(js, .99), worst: mid(js, 1) }, whole: { median: mid(all, .5), p99: mid(all, .99), worst: mid(all, 1) } }; }""")
                print("SMOOTH each picture of the docking, ms, canvas of 154 points:", json.dumps(ms), flush=True)
                check("the page itself needs under 6 ms for a picture", ms["script"]["median"] < 6, json.dumps(ms["script"]))
                p.evaluate("() => { guild.L.force(false, .08); guild.L.rest(); guild.k.call('over'); guild.k.call('skip'); guild.pass(41); guild.k.draw(); guild.L.draw([{ id: 'own', n: 1, s: 8, comes: true }], 0); guild.L.rest(); guild.hold(false); }")
                p.wait_for_timeout(1500)
                p.wait_for_function("() => guild.quiet")
                real = p.evaluate("""async () => { const { L, V } = guild, at = [], s = [], draw = L.draw.bind(L); L.draw = (l, t) => { const o = l.find((q) => q.id === 'own'); if (o) { at.push(performance.now()); s.push(o.s); } draw(l, t); }; guild.k.call('dock'); const end = performance.now() + 26000; await new Promise((r) => { const f = () => (performance.now() > end || !V.comes && at.length ? r() : setTimeout(f, 50)); f(); }); delete L.draw;
                  if (at.length < 9) return { pictures: at.length, back: 0, late: 99 }; const d = at.slice(1).map((x, i) => x - at[i]), g = s.slice(1).map((x, i) => (x - s[i]) * 1000), mid = (a, q) => +[...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)].toFixed(1), off = g.map((x, i) => Math.abs(x - d[i])); return { pictures: at.length, late: +Math.abs(s.at(-1) - s[0] - (at.at(-1) - at[0]) / 1000).toFixed(3), between: { median: mid(d, .5), p95: mid(d, .95), worst: mid(d, 1) }, back: g.filter((x) => x < 0).length, way: { median: mid(g, .5), worst: mid(g, 1) }, uneven: mid(off, .95) }; }""")
                print("PLAYED in real time, ms:", json.dumps(real), flush=True)
                check("played in real time the ship never goes back, and it moves with the clock", real["back"] == 0 and real["late"] < .1 and real["pictures"] > 40, json.dumps(real))
                p.evaluate("() => guild.hold(true)")
                p.wait_for_timeout(300)
            if "leave" in part:
                p.evaluate("() => { guild.k.call('over'); guild.L.force(true, 1); guild.L.rest(); }")
                p.evaluate("() => { guild.pass(22.6); guild.k.draw(); }")
                for s in LEAVE:
                    p.evaluate("(s) => { guild.V.G.t = 22.5 + s; guild.k.draw(); guild.sail(); }", s)
                    settle()
                    see(f"leave-{s:05.2f}")
                check("the ship that leaves is only on the canvas", p.locator('.ff .cut.here[data-cut="aunt-sela"]').count() == 0 and p.locator(".ff canvas.live.on").count() == 1)
            if "dock" in part:
                p.evaluate("() => { guild.L.force(true, 1); guild.L.rest(); }")
                p.evaluate("() => { guild.k.call('over'); guild.k.call('skip'); guild.pass(41); guild.k.draw(); guild.k.call('dock'); }")
                for s in DOCK:
                    p.evaluate("(s) => { guild.V.comes = Object.assign(guild.V.comes || {}, { s }); guild.sail(); }", s)
                    settle()
                    if s < 17:
                        check(f"{s}: no door is open", p.locator('.ff [data-do="go|market"]').count() == 0)
                    see(f"dock-{s:05.2f}")
                p.evaluate("() => { guild.V.comes = null; guild.sail(); }")
                p.wait_for_timeout(1500)
                p.evaluate("() => guild.sail()")
                check("then the stored ship lies there and nothing is drawn", p.locator(".ff canvas.live").count() == 0 and p.locator('.ff .cut.here[data-cut="own"]').count() == 1 and p.locator('.ff [data-do="go|market"]').count() > 0)
                see("docked")
            if "work" in part and "dock" not in part:  # she lies at the pier
                p.evaluate("() => { guild.k.call('over'); guild.k.call('skip'); guild.pass(41); guild.k.draw(); guild.k.call('dock'); guild.V.comes = null; guild.k.draw(); guild.sail(); }")
            jobs = "work" in part and p.evaluate("() => guild.V.G.places.filter((q) => q.hurt && guild.k.shots[`work.${q.id}`]).map((q) => q.id)")
            if jobs:
                p.evaluate("() => guild.L.force(true, 1)")
                p.evaluate("() => { guild.V.G.credits = 60000; guild.k.call('go', 'yard'); }")
                p.wait_for_timeout(900)
                ok = p.evaluate("async (l) => (await Promise.all(l.map((id) => guild.L.job(id, guild.k.shots[`work.${id}`])))).every(Boolean)", jobs)
                check("the work at each place is ready", ok, json.dumps(p.evaluate("() => guild.L.took")))
                p.evaluate("() => guild.k.call('fix', 'all')")
                for i in range(len(jobs)):
                    p.wait_for_function("(i) => guild.V.film && guild.V.film.i === i && guild.V.film.at", arg=i)
                    who = p.evaluate("() => guild.V.film.ids[guild.V.film.i]")
                    for x in WORK:
                        ms = p.evaluate("(x) => { guild.V.film.x = x; const t = performance.now(); guild.sail(); return Math.round(performance.now() - t); }", x)
                        p.wait_for_timeout(1000)
                        see(f"work-{who}-{x:.2f}")
                    print("work", who, "script ms", ms, "the longest step of the work, ms", p.evaluate("() => { const m = guild.L.most; guild.L.most = 0; return Math.round(m); }"), flush=True)
                    p.evaluate("() => { guild.V.film.x = null; guild.next(); }")
                p.wait_for_function("() => !guild.V.film")
                p.wait_for_timeout(1500)
                check("after the last one all is whole", p.locator(".ff .cut.here:not(.fit)").count() == 0 and p.locator(".ff .film").count() == 0)
                see("whole")
        except StopIteration:
            pass
        except Exception as e:
            check("the visit goes to its end", False, str(e).splitlines()[0][:400])
            see("stopped")
        finally:
            b.close()
            srv.shutdown()
    check("no error on the page", errors == [], "; ".join(errors)[:1500])
    print(f"{'FAIL' if fails else 'PASS'}: westerlund guild live, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
