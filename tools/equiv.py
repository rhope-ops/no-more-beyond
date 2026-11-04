#!/usr/bin/env python3
"""Deterministic behavior digest, for checking that a refactor changes nothing.

  python3 tools/equiv.py            # print the digest for the working tree
  python3 tools/equiv.py --ref REF  # also run REF (e.g. HEAD) in a temporary worktree and compare

The browser's frame loop is disabled and Math.random is seeded, then the game is driven
for a fixed number of 1/60 s ticks with scripted input: BLK fire, every weapon cast,
path cards taken, spawning from real spires, and a jump to the 15:00 finale. Each phase
records a digest of the simulation state (player, enemies, projectiles, pickups,
progression) plus a draw() call so rendering code runs too. Identical digests mean the
code behaves identically for this script. Exit code 1 if --ref differs.
"""
import functools
import hashlib
import http.server
import json
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent

INIT = """(() => {
  let seed = 20261029, fake = 0;
  Math.random = function () { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.requestAnimationFrame = () => 0;  // no frame loop: the test drives update() itself
  performance.now = () => fake; Date.now = () => 1793300000000 + fake;
  window.__equivReset = () => { seed = 20261029; fake = 0; };
  window.__equivAdvance = ms => { fake += ms; };
})()"""

SCRIPT = """() => {
  const out = [];
  const r = v => Math.round(v * 1000) / 1000;
  const digest = label => {
    let ex = 0, ey = 0, eh = 0, types = 0;
    for (const e of enemies) { ex += e.x; ey += e.y; eh += Math.max(0, e.hp); types += e.type * 7 + (e.elite ? 1 : 0) + (e.prime ? 3 : 0); }
    out.push({label, state, time: r(time), kills, level, xp: r(xp), hp: r(p.hp), px: r(p.x), py: r(p.y),
      enemies: enemies.length, ex: r(ex), ey: r(ey), eh: r(eh), types, bullets: bullets.length, hostile: hostile.length,
      gems: gems.length, nvn: r(p.nvn || 0), paths: JSON.stringify(p.pathRanks || {}), legends: JSON.stringify(p.legendRanks || {}),
      dmg: typeof weaponTotals !== 'undefined' ? r(weaponTotals.reduce((a, b) => a + b, 0)) : 0});
  };
  const tick = n => { for (let i = 0; i < n; i++) { __equivAdvance(1000 / 60); sound = false; if (p) { p.inv = 1e9; p.hp = p.max; } if (state === 'upgrade') { const b = currentOfferButtons[0]; if (b) b.click(); else state = 'play'; } if (state === 'play') update(1 / 60); } };
  __equivReset(); aiTick = 0; enemyId = 0; sound = false; start(); sound = false;
  tick(120); digest('landing');
  for (const k of RING_WEAPONS) acquireWeapon(k); p.loadoutChosen = true; p.inv = 1e9;
  mouse.x = W / 2 + 120; mouse.y = H / 2; mouse.down = true;
  tick(600); digest('blk 10s');
  for (const id of ['BLK_force', 'BLK_generation', 'BLK_recurrence', 'NAM_recurrence', 'CLR_force', 'SWP_recurrence', 'DRN_generation', 'SLC_force'])
    for (let i = 0; i < 3; i++) takeOffer({...RING_CARDS.find(c => c.id === id), tier: RARITIES[i % 3]});
  digest('cards');
  mouse.down = false;
  const casts = [() => { dashAim = true; releaseSlice(); }, () => { nabAim = true; throwNab(); }, () => deployDrone(true),
                 () => { if (typeof swpPointerMove === 'function') { rightDown({clientX: W / 2 - 80, clientY: H / 2}); swpPointerMove({clientX: W / 2 + 120, clientY: H / 2 + 30}); leftWeaponDown({clientX: W / 2 + 120, clientY: H / 2 + 30}); }
                         else { drag = mouseWorld(W / 2 - 80, H / 2); laser = true; rightUp({clientX: W / 2 + 120, clientY: H / 2 + 30}); } },
                 () => { p.pathCd = 0; clrHolding = true; clrWindup = 10; releaseCLR(); }];
  for (let round = 0; round < 10; round++) { p.nvn = 1e6; p.nabCd = p.drnCd = 0; p.dash = 0; laserEnergy = swpCapacity ? swpCapacity() : 100;
    casts[round % casts.length](); tick(90); }
  digest('casts');
  mouse.down = true; tick(900); digest('combat 15s');
  runClock = 890; tick(600); digest('finale');
  out.push({label: 'finale-detail', boss: typeof designFinalBoss !== 'undefined' && designFinalBoss ? {hp: r(designFinalBoss.hp), max: r(designFinalBoss.maxHp), kind: designFinalBoss.bossKind} : null,
    spawningFinal: typeof designSpawningFinal !== 'undefined' ? designSpawningFinal : null, round: r(roundElapsed()),
    totals: typeof weaponTotals !== 'undefined' ? Array.from(weaponTotals, r) : [], bosses: typeof siegeBosses !== 'undefined' ? siegeBosses.length : -1});
  draw();
  return out;
}"""


def run(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    class TestServer(http.server.ThreadingHTTPServer):
        request_queue_size = 64  # Startup requests scripts, art and media in parallel.
    srv = TestServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": 640, "height": 360})
        pg.add_init_script(INIT)
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html", timeout=120_000)
        pg.wait_for_function("typeof start==='function' && document.readyState==='complete'", timeout=120_000)
        pg.wait_for_function("(typeof relicReady === 'undefined' || relicReady) && (typeof siegeArtReady === 'undefined' || siegeArtReady)", timeout=120_000)
        pg.wait_for_timeout(500)
        phases = pg.evaluate(SCRIPT)
        b.close()
    srv.shutdown()
    return phases, errors


def show(name, phases, errors):
    h = hashlib.sha256(json.dumps(phases, sort_keys=True).encode()).hexdigest()[:16]
    print(f"{name}: digest {h}" + (f"  ({len(errors)} page errors: {errors[0][:120]})" if errors else ""))
    return h


def main():
    cur, cur_err = run(ROOT)
    h1 = show("working tree", cur, cur_err)
    if "--ref" not in sys.argv:
        for ph in cur:
            print(" ", ph)
        sys.exit(1 if cur_err else 0)
    ref = sys.argv[sys.argv.index("--ref") + 1]
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["git", "-C", str(ROOT), "worktree", "add", "-q", "--detach", tmp, ref], check=True)
        try:
            old, old_err = run(Path(tmp))
        finally:
            subprocess.run(["git", "-C", str(ROOT), "worktree", "remove", "--force", tmp], check=True)
    h2 = show(ref, old, old_err)
    if h1 != h2:
        for a, b in zip(cur, old):
            if a != b:
                diff = {k: (b.get(k), a.get(k)) for k in a if a.get(k) != b.get(k)}
                print(f"  first difference at phase '{a['label']}': {ref} -> working tree: {diff}")
                break
        sys.exit(1)
    print("EQUIVALENT")


if __name__ == "__main__":
    main()
