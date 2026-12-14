#!/usr/bin/env python3
"""Phase C (M4) browser checks A86, A87 and the DOM/GPU half of A93.

Plan: docs/specs/phase-c-test-plan.md. Usage: python3 tests/m4_visual_e2e.py [--target server] [--out-dir DIR].
While the feature does not exist (no `m4:` key in GAME, no src/sim/m4.js) every check prints
`[SKIP] <id> <name> (pending: <wave>)`, the file exits 0, and it starts no browser and imports no Playwright.
Live checks drive the page through window.__nmb (same hooks as tests/m25_visual_e2e.py). The engine field names
read below (eng.m4.*) are PROVISIONAL; see the plan "Probe contract".
"""
from __future__ import annotations

import argparse
import functools
import http.server
import re
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

# (id, name, wave)
CHECKS = [
    ("A86-01", "Umbra Disc is a vec4 uniform from the eclipse substream, 1-2 per run, 20-30 s transit", "C2"),
    ("A86-02", "eclipse sweeps asymmetrically and Energy never goes negative (E98, E101)", "C2"),
    ("A86-03", "0 new GPU draw calls: <= 20 Planet draws during an eclipse", "C2"),
    ("A87-01", "priority bus: <= 3 interrupts per window, 250-step cooldown, 200-step dilated budget", "C5"),
    ("A87-02", "tap = Priority Ping, hold = Focal Coherence Gaze (R47)", "C1"),
    ("A87-03", "dilation never enters the state hash; recorded command replay is bit-identical (E107)", "C5"),
    ("A87-04", "Auto-Cycle bypasses; blocking modal degrades to Threat Ticker (E100); reduced motion crossfade <= 600 ms (E106)", "C5"),
    ("A93-06", "Thinking Overlay adds 0 GPU draws, shows <= 3 lines, hides in Theater Mode (H)", "C4"),
    ("A93-07", "Introspection cards show matchup tags iff intelPct >= 50; STALE flips the overlay (E108)", "C4"),
]


# Per-check feature probe: a check runs only when the engine's m4 object has this member,
# so a wave turns on its own checks and not the checks of later waves.
PROBES = {
    "A86-01": "sky", "A86-02": "runEclipseProbe", "A86-03": "forceEclipse",
    "A87-01": "interruptProbe", "A87-02": "gazePingProbe", "A87-03": "replayProbe",
    "A87-04": "interruptModalProbe", "A93-06": "overlayProbe", "A93-07": "matchupProbe",
}


def feature_present() -> bool:
    cat = (ROOT / "src/catalog.js").read_text(encoding="utf-8")
    has_flag = re.search(r"^\s*m4\s*:", cat, re.M) is not None
    return has_flag and (ROOT / "src/sim/m4.js").exists()


