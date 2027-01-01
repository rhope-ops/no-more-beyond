"""Pictures and costs of the battle across a system (previews/westerlund/big.html), played by a simple hand. TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture.
A machine without a graphics card draws here, so its times only compare one version with another, and one part of the picture with another."""
import base64
import functools
import http.server
import json
import os
import re
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

# a clock that the test turns, the damage of the ships on the page itself (so that two runs show the same scene), and a stopwatch at each picture program
CLOCK = """(() => { let T = 1000, list = []; const real = performance.now.bind(performance); window.__real = real; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {}; window.Worker = undefined;
  window.__go = (dt = 33) => { T += dt; const l = list; list = []; for (const f of l) f(T); }; window.__made = []; const G = WebGL2RenderingContext.prototype, link = G.linkProgram; G.linkProgram = function (p) { const a = real(); link.call(this, p); this.getProgramParameter(p, this.LINK_STATUS); window.__made.push(real() - a); }; })();"""
# plays on until the test says stop. draw: with or without the picture. what: 'second' of the battle, 'lost' ships and a moment later, 'broken' ships in the picture, 'way'
HAND = """window.__play = async ({ draw, what, n, most = 2700, each = 33 }) => { const S = window.big, st = S.stage, m = S.m, w = S.w, C = st.C, was = C.render, rows = []; if (!draw) C.render = () => {}; if (S.map) S.chart(false); let i = 0, hit = null;
  for (; i < most && !S.over; i++) { if (i % 6 === 0) await new Promise((r) => setTimeout(r)); /* ships come into the picture between two pictures */ m.me.hull = m.me.full; if (m.roam && w.t > (window.__next || 0)) { window.__next = w.t + 3; const g = w.mine; if (!(g.state === 'run' && g.goal)) { const d = (q) => Math.hypot(q.p[0] - g.p[0], q.p[2] - g.p[2]), f = w.groups.filter((q) => q.side && q.state !== 'out' && q.state !== 'away' && q.state !== 'flee' && !q.hidden).sort((a, b) => d(a) - d(b))[0]; if (f) m.course({ hex: w.inside(f.hex.map(Math.round)), foes: [f] }); } }
    if (!m.roam) { const s = m.s[m.cur], p = s && st.see(m.mark(m.cur)); if (p) S.cur = { x: p.x, y: p.y }; if (m.threat && m.threat.flare.hit - m.t < .06) m.dodge(); if (m.line.length && Math.abs(m.pass.mid - m.u) < .03) m.fire(); }
    const a = __real(), b = __made.length; __go(each); if (draw) { const gl = st.R.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); rows.push([+w.t.toFixed(2), +(__real() - a).toFixed(1), __made.length - b, +__made.slice(b).reduce((x, y) => x + y, 0).toFixed(1)]); }
    const broken = st.ships.filter((q) => q.f?.broken && q.px > 40).length, lost = w.ships.filter((s) => s.gone).length; if (what === 'second' ? w.t >= n : what === 'broken' ? broken >= n : what === 'way' ? m.roam && w.mine.state === 'run' : lost >= n) { hit ??= w.t; if (w.t - hit >= (what === 'lost' ? .5 : what === 'way' ? 2.5 : 0)) break; } }
  C.render = was; return { t: w.t, steps: i, rows, broken: st.ships.filter((q) => q.f?.broken).length, hulls: st.ships.filter((q) => q.f).length, roam: m.roam }; };
// the time of one picture with a part of it left out. The scene stands still
window.__cost = () => { const st = window.big.stage, gl = st.R.getContext(), v = st.vfx.pane, sh = st.R.shadowMap, once = (shadow) => { if (st.sun.castShadow) sh.needsUpdate = shadow; const a = __real(); st.C.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return __real() - a; }, time = (shadow = false) => Math.min(once(shadow), once(shadow)), bloom = st.C.passes.find((p) => p.materialHighPassFilter), F = st.fleets, out = {}, hide = (name, l) => { const on = l.filter((x) => x?.visible); for (const x of on) x.visible = false; out[name] = [+(all - time()).toFixed(1), on.length]; for (const x of on) x.visible = true; };
  once(true); const all = time(); out.all = +all.toFixed(1); out.shadow = +(time(true) - all).toFixed(1); st.R.info.reset(); once(false); out.draws = st.R.info.render.calls; out.triangles = st.R.info.render.triangles; hide('true hulls', F.flatMap((f) => f.ships.map((s) => s.G))); hide('their first pass', F.flatMap((f) => f.ships.map((s) => s.E))); hide('torn frames', F.flatMap((f) => f.rib.ms)); hide('flames', F.map((f) => f.flame.m)); hide('people', F.flatMap((f) => [f.people.far, f.people.lamps, f.people.frost, f.people.lines, f.people.things, f.people.fig])); hide('far ships', [...st.far.kinds.values()].map((q) => q.m)); hide('far lights', [st.far.jets.m]); hide('lines', [st.fx.s]); hide('puffs', [st.fx.p]); hide('bits', [st.fx.b]); hide('planet and moon', [st.world, st.moon]); hide('shields', [st.shields.q.m]); hide('gas and fire', [...v.gas.children]); hide('bent light', [...v.warp.children]); hide('everything of the scene', [...st.scene.children]);
  bloom.enabled = false; out.glow = +(all - time()).toFixed(1); bloom.enabled = true; return out; };"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def show(p, name):
    data = base64.b64encode(p.screenshot(type="jpeg", quality=80)).decode()
    print(f"@@{name}.jpg")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the battle across a system: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    begin = time.time()
    runs = [("drops", 480, 270, 1, "gives=0&seed=5", []), ("small", 1366, 768, 1, "gives=0&seed=5", ["first", "map"]), ("large", 1707, 842, 1.5, "gives=0&seed=5", ["first"])]
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for run, w, h, ratio, query, scenes in runs:
            p = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=ratio)
            p.set_default_timeout(400_000)
            p.add_init_script(CLOCK + HAND)
            p.on("pageerror", lambda e: print("big Error page", str(e)[:900], (getattr(e, "stack", "") or "")[:900], flush=True))
            p.on("console", lambda e: print("big console", e.text[:900], flush=True) if e.type == "error" else None)
            p.route(re.compile("^never"), lambda r: r.abort())
            try:
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/big.html?go&fine&{query}")
                p.wait_for_function("() => window.big?.m && window.big.stage && !window.big.over", polling=300)
                print(f"big {run} open after {time.time() - begin:.0f} s, programs {json.dumps(p.evaluate('() => [__made.length, Math.round(__made.reduce((a, b) => a + b, 0))]'))}", flush=True)
                if run == "drops":
                    r = p.evaluate("(o) => __play(o)", {"draw": True, "what": "second", "n": 26, "each": 50})
                    ms = sorted(x[1] for x in r["rows"])
                    print(f"big drops: {len(ms)} pictures, middle {ms[len(ms) // 2]}, 95 % {ms[int(len(ms) * .95)]}, 99 % {ms[int(len(ms) * .99)]}, worst {ms[-1]} ms; programs in the battle {sum(x[2] for x in r['rows'])}, {sum(x[3] for x in r['rows']):.0f} ms")
                    for x in r["rows"]:
                        if x[2] or x[1] > 2.5 * ms[len(ms) // 2]:
                            print(f"big drop at {x[0]} s: {x[1]} ms, programs {x[2]} in {x[3]} ms")
                print(f"big log {run} {json.dumps(p.evaluate('() => window.big.log?.data()'))}", flush=True)
                for s in scenes:
                    want = {"way": {"what": "way", "n": 0}, "first": {"what": "lost", "n": 1}, "lost": {"what": "lost", "n": 4}, "broken": {"what": "broken", "n": 4}}.get(s)
                    if want:
                        r = p.evaluate("(o) => __play({ draw: false, each: 1000 / 30, ...o })", want)
                        r.pop("rows")
                    else:
                        r = p.evaluate("() => { const S = window.big, r = S.stage.C.render; S.chart(true); S.stage.C.render = () => {}; for (let i = 0; i < 40; i++) __go(33); S.stage.C.render = r; return {}; }")
                    p.evaluate("() => { for (let i = 0; i < 3; i++) __go(1); }")
                    show(p, f"{run}-{s}")
                    print(f"big {run} {s} {json.dumps(r)} real {time.time() - begin:.0f} s", flush=True)
                    if s in ("first", "broken"):
                        print(f"big cost {run} {s} {json.dumps(p.evaluate('() => __cost()'))}", flush=True)
            except Exception as e:  # the other sizes still count
                print("big Error", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
