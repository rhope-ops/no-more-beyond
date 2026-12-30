"""The two hex maps in a true browser. TEMPORARY, not a check: it prints pictures and stops the job on purpose."""
import base64
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

VIEWS = [
    ("1-hexes", "maps.set('fine', true); maps.stop('hexes'); maps.step(3)"),
    ("1-xeno", "maps.stop('xeno'); maps.step(3)"),
    ("1-ship", "maps.stop('ship'); maps.step(4)"),
    ("1-all", "maps.stop('all'); maps.step(3)"),
    ("1-fly", "maps.stop('hexes'); maps.step(3); maps.fly([149, 1, -50]); maps.step(3)"),
    ("1-fly-near", "maps.stop('ship'); maps.step(2)"),
    ("2-hexes", "maps.set('huge', true); maps.stop('hexes'); maps.step(6)"),
    ("2-xeno", "maps.stop('xeno'); maps.step(3)"),
    ("2-ship", "maps.stop('ship'); maps.step(4)"),
    ("2-low", "maps.move({ f: [110, 0, 60], D: 150, pit: .2, yaw: .5 }); maps.step(3)"),
    ("2-dive", "maps.move({ on: maps.things[0], D: 1.2, pit: .3 }); maps.step(4)"),
    ("2-all", "maps.stop('all'); maps.step(3)"),
    ("2-patrol", "maps.move({ on: maps.things[1], D: 6e-4, pit: .3 }); maps.step(4)"),
]


def show(p, name):
    data = base64.b64encode(p.screenshot(type="jpeg", quality=86)).decode()
    print(f"@@{name}.jpg")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/hex-maps.html"
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1280, "height": 720})
        p.set_default_timeout(200_000)
        p.on("pageerror", lambda e: print("hexmaps Error page", str(e.stack)[:1500], flush=True))
        p.on("console", lambda e: print("hexmaps console", e.type, e.text[:2500], flush=True) if e.type != "debug" else None)
        p.add_init_script("""(() => { const G = WebGL2RenderingContext.prototype, t0 = performance.now(), say = (n, a) => { const d = performance.now() - a; if (d > 600) console.log(`slow ${n} ${Math.round(d)} ms at ${Math.round(performance.now() - t0)}`); };
          for (const n of ['linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getUniformLocation', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'bufferData', 'blitFramebuffer', 'generateMipmap', 'finish', 'readPixels', 'checkFramebufferStatus']) { const f = G[n]; G[n] = function (...l) { const a = performance.now(), r = f.apply(this, l); say(n, a); return r; }; }
          const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); say('frame', a); }); })()""")
        t0 = time.time()
        p.goto(url + "?hold")
        p.wait_for_function("!!window.maps?.info", polling=500)
        p.wait_for_function("maps.info().made === 1", polling=500)
        print("hexmaps sky after", round(time.time() - t0, 1), "s", flush=True)
        p.evaluate("maps.hold(true)")
        p.wait_for_function("maps.info().ready", polling=500)
        print("hexmaps ready after", round(time.time() - t0, 1), "s", flush=True)
        for name, js in VIEWS:
            try:
                t0 = time.time()
                p.evaluate(f"() => {{ {js}; }}")
                print("hexmaps", name, p.evaluate("JSON.stringify(maps.info())"), round(time.time() - t0, 1), "s", flush=True)
                show(p, name)
            except Exception as e:  # the other pictures still count
                print("hexmaps Error", name, str(e)[:900], flush=True)
        try:  # as a hand uses it: the wheel on a ship, a click, the buttons
            p.evaluate("() => { maps.set('fine', true); maps.stop('hexes'); maps.step(3); maps.hold(false); }")
            at = p.evaluate("(() => { const m = maps.marks.find((m) => m._h?.startsWith('Federation')); const r = m.getBoundingClientRect(); return [r.x, r.y - 14]; })()")
            p.mouse.move(*at)
            for _ in range(40):
                p.mouse.wheel(0, -240)
                p.wait_for_timeout(250)
            p.wait_for_timeout(3000)
            print("hexmaps wheel", at, p.evaluate("JSON.stringify([maps.info(), maps.cam.on && maps.cam.on.id])"), flush=True)
            show(p, "3-wheel")
            for _ in range(40):
                p.mouse.wheel(0, 240)
                p.wait_for_timeout(200)
            p.wait_for_timeout(3000)
            p.click("[data-map=huge]")
            p.wait_for_timeout(6000)
            p.mouse.move(760, 560)
            p.wait_for_timeout(2500)
            show(p, "3-hover")
            p.mouse.click(760, 560)
            p.wait_for_timeout(1500)
            show(p, "3-under-way")
            p.mouse.click(620, 330)
            p.wait_for_timeout(900)
            show(p, "3-new-way")
            p.wait_for_timeout(2500)
            print("hexmaps after click", p.evaluate("JSON.stringify([maps.info(), maps.things[0].p])"), flush=True)
            show(p, "3-click")
        except Exception as e:
            print("hexmaps Error hand", str(e)[:900], flush=True)
        b.close()
    srv.shutdown()
    print("hexmaps the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
