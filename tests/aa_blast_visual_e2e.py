"""Pictures of the end of a ship of each maker (previews/westerlund/fx-nova.js): from the seat and near, the new blast or, with ?oldblast, the one before it. Not a check: only a manual run, and it stops the job on purpose. BLAST_RUNS: new or old"""
import functools
import http.server
import os
import re
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
import aa_lock_visual_e2e as L  # noqa: E402
from browser import launch  # noqa: E402

MAKERS = os.environ.get("BLAST_MAKERS", "cng exu gfd jsn nmb spc uic asi mma").split()  # a part of them
VIEWS = os.environ.get("BLAST_VIEWS", "seat near").split()
END = 13 * 60  # s: a picture that comes after the end of the job is lost. BLAST_MAKERS and BLAST_VIEWS make parts of it
LOOK = {"old": "&oldblast"}
SETS = {"new": {"seat": [0.1, 0.5, 1, 2], "near": [0.5, 1.2, 2, 3.2]}, "old": {"seat": [0.5, 1, 2], "near": [1.2]}}
# forward to x seconds after the ship breaks. Nothing is drawn on the way, but the last sixth of a second is drawn picture for picture: a fire keeps its picture and makes a quarter of it new at a time, so it needs some pictures before it stands as a player sees it
TO = "([x, near1]) => { " + L.HAND + """ return (() => { const S = window.lock, st = S.stage, draw = st.C.render; st.C.render = () => {}; let n = 0; const old = () => (st.wrecks[1] == null ? -9 : st.now2 - st.wrecks[1] - .62);
  if (st.wrecks[1] == null) { while (S.f.t < 3 && n++ < 3000) { aim(S.f); calm(S.f); __go(16); } if (near1) near(1, 1.5, [.5, .35, .8]); S.f.hurt(1, 9999, 'slug'); }
  while (old() < x - .17 && n++ < 5000) { S.f.painting = null; __go(16); } st.C.render = draw; n = 0; while (old() < x - .004 && n++ < 40) { S.f.painting = null; __go(28); } const B = st.broken[1], P = st.reel.ships[1].g.position.clone(), c = B?.c ? P.copy(B.c).add(st.base(P.clone())) : P; c.project(st.api.cam); const N = st.api.fx.vfx?.blasts?.nova;
  return { age: +old().toFixed(2), x: (c.x * .5 + .5) * innerWidth, y: (.5 - c.y * .5) * innerHeight, plan: N?.plan, half: N?.half, step: st.pace?.step }; })(); }"""
# ms of one picture with the fire and without it, on this machine without a graphics card: only the ratio says something
COST = """() => { const S = window.lock, st = S.stage, gl = st.R.getContext(), px = new Uint8Array(4), one = () => { const t = Date.now(); st.C.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Date.now() - t; }, b = st.api.fx.vfx?.blasts, l = b ? [b.m, ...Object.values(b.nova?.forms || {}).map((F) => F.m), b.nova?.up].filter((m) => m?.visible) : []; one(); const on = [one(), one()]; l.forEach((m) => { m.visible = false; }); const off = [one(), one()]; l.forEach((m) => { m.visible = true; }); return { on, off }; }"""


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the explosions: only a manual run")
        return
    from playwright.sync_api import sync_playwright
    run, t0, faults, left = os.environ.get("BLAST_RUNS") or "new", time.time(), [], []
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(L.Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    home = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html"
    with sync_playwright() as pw:
        b = launch(pw.chromium)
        for view, (wide, high) in (("seat", (2560, 1263)), ("near", (1366, 768))):
            for m in MAKERS if view in VIEWS else []:
                if time.time() - t0 > END:
                    left.append(f"{m}-{view}")
                    continue
                p = b.new_page(viewport={"width": wide, "height": high})
                p.set_default_timeout(240_000)
                p.add_init_script(L.CLOCK)
                p.on("pageerror", lambda e: (faults.append("page"), print("blast Error page", str(e)[:900], flush=True)))
                p.on("console", lambda c: c.type == "error" and not re.search("404", c.text) and (faults.append("console"), print("blast console", c.text[:1500], flush=True)))
                try:
                    p.goto(f"{home}?go&fine&fight=0&size=cruiser&seed=5&ship=own&fleet={'gfd' if m == 'exu' else 'exu'}&foe={m}&nolesson{LOOK.get(run, '')}")
                    p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
                    p.evaluate(L.READY)
                    for x in SETS["old" if run == "old" else "new"][view]:
                        q = p.evaluate(TO, [x, view == "near"])
                        cut = None
                        if view == "seat":
                            cut = {"x": max(0, min(wide - 520, q["x"] - 260)), "y": max(0, min(high - 520, q["y"] - 260)), "width": 520, "height": 520}
                        L.show(p, f"{run}-{m}-{view}-{x:g}", cut)
                        print("blast", run, m, view, x, q, f"{time.time() - t0:.0f} s", flush=True)
                    if m in ("cng", "mma"):
                        print("blast cost", run, m, view, p.evaluate(COST), flush=True)
                except Exception as e:
                    faults.append(f"{m}-{view}")
                    print("blast FAULT", m, view, str(e)[:900], flush=True)
                p.close()
        b.close()
    print("blast NOT RUN", left or "none")
    print("blast FAULTS", faults or "none", flush=True)
    sys.exit(1)  # red on purpose: these are pictures, not a check


if __name__ == "__main__":
    main()