def serve() -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def run_live(args: argparse.Namespace) -> int:
    from browser import launch  # tools/browser.py: flags keep canvas on the software GPU
    from playwright.sync_api import sync_playwright

    srv = None
    tmp_dir = None
    if args.target == "bundle":
        tmp_dir = tempfile.TemporaryDirectory(prefix="m4_bundle_")
        bundle_path = Path(tmp_dir.name) / "nmb_m4_bundle.html"
        subprocess.run(
            [sys.executable, str(ROOT / "tools/build_v2_bundle.py"), "--out", str(bundle_path)],
            cwd=str(ROOT),
            check=True,
            stdout=subprocess.DEVNULL,
        )
        target_url = f"{bundle_path.as_uri()}?m4=1&seed={args.seed}"
    else:
        srv, port = serve()
        target_url = f"http://127.0.0.1:{port}/v2.html?m4=1&seed={args.seed}"

    passes = 0
    skips = 0
    fails = 0
    console_errors: list[str] = []
    page_errors: list[str] = []
    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)

    def js(page, expr, arg=None):
        return page.evaluate(expr, arg)

    def a86_01(page):
        sky = js(page, "() => { const e = window.__nmb.getEngine(); return e.m4 && e.m4.sky; }")
        assert sky and 1 <= len(sky["eclipses"]) <= 2, sky
        for e in sky["eclipses"]:
            assert 20 <= e["transitSec"] <= 30 and len(e["disc"]) == 4, e
        assert js(page, "() => window.__nmb.getEngine().m4.usesEclipseSubstream === true")

    def a86_02(page):
        r = js(page, "() => window.__nmb.getEngine().m4.runEclipseProbe()")  # steps through one eclipse
        assert r["minEnergy"] >= 0 and r["pathAsymmetry"] > 0, r

    def a86_03(page):
        r = js(page, "() => { const a = window.__nmb; a.getEngine().m4.forceEclipse(); a.renderer.render && 0; return a.renderer.lastDrawCalls; }")
        assert 0 < r <= 20, f"draw calls {r}"

    def a87_01(page):
        r = js(page, "() => window.__nmb.getEngine().m4.interruptProbe()")  # fires 20 offers over 5000 steps
        assert r["perWindowMax"] <= 3 and r["minCooldownSteps"] >= 250 and r["maxDilatedSteps"] <= 200, r

    def a87_02(page):
        r = js(page, "() => window.__nmb.getEngine().m4.gazePingProbe()")  # synthetic tap and 600 ms hold
        assert r["tap"] == "ping" and r["hold"] == "gaze", r

    def a87_03(page):
        r = js(page, "() => window.__nmb.getEngine().m4.replayProbe()")
        assert r["hashDilated"] == r["hashPlain"] and r["replayHash"] == r["liveHash"], r

    def a87_04(page):
        r = js(page, "() => window.__nmb.getEngine().m4.interruptModalProbe()")
        assert r["autoCycleFired"] is False and r["modalFallback"] == "threat-ticker", r
        assert r["reducedMotionCrossfadeMs"] <= 600, r

    def a93_06(page):
        r = js(page, "() => window.__nmb.getEngine().m4.overlayProbe()")
        assert r["extraDraws"] == 0 and r["lines"] <= 3 and r["hiddenInTheater"] is True, r

    def a93_07(page):
        r = js(page, "() => window.__nmb.getEngine().m4.matchupProbe()")  # intelPct 49 and 50 cases
        assert r["tagsAt49"] == 0 and r["tagsAt50"] > 0 and r["overlayStaleAfterKill"] is True, r

    bodies = {c[0]: f for c, f in zip(CHECKS, [a86_01, a86_02, a86_03, a87_01, a87_02, a87_03, a87_04, a93_06, a93_07])}
    try:
        with sync_playwright() as pw:
            browser = launch(pw.chromium)
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.goto(target_url, wait_until="domcontentloaded", timeout=45000)
            page.wait_for_function("() => window.__nmb && window.__nmb.getEngine && window.__nmb.getEngine()", timeout=30000)
            for cid, name, wave in CHECKS:
                probe = PROBES[cid]
                if not js(page, "(n) => { const m = window.__nmb.getEngine().m4; return !!m && n in m; }", probe):
                    print(f"[SKIP] {cid} {name} (pending: {wave}; no m4.{probe})")
                    skips += 1
                    continue
                try:
                    bodies[cid](page)
                    print(f"[PASS] {cid} {name}")
                    passes += 1
                except Exception as exc:  # report every check, then fail once
                    print(f"[FAIL] {cid} {name}: {exc}")
                    page.screenshot(path=str(out / f"{cid}.png"))
                    fails += 1
            browser.close()
    finally:
        if srv is not None:
            srv.shutdown()
        if tmp_dir is not None:
            tmp_dir.cleanup()

    if console_errors or page_errors:
        print(f"[FAIL] console/page errors: console={console_errors} page={page_errors}")
        fails += 1
    print(f"tests/m4_visual_e2e.py ({args.target}): {passes} PASS, {skips} SKIP, {fails} FAIL")
    return 1 if fails else 0


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--target", choices=("server", "bundle"), default="server")
    p.add_argument("--out-dir", default="/tmp/m4_visual_e2e")
    p.add_argument("--seed", type=int, default=424242424)
    args = p.parse_args()
    if not feature_present():
        for cid, name, wave in CHECKS:
            print(f"[SKIP] {cid} {name} (pending: {wave})")
        print(f"tests/m4_visual_e2e.py: 0 PASS, {len(CHECKS)} SKIP, 0 FAIL")
        return 0
    return run_live(args)


if __name__ == "__main__":
    sys.exit(main())
