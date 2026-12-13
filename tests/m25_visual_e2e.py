#!/usr/bin/env python3
"""Playwright Chromium 1280x720 WebGL2 SwiftShader Visual E2E for M2.5 Expansion (A77).

Verifies No More Beyond M2.5 visual golden-frame matrix (R55, R62, R65, R67, R68, R80, R81,
R88, R92, R57/Space) across both local HTTP server (`v2.html`) and standalone single-file
bundle (`--bundle`), emitting pure JSON on stdout.
"""
from __future__ import annotations

import argparse
import functools
import hashlib
import http.server
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

try:
    from PIL import Image, ImageStat
except ImportError:  # pragma: no cover
    Image = None
    ImageStat = None

DEFAULT_BUNDLE = os.environ.get(
    "NMB_M25_BUNDLE_PATH",
    str(Path(tempfile.gettempdir()) / "nmb_playable_m25.html"),
)
DEFAULT_OUT_DIR = os.environ.get(
    "NMB_M25_OUT_DIR",
    str(Path(tempfile.gettempdir()) / "m25_verify_screenshots"),
)
FALLBACK_BROWSER_ARGS = [
    "--mute-audio",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]


def load_browser_args(repo_root: Path) -> list[str]:
    """Load BROWSER_ARGS from tools/browser.py when available."""
    tools_dir = str(repo_root / "tools")
    if tools_dir not in sys.path:
        sys.path.insert(0, tools_dir)
    try:
        import browser as repo_browser  # type: ignore  # pylint: disable=import-outside-toplevel

        return list(getattr(repo_browser, "BROWSER_ARGS", FALLBACK_BROWSER_ARGS))
    except Exception:  # pylint: disable=broad-exception-caught
        return list(FALLBACK_BROWSER_ARGS)


def make_init_script(seed: int) -> str:
    """Build non-invasive init script: one-shot seed, RAF gate, and fillText spy."""
    seed_norm = (seed - 100_000_000) / 900_000_000.0
    return f"""
(() => {{
  const _origRandom = Math.random;
  let _seedConsumed = false;
  Math.random = function() {{
    if (!_seedConsumed) {{
      _seedConsumed = true;
      Math.random = _origRandom;
      return {seed_norm:.15f};
    }}
    return _origRandom.call(Math);
  }};

  const _origRaf = window.requestAnimationFrame.bind(window);
  let _rafPaused = true;
  let _pendingCbs = [];
  window.requestAnimationFrame = function(cb) {{
    if (_rafPaused) {{
      _pendingCbs.push(cb);
      return _pendingCbs.length;
    }}
    return _origRaf(cb);
  }};
  window.__e2eSetRafPaused = function(paused) {{
    _rafPaused = Boolean(paused);
    if (!_rafPaused && _pendingCbs.length > 0) {{
      const batch = _pendingCbs.splice(0);
      for (const fn of batch) _origRaf(fn);
    }}
  }};
  window.__e2eRenderFrames = function(count = 6, minStepMs = 20) {{
    return new Promise((resolve) => {{
      let remaining = Math.max(1, count | 0);
      let settled = false;
      const finishUp = () => {{
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);
        try {{
          const c = document.getElementById('gameCanvas');
          const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
          if (gl && typeof gl.finish === 'function') gl.finish();
        }} catch (_) {{}}
        resolve(true);
      }};
      const watchdog = setTimeout(finishUp, Math.max(12000, remaining * (minStepMs + 500)));
      const stepOne = () => {{
        if (settled) return;
        const tStart = performance.now();
        const batch = _pendingCbs.splice(0);
        if (batch.length === 0) {{
          _origRaf(() => {{
            remaining--;
            if (remaining <= 0) finishUp();
            else setTimeout(stepOne, minStepMs);
          }});
          return;
        }}
        _origRaf((ts) => {{
          for (const fn of batch) {{
            try {{ fn(ts); }} catch (err) {{ setTimeout(() => {{ throw err; }}, 0); }}
          }}
          remaining--;
          if (remaining <= 0) finishUp();
          else {{
            const wait = Math.max(0, minStepMs - (performance.now() - tStart));
            setTimeout(stepOne, wait);
          }}
        }});
      }};
      stepOne();
    }});
  }};

  window.__e2eHudTexts = [];
  window.__e2eClearHudTexts = () => {{ window.__e2eHudTexts = []; }};
  const _origFillText = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(text, ...rest) {{
    const s = String(text ?? '');
    if (window.__e2eHudTexts.length >= 400) window.__e2eHudTexts.shift();
    window.__e2eHudTexts.push(s);
    return _origFillText.call(this, text, ...rest);
  }};
}})();
"""


