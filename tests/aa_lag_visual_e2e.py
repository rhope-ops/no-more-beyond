"""Where the fight stutters. TEMPORARY, not a check: only a manual run measures, and it stops the job on purpose."""
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

CLOCK = """(() => { const real = performance.now.bind(performance); window.__real = real; let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (n = 1, dt = 50) => { for (let i = 0; i < n; i++) { T += dt; const l = list; list = []; for (const f of l) f(T); } }; })();"""
RUN = """(draws) => { const s = pass.stage, C = s.C, render = C.render, cost = {}, out = [], progs = []; let n = s.R.info.programs.length, first = n;
  const wrap = (o, k, name) => { const f = o[k]; o[k] = function (...a) { const t = __real(), r = f.apply(this, a); cost[name] = (cost[name] || 0) + __real() - t; return r; }; return () => { delete o[k]; }; };
  if (!draws) C.render = () => {}; const un = [wrap(pass.b, 'volley', 'volley'), wrap(s.reel, 'add', 'add'), wrap(s.reel, 'turn', 'turn'), wrap(s.reel, 'draw', 'draw')]; for (const [i, A] of s.reel.ships.entries()) un.push(wrap(A, 'find', 'find'));
  let t0 = __real(); pass.engage(); out.push({ at: 'engage', ms: __real() - t0, cost: { ...cost } });
  for (let i = 0; i < 1600 && pass.busy; i++) { for (const k in cost) delete cost[k]; const w = pass.win; t0 = __real(); if (w && performance.now() >= w.best - 25) { pass.press(w.best); out.push({ at: 'press', t: s.t, ms: __real() - t0, cost: { ...cost } }); } for (const k in cost) delete cost[k]; t0 = __real(); __go(1); out.push({ at: 'frame', t: s.t, ms: __real() - t0, cost: { ...cost } }); const m = s.R.info.programs.length; if (m !== n) { progs.push([+s.t.toFixed(1), m - n, +(__real() - t0).toFixed(0)]); n = m; } }
  for (const u of un) u(); C.render = render; const l = out.filter((q) => q.at === 'frame').map((q) => q.ms).sort((a, z) => a - z);
  return { frames: l.length, mid: l[l.length >> 1], p95: l[Math.floor(l.length * .95)], worst: out.sort((a, z) => z.ms - a.ms).slice(0, 10).map((q) => ({ at: q.at, t: q.t && +q.t.toFixed(1), ms: +q.ms.toFixed(1), cost: Object.fromEntries(Object.entries(q.cost).map(([k, v]) => [k, +v.toFixed(1)])) })), first, progs }; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] lag: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        try:
            p = b.new_page(viewport={"width": 480, "height": 270})
            p.set_default_timeout(120_000)
            p.add_init_script(CLOCK)
            p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:500], flush=True))
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/duel.html")
            p.wait_for_function("() => window.pass?.ready", polling=200)
            p.evaluate("() => { pass.nth = 1; pass.start(4); }")
            p.wait_for_function("() => pass.ready", polling=200)
            p.evaluate("() => __go(3)")
            p.evaluate("() => document.querySelector('[data-act=go]').click()")
            for turn, draws in enumerate((True, False, False)):
                ms = p.evaluate("() => { const t = __real(); pass.orders({}); return __real() - t; }")
                adv = p.evaluate("() => { const t = __real(); document.querySelector('[data-act=crew]').click(); return __real() - t; }")
                print("westerlund orders ms", round(ms, 1), "crew ms", round(adv, 1), flush=True)
                r = p.evaluate(RUN, draws)
                print(f"westerlund turn {turn + 1} draws={draws} frames {r['frames']} mid {r['mid']:.1f} p95 {r['p95']:.1f} programs {r['first']} new {json.dumps(r['progs'])}", flush=True)
                for q in r["worst"]:
                    print("westerlund   ", json.dumps(q), flush=True)
                if p.evaluate("() => !!pass.b.over"):
                    break
        except Exception as e:
            print("westerlund Error", str(e)[:900], flush=True)
        finally:
            b.close()
            srv.shutdown()
    print("westerlund the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
