"""Ring look shots: Core mandala rings at XP 0 and XP max, normal and grazing tilt. Usage: ringshots.py <repo> <out_dir> <tag>"""
import functools, http.server, json, sys, threading
from pathlib import Path
ROOT = Path(sys.argv[1]).resolve(); OUT = Path(sys.argv[2]); TAG = sys.argv[3]
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
from browser import launch
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}"
SETUP = r"""() => {
  const api = window.__nmb; const E = api.getEngine().constructor;
  const cfg = api.m25Hud ? api.m25Hud.newWorldConfig({ m25: true }) : { m25: true };
  const e = new E(424242, cfg); api.bindEngine(e);
  for (let i = 0; i < 60 && e.phase === 'intro'; i++) e.step(0.1);
  if (e.phase === 'intro' && e.skipIntro) e.skipIntro();
  if (e.phase === 'contemplation' && e.chooseDirective) { e.chooseDirective('collection'); for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1); }
  for (let i = 0; i < 200; i++) { e.step(0.1); if (e.miraclePrompt) e.resolveMiracleChoice('archive'); if (e.collapsePrompt) e.resolveCollapseChoice('assimilate'); }
  e.hivemindLevel = 7; // 4 mandala rings
  e.step = function () {}; // harness only: freeze the sim
  const c = e.bivouacs[0];
  return { core: [c.x, c.y], phase: e.phase };
}"""
CASES = [("xp0", 0, 0.66), ("xpmax", 16000, 0.66), ("xp0-graze", 0, 1.20), ("xpmax-graze", 16000, 1.20)]
res = {"tag": TAG, "shots": []}
with sync_playwright() as pw:
    b = launch(pw.chromium, headless=True)
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
    ctx.add_init_script("localStorage.setItem('nmb.renderScale', '1');")
    p = ctx.new_page(); errs = []
    p.on("pageerror", lambda e: errs.append(str(e)[:200]))
    p.goto(base + "/v2.html", timeout=120_000)
    p.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=120_000)
    w = p.evaluate(SETUP)
    try: p.click("button:has-text('Hide')", timeout=3000)
    except Exception: pass
    p.keyboard.press("F8")  # hide the debug readout
    for name, xp, tilt in CASES:
        p.evaluate("""([x, y, xp, tilt]) => { const e = window.__nmb.getEngine(); e.schemaXp = xp; e.appliedXp = 0;
          const r = window.__nmb.renderer; r.panToWorld(x, y, 0.05); r.zoom = r.targetZoom = 0.05; r.tilt = r.targetTilt = tilt; }""",
                   [w["core"][0], w["core"][1], xp, tilt])
        p.wait_for_timeout(4000)
        f = OUT / f"{TAG}-{name}.png"
        p.screenshot(path=str(f), clip={"x": 340, "y": 110, "width": 600, "height": 500})
        res["shots"].append(f.name)
    res["errors"] = errs
    b.close()
print(json.dumps(res))