class QuietStaticHandler(http.server.SimpleHTTPRequestHandler):
    """Static HTTP handler with ES-module MIME types and 204 for /favicon.ico."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
    }

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002  # pylint: disable=redefined-builtin
        """Suppress HTTP logs so stdout remains pure JSON."""

    def do_GET(self) -> None:  # noqa: N802  # pylint: disable=invalid-name
        """Return 204 for /favicon.ico; serve all app files strictly."""
        if self.path.split("?", 1)[0] == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()


class EphemeralHTTPServer(http.server.ThreadingHTTPServer):
    """Threaded ephemeral server on 127.0.0.1:0."""

    daemon_threads = True
    request_queue_size = 64


class FailFastAbort(Exception):
    """Raised when a check fails in fail-fast mode."""


def rgb_distance(rgb_a: list[float], rgb_b: list[float]) -> float:
    """Compute Euclidean RGB distance between two 3-element mean RGB tuples."""
    if len(rgb_a) < 3 or len(rgb_b) < 3:
        return 0.0
    return (
        (rgb_a[0] - rgb_b[0]) ** 2
        + (rgb_a[1] - rgb_b[1]) ** 2
        + (rgb_a[2] - rgb_b[2]) ** 2
    ) ** 0.5


class M25VisualHarness:
    """State tracker, screenshot analyzer, and assertion recorder for M2.5 A77."""

    def __init__(self, args: argparse.Namespace) -> None:
        self.args = args
        self.out_dir = Path(args.out_dir)
        self.out_dir.mkdir(parents=True, exist_ok=True)
        self.t0 = time.monotonic()
        self.checks: list[dict[str, Any]] = []
        self.screenshots: dict[str, dict[str, Any]] = {}
        self.metrics: dict[str, Any] = {
            "gpu_ms": "DEFERRED-HW",
            "draw_calls": {},
            "draw_assert_violations": {},
            "luma": {},
        }
        self.errors: dict[str, list[Any]] = {
            "console": [],
            "page": [],
            "external_requests": [],
            "failed_requests": [],
            "exceptions": [],
        }
        self.horiz_violations: list[str] = []

    def log(self, msg: str) -> None:
        """Emit progress to stderr when --verbose is set."""
        if self.args.verbose:
            print(f"[{time.monotonic() - self.t0:6.2f}s] {msg}", file=sys.stderr, flush=True)

    def record(
        self, check_id: str, passed: bool, detail: str, data: dict[str, Any] | None = None
    ) -> None:
        """Record check result and abort early if fail-fast is active."""
        entry: dict[str, Any] = {"id": check_id, "passed": bool(passed), "detail": detail}
        if data is not None:
            entry["data"] = data
        self.checks.append(entry)
        self.log(f"{'PASS' if passed else 'FAIL'} {check_id}: {detail}")
        if not passed and not self.args.no_fail_fast:
            raise FailFastAbort(f"{check_id}: {detail}")

    def render_frames(self, page: Page, count: int = 6, min_step_ms: int = 20) -> None:
        """Advance RAF frames so WebGL2 and 2D HUD settle."""
        page.evaluate("([n, ms]) => window.__e2eRenderFrames(n, ms)", [count, min_step_ms])

    def check_overflow(self, page: Page, label: str) -> None:
        """Check for horizontal scroll overflow at 1280x720."""
        info = page.evaluate(
            "() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })"
        )
        if info["sw"] > info["iw"]:
            self.horiz_violations.append(f"{label}: {info['sw']} > {info['iw']}")

    def capture(self, page: Page, name: str) -> dict[str, Any]:
        """Capture PNG screenshot and compute contrast, unique colors, RGB means, and luma."""
        path = self.out_dir / name
        page.screenshot(path=str(path), timeout=45000)
        raw = path.read_bytes()
        info: dict[str, Any] = {
            "path": str(path),
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest()[:16],
            "stddev_mean": 0.0,
            "unique_colors": 0,
            "mean_luma": 0.0,
            "center_luma": 0.0,
            "left_luma": 0.0,
            "right_luma": 0.0,
            "mean_rgb": [0.0, 0.0, 0.0],
            "center_rgb": [0.0, 0.0, 0.0],
            "gpu_ms": "DEFERRED-HW",
        }
        if Image is not None and ImageStat is not None:
            with Image.open(path) as img:
                rgb = img.convert("RGB")
                stat = ImageStat.Stat(rgb)
                info["stddev_mean"] = round(sum(stat.stddev) / 3.0, 2)
                mean_r, mean_g, mean_b = stat.mean
                info["mean_rgb"] = [round(mean_r, 2), round(mean_g, 2), round(mean_b, 2)]
                mean_luma = (0.2126 * mean_r + 0.7152 * mean_g + 0.0722 * mean_b) / 255.0
                info["mean_luma"] = round(mean_luma, 4)

                # Center planet crop for sunlit terrain luma & palette delta checks (E63/R67/R81)
                w, h = rgb.size
                crop = rgb.crop((int(w * 0.30), int(h * 0.20), int(w * 0.70), int(h * 0.80)))
                cstat = ImageStat.Stat(crop)
                cr, cg, cb = cstat.mean
                info["center_rgb"] = [round(cr, 2), round(cg, 2), round(cb, 2)]
                info["center_luma"] = round((0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255.0, 4)

                # Left vs right hemisphere crops for Day/Night terminator delta (R68)
                left_crop = rgb.crop((int(w * 0.25), int(h * 0.20), int(w * 0.50), int(h * 0.80)))
                right_crop = rgb.crop((int(w * 0.50), int(h * 0.20), int(w * 0.75), int(h * 0.80)))
                lr, lg, lb = ImageStat.Stat(left_crop).mean
                rr, rg, rb = ImageStat.Stat(right_crop).mean
                info["left_luma"] = round((0.2126 * lr + 0.7152 * lg + 0.0722 * lb) / 255.0, 4)
                info["right_luma"] = round((0.2126 * rr + 0.7152 * rg + 0.0722 * rb) / 255.0, 4)

                thumb = rgb.resize((160, 90))
                pixels = (
                    thumb.get_flattened_data()
                    if hasattr(thumb, "get_flattened_data")
                    else thumb.getdata()
                )
                info["unique_colors"] = len(set(pixels))
        self.screenshots[name] = info
        return info


def attach_listeners(page: Page, harness: M25VisualHarness, allowed_origin: str) -> None:
    """Attach console, pageerror, and network listeners."""
    page.on(
        "console",
        lambda m: harness.errors["console"].append(m.text) if m.type == "error" else None,
    )
    page.on("pageerror", lambda err: harness.errors["page"].append(str(err)))

    def on_request(req: Any) -> None:
        url = req.url
        if url.startswith(("data:", "blob:", "about:", "file://")):
            return
        if allowed_origin and url.startswith(allowed_origin):
            return
        harness.errors["external_requests"].append(url)

    def on_failed(req: Any) -> None:
        if req.url.endswith("/favicon.ico"):
            return
        harness.errors["failed_requests"].append(f"{req.url}: {req.failure}")

    page.on("request", on_request)
    page.on("requestfailed", on_failed)


def get_renderer_stats(page: Page) -> dict[str, Any]:
    """Read drawCalls, drawAssertViolations, and profiler telemetry from window.__nmb."""
    return page.evaluate(
        """() => {
      const api = window.__nmb;
      if (!api) return { ready: false };
      const eng = api.getEngine ? api.getEngine() : null;
      const r = api.renderer || null;
      const perf = eng && eng.m25 && eng.m25.perf ? eng.m25.perf : {};
      return {
        ready: Boolean(eng && r),
        drawCalls: r ? (r.lastDrawCalls ?? -1) : -1,
        drawAssertViolations: perf.drawAssertViolations ?? 0,
        frameMs: r ? (r.frameMs ?? 0) : 0,
        simMs: perf.simMs ?? 0,
        showProfiler: r ? Boolean(r.showProfiler) : false,
        lensMode: (r && typeof r.lensMode === 'number')
          ? r.lensMode
          : (eng && eng.m25 && typeof eng.m25.lensMode === 'number' ? eng.m25.lensMode : null),
        theaterMode: r && typeof r.theaterMode === 'boolean' ? r.theaterMode : null,
        zoom: r ? (r.zoom ?? 1.0) : 1.0,
        bodiesCount: (eng && eng.space && Array.isArray(eng.space.bodies)) ? eng.space.bodies.length : 0,
        m25Enabled: Boolean(eng && eng.m25 && eng.m25.enabled),
        swarmActiveCount: eng && eng.m25 && eng.m25.swarm64k ? eng.m25.swarm64k.activeCount : 0,
        hasBiomes: Boolean(
          (r && (r.biomePalettes || typeof r.setBiome === 'function' || r._biomeIdx !== undefined))
          || (eng && eng.m25 && (eng.m25.biome !== undefined || eng.m25.biomeIdx !== undefined))
        ),
        hasChains: Boolean(eng && eng.m25 && eng.m25.chains),
        hasSpaceRenderer: Boolean(r && r.spaceRenderer)
      };
    }"""
    )


def enter_planet_accumulation(page: Page, harness: M25VisualHarness) -> None:
    """Fast-forward intro into active Planet accumulation phase with M2.5 enabled."""
    page.evaluate(
        """() => {
      const api = window.__nmb;
      if (!api || !api.getEngine) return;
      const e = api.getEngine();
      if (e.phase === 'intro' || e.phase === 'orientation') {
        for (let i = 0; i < 60; i++) e.step(0.1);
        if (typeof e.skipIntro === 'function') e.skipIntro();
        const md = document.getElementById('modalDirective');
        if (md) md.hidden = true;
      }
      if (e.phase === 'contemplation' && typeof e.chooseDirective === 'function') {
        e.chooseDirective('collection');
        for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
      }
      if (e.phase === 'introspection' && typeof e.confirmIntrospectionPools === 'function') {
        e.confirmIntrospectionPools();
        const mi = document.getElementById('modalIntrospection');
        if (mi) mi.hidden = true;
      }
      const md2 = document.getElementById('modalDirective');
      if (md2) md2.hidden = true;
      for (let i = 0; i < 15; i++) e.step(0.1);
    }"""
    )
    harness.render_frames(page, count=6, min_step_ms=20)


def run_visual_matrix(page: Page, harness: M25VisualHarness) -> None:
    """Execute all 9 M2.5 visual golden-frame checks + global invariants."""
    # Since PR #111 the live start has M2.5 off, so the matrix binds an M2.5 world explicitly, like the M4 rows do.
    bind_m25_engine(page, harness)
    harness.check_overflow(page, "baseline")

    # 1. Baseline Planet Frame
    base_shot = harness.capture(page, "01_baseline_planet.png")
    st1 = get_renderer_stats(page)
    harness.metrics["draw_calls"]["planet_baseline"] = st1.get("drawCalls", -1)
    harness.metrics["draw_assert_violations"]["planet_baseline"] = st1.get("drawAssertViolations", 0)
    harness.metrics["luma"]["baseline_center"] = base_shot["center_luma"]
    ok1 = (
        st1.get("ready", False)
        and base_shot["stddev_mean"] >= 4.0
        and base_shot["unique_colors"] >= 12
        and 0 < st1.get("drawCalls", 999) <= 20
        and st1.get("drawAssertViolations", 1) == 0
    )
    harness.record(
        "V1-BASELINE-PLANET",
        ok1,
        f"draws={st1.get('drawCalls')} violations={st1.get('drawAssertViolations')} "
        f"stddev={base_shot['stddev_mean']} colors={base_shot['unique_colors']}",
        {**base_shot, "drawCalls": st1.get("drawCalls"), "drawAssertViolations": st1.get("drawAssertViolations")},
    )

    # 2. 6 Seeded Alien Biomes (R67) & Sunlit Terrain Luma <= 0.34 (E63)
    biome_probe = page.evaluate(
        """() => {
      const api = window.__nmb;
      const r = api?.renderer;
      const e = api?.getEngine?.();
      if (!r) return { supported: false, count: 0 };
      const hasApi = Boolean(
        typeof r.setBiome === 'function'
        || Array.isArray(r.biomePalettes)
        || r._biomeIdx !== undefined
        || (e && e.m25 && (e.m25.biome !== undefined || e.m25.biomeIdx !== undefined))
      );
      return { supported: hasApi, count: Array.isArray(r.biomePalettes) ? r.biomePalettes.length : 0 };
    }"""
    )
    biome_rgbs: list[list[float]] = []
    biome_pal_sigs: set[tuple[int, int, int]] = set()
    biome_non_blank_ok = True
    max_center_luma = base_shot["center_luma"]
    if biome_probe.get("supported"):
        for b_idx in range(6):
            page.evaluate(
                """(idx) => {
              const api = window.__nmb;
              const r = api?.renderer;
              const e = api?.getEngine?.();
              if (r && typeof r.setBiome === 'function') r.setBiome(idx);
              else if (r && r._biomeIdx !== undefined) r._biomeIdx = idx;
              if (e && e.m25 && e.m25.biome !== undefined) e.m25.biome = idx;
              if (e && e.m25 && e.m25.biomeIdx !== undefined) e.m25.biomeIdx = idx;
            }""",
                b_idx,
            )
            harness.render_frames(page, count=3, min_step_ms=15)
            sh = harness.capture(page, f"02_biome_{b_idx}.png")
            if sh["stddev_mean"] < 4.0 or sh["unique_colors"] < 12:
                biome_non_blank_ok = False
            biome_rgbs.append(sh["center_rgb"])
            biome_pal_sigs.add(tuple(int(c // 4) for c in sh["center_rgb"]))
            max_center_luma = max(max_center_luma, sh["center_luma"])
    max_biome_rgb_delta = 0.0
    for i, rgb_i in enumerate(biome_rgbs):
        for rgb_j in biome_rgbs[i + 1 :]:
            max_biome_rgb_delta = max(max_biome_rgb_delta, rgb_distance(rgb_i, rgb_j))
    harness.metrics["luma"]["max_biome_center"] = max_center_luma
    ok2 = (
        bool(biome_probe.get("supported"))
        and len(biome_rgbs) == 6
        and biome_non_blank_ok
        and len(biome_pal_sigs) >= 4
        and max_biome_rgb_delta >= 6.0
        and max_center_luma <= 0.34
    )
    harness.record(
        "V2-BIOMES-LUMA",
        ok2,
        f"supported={biome_probe.get('supported')} distinct_palettes={len(biome_pal_sigs)}/6 "
        f"rgb_delta={max_biome_rgb_delta:.1f} non_blank={biome_non_blank_ok} max_luma={max_center_luma}",
        {
            "supported": biome_probe.get("supported"),
            "distinct_palettes": len(biome_pal_sigs),
            "max_biome_rgb_delta": round(max_biome_rgb_delta, 2),
            "non_blank": biome_non_blank_ok,
            "max_center_luma": max_center_luma,
        },
    )

    # 3. Day/Night Terminator (R68)
    day_shot = harness.capture(page, "03a_terminator_t0.png")
    terminator_info = page.evaluate(
        """() => {
      const api = window.__nmb;
      const r = api?.renderer;
      const e = api?.getEngine?.();
      const hasSun = Boolean(
        (r && (r._uSunLoc !== undefined || r.sunVec || typeof r.setSunAngle === 'function' || r._sunAngle !== undefined))
        || (e && e.m25 && (e.m25.sunVec || e.m25.sunAngle !== undefined))
      );
      if (e) e.time = (e.time || 0) + 180;
      if (r && typeof r.setSunAngle === 'function') r.setSunAngle(Math.PI);
      return { hasSun };
    }"""
    )
    harness.render_frames(page, count=4, min_step_ms=15)
    night_shot = harness.capture(page, "03b_terminator_t180.png")
    lr_delta_0 = day_shot["left_luma"] - day_shot["right_luma"]
    lr_delta_180 = night_shot["left_luma"] - night_shot["right_luma"]
    terminator_shift = round(abs(lr_delta_0 - lr_delta_180), 4)
    term_rgb_shift = round(rgb_distance(day_shot["center_rgb"], night_shot["center_rgb"]), 2)
    term_luma_shift = round(abs(day_shot["center_luma"] - night_shot["center_luma"]), 4)
    term_non_blank = (
        day_shot["stddev_mean"] >= 4.0
        and day_shot["unique_colors"] >= 12
        and night_shot["stddev_mean"] >= 4.0
        and night_shot["unique_colors"] >= 12
    )
    ok3 = (
        bool(terminator_info.get("hasSun"))
        and term_non_blank
        and (terminator_shift >= 0.015 or term_rgb_shift >= 5.0 or term_luma_shift >= 0.015)
    )
    harness.record(
        "V3-DAY-NIGHT",
        ok3,
        f"hasSun={terminator_info.get('hasSun')} lr_shift={terminator_shift} "
        f"rgb_shift={term_rgb_shift} luma_shift={term_luma_shift} non_blank={term_non_blank}",
        {
            "hasSun": terminator_info.get("hasSun"),
            "lr_shift": terminator_shift,
            "rgb_shift": term_rgb_shift,
            "luma_shift": term_luma_shift,
            "luma0": day_shot["mean_luma"],
            "luma180": night_shot["mean_luma"],
        },
    )

    # 4. 64k+ Real Probes (R62) & Quarry Pockets (R65)
    # Software GL auto-detects the Low tier (16,384 probes, R62-HW). The 64k pool needs the Mid tier, which a player
    # picks in the New World dialog; do the same, bind a fresh world, then set the dialog back to AUTO for later rows.
    page.evaluate("() => document.getElementById('btnNewWorld').click()")
    harness.render_frames(page, count=2, min_step_ms=20)
    page.select_option("#cfgHwTier", "Mid")
    page.evaluate("() => document.getElementById('btnCancelWorld').click()")
    bind_m25_engine(page, harness)
    page.evaluate("() => document.getElementById('btnNewWorld').click()")
    harness.render_frames(page, count=2, min_step_ms=20)
    page.select_option("#cfgHwTier", "AUTO")
    page.evaluate("() => document.getElementById('btnCancelWorld').click()")
    harness.render_frames(page, count=2, min_step_ms=20)
    swarm_info = page.evaluate(
        """() => {
      const api = window.__nmb;
      const e = api?.getEngine?.();
      const r = api?.renderer;
      const pool = e?.m25?.swarm64k;
      const hasQuarry = Boolean(
        (e && e.m25 && e.m25.presence && e.m25.presence.quarryDepth)
        || (r && (r._uFogTex || r.fogTexData || r._fogTex))
      );
      if (!pool) return { wired: false, activeCount: 0, capacity: 0, hasQuarry };
      if ((pool.activeCount || 0) < 65535 && typeof api.populateSwarm64k === 'function') {
        api.populateSwarm64k(65535);
      }
      return {
        wired: true,
        activeCount: pool.activeCount || 0,
        capacity: pool.vboPacked ? pool.vboPacked.length : 0,
        hasQuarry
      };
    }"""
    )
    harness.render_frames(page, count=4, min_step_ms=15)
    shot4 = harness.capture(page, "04_swarm64k_quarry.png")
    st4 = get_renderer_stats(page)
    harness.metrics["draw_calls"]["planet_swarm64k"] = st4.get("drawCalls", -1)
    ok4 = (
        bool(swarm_info.get("wired"))
        and swarm_info.get("capacity", 0) >= 65535
        and swarm_info.get("activeCount", 0) > 0
        and bool(swarm_info.get("hasQuarry"))
        and 0 < st4.get("drawCalls", 999) <= 20
        and st4.get("drawAssertViolations", 1) == 0
        and shot4["stddev_mean"] >= 4.0
        and shot4["unique_colors"] >= 12
    )
    harness.record(
        "V4-SWARM-64K-QUARRY",
        ok4,
        f"wired={swarm_info.get('wired')} active={swarm_info.get('activeCount', 0)} "
        f"cap={swarm_info.get('capacity', 0)} quarry={swarm_info.get('hasQuarry')} "
        f"draws={st4.get('drawCalls')} violations={st4.get('drawAssertViolations')}",
        {
            **swarm_info,
            "drawCalls": st4.get("drawCalls"),
            "drawAssertViolations": st4.get("drawAssertViolations"),
            "stddev_mean": shot4["stddev_mean"],
            "unique_colors": shot4["unique_colors"],
        },
    )

    # 5. 4 Shader Diagnostic Lenses (R81, L key)
    lens_rgbs: list[list[float]] = []
    lens_modes: list[Any] = []
    lens_frames_valid = True
    for step_idx in range(4):
        if step_idx > 0:
            page.keyboard.press("l")
            harness.render_frames(page, count=4, min_step_ms=15)
        st_l = get_renderer_stats(page)
        sh_l = harness.capture(page, f"05_lens_{step_idx}.png")
        lens_modes.append(st_l.get("lensMode"))
        lens_rgbs.append(sh_l["center_rgb"])
        if (
            sh_l["stddev_mean"] < 4.0
            or sh_l["unique_colors"] < 12
            or not (0 < st_l.get("drawCalls", 999) <= 20)
            or st_l.get("drawAssertViolations", 1) != 0
        ):
            lens_frames_valid = False
    # Return to lens 0
    page.keyboard.press("l")
    harness.render_frames(page, count=2, min_step_ms=15)
    distinct_modes = len({m for m in lens_modes if m is not None})
    max_lens_rgb_delta = 0.0
    for i, rgb_i in enumerate(lens_rgbs):
        for rgb_j in lens_rgbs[i + 1 :]:
            max_lens_rgb_delta = max(max_lens_rgb_delta, rgb_distance(rgb_i, rgb_j))
    st5 = get_renderer_stats(page)
    ok5 = lens_frames_valid and distinct_modes >= 4 and max_lens_rgb_delta >= 5.0
    harness.record(
        "V5-SHADER-LENSES",
        ok5,
        f"modes={lens_modes} distinct_modes={distinct_modes}/4 rgb_delta={max_lens_rgb_delta:.1f} "
        f"frames_ok={lens_frames_valid} draws={st5.get('drawCalls')}",
        {
            "modes": lens_modes,
            "distinct_modes": distinct_modes,
            "max_lens_rgb_delta": round(max_lens_rgb_delta, 2),
            "frames_ok": lens_frames_valid,
            "drawCalls": st5.get("drawCalls"),
        },
    )

    # 6. Living Probe Chains (R55)
    chain_info = page.evaluate(
        """() => {
      const e = window.__nmb?.getEngine?.();
      const chains = e?.m25?.chains;
      return { wired: Boolean(chains) };
    }"""
    )
    harness.render_frames(page, count=3, min_step_ms=15)
    shot6 = harness.capture(page, "06_living_chains.png")
    st6 = get_renderer_stats(page)
    ok6 = (
        bool(chain_info.get("wired"))
        and shot6["stddev_mean"] >= 4.0
        and shot6["unique_colors"] >= 12
        and 0 < st6.get("drawCalls", 999) <= 20
        and st6.get("drawAssertViolations", 1) == 0
    )
    harness.record(
        "V6-LIVING-CHAINS",
        ok6,
        f"wired={chain_info.get('wired')} draws={st6.get('drawCalls')} "
        f"violations={st6.get('drawAssertViolations')} stddev={shot6['stddev_mean']} colors={shot6['unique_colors']}",
        {
            **shot6,
            "wired": chain_info.get("wired"),
            "drawCalls": st6.get("drawCalls"),
            "drawAssertViolations": st6.get("drawAssertViolations"),
        },
    )

    # 7. Theater Mode (R80, H key) & Corner PiP (R92, E95) & >= 88% unobstructed canvas
    # Decision D2 (2026-12-12): R80 applies to the persistent HUD; first-run tutorial card is exempt.
    page.evaluate(
        "() => { const c = document.getElementById('tutorialCard'), b = document.getElementById('btnTutHideAll'); if (c && !c.hidden && b) b.click(); }"
    )
    harness.render_frames(page, count=2, min_step_ms=15)
    canvas_coverage = page.evaluate(
        """() => {
      const c = document.getElementById('gameCanvas');
      if (!c) return { canvasPct: 0, hasPip: false };
      const cr = c.getBoundingClientRect();
      const totalArea = Math.max(1, window.innerWidth * window.innerHeight);
      const visibleChrome = Array.from(document.querySelectorAll('header, footer, nav, aside, .hud-panel, .hud-bar, #topBar, #bottomBar'))
        .filter((el) => {
          const cs = getComputedStyle(el);
          return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.05;
        });
      let chromeArea = 0;
      for (const el of visibleChrome) {
        const r = el.getBoundingClientRect();
        chromeArea += Math.max(0, r.width * r.height);
      }
      const pipEl = document.querySelector('#pipCanvas, #cornerPip, .corner-pip, .mini-globe');
      return {
        canvasPct: Math.max(0, Math.min(100, ((cr.width * cr.height - chromeArea) / totalArea) * 100)),
        hasPip: Boolean(pipEl),
        theaterBefore: document.body.classList.contains('theater-mode') || Boolean(window.__nmb?.renderer?.theaterMode)
      };
    }"""
    )
    page.keyboard.press("h")
    harness.render_frames(page, count=3, min_step_ms=15)
    theater_after = page.evaluate(
        """() => ({
      active: document.body.classList.contains('theater-mode') || Boolean(window.__nmb?.renderer?.theaterMode),
      pipHidden: (() => {
        const p = document.querySelector('#pipCanvas, #cornerPip, .corner-pip, .mini-globe');
        if (!p) return false;
        const cs = getComputedStyle(p);
        return cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05;
      })()
    })"""
    )
    harness.capture(page, "07_theater_mode.png")
    page.keyboard.press("h")
    harness.render_frames(page, count=3, min_step_ms=15)
    theater_restored = page.evaluate(
        """() => ({
      restoredOff: !(document.body.classList.contains('theater-mode') || Boolean(window.__nmb?.renderer?.theaterMode)),
      pipRestored: (() => {
        const p = document.querySelector('#pipCanvas, #cornerPip, .corner-pip, .mini-globe');
        if (!p) return false;
        const cs = getComputedStyle(p);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') >= 0.05;
      })()
    })"""
    )
    ok7 = (
        bool(theater_after.get("active"))
        and bool(canvas_coverage.get("hasPip"))
        and bool(theater_after.get("pipHidden"))
        and bool(theater_restored.get("restoredOff"))
        and bool(theater_restored.get("pipRestored"))
        and canvas_coverage.get("canvasPct", 0) >= 88.0
    )
    harness.record(
        "V7-THEATER-PIP-CANVAS",
        ok7,
        f"theater={theater_after.get('active')} hasPip={canvas_coverage.get('hasPip')} "
        f"pipHidden={theater_after.get('pipHidden')} restoredOff={theater_restored.get('restoredOff')} "
        f"pipRestored={theater_restored.get('pipRestored')} canvasPct={canvas_coverage.get('canvasPct', 0):.1f}%",
        {**canvas_coverage, **theater_after, **theater_restored},
    )

    # 8. F9 Live Dev Profiler (R88)
    page.evaluate("() => window.__e2eClearHudTexts && window.__e2eClearHudTexts()")
    page.keyboard.press("F9")
    harness.render_frames(page, count=4, min_step_ms=20)
    st8 = get_renderer_stats(page)
    hud_texts = page.evaluate("() => window.__e2eHudTexts || []")
    has_prof_text = any("PROFILER" in str(t).upper() or "F9" in str(t).upper() for t in hud_texts)
    harness.capture(page, "08_f9_profiler.png")
    page.keyboard.press("F9")
    harness.render_frames(page, count=2, min_step_ms=15)
    ok8 = bool(st8.get("showProfiler")) and has_prof_text and float(st8.get("simMs", 0)) > 0.0
    harness.record(
        "V8-F9-PROFILER",
        ok8,
        f"showProfiler={st8.get('showProfiler')} hasText={has_prof_text} simMs={st8.get('simMs')}",
        {"showProfiler": st8.get("showProfiler"), "hasText": has_prof_text, "simMs": st8.get("simMs")},
    )

    # 9. Space View (R57, R74-R79) <= 24 draws
    page.evaluate(
        """() => {
      const api = window.__nmb;
      const e = api?.getEngine?.();
      const r = api?.renderer;
      if (e) {
        e.windowNum = 8;
        e.convergenceState = 'converged';
        e.convergenceRoute = 'metabolic';
        if (typeof e.commitSpaceLaunch === 'function') e.commitSpaceLaunch();
      }
      if (r) {
        r.targetZoom = 1.45;
        r.zoom = 1.45;
      }
    }"""
    )
    harness.render_frames(page, count=6, min_step_ms=20)
    shot9 = harness.capture(page, "09_space_view.png")
    st9 = get_renderer_stats(page)
    harness.metrics["draw_calls"]["space_view"] = st9.get("drawCalls", -1)
    harness.metrics["draw_assert_violations"]["space_view"] = st9.get("drawAssertViolations", 0)
    harness.check_overflow(page, "space_view")
    ok9 = (
        float(st9.get("zoom", 0.0)) >= 1.35
        and int(st9.get("bodiesCount", 0)) > 0
        and shot9["stddev_mean"] >= 4.0
        and shot9["unique_colors"] >= 12
        and 0 < st9.get("drawCalls", 999) <= 24
        and st9.get("drawAssertViolations", 1) == 0
    )
    harness.record(
        "V9-SPACE-VIEW",
        ok9,
        f"zoom={st9.get('zoom')} bodies={st9.get('bodiesCount')} draws={st9.get('drawCalls')} "
        f"violations={st9.get('drawAssertViolations')} stddev={shot9['stddev_mean']} colors={shot9['unique_colors']}",
        {
            **shot9,
            "zoom": st9.get("zoom"),
            "bodiesCount": st9.get("bodiesCount"),
            "drawCalls": st9.get("drawCalls"),
            "drawAssertViolations": st9.get("drawAssertViolations"),
        },
    )

    # 10. Global Invariants (Zero errors, zero external requests, zero overflow)
    ok_global = (
        len(harness.errors["console"]) == 0
        and len(harness.errors["page"]) == 0
        and len(harness.errors["external_requests"]) == 0
        and len(harness.errors["failed_requests"]) == 0
        and len(harness.horiz_violations) == 0
    )
    harness.record(
        "V10-GLOBAL-INVARIANTS",
        ok_global,
        f"console={len(harness.errors['console'])} page={len(harness.errors['page'])} "
        f"ext={len(harness.errors['external_requests'])} failed={len(harness.errors['failed_requests'])} "
        f"horiz={len(harness.horiz_violations)}",
    )


# ---------------------------------------------------------------------------
# M2.5 M4 (spec wave A5.3d): DOM, camera and audio layer + R62-HW tier selector.
# Acceptance rows A42, A47, A61, A62, A69, A73, A75, A76, A77, A81.
# The pure logic is covered headless in tests/m25_m4_ux.test.mjs; these checks drive the real page.
# ---------------------------------------------------------------------------

M4_CHROME_SELECTORS = [
    ".hud-top", ".hud-bottom", ".chronicle-rail", "#tutorialCard",
    ".m25-ticker", ".m25-pip", ".m25-codex-btn", "#m25AlertDot", "#m25Toast",
]


def bind_m25_engine(page: Page, harness: M25VisualHarness, seed: int = 424242) -> None:
    """Bind a fresh M2.5 engine (GAME.m25 stays false; the world opts in) and skip to accumulation."""
    page.evaluate(
        """(seed) => {
      const api = window.__nmb;
      const E = api.getEngine().constructor;
      const cfg = api.m25Hud ? api.m25Hud.newWorldConfig({ m25: true }) : { m25: true };
      api.bindEngine(new E(seed, cfg));
    }""",
        seed,
    )
    harness.render_frames(page, count=8, min_step_ms=20)
    enter_planet_accumulation(page, harness)
    page.wait_for_function("() => document.body.classList.contains('m25-glass')", polling=50, timeout=15000)


def m4_unobstructed(page: Page) -> dict[str, Any]:
    """Fraction of the viewport that no visible HUD chrome covers (4 px sample grid)."""
    return page.evaluate(
        """(sels) => {
      const W = window.innerWidth, H = window.innerHeight;
      const rects = [];
      for (const sel of sels) {
        for (const n of document.querySelectorAll(sel)) {
          if (n.hidden || n.closest('[hidden]')) continue;
          const cs = getComputedStyle(n);
          if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
          const r = n.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) rects.push([r.left, r.top, r.right, r.bottom]);
        }
      }
      let covered = 0, total = 0;
      for (let y = 2; y < H; y += 4) {
        for (let x = 2; x < W; x += 4) {
          total++;
          for (const r of rects) {
            if (x >= r[0] && x < r[2] && y >= r[1] && y < r[3]) { covered++; break; }
          }
        }
      }
      return {
        fraction: total ? 1 - covered / total : 0,
        rects: rects.length,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - W)
      };
    }""",
        M4_CHROME_SELECTORS,
    )


def m4_inject_threats(page: Page) -> None:
    """Put five threat kinds on the board so the ticker has more chips than its cap of 3."""
    page.evaluate(
        """() => {
      const e = window.__nmb.getEngine();
      const c = e.m25.coop;
      c.lastBolideCell = 900;
      c.lastBolideTick = e.m25.tick;
      if (c.crisprUntil) c.crisprUntil[0] = e.m25.tick + 1800;
      for (let s = 0; s < 3 && s < c.asmState.length; s++) {
        c.asmState[s] = 1; c.asmHave[s] = 0; c.asmNeed[s] = 3;
        c.asmDeadline[s] = e.m25.tick + 10; c.asmCell[s] = 100 + s;
      }
    }"""
    )


def m4_hud_texts(page: Page) -> list[str]:
    """Strings drawn on any 2D canvas since the last clear (fillText spy)."""
    return list(page.evaluate("() => window.__e2eHudTexts.slice()"))


def run_m4_ux_matrix(page: Page, harness: M25VisualHarness) -> None:
    """Drive the M4 UX layer in the real page and record one check per acceptance row."""
    bind_m25_engine(page, harness)

    # ---- A69: glass HUD >= 88 % unobstructed at 1280x720 and 1440 px, theater H, E79, ticker <= 3 chips.
    # Decision D2 (2026-12-12): R80 applies to the persistent HUD; first-run tutorial card is exempt.
    page.evaluate(
        "() => { const c = document.getElementById('tutorialCard'), b = document.getElementById('btnTutHideAll'); if (c && !c.hidden && b) b.click(); }"
    )
    fractions: dict[str, Any] = {}
    for width in (1280, 1440):
        page.set_viewport_size({"width": width, "height": 720 if width == 1280 else 900})
        harness.render_frames(page, count=6, min_step_ms=20)
        fractions[str(width)] = m4_unobstructed(page)
    page.set_viewport_size({"width": 1280, "height": 720})
    harness.render_frames(page, count=4, min_step_ms=20)
    m4_inject_threats(page)
    harness.render_frames(page, count=20, min_step_ms=25)
    chips = page.evaluate("() => document.querySelectorAll('#m25Ticker button').length")
    cam_before = page.evaluate("() => [window.__nmb.renderer.targetZoom, window.__nmb.renderer.targetTilt]")
    if chips:
        page.click("#m25Ticker button >> nth=0")
    harness.render_frames(page, count=4, min_step_ms=20)
    cam_after = page.evaluate("() => [window.__nmb.renderer.targetZoom, window.__nmb.renderer.targetTilt]")
    page.keyboard.press("h")
    harness.render_frames(page, count=4, min_step_ms=20)
    theater = page.evaluate(
        """() => ({
      on: document.body.classList.contains('theater-mode'),
      dot: !document.getElementById('m25AlertDot').hidden,
      tickerShown: getComputedStyle(document.getElementById('m25Ticker')).display !== 'none'
    })"""
    )
    theater_shot = harness.capture(page, "m4_theater.png")
    page.evaluate("() => document.getElementById('btnNewWorld').click()")
    harness.render_frames(page, count=4, min_step_ms=20)
    e79_modal = page.evaluate("() => document.body.classList.contains('theater-mode')")
    page.evaluate("() => document.getElementById('btnCancelWorld').click()")
    harness.render_frames(page, count=4, min_step_ms=20)
    e79_back = page.evaluate("() => document.body.classList.contains('theater-mode')")
    page.keyboard.press("h")
    harness.render_frames(page, count=4, min_step_ms=20)
    ok69 = (
        all(f["fraction"] >= 0.88 and f["overflowPx"] == 0 for f in fractions.values())
        and 1 <= int(chips) <= 3
        and cam_after != cam_before
        and theater["on"] and theater["dot"] and not theater["tickerShown"]
        and not e79_modal and e79_back
        and theater_shot["stddev_mean"] >= 4.0
    )
    harness.record(
        "M4-A69-GLASS-THEATER-TICKER",
        ok69,
        f"unobstructed={ {k: round(v['fraction'], 4) for k, v in fractions.items()} } chips={chips} "
        f"cam {cam_before}->{cam_after} theater={theater} e79 modal={e79_modal} back={e79_back}",
        {"fractions": fractions, "chips": chips},
    )

    # ---- A81: rail in line batch (0 new draws), PiP on Canvas 2D hidden in theater, ripples/dust.
    # The reference frame already has one ping: its spire cone is the existing batched pass #18 (skipped while no
    # ping exists). A second ping then adds only juice (shock ripple, quarry dust), which must add 0 draws.
    page.evaluate(
        """() => {
      const r = window.__nmb.renderer; r.zoom = r.targetZoom = 0.10;
      const e = window.__nmb.getEngine(); const core = e.bivouacs[0];
      e.placePing(core.x - 0.02, core.y);
    }"""
    )
    harness.render_frames(page, count=8, min_step_ms=20)
    draws_ref = get_renderer_stats(page).get("drawCalls", -1)
    pip_vis = page.evaluate("() => !document.getElementById('pipCanvas').hidden")
    page.evaluate(
        """() => {
      const e = window.__nmb.getEngine();
      const core = e.bivouacs[0];
      e.placePing(core.x + 0.02, core.y);
      e.m25.presence.quarryDepth[512] = 6;
    }"""
    )
    harness.render_frames(page, count=8, min_step_ms=20)
    draws_juice = get_renderer_stats(page).get("drawCalls", -1)
    page.keyboard.press("h")
    harness.render_frames(page, count=6, min_step_ms=40)
    pip_theater = page.evaluate("() => !document.getElementById('pipCanvas').hidden")
    page.keyboard.press("h")
    harness.render_frames(page, count=4, min_step_ms=20)
    ok81 = (
        pip_vis and not pip_theater
        and 0 < draws_juice <= 20 and draws_juice == draws_ref
    )
    harness.record(
        "M4-A81-RAIL-PIP-JUICE",
        ok81,
        f"pipVisible={pip_vis} pipInTheater={pip_theater} draws before={draws_ref} with juice={draws_juice}",
    )

    # ---- A77 (M4 part): F9 profiler adds 0 draws, shows tier, GPU N/A fallback, audio voices.
    # Freeze sim stepping across the 3 snapshots so unrelated entity spawns cannot race with draw equality.
    page.evaluate("() => { const e = window.__nmb.getEngine(); e.__e2eOrigStep = e.step; e.step = () => {}; }")
    harness.render_frames(page, count=2, min_step_ms=20)
    draws_closed = get_renderer_stats(page).get("drawCalls", -1)
    page.evaluate("() => window.__e2eClearHudTexts()")
    page.keyboard.press("F9")
    harness.render_frames(page, count=6, min_step_ms=20)
    texts = m4_hud_texts(page)
    draws_open = get_renderer_stats(page).get("drawCalls", -1)
    page.keyboard.press("F9")
    harness.render_frames(page, count=4, min_step_ms=20)
    draws_closed2 = get_renderer_stats(page).get("drawCalls", -1)
    page.evaluate("() => { const e = window.__nmb.getEngine(); if (e.__e2eOrigStep) { e.step = e.__e2eOrigStep; delete e.__e2eOrigStep; } }")
    gpu_line = next((t for t in texts if "GPU:" in t), "")
    tier_line = next((t for t in texts if t.startswith("TIER ")), "")
    voice_line = next((t for t in texts if "/14 VOICES" in t), "")
    ok77 = (
        draws_closed == draws_open == draws_closed2
        and bool(tier_line) and bool(gpu_line) and bool(voice_line)
    )
    harness.record(
        "M4-A77-F9-PROFILER",
        ok77,
        f"draws closed={draws_closed} open={draws_open} closed again={draws_closed2} "
        f"tier='{tier_line}' gpu='{gpu_line}' voices='{voice_line}'",
    )

    # ---- A62: spatial acoustics: <= 14 voices, no NaN gains, mute and tab-blur recovery.
    audio = page.evaluate(
        """async () => {
      const a = window.__nmb.audio;
      const out = { voicesMax: 0, nan: false, muteOk: true, blurOk: true };
      if (a.unlock) { try { await a.unlock(); } catch (_) {} }
      const e = window.__nmb.getEngine();
      for (let i = 0; i < 40; i++) {
        e.step(0.1);
        await window.__e2eRenderFrames(1, 16);
        out.voicesMax = Math.max(out.voicesMax, a.activeSfxVoices || 0);
      }
      const gains = [a.master, a.sfxBus, a.reverbWet, a.musicBus].filter(Boolean).map((g) => g.gain && g.gain.value);
      out.nan = gains.some((v) => typeof v === 'number' && !Number.isFinite(v));
      a.setMuted?.(true); await window.__e2eRenderFrames(3, 16);
      a.setMuted?.(false); await window.__e2eRenderFrames(3, 16);
      a.setSuspended?.(true); await window.__e2eRenderFrames(3, 16);
      a.setSuspended?.(false); await window.__e2eRenderFrames(3, 16);
      const after = [a.master, a.sfxBus, a.reverbWet, a.musicBus].filter(Boolean).map((g) => g.gain && g.gain.value);
      out.recoverNan = after.some((v) => typeof v === 'number' && !Number.isFinite(v));
      out.voicesAfter = a.activeSfxVoices || 0;
      return out;
    }"""
    )
    ok62 = audio["voicesMax"] <= 14 and not audio["nan"] and not audio["recoverNan"] and audio["voicesAfter"] <= 14
    harness.record("M4-A62-ACOUSTICS", ok62, f"audio={audio}")

    # ---- A61: time-lapse history <= 512 KB, plays in Introspection with 0 new draws; chase cam V.
    page.evaluate(
        """async () => {
      const e = window.__nmb.getEngine();
      // 300 s of sim crosses the window end. A player answers the decisions that pause the sim (miracle, collapse: R36d)
      // and the Introspection dialog; Auto-Cycle (the player toggle) does the Introspection part. Without this, a dialog
      // stays open and blocks V.
      document.getElementById('btnAutoCycle').click();
      for (let k = 0; k < 20; k++) {
        for (let i = 0; i < 150; i++) {
          if (e.miraclePrompt) e.resolveMiracleChoice('archive');
          if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
          e.step(0.1);
        }
        await window.__e2eRenderFrames(1, 16);
      }
      await window.__e2eRenderFrames(3, 16);
      document.getElementById('btnAutoCycle').click();
      await window.__e2eRenderFrames(3, 16);
    }"""
    )
    tl = page.evaluate(
        """() => {
      const tl = window.__nmb.m25Hud.state.timeLapse;
      let bytes = 0;
      for (const f of tl.frames) bytes += f.rle.length;
      return { frames: tl.frames.length, bytes };
    }"""
    )
    page.keyboard.press("v")
    harness.render_frames(page, count=10, min_step_ms=30)
    chase = page.evaluate("() => window.__nmb.m25Hud.state.chaseCam.mode")
    page.keyboard.press("Escape")  # release: 1.2 s hold, then a smooth ease (E70)
    zoom_trace = page.evaluate(
        """async () => {
      const r = window.__nmb.renderer;
      const zs = [];
      for (let i = 0; i < 30; i++) { await window.__e2eRenderFrames(1, 50); zs.push([r.camLon, r.camLat]); }
      return zs;
    }"""
    )
    max_jump = 0.0
    for a, b in zip(zoom_trace, zoom_trace[1:]):
        max_jump = max(max_jump, abs(b[0] - a[0]) + abs(b[1] - a[1]))
    draws_pre_intro = get_renderer_stats(page).get("drawCalls", -1)
    page.evaluate("() => { const e = window.__nmb.getEngine(); if (e._enterIntrospection) e._enterIntrospection(); }")
    harness.render_frames(page, count=10, min_step_ms=40)
    intro = page.evaluate(
        """() => {
      const c = document.getElementById('timeLapseCanvas');
      const ph = document.querySelector('#m25IntroExtra svg');
      return { canvas: Boolean(c && !c.closest('[hidden]')), phylogeny: Boolean(ph) };
    }"""
    )
    harness.capture(page, "m4_introspection_timelapse.png")
    draws_intro = get_renderer_stats(page).get("drawCalls", -1)
    ok61 = (
        tl["frames"] >= 10 and tl["bytes"] <= 524288
        and chase in ("tracking", "holding", "releasing")
        and max_jump < 0.5
        and intro["canvas"] and intro["phylogeny"]
        and 0 < draws_intro <= 20 and draws_intro <= draws_pre_intro
    )
    harness.record(
        "M4-A61-TIMELAPSE-CHASE",
        ok61,
        f"history={tl} chaseMode={chase} maxCamStep={round(max_jump, 4)} intro={intro} "
        f"draws pre={draws_pre_intro} intro={draws_intro}",
    )

    # ---- A80 (UI part): live pure-SVG phylogeny tree in Introspection.
    harness.record("M4-A80-PHYLOGENY-SVG", bool(intro["phylogeny"]), f"phylogeny svg={intro['phylogeny']}")

    # ---- A75: codex unlocks on first encounter, no toast while a modal is open (E86), STE text + inline SVG.
    codex_modal = page.evaluate(
        """async () => {
      const e = window.__nmb.getEngine();
      e.m25.presence.quarryDepth[700] = 4;
      await window.__e2eRenderFrames(12, 30);
      const st = window.__nmb.m25Hud.state;
      return { unlocked: st.codex.unlocked.slice(), toastShown: !document.getElementById('m25Toast').hidden };
    }"""
    )
    page.evaluate("() => { const e = window.__nmb.getEngine(); e.phase = 'accumulation'; document.getElementById('modalIntrospection').hidden = true; }")
    harness.render_frames(page, count=6, min_step_ms=30)
    page.keyboard.press("k")
    harness.render_frames(page, count=3, min_step_ms=20)
    codex_open = page.evaluate(
        """() => {
      const d = document.getElementById('m25Codex');
      return { open: !d.hidden, svg: d.querySelectorAll('svg').length, text: d.textContent,
        external: d.innerHTML.replace(/http:\\/\\/www\\.w3\\.org\\/2000\\/svg/g, '').includes('http') };
    }"""
    )
    page.keyboard.press("k")
    ok75 = (
        "quarry" in codex_modal["unlocked"]
        and not codex_modal["toastShown"]
        and codex_open["open"] and codex_open["svg"] >= 1
        and not codex_open["external"]
        and codex_open["text"] == codex_open["text"].upper()
    )
    harness.record(
        "M4-A75-CODEX",
        ok75,
        f"unlocked={codex_modal['unlocked']} toastDuringModal={codex_modal['toastShown']} "
        f"drawer open={codex_open['open']} svg={codex_open['svg']} external={codex_open['external']}",
    )

    # ---- A47: progressive disclosure classes, zoom LOD class, audio cap at 4x, birth focus never stuck.
    disc = page.evaluate(
        """async () => {
      const api = window.__nmb;
      const e = api.getEngine();
      const r = api.renderer;
      const b = document.body.classList;
      const early = { fc: b.contains('m25-show-fc'), avatar: b.contains('m25-show-avatar') };
      r.zoom = r.targetZoom = 0.7;
      await window.__e2eRenderFrames(12, 30);
      const orbit = b.contains('m25-lod-orbit');
      r.zoom = r.targetZoom = 0.10;
      e.setSpeed(4);
      let voicesMax = 0;
      for (let i = 0; i < 30; i++) {
        e.step(0.1);
        await window.__e2eRenderFrames(1, 16);
        voicesMax = Math.max(voicesMax, api.audio.activeSfxVoices || 0);
      }
      e.setSpeed(1);
      e.m25.coop.avAlive[0] = 1;
      await window.__e2eRenderFrames(2, 16);
      const scaleBirth = api.m25Hud.simScale();
      await window.__e2eRenderFrames(200, 20);
      const scaleAfter = api.m25Hud.simScale();
      return { early, orbit, voicesMax, scaleBirth, scaleAfter };
    }"""
    )
    ok47 = (
        disc["orbit"] and disc["voicesMax"] <= 14
        and abs(disc["scaleBirth"] - 0.10) < 1e-9 and disc["scaleAfter"] == 1
    )
    # R58 causal telemetry: the 4 lines render ALL CAPS, one line each, with 0 px overflow at 1280 and 1440 px.
    # The sheet is shown by hand and the HUD hook run directly, so the sim phase and window stay untouched.
    tele = {}
    for width in (1280, 1440):
        page.set_viewport_size({"width": width, "height": 720 if width == 1280 else 900})
        tele[width] = page.evaluate(
            """() => {
          const modal = document.getElementById('modalIntrospection');
          const wasHidden = modal.hidden;
          modal.hidden = false;
          window.__nmb.m25Hud.onIntrospectionOpen();
          const items = [...document.querySelectorAll('#m25IntroTele li')];
          const ul = document.getElementById('m25IntroTele');
          const out = {
            ids: items.map((li) => li.dataset.tele),
            texts: items.map((li) => li.textContent),
            upper: items.every((li) => li.textContent === li.textContent.toUpperCase()),
            oneLine: items.every((li) => li.getBoundingClientRect().height <= 18),
            clean: items.every((li) => !/NaN|UNDEFINED|INFINITY/i.test(li.textContent)),
            overflowPx: Math.max(
              0,
              document.documentElement.scrollWidth - window.innerWidth,
              ul ? ul.scrollWidth - ul.clientWidth : 0,
              modal.scrollWidth - modal.clientWidth
            )
          };
          modal.hidden = wasHidden;
          return out;
        }"""
        )
    page.set_viewport_size({"width": 1280, "height": 720})
    tele_ok = all(
        t["ids"] == ["coherence", "choirs", "engines", "avatar"] and t["upper"] and t["oneLine"]
        and t["clean"] and t["overflowPx"] == 0
        for t in tele.values()
    )
    harness.record(
        "M4-A47-DISCLOSURE-LOD-BIRTH",
        ok47 and tele_ok,
        f"{disc} telemetry={tele}",
    )

    # ---- A61-HW / R62-HW: 5-tier selector persisted in localStorage, config, save and replay.
    page.evaluate("() => document.getElementById('btnNewWorld').click()")
    harness.render_frames(page, count=4, min_step_ms=20)
    options = page.evaluate("() => [...document.querySelectorAll('#cfgHwTier option')].map((o) => o.value)")
    page.select_option("#cfgHwTier", "Mid")
    tier = page.evaluate(
        """() => {
      const api = window.__nmb;
      const cfg = api.m25Hud.newWorldConfig({ m25: true });
      return {
        stored: localStorage.getItem('nmb-hw-tier-v1'),
        active: api.renderer.m25ux.activeTier.tier,
        cfgTier: cfg.hwTier, cfgMax: cfg.maxProbes,
        note: document.getElementById('hwTierNote').textContent
      };
    }"""
    )
    page.evaluate("() => document.getElementById('btnCancelWorld').click()")
    bind_m25_engine(page, harness, seed=515151)
    saved = page.evaluate(
        """() => {
      const e = window.__nmb.getEngine();
      const back = e.constructor.safeLoad(e.serialize());
      return { tier: e.config.hwTier, maxProbes: e.config.maxProbes, loadedTier: back && back.config ? back.config.hwTier : null };
    }"""
    )
    page.evaluate("() => document.getElementById('btnNewWorld').click()")
    harness.render_frames(page, count=4, min_step_ms=20)
    with page.expect_download(timeout=15000) as dl_info:
        page.click("#btnReplayExport")
    replay_path = dl_info.value.path()
    replay_text = Path(replay_path).read_text(encoding="utf-8") if replay_path else "{}"
    replay = json.loads(replay_text)
    replay_tier = replay.get("hwTier") or replay.get("config", {}).get("hwTier")
    ok_tier = (
        options == ["AUTO", "Low", "Mid", "High", "Ultra", "Max"]
        and tier["stored"] == "Mid" and tier["active"] == "Mid"
        and tier["cfgTier"] == "Mid" and tier["cfgMax"] == 65535
        and saved["tier"] == "Mid" and saved["maxProbes"] == 65535 and saved["loadedTier"] == "Mid"
        and replay_tier == "Mid"
    )
    harness.record(
        "M4-R62HW-TIER-SELECTOR",
        ok_tier,
        f"options={options} tier={tier} saved={saved} replayTier={replay_tier}",
    )

    # ---- A76: replay export <= 25 KB, isolated playback 1x-8x, E87 notice, E88 live save untouched.
    save_key_val = page.evaluate(
        """() => { const out = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out[k] = localStorage.getItem(k); } return out; }"""
    )
    page.set_input_files("#replayFile", replay_path)
    # polling=50: make_init_script pauses window.requestAnimationFrame, so Playwright's default
    # polling="raf" deadlocks whenever File.text().then(startReplay) finishes after the first check.
    page.wait_for_function("() => window.__nmb.m25Hud.replayActive()", polling=50, timeout=10000)
    hashes = page.evaluate(
        """async () => {
      const hud = window.__nmb.m25Hud;
      const out = [];
      for (const s of [1, 2, 4, 8]) {
        document.querySelector(`#m25ReplayBar [data-replay-speed="${s}"]`).click();
        await window.__e2eRenderFrames(6, 16);
        out.push(hud.state.player.speed);
      }
      return { speeds: out, theater: window.__nmb.renderer.theaterMode, liveUntouched: window.__nmb.getEngine() !== hud.state.player.engine };
    }"""
    )
    page.click("#m25ReplayBar [data-replay-act='exit']")
    harness.render_frames(page, count=4, min_step_ms=20)
    save_after = page.evaluate(
        """() => { const out = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out[k] = localStorage.getItem(k); } return out; }"""
    )
    page.evaluate("() => document.getElementById('btnNewWorld').click()")
    harness.render_frames(page, count=3, min_step_ms=20)
    bad = Path(harness.out_dir) / "m4_bad_version.nmb-replay.json"
    bad.write_text(json.dumps({"kind": "nmb-replay", "m25Version": 999, "seed": 1, "inputs": []}), encoding="utf-8")
    page.set_input_files("#replayFile", str(bad))
    harness.render_frames(page, count=4, min_step_ms=20)
    notice = page.evaluate("() => document.getElementById('replayNotice').textContent")
    still_live = page.evaluate("() => !window.__nmb.m25Hud.replayActive()")
    page.evaluate("() => document.getElementById('btnCancelWorld').click()")
    ok76 = (
        len(replay_text.encode("utf-8")) <= 25 * 1024
        and hashes["speeds"] == [1, 2, 4, 8]
        and hashes["theater"] and hashes["liveUntouched"]
        and save_after == save_key_val
        and bool(notice) and still_live
    )
    harness.record(
        "M4-A76-REPLAY",
        ok76,
        f"bytes={len(replay_text.encode('utf-8'))} speeds={hashes} storageUnchanged={save_after == save_key_val} "
        f"notice='{notice}' liveAfterBadFile={still_live}",
    )

    # ---- A73: chronicle SVG sparklines + JSON card (short run, no NaN, no personal data).
    page.evaluate("() => { const e = window.__nmb.getEngine(); e.phase = 'core_reset'; }")
    harness.render_frames(page, count=10, min_step_ms=30)
    chron = page.evaluate(
        """() => {
      const box = document.getElementById('m25Chronicle');
      if (!box) return { built: false };
      const html = box.innerHTML;
      return { built: true, svg: box.querySelectorAll('svg polyline, svg path').length, nan: /NaN|Infinity/.test(html),
        external: html.replace(/http:\\/\\/www\\.w3\\.org\\/2000\\/svg/g, '').includes('http') };
    }"""
    )
    card: dict[str, Any] = {}
    if chron.get("built"):
        with page.expect_download(timeout=15000) as dl2:
            page.click("#btnChronicleExport")
        p2 = dl2.value.path()
        card_text = Path(p2).read_text(encoding="utf-8") if p2 else "{}"
        card = json.loads(card_text)
    allowed = {"kind", "m25Version", "seed", "mutators", "windows", "simSeconds", "peakProbes",
               "finalTerritory", "samples", "milestones"}
    ok73 = (
        chron.get("built", False) and chron.get("svg", 0) >= 1 and not chron.get("nan", True)
        and not chron.get("external", True)
        and bool(card) and set(card.keys()) <= allowed
        and "NaN" not in json.dumps(card)
    )
    harness.record("M4-A73-CHRONICLE", ok73, f"chronicle={chron} cardKeys={sorted(card.keys())}")
    harness.capture(page, "m4_chronicle.png")

    # ---- A42: prefers-reduced-motion: chase cam snaps (no camera animation > 600 ms), conquest quantized.
    bind_m25_engine(page, harness, seed=616161)
    page.emulate_media(reduced_motion="reduce")
    harness.render_frames(page, count=4, min_step_ms=20)
    rm = page.evaluate(
        """async () => {
      const api = window.__nmb;
      const r = api.renderer;
      const out = { flag: Boolean(r.m25ux.reducedMotion) };
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' }));
      const t0 = performance.now();
      let settled = -1;
      for (let i = 0; i < 40; i++) {
        await window.__e2eRenderFrames(1, 20);
        if (Math.abs(r.zoom - r.targetZoom) < 1e-4 && settled < 0) settled = performance.now() - t0;
      }
      out.settleMs = settled;
      out.chaseReduced = Boolean(api.m25Hud.state.chaseCam.reducedMotion);
      return out;
    }"""
    )
    page.emulate_media(reduced_motion="no-preference")
    ok42 = rm["flag"] and rm["chaseReduced"] and 0 <= rm["settleMs"] <= 600
    harness.record("M4-A42-REDUCED-MOTION", ok42, f"reducedMotion={rm}")


def parse_args() -> argparse.Namespace:
    """Parse CLI arguments matching M2/M3 visual E2E conventions."""
    p = argparse.ArgumentParser(description="M2.5 Playwright WebGL2 Visual E2E Matrix (A77)")
    p.add_argument("--target", choices=("server", "bundle"), default="server")
    p.add_argument("--bundle", "--bundle-path", dest="bundle", default=DEFAULT_BUNDLE)
    p.add_argument("--bundle-via-http", action="store_true")
    p.add_argument("--out-dir", default=DEFAULT_OUT_DIR)
    p.add_argument("--seed", type=int, default=424242424)
    p.add_argument("--no-fail-fast", action="store_true")
    p.add_argument("--verbose", action="store_true")
    p.add_argument("--report-json", default="")
    p.add_argument(
        "--suite",
        choices=("all", "matrix", "m4"),
        default="all",
        help="matrix: golden-frame matrix only; m4: M2.5 M4 UX rows only",
    )
    return p.parse_args()


def main() -> int:
    args = parse_args()
    repo_root = Path(__file__).resolve().parent.parent
    harness = M25VisualHarness(args)
    browser_args = load_browser_args(repo_root)

    server: EphemeralHTTPServer | None = None
    server_thread: threading.Thread | None = None
    url = ""
    allowed_origin = ""

    try:
        if args.target == "server":
            handler = functools.partial(QuietStaticHandler, directory=str(repo_root))
            server = EphemeralHTTPServer(("127.0.0.1", 0), handler)
            port = server.server_address[1]
            server_thread = threading.Thread(target=server.serve_forever, daemon=True)
            server_thread.start()
            allowed_origin = f"http://127.0.0.1:{port}"
            url = f"{allowed_origin}/v2.html"
        else:
            bundle_path = Path(args.bundle).resolve()
            if not bundle_path.exists():
                raise FileNotFoundError(f"Bundle not found: {bundle_path}")
            if args.bundle_via_http:
                handler = functools.partial(QuietStaticHandler, directory=str(bundle_path.parent))
                server = EphemeralHTTPServer(("127.0.0.1", 0), handler)
                port = server.server_address[1]
                server_thread = threading.Thread(target=server.serve_forever, daemon=True)
                server_thread.start()
                allowed_origin = f"http://127.0.0.1:{port}"
                url = f"{allowed_origin}/{bundle_path.name}"
            else:
                url = bundle_path.as_uri()
                allowed_origin = ""

        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, args=browser_args)
            context = browser.new_context(viewport={"width": 1280, "height": 720}, accept_downloads=True)
            context.add_init_script(make_init_script(args.seed))
            # No nmb.renderScale / nmb.maxFrameDt pins (S4, 2026-12-12): the rows run at the game's own adaptive render scale
            # and frame cap; measured max biome centre luma 0.246 (limit 0.34), same pass set as with the pins.
            page = context.new_page()
            attach_listeners(page, harness, allowed_origin)
            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.wait_for_function("() => Boolean(window.__nmb && window.__nmb.renderer)", polling=50, timeout=30000)
            harness.render_frames(page, count=6, min_step_ms=20)
            try:
                if args.suite in ("all", "matrix"):
                    run_visual_matrix(page, harness)
                if args.suite in ("all", "m4"):
                    run_m4_ux_matrix(page, harness)
            except FailFastAbort as abort_exc:
                harness.log(f"Fail-fast abort: {abort_exc}")
            browser.close()
    except Exception as exc:  # pylint: disable=broad-exception-caught
        harness.errors["exceptions"].append(f"{type(exc).__name__}: {exc}")
    finally:
        if server is not None:
            server.shutdown()
            server.server_close()

    all_passed = (
        len(harness.checks) > 0
        and all(c["passed"] for c in harness.checks)
        and len(harness.errors["exceptions"]) == 0
    )
    report = {
        "status": "PASS" if all_passed else "FAIL",
        "target": args.target,
        "url": url,
        "elapsed_sec": round(time.monotonic() - harness.t0, 2),
        "passed": sum(1 for c in harness.checks if c["passed"]),
        "failed": sum(1 for c in harness.checks if not c["passed"]),
        "total": len(harness.checks),
        "checks": harness.checks,
        "metrics": harness.metrics,
        "errors": harness.errors,
        "horiz_violations": harness.horiz_violations,
    }
    out_json = json.dumps(report, indent=2)
    sys.stdout.write(out_json + "\n")
    sys.stdout.flush()
    if args.report_json:
        report_path = Path(args.report_json)
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(out_json + "\n", encoding="utf-8")
    return 0 if all_passed else 1


if __name__ == "__main__":
    sys.exit(main())
