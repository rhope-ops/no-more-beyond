"""One-off: in-game screenshots + frame times at Basin/Region/Far. Usage: shots2.py <repo> <out_dir> <tag> <steps> [scale]"""
import functools, http.server, json, sys, threading
from pathlib import Path
ROOT = Path(sys.argv[1]).resolve(); OUT = Path(sys.argv[2]); TAG = sys.argv[3]; STEPS = int(sys.argv[4])
SCALE = sys.argv[5] if len(sys.argv) > 5 else "1"
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
from browser import launch
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}"
ZOOMS = [("basin", 0.28), ("region", 0.50), ("far", 0.72)]
SETUP = r"""(steps) => {
  const api = window.__nmb; const E = api.getEngine().constructor;
  const cfg = api.m25Hud ? api.m25Hud.newWorldConfig({ m25: true }) : { m25: true };
  const e = new E(424242, cfg); api.bindEngine(e);
  for (let i = 0; i < 60 && e.phase === 'intro'; i++) e.step(0.1);
  if (e.phase === 'intro' && e.skipIntro) e.skipIntro();
  if (e.phase === 'contemplation' && e.chooseDirective) { e.chooseDirective('collection'); for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1); }
  for (let i = 0; i < steps; i++) { e.step(0.1); if (e.phase === 'contemplation' && e.chooseDirective && e.directivePrompt && !e.directiveLocked) e.chooseDirective('collection'); if (e.phase === 'introspection' && e.confirmIntrospectionPools) { try { e.confirmIntrospectionPools(); } catch (x) {} } }
  const c = (e.bivouacs && e.bivouacs[0]) || { x: 0, y: 0 };
  const pool = e.m25 && e.m25.swarm64k; const fac = {};
  if (pool && pool.vboPacked) for (let i = 0; i < pool.activeCount; i++) { const f = (pool.vboPacked[i] >> 6) & 15; fac[f] = (fac[f] || 0) + 1; }
  return { phase: e.phase, m25: !!(e.m25 && e.m25.enabled), probes: pool ? pool.activeCount : 0, factions: fac, core: [c.x, c.y] };
}"""
res = {"tag": TAG, "scale": SCALE, "shots": []}
with sync_playwright() as pw:
    b = launch(pw.chromium, headless=True)
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
    ctx.add_init_script(f"localStorage.setItem('nmb.renderScale', '{SCALE}');")
    p = ctx.new_page(); errs = []
    p.on("pageerror", lambda e: errs.append(str(e)[:200]))
    p.on("console", lambda m: errs.append(m.text[:200]) if m.type == "error" else None)
    p.goto(base + "/v2.html", timeout=120_000)
    p.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=120_000)
    res["world"] = p.evaluate(SETUP, STEPS)
    # Fill the swarm to about 3,500 probes in 7 factions around the Core, like the preview's Far panel (screenshot set-up only)
    res["filled"] = p.evaluate("""async ([cx, cy]) => {
      const m = await import('/src/sim/swarm64k.js'); const e = window.__nmb.getEngine(); const pool = e.m25.swarm64k;
      let s = 12345; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
      const per = [900, 600, 450, 400, 450, 350, 350]; for (let f = 0; f < 7; f++) pool.lineageOfFaction[f] = f;
      for (let f = 0; f < 7; f++) {
        const a = f / 7 * Math.PI * 2, hx = cx + Math.cos(a) * 0.12, hy = cy + Math.sin(a) * 0.09;
        for (let k = 0; k < per[f]; k++) { const r = Math.pow(rnd(), 0.7) * 0.08, t = rnd() * Math.PI * 2;
          m.spawnSwarm64kProbe(pool, hx + Math.cos(t) * r, hy + Math.sin(t) * r * 0.8, f, k % 6, 0); }
      }
      for (let i = 0; i < 3; i++) { if (e.miraclePrompt) e.resolveMiracleChoice('archive'); if (e.collapsePrompt) e.resolveCollapseChoice('assimilate'); }
      e.step = function () {}; // harness only: freeze the sim so before and after show the same still scene
      return pool.activeCount; }""", res["world"]["core"])
    try: p.click("button:has-text('Hide')", timeout=3000)
    except Exception: pass
    p.evaluate("() => { const e = window.__nmb.getEngine(); if (e.setSpeed) e.setSpeed(0); }")
    p.evaluate("() => { const P = window.__fr = { f: [] }; let last = performance.now(); const tick = (n) => { P.f.push(n - last); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }")
    for name, z in ZOOMS:
        cx, cy = res["world"]["core"]
        p.evaluate("""([x, y, z]) => { const r = window.__nmb.renderer; if (r.panToWorld) r.panToWorld(x, y, z); r.zoom = r.targetZoom = z; }""", [cx, cy, z])
        p.wait_for_timeout(2500)
        p.evaluate("() => { window.__fr.f = []; }")
        p.wait_for_timeout(12000)
        fr = sorted(p.evaluate("() => window.__fr.f"))
        st = p.evaluate("() => { const r = window.__nmb.renderer; return { zoom: +r.zoom.toFixed(3), draws: r.lastDrawCalls, scale: r.renderScale }; }")
        f = OUT / f"{TAG}-{name}-s{SCALE.replace('.', '')}.png"
        p.screenshot(path=str(f))
        n = len(fr)
        res["shots"].append({"file": f.name, "fps": round(n / 12.0, 2), "frame_p50": round(fr[n // 2], 1) if n else None, "frame_p95": round(fr[int(n * .95)], 1) if n else None, **st})
        print(json.dumps(res["shots"][-1]), flush=True)
    res["errors"] = errs
    b.close()
(OUT / f"{TAG}-s{SCALE.replace('.', '')}.json").write_text(json.dumps(res, indent=1))
print(json.dumps({"world": res["world"], "errors": errs[:5]}))
