#!/usr/bin/env python3
"""Playwright Chromium 1280x720 WebGL2 SwiftShader Visual E2E for Milestone 3 (A28).

Verifies No More Beyond Phase B (R37-R43, E30-E32, A28) across both local HTTP server
(`v2.html`) and standalone single-file bundle (`/tmp/nmb_playable_m3.html`),
emitting pure JSON on stdout.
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
    "NMB_M3_BUNDLE_PATH",
    str(Path(tempfile.gettempdir()) / "nmb_playable_m3.html"),
)
DEFAULT_OUT_DIR = os.environ.get(
    "NMB_M3_OUT_DIR",
    str(Path(tempfile.gettempdir()) / "m3_verify_screenshots"),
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


class M3VisualHarness:
    """State tracker, screenshot analyzer, and assertion recorder for A28."""

    def __init__(self, args: argparse.Namespace) -> None:
        self.args = args
        self.out_dir = Path(args.out_dir)
        self.out_dir.mkdir(parents=True, exist_ok=True)
        self.t0 = time.monotonic()
        self.checks: list[dict[str, Any]] = []
        self.screenshots: dict[str, dict[str, Any]] = {}
        self.metrics: dict[str, Any] = {"draw_calls": {}, "perf": {}}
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
        """Capture PNG screenshot and compute basic visual non-blank metrics."""
        path = self.out_dir / name
        page.screenshot(path=str(path), timeout=45000)
        raw = path.read_bytes()
        info: dict[str, Any] = {
            "path": str(path),
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest()[:16],
        }
        if Image is not None and ImageStat is not None:
            with Image.open(path) as img:
                rgb = img.convert("RGB")
                stat = ImageStat.Stat(rgb)
                info["stddev_mean"] = round(sum(stat.stddev) / 3.0, 2)
                thumb = rgb.resize((160, 90))
                pixels = (
                    thumb.get_flattened_data()
                    if hasattr(thumb, "get_flattened_data")
                    else thumb.getdata()
                )
                info["unique_colors"] = len(set(pixels))
        self.screenshots[name] = info
        return info


def attach_listeners(page: Page, harness: M3VisualHarness, allowed_origin: str) -> None:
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


def run_m3v_01_boot_planet(page: Page, harness: M3VisualHarness) -> None:
    """M3V-01: Boot, WebGL2 active, Planet GPU draws <= 20, non-blank canvas."""
    harness.render_frames(page, 6)
    page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          if ((e.phase === 'intro' || e.phase === 'orientation') && typeof e.skipIntro === 'function') e.skipIntro();
          for (let i = 0; i < 80 && e.phase === 'contemplation'; i++) e.step(0.1);
          const md = document.getElementById('modalDirective');
          if (md) md.hidden = true;
          e.phase = 'accumulation';
          e.step(0.1);
        }"""
    )
    harness.render_frames(page, 5)
    boot = page.evaluate(
        """() => {
          const e = window.__nmb && window.__nmb.getEngine();
          const r = window.__nmb && window.__nmb.renderer;
          const c = document.getElementById('gameCanvas');
          const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
          return {
            hasEngine: Boolean(e),
            hasRenderer: Boolean(r),
            hasSpaceRenderer: Boolean(r && r.spaceRenderer),
            hasGl: Boolean(gl),
            planetDrawCalls: r ? r.lastDrawCalls : 0,
            spaceUnlocked: Boolean(e && e.space && e.space.unlocked),
          };
        }"""
    )
    shot = harness.capture(page, "m3_01_planet_boot.png")
    harness.check_overflow(page, "planet_boot")
    harness.metrics["draw_calls"]["planet_boot"] = int(boot["planetDrawCalls"])
    non_blank = shot.get("stddev_mean", 10.0) >= 4.0 and shot.get("unique_colors", 20) >= 12
    ok = (
        boot["hasEngine"]
        and boot["hasRenderer"]
        and boot["hasSpaceRenderer"]
        and boot["hasGl"]
        and 1 <= boot["planetDrawCalls"] <= 20
        and not boot["spaceUnlocked"]
        and non_blank
    )
    harness.record(
        "M3V-01",
        ok,
        f"Planet WebGL2 boot, draws={boot['planetDrawCalls']} (<=20), non_blank={non_blank}",
        {**boot, "shot": shot},
    )


