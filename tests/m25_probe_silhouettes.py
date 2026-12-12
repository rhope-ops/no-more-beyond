#!/usr/bin/env python3
"""A52 (R63) probe silhouette check: each swarm probe role draws a distinct 3D diamond silhouette.

Loads v2.html headless (SwiftShader through tools/browser.py BROWSER_ARGS), binds a fresh M2.5 world,
puts one swarm probe at the camera target and draws it once per role (and once mid-replication).
A silhouette mask is the set of pixels that differ from the same frame with the probe on the far side of
the planet. Pass rules:
  - every pair of roles 0..5 differs by >= 8% of their mask union (A52: ">= 8% silhouette-mask diff");
  - the same holds for the outline alone (each mask cropped to its box and resized to 64x64), so a role that is
    only a larger or smaller copy of another does not pass;
  - a replicating probe (repChannel morph bits 19-22 = 4) differs by >= 8% from the finished role;
  - the probe frames add exactly 1 draw call over the hidden frame's swarm draw, and drawAssertViolations stays 0.
The numbers say the shapes differ on screen; they do not say the shapes look good (that is a review call).

Usage:
  python3 tests/m25_probe_silhouettes.py [--out-dir DIR] [--zoom 0.05]
Prints JSON; exit 0 when every rule passes.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import itertools
import json
import sys
import tempfile
import threading
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import BROWSER_ARGS  # noqa: E402  pylint: disable=wrong-import-position

ROLE_NAMES = ["collector", "explorer", "logistic", "soldier", "director", "architect"]
MIN_DIFF = 0.08
MASK_THRESHOLD = 28  # max-channel difference (0..255) that marks a pixel as probe
SHAPE_PX = 64  # side of the size-free shape grid
CROP = 90  # half side (CSS px) of the window around the probe's screen point


class Quiet(http.server.SimpleHTTPRequestHandler):
    """Static handler with ES-module MIME types and no request log."""

    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript"}

    def log_message(self, *_args) -> None:  # noqa: D401
        pass


SETUP_JS = """async (zoom) => {
  const api = window.__nmb;
  const E = api.getEngine().constructor;
  const cfg = api.m25Hud ? api.m25Hud.newWorldConfig({ m25: true }) : { m25: true };
  api.bindEngine(new E(4242, cfg));
  const e = api.getEngine();
  if (e.phase === 'intro') { for (let i = 0; i < 60; i++) e.step(0.1); if (e.skipIntro) e.skipIntro(); }
  if (e.phase === 'contemplation' && e.chooseDirective) {
    e.chooseDirective('collection');
    for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  }
  for (let i = 0; i < 15; i++) e.step(0.1);
  e.step = function () {};  // freeze the world: only the probe changes between frames
  const r = api.renderer;
  r.zoom = r.targetZoom = zoom;
  const pool = e.m25 && e.m25.swarm64k;
  return { m25: Boolean(e.m25 && e.m25.enabled), pool: Boolean(pool), active: pool ? pool.activeCount : 0, phase: e.phase };
}"""

# Keep exactly one swarm probe (slot 0) and give it a role, a morph value and a place.
PLACE_JS = """([role, morph, visible]) => {
  const OFFSET_X = -0.004;
  const api = window.__nmb, e = api.getEngine(), r = api.renderer, pool = e.m25.swarm64k;
  pool.activeCount = 1;
  pool.alive[0] = 1;
  // Open ground beside the Core (the camera target), so no structure or animated ring overlaps the probe.
  const x = r.camLon / Math.PI + OFFSET_X, y = r.camLat / 1.626245;
  pool.vboFloat[0] = visible ? x : (x > 0 ? x - 1 : x + 1);
  pool.vboFloat[1] = visible ? y : -y;
  pool.vboFloat[2] = 0; pool.vboFloat[3] = 0;
  pool.vboPacked[0] = ((role & 7) | ((morph & 15) << 19)) >>> 0;  // faction 0, tier 0, heading 0
  r._probeFullUploadNeeded = true;
  document.querySelectorAll('[id^="modal"]').forEach((m) => { m.hidden = true; });
  const sp = r.worldToScreen(x, y, 0.0022);
  return { x: sp.x, y: sp.y, visible: sp.visible };
}"""

STATS_JS = """() => { const r = window.__nmb.renderer; return { draws: r.lastDrawCalls, viol: r.drawAssertViolations,
  probePx: r._lastProbePx }; }"""


def shoot(page, out: Path, name: str, role: int, morph: int, visible: bool) -> tuple[Image.Image, dict]:
    """Place the probe, let the camera settle, screenshot, return the image and renderer stats."""
    page.evaluate(PLACE_JS, [role, morph, visible])
    page.wait_for_timeout(450)
    sp = page.evaluate(PLACE_JS, [role, morph, True])
    page.evaluate(PLACE_JS, [role, morph, visible])  # re-place: the camera target may still have moved
    page.wait_for_timeout(350)
    path = out / f"{name}.png"
    page.screenshot(path=str(path))
    img = Image.open(path).convert("RGB")
    cx, cy = int(sp["x"]), int(sp["y"])
    print(f"{name}: probe at {cx},{cy}", file=sys.stderr)
    img = img.crop((cx - CROP, cy - CROP, cx + CROP, cy + CROP))  # only the probe's neighbourhood
    img.save(out / f"{name}_crop.png")
    return img, page.evaluate(STATS_JS)


def mask_image(img: Image.Image, empty: Image.Image) -> Image.Image:
    """1-bit image of the pixels where img differs from the empty frame by more than MASK_THRESHOLD."""
    diff = ImageChops.difference(img, empty)
    r, g, b = diff.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    return mx.point(lambda v: 255 if v > MASK_THRESHOLD else 0).convert("1")


def mask(img: Image.Image, empty: Image.Image) -> set[int]:
    """Pixels (flattened index) of mask_image."""
    return {i for i, v in enumerate(mask_image(img, empty).tobytes()) if v}


def shape(img: Image.Image, empty: Image.Image) -> set[int]:
    """Silhouette shape without size: the mask cropped to its bounding box and resized to SHAPE_PX square."""
    m = mask_image(img, empty).convert("L")
    box = m.getbbox()
    if not box:
        return set()
    m = m.crop(box).resize((SHAPE_PX, SHAPE_PX), Image.NEAREST)
    return {i for i, v in enumerate(m.tobytes()) if v > 127}


def mask_diff(a: set[int], b: set[int]) -> float:
    """Symmetric difference over union (0 = same silhouette, 1 = disjoint)."""
    union = len(a | b)
    return len(a ^ b) / union if union else 0.0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out-dir", default=str(Path(tempfile.gettempdir()) / "m25_probe_silhouettes"))
    ap.add_argument("--zoom", type=float, default=0.12)
    args = ap.parse_args()
    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/v2.html"
    report: dict = {"checks": [], "errors": []}
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, args=BROWSER_ARGS)
            page = browser.new_page(viewport={"width": 960, "height": 600})
            page.on("pageerror", lambda e: report["errors"].append(str(e)))
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("() => window.__nmb && window.__nmb.renderer", timeout=30000)
            page.wait_for_timeout(1000)
            report["setup"] = page.evaluate(SETUP_JS, args.zoom)
            page.wait_for_timeout(800)
            masks: dict[str, set[int]] = {}
            shapes: dict[str, set[int]] = {}
            draws: dict[str, dict] = {}
            for role, name in enumerate(ROLE_NAMES):
                empty, st0 = shoot(page, out, f"hidden_{name}", role, 0, False)
                img, st1 = shoot(page, out, f"role_{name}", role, 0, True)
                masks[name] = mask(img, empty)
                shapes[name] = shape(img, empty)
                draws[name] = {"hidden": st0, "shown": st1}
            empty, _ = shoot(page, out, "hidden_morph", 1, 4, False)
            img, _ = shoot(page, out, "role_explorer_morph4", 1, 4, True)
            masks["explorer_morph4"] = mask(img, empty)
            shapes["explorer_morph4"] = shape(img, empty)
            browser.close()
    finally:
        srv.shutdown()

    sizes = {k: len(v) for k, v in masks.items()}
    report["mask_px"] = sizes
    pairs, shape_pairs = {}, {}
    for a, b in itertools.combinations(ROLE_NAMES, 2):
        pairs[f"{a}/{b}"] = round(mask_diff(masks[a], masks[b]), 3)
        shape_pairs[f"{a}/{b}"] = round(mask_diff(shapes[a], shapes[b]), 3)
    report["pair_diff"] = pairs
    report["shape_pair_diff"] = shape_pairs
    worst = min(pairs.items(), key=lambda kv: kv[1])
    ok_pairs = all(sizes[n] >= 30 for n in ROLE_NAMES) and worst[1] >= MIN_DIFF
    report["checks"].append({"id": "A52-ROLE-SILHOUETTES", "passed": ok_pairs,
                             "detail": f"min pair mask diff {worst[1]} ({worst[0]}), mask px {sizes}"})
    # A size change alone also moves the raw mask; the shape row asks for a different outline at equal size.
    worst_s = min(shape_pairs.items(), key=lambda kv: kv[1])
    report["checks"].append({"id": "A52-ROLE-SHAPES", "passed": worst_s[1] >= MIN_DIFF,
                             "detail": f"min pair shape diff {worst_s[1]} ({worst_s[0]}) on a {SHAPE_PX}px size-free grid"})
    morph = round(mask_diff(masks["explorer"], masks["explorer_morph4"]), 3)
    report["checks"].append({"id": "A52-REPLICATION-MORPH", "passed": morph >= MIN_DIFF,
                             "detail": f"explorer vs repChannel 4/15 diff {morph}"})
    ok_draw = all(d["shown"]["draws"] == d["hidden"]["draws"] and d["shown"]["viol"] == 0 for d in draws.values())
    report["checks"].append({"id": "A52-ZERO-EXTRA-DRAWS", "passed": ok_draw,
                             "detail": "draws hidden/shown " + ", ".join(f"{k}={v['hidden']['draws']}/{v['shown']['draws']}"
                                                                         for k, v in draws.items())})
    report["status"] = "PASS" if all(c["passed"] for c in report["checks"]) and not report["errors"] else "FAIL"
    print(json.dumps(report, indent=1))
    return 0 if report["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
