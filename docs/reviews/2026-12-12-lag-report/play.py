"""Headless play run: python3 play.py <repo_root> <seconds> <out.json> [WxH]  (default 2560x1440)

2026-12-12 lag fix: the run now starts a real game (waits for the directive choice and clicks the first directive),
counts the radial menu as open only when aria-hidden is "false", and records the render scale and GL back-buffer size."""
import functools, http.server, json, sys, threading, time
from pathlib import Path
ROOT = Path(sys.argv[1]); SECS = int(sys.argv[2]); OUT = sys.argv[3]
VW, VH = (int(v) for v in (sys.argv[4] if len(sys.argv) > 4 else "2560x1440").split("x"))
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}"
INSTR = r"""() => {
  const n = window.__nmb, r = n.renderer; const P = window.__play = { frames: [], sim: [], draw: [], steps: 0, errs: [] };
  const wrapE = () => { const e = n.getEngine(); if (e.__w) return; e.__w = 1; const s = e.step.bind(e); e.step = (...a) => { const t = performance.now(); s(...a); P.simAcc = (P.simAcc || 0) + performance.now() - t; P.steps++; }; };
  wrapE(); const d = r.draw.bind(r); r.draw = (...a) => { wrapE(); const t = performance.now(); d(...a); P.draw.push(performance.now() - t); P.sim.push(P.simAcc || 0); P.simAcc = 0; };
  let last = performance.now(); const f = (now) => { P.frames.push(now - last); last = now; requestAnimationFrame(f); }; requestAnimationFrame(f);
  const gl = r.gl || (r.canvas && r.canvas.getContext('webgl2')); let gpu = '?'; try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL); } catch (e) {}
  P.gpu = gpu; P.hw = r.hwProfile;
}"""
def stats(a):
    a = sorted(a); n = len(a)
    if not n: return {}
    return {"n": n, "p50": round(a[n//2], 2), "p95": round(a[int(n*.95)], 2), "p99": round(a[min(n-1, int(n*.99))], 2), "max": round(a[-1], 2), "mean": round(sum(a)/n, 2)}
res = {"phases": [], "console": [], "pageerrors": []}
with sync_playwright() as pw:
    b = launch(pw.chromium, headless=True)
    ctx = b.new_context(viewport={"width": VW, "height": VH}, device_scale_factor=1)
    p = ctx.new_page()
    p.on("console", lambda m: res["console"].append(f"{m.type}: {m.text}"[:300]) if m.type in ("error", "warning") else None)
    p.on("pageerror", lambda e: res["pageerrors"].append(str(e)[:300]))
    t0 = time.time(); p.goto(base + "/v2.html", timeout=120_000)
    p.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=120_000)
    res["load_s"] = round(time.time() - t0, 1)
    p.evaluate(INSTR)
    def phase(name, secs, act=None):
        p.evaluate("() => { const P = window.__play; P.frames = []; P.sim = []; P.draw = []; P.steps = 0; }")
        t = time.time()
        while time.time() - t < secs:
            if act: act()
            p.wait_for_timeout(500)
        d = p.evaluate("""() => { const P = window.__play, e = window.__nmb.getEngine(); return { frames: P.frames, sim: P.sim, draw: P.draw, steps: P.steps,
          phase: e.phase, speed: e.speedMult, probes: e.m25?.swarm64k?.activeCount ?? e.activeCount, zoom: window.__nmb.renderer.zoom,
          modals: [...document.querySelectorAll('[role=dialog]:not([hidden]), dialog[open]')].filter(m => m.getAttribute('aria-hidden') !== 'true').map(m => m.id),
          scale: window.__nmb.renderer.renderScale, gl: window.__nmb.renderer.canvas.width + 'x' + window.__nmb.renderer.canvas.height }; }""")
        el = time.time() - t
        res["phases"].append({"name": name, "secs": round(el, 1), "fps": round(len(d["frames"]) / el, 1), "frame": stats(d["frames"]), "draw": stats(d["draw"]), "sim": stats(d["sim"]),
                              "steps_per_s": round(d["steps"] / el, 1), "phase": d["phase"], "speed": d["speed"], "probes": d["probes"], "zoom": round(d["zoom"], 3), "modals": d["modals"], "scale": d["scale"], "gl": d["gl"]})
        print(json.dumps(res["phases"][-1]), flush=True)
    seg = max(10, SECS // 6)
    phase("boot idle (intro shown)", seg)
    # start a real game: skip the intro, wait for the directive choice, click the first directive
    p.keyboard.press("Escape"); p.wait_for_timeout(300)
    try:
        p.wait_for_selector("#modalDirective:not([hidden]) .choice-row", timeout=60_000)
        p.click("#modalDirective .choice-row", timeout=5000)
    except Exception as ex:
        res["start_error"] = str(ex)[:200]
    p.wait_for_timeout(1000)
    res["start_phase"] = p.evaluate("() => window.__nmb.getEngine().phase")
    print("start phase", res["start_phase"], flush=True)
    phase("play 1x", seg)
    p.evaluate("() => window.__nmb.getEngine().setSpeed(4)")
    phase("play 4x", seg)
    import random; rnd = random.Random(7)
    def pan():
        x, y = rnd.randint(600, 1900), rnd.randint(300, 1100)
        p.mouse.move(x, y); p.mouse.down(button="right"); p.mouse.move(x + rnd.randint(-300, 300), y + rnd.randint(-200, 200), steps=8); p.mouse.up(button="right")
        p.mouse.wheel(0, rnd.choice([-400, 400]))
    phase("4x with pan and zoom", seg, pan)
    p.evaluate("() => window.__nmb.getEngine().setSpeed(8)")
    phase("8x", seg)
    def clicks():
        p.mouse.click(rnd.randint(600, 1900), rnd.randint(300, 1100))
    p.evaluate("() => window.__nmb.getEngine().setSpeed(1)")
    p.keyboard.press("Escape")
    phase("1x with clicks", seg, clicks)
    res["gpu"] = p.evaluate("() => window.__play.gpu"); res["hw"] = p.evaluate("() => window.__play.hw")
    p.screenshot(path=OUT.replace(".json", ".png"))
    b.close()
json.dump(res, open(OUT, "w"), indent=1)
print("console", len(res["console"]), "pageerrors", len(res["pageerrors"]), "gpu", res["gpu"], "hw", res["hw"])
for c in (res["pageerrors"] + res["console"])[:15]: print(" ", c)