def run_m3v_02_handoff_and_dyson_zero(page: Page, harness: M3VisualHarness) -> None:
    """M3V-02: Phase A -> B launch handoff, Star System topology & E32 '—' Dyson HUD at 0."""
    handoff = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          e.windowNum = 8;
          e.convergenceState = 'converged';
          e.convergenceRoute = 'metabolic';
          const snap = e.commitSpaceLaunch();
          return {
            hasSnap: Boolean(snap),
            route: snap ? snap.route : null,
            unlocked: Boolean(e.space && e.space.unlocked),
            bodiesCount: e.space && e.space.bodies ? e.space.bodies.length : 0,
            mineables: e.space && e.space.bodies
              ? e.space.bodies.filter(b => b.kind === 'asteroid' || b.kind === 'moon').length : 0,
            rivals: e.space && e.space.bodies
              ? e.space.bodies.filter(b => b.kind === 'rival').length : 0,
            hasHomeDriver: Boolean(e.space && e.space.bodies && e.space.bodies[0] && e.space.bodies[0].hasMassDriver),
            routeBonusApplied: e.space && e.space.phaseB ? e.space.phaseB.routeBonusApplied : null,
          };
        }"""
    )
    harness.render_frames(page, 10)  # at least 200 ms: the HUD refreshes every 125 ms (src/main.js, uiAccum)
    dyson_hud = page.evaluate(
        """() => {
          const wrap = document.getElementById('hudDyson');
          const val = document.getElementById('hudDysonVal');
          const opt = document.getElementById('hudDysonOpt');
          return {
            visible: Boolean(wrap && !wrap.hidden),
            valText: val ? val.textContent.trim() : '',
            optText: opt ? opt.textContent.trim() : '',
          };
        }"""
    )
    ok = (
        handoff["hasSnap"]
        and handoff["unlocked"]
        and 8 <= handoff["mineables"] <= 12
        and 4 <= handoff["rivals"] <= 6
        and handoff["hasHomeDriver"]
        and handoff["routeBonusApplied"] == "metabolic"
        and dyson_hud["visible"]
        and dyson_hud["valText"] == "—"
    )
    harness.record(
        "M3V-02",
        ok,
        f"Phase A->B launch ({handoff['routeBonusApplied']}), bodies={handoff['bodiesCount']} "
        f"(mine={handoff['mineables']}, riv={handoff['rivals']}), Dyson HUD='{dyson_hud['valText']}' (E32)",
        {"handoff": handoff, "dyson_hud": dyson_hud},
    )


def run_m3v_03_space_zoom_and_focus_switch(page: Page, harness: M3VisualHarness) -> None:
    """M3V-03: Zoom to System (altitude 4), Space GPU draws <= 24, non-blank canvas, zoom-back & focus switch."""
    page.evaluate(
        """() => {
          const r = window.__nmb.renderer;
          r.targetZoom = 1.45;
          r.zoom = 1.45;
        }"""
    )
    harness.render_frames(page, 6)
    space_info = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const r = window.__nmb.renderer;
          return {
            activeView: e.space ? e.space.activeView : null,
            spaceDrawCalls: r ? r.lastDrawCalls : 0,
            zoom: r ? r.zoom : 0,
          };
        }"""
    )
    shot_space = harness.capture(page, "m3_02_space_system_view.png")
    harness.check_overflow(page, "space_system_view")
    harness.metrics["draw_calls"]["space_system"] = int(space_info["spaceDrawCalls"])

    # Zoom back to Planet & verify Planet draws <= 20 + Hydrate/Dehydrate focus switch
    switch_info = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const r = window.__nmb.renderer;
          r.targetZoom = 0.28;
          r.zoom = 0.28;
          const rivalBody = e.space.bodies.find(b => b.kind === 'rival');
          let switchedOk = false;
          let backOk = false;
          if (rivalBody && typeof e.requestPlanetFocus === 'function') {
            const res1 = e.requestPlanetFocus(rivalBody.id);
            switchedOk = Boolean(res1 && e.space.focusedPlanetId === rivalBody.id);
            const res2 = e.requestPlanetFocus(0);
            backOk = Boolean(res2 && e.space.focusedPlanetId === 0);
          }
          const logLen = e.space.inputLog ? e.space.inputLog.length : 0;
          return { switchedOk, backOk, logLen };
        }"""
    )
    harness.render_frames(page, 5)
    planet_back_draws = int(page.evaluate("() => window.__nmb.renderer.lastDrawCalls"))
    harness.metrics["draw_calls"]["planet_return"] = planet_back_draws

    non_blank = (
        shot_space.get("stddev_mean", 10.0) >= 4.0
        and shot_space.get("unique_colors", 20) >= 12
    )
    ok = (
        space_info["activeView"] == "system"
        and 1 <= space_info["spaceDrawCalls"] <= 24
        and non_blank
        and switch_info["switchedOk"]
        and switch_info["backOk"]
        and switch_info["logLen"] >= 2
        and 1 <= planet_back_draws <= 20
    )
    harness.record(
        "M3V-03",
        ok,
        f"Space view draws={space_info['spaceDrawCalls']} (<=24), non_blank={non_blank}, "
        f"planet_return={planet_back_draws} (<=20), focus_log={switch_info['logLen']}",
        {
            "space_info": space_info,
            "switch_info": switch_info,
            "planet_back_draws": planet_back_draws,
            "shot": shot_space,
        },
    )


def run_m3v_04_maxload_space_systems(page: Page, harness: M3VisualHarness) -> None:
    """M3V-04: Relays, Patrols, O2S tools, Dyson progression & max-load Space draws <= 24."""
    sim_res = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const r = window.__nmb.renderer;
          r.targetZoom = 1.45;
          r.zoom = 1.45;
          e.buildLagrangeRelay(0.42, 0.42, 0, true);
          e.buildLagrangeRelay(-0.42, 0.35, 0, true);
          const b1 = e.getSpaceBody(1);
          if (b1) {
            b1.owner = 0;
            e.installMassDriver(1, 0);
          }
          e.createPatrolRoute({
            waypoints: [{ kind: 'body', id: 0 }, { kind: 'body', id: 1 }],
            squadTemplate: 'escort',
            standingRule: 'engage',
            faction: 0
          });
          e.space.o2s.orbitalEnergy = 100;
          const rivalBody = e.space.bodies.find(b => b.kind === 'rival');
          const rShade = rivalBody ? e.issueO2STool({
            tool: 'shade_array', targetBodyId: rivalBody.id, targetFaction: rivalBody.owner
          }) : { ok: false };
          const rRod = rivalBody ? e.issueO2STool({
            tool: 'kinetic_rod', targetBodyId: rivalBody.id, x: 0.1, y: -0.1
          }) : { ok: false };
          e.startDysonLatticeTrial();
          for (let i = 0; i < 400; i++) {
            e.phase = 'accumulation';
            e.phaseTime = 0;
            e.step(0.1);
          }
          const score = e.getDysonScoreSummary();
          const led = e.getMassLedgerSnapshot();
          return {
            shadeOk: Boolean(rShade && rShade.ok),
            rodOk: Boolean(rRod && rRod.ok),
            dysonMass: Number((led.dysonInvestedMass || 0).toFixed(2)),
            dysonPct: Number((score.dysonCoveragePct || 0).toFixed(2)),
            conservationDelta: Number(Math.abs(led.conservationDelta || 0).toExponential(2)),
            relays: e.space.relays.nodes.length,
            routes: e.space.patrols.routes.length,
          };
        }"""
    )
    harness.render_frames(page, 10)  # at least 200 ms: the HUD refreshes every 125 ms (src/main.js, uiAccum)
    max_draws = int(page.evaluate("() => window.__nmb.renderer.lastDrawCalls"))
    dyson_val_after = page.evaluate(
        "() => (document.getElementById('hudDysonVal')?.textContent || '').trim()"
    )
    shot_max = harness.capture(page, "m3_03_space_maxload.png")
    harness.check_overflow(page, "space_maxload")
    harness.metrics["draw_calls"]["space_maxload"] = max_draws
    non_blank = (
        shot_max.get("stddev_mean", 10.0) >= 4.0
        and shot_max.get("unique_colors", 20) >= 12
    )
    ok = (
        sim_res["shadeOk"]
        and sim_res["rodOk"]
        and sim_res["dysonMass"] > 0
        and sim_res["conservationDelta"] <= 1e-3
        and 1 <= max_draws <= 24
        and non_blank
        and dyson_val_after.endswith("%")
    )
    harness.record(
        "M3V-04",
        ok,
        f"Max-load Space draws={max_draws} (<=24), dysonHUD='{dyson_val_after}', "
        f"dysonMass={sim_res['dysonMass']}, delta={sim_res['conservationDelta']}",
        {**sim_res, "max_draws": max_draws, "dyson_val_after": dyson_val_after, "shot": shot_max},
    )


def run_m3v_05_cpu_budget(page: Page, harness: M3VisualHarness) -> None:
    """M3V-05: Measure p95 CPU+JS frame work (<= 8.0 ms) and avg sim step (< 2.0 ms)."""
    perf = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const r = window.__nmb.renderer;
          const samples = [];
          const N = 60;
          for (let i = 0; i < N; i++) {
            const t0 = performance.now();
            e.phase = 'accumulation';
            e.phaseTime = 0;
            e.step(0.1);
            e.getDysonScoreSummary();
            samples.push(performance.now() - t0);
          }
          samples.sort((a, b) => a - b);
          const p95Idx = Math.min(N - 1, Math.floor(N * 0.95));
          const avgMs = samples.reduce((s, v) => s + v, 0) / N;
          return {
            p95CpuMs: Number(samples[p95Idx].toFixed(3)),
            avgCpuMs: Number(avgMs.toFixed(3)),
            rendererFrameMs: Number((r.frameMs || 0).toFixed(3)),
            spaceDrawCalls: r ? r.lastDrawCalls : 0,
          };
        }"""
    )
    harness.metrics["perf"] = perf
    ok = perf["p95CpuMs"] <= 8.0 and perf["avgCpuMs"] < 2.0
    harness.record(
        "M3V-05",
        ok,
        f"Space p95 CPU+JS={perf['p95CpuMs']}ms (<=8.0ms), avg={perf['avgCpuMs']}ms (<2.0ms), "
        f"SwiftShader frameMs={perf['rendererFrameMs']}ms",
        perf,
    )


def run_m3v_06_global_invariants(harness: M3VisualHarness) -> None:
    """M3V-06: Zero console errors, page errors, external/failed requests, overflow."""
    counts = {
        "console": len(harness.errors["console"]),
        "page": len(harness.errors["page"]),
        "external_requests": len(harness.errors["external_requests"]),
        "failed_requests": len(harness.errors["failed_requests"]),
        "horiz_violations": len(harness.horiz_violations),
    }
    ok = all(v == 0 for v in counts.values())
    harness.record("M3V-06", ok, f"Global error/overflow counts={counts}", counts)


def start_server(directory: Path) -> tuple[EphemeralHTTPServer, threading.Thread, str]:
    """Start ephemeral HTTP server on 127.0.0.1:0."""
    handler = functools.partial(QuietStaticHandler, directory=str(directory))
    server = EphemeralHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, thread, f"http://127.0.0.1:{port}"


def parse_args(argv: list[str]) -> argparse.Namespace:
    """Parse CLI arguments."""
    p = argparse.ArgumentParser(description="Playwright Visual E2E for Milestone 3 (A28).")
    p.add_argument("--target", choices=("server", "bundle"), default="server")
    p.add_argument("--bundle-path", default=DEFAULT_BUNDLE)
    p.add_argument("--bundle-via-http", action="store_true")
    p.add_argument("--out-dir", default=DEFAULT_OUT_DIR)
    p.add_argument("--seed", type=int, default=424242424)
    p.add_argument("--no-fail-fast", action="store_true")
    p.add_argument("--verbose", action="store_true")
    p.add_argument("--report-json", default=None)
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Run all A28 visual E2E checks and print JSON report."""
    args = parse_args(sys.argv[1:] if argv is None else argv)
    repo_root = Path(__file__).resolve().parent.parent
    harness = M3VisualHarness(args)

    server: EphemeralHTTPServer | None = None
    allowed_origin = ""
    if args.target == "server":
        server, _, origin = start_server(repo_root)
        url = f"{origin}/v2.html"
        allowed_origin = origin
    else:
        bpath = Path(args.bundle_path).resolve()
        if not bpath.is_file():
            print(json.dumps({"status": "FAIL", "error": f"Bundle not found: {bpath}"}))
            return 1
        if args.bundle_via_http:
            server, _, origin = start_server(bpath.parent)
            url = f"{origin}/{bpath.name}"
            allowed_origin = origin
        else:
            url = bpath.as_uri()

    browser_args = load_browser_args(repo_root)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, args=browser_args)
            context = browser.new_context(viewport={"width": 1280, "height": 720})
            page = context.new_page()
            attach_listeners(page, harness, allowed_origin)
            page.add_init_script(make_init_script(args.seed))
            page.goto(url, wait_until="domcontentloaded", timeout=30_000)
            page.wait_for_function(
                "() => Boolean(window.__nmb && window.__nmb.getEngine && window.__nmb.renderer)",
                timeout=30_000,
            )

            try:
                run_m3v_01_boot_planet(page, harness)
                run_m3v_02_handoff_and_dyson_zero(page, harness)
                run_m3v_03_space_zoom_and_focus_switch(page, harness)
                run_m3v_04_maxload_space_systems(page, harness)
                run_m3v_05_cpu_budget(page, harness)
                run_m3v_06_global_invariants(harness)
            except FailFastAbort:
                pass
            finally:
                context.close()
                browser.close()
    except Exception as exc:  # pylint: disable=broad-exception-caught
        harness.errors["exceptions"].append(str(exc))
    finally:
        if server is not None:
            server.shutdown()
            server.server_close()

    passed_all = (
        bool(harness.checks)
        and all(c["passed"] for c in harness.checks)
        and not harness.errors["exceptions"]
    )
    report = {
        "status": "PASS" if passed_all else "FAIL",
        "target": args.target,
        "url": url,
        "elapsed_sec": round(time.monotonic() - harness.t0, 2),
        "checks": harness.checks,
        "metrics": harness.metrics,
        "errors": harness.errors,
        "horiz_violations": harness.horiz_violations,
    }
    if args.report_json:
        Path(args.report_json).write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if passed_all else 1


if __name__ == "__main__":
    raise SystemExit(main())
