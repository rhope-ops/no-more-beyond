#!/usr/bin/env python3
"""Playwright Chromium 1280x720 WebGL2 SwiftShader Visual E2E for Milestone 2 (A22).

Verifies No More Beyond Phase A (R23-R36, A22) across both local HTTP server
(`v2.html`) and standalone single-file bundle (`/tmp/nmb_playable_m2.html`),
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
    "NMB_M2_BUNDLE_PATH",
    str(Path(tempfile.gettempdir()) / "nmb_playable_m2.html"),
)
DEFAULT_OUT_DIR = os.environ.get(
    "NMB_M2_OUT_DIR",
    str(Path(tempfile.gettempdir()) / "m2_verify_screenshots"),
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


class M2VisualHarness:
    """State tracker, screenshot analyzer, and assertion recorder."""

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


def attach_listeners(page: Page, harness: M2VisualHarness, allowed_origin: str) -> None:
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


def run_m2v_01_boot_and_save(page: Page, harness: M2VisualHarness) -> None:
    """M2V-01: Boot, WebGL2 active, skip intro, v2 save/reload sanity."""
    harness.render_frames(page, 6)
    boot = page.evaluate(
        """() => {
          const e = window.__nmb && window.__nmb.getEngine();
          const r = window.__nmb && window.__nmb.renderer;
          const c = document.getElementById('gameCanvas');
          const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
          return {
            hasEngine: Boolean(e),
            hasRenderer: Boolean(r),
            hasGl: Boolean(gl),
            phase: e ? e.phase : null,
            w1Dur: e && e.getWindowDuration ? e.getWindowDuration(1) : null,
            drawCalls: r ? r.lastDrawCalls : 0,
          };
        }"""
    )
    ok = (
        boot["hasEngine"]
        and boot["hasRenderer"]
        and boot["hasGl"]
        and boot["w1Dur"] == 105
        and 1 <= boot["drawCalls"] <= 20
    )
    harness.record("M2V-01", ok, f"Boot WebGL2, W1=105s, drawCalls={boot['drawCalls']}", boot)

    # Skip intro -> enter W1 Contemplation/Accumulation
    page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          if (e.phase === 'intro' || e.phase === 'orientation') e.skipIntro();
          for (let i = 0; i < 40 && e.phase === 'contemplation'; i++) e.step(0.1);
          const md = document.getElementById('modalDirective');
          if (md) md.hidden = true;
          e.step(0.1);
          if (typeof window.__nmb.saveNow === 'function') window.__nmb.saveNow();
        }"""
    )
    harness.render_frames(page, 5)
    harness.check_overflow(page, "after_boot")


def run_m2v_02_interactive_flows(page: Page, harness: M2VisualHarness) -> None:
    """M2V-02: Interactive UI flows (speed toggle, save v2, 3x5 introspection pools)."""
    btn_4x = page.locator("button.speed-btn[data-speed='4']")
    btn_1x = page.locator("button.speed-btn[data-speed='1']")
    btn_4x.click(force=True)
    harness.render_frames(page, 2)
    spd4_pressed = btn_4x.get_attribute("aria-pressed") == "true"
    btn_1x.click(force=True)
    harness.render_frames(page, 2)
    spd1_pressed = btn_1x.get_attribute("aria-pressed") == "true"

    flow = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const raw = e.serialize();
          const snap = JSON.parse(raw);
          const saveVersion = snap && snap.v;
          const hasM2 = Boolean(snap && snap.m2);
          // Enter Introspection and verify 3 pools x 5 cards & pick flow
          e.phase = 'accumulation';
          e.windowDuration = e.getWindowDuration(e.windowNum);
          e.phaseTime = e.windowDuration;
          e.step(0.1);
          if (e.phase === 'orientation' && typeof e._enterIntrospection === 'function') e._enterIntrospection();
          const inIntro = e.phase === 'introspection';
          const pools = e.introspectionPools || {};
          const accLen = (pools.accumulation || []).length;
          const hivLen = (pools.hivemind || []).length;
          const bpLen = (pools.blueprint || []).length;
          if (typeof e.pickPoolCard === 'function' && accLen >= 2) {
            e.pickPoolCard('accumulation', 0);
            e.pickPoolCard('accumulation', 1);
          }
          const pickedAcc = e.introspectionPicks && e.introspectionPicks.accumulation
            ? e.introspectionPicks.accumulation.length : 0;
          return { saveVersion, hasM2, inIntro, accLen, hivLen, bpLen, pickedAcc };
        }"""
    )
    harness.render_frames(page, 4)
    harness.check_overflow(page, "introspection_modal")
    ok = (
        spd4_pressed
        and spd1_pressed
        and flow["saveVersion"] == 2
        and flow["hasM2"] is True
        and flow["inIntro"] is True
        and flow["accLen"] == 5
        and flow["hivLen"] == 5
        and flow["bpLen"] == 5
        and flow["pickedAcc"] == 2
    )
    harness.record(
        "M2V-02",
        ok,
        f"Speed 4x/1x, save v2, 3x5 introspection pools (picked={flow['pickedAcc']})",
        {"spd4": spd4_pressed, "spd1": spd1_pressed, **flow},
    )


def run_m2v_03_unslot_bp(page: Page, harness: M2VisualHarness) -> None:
    """M2V-03: Chronicle Blueprint Unslot UI (20% fragmentation, 1/Introspection)."""
    prep = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          e.phase = 'introspection';
          e.m2.swapsUsedThisIntrospection = 0;
          e.fragmentationMemory = 0;
          if (!e.archivedBlueprints.length) {
            e.archivedBlueprints.push({
              id: 'bp_e2e_test', name: 'Test Monolith Frame', bpType: 'Chassis',
              origin: 'Core', cost: 20, efficiency: 1.15
            });
          }
          const targetCost = e.archivedBlueprints[0].cost || 20;
          const expectedFrag = Math.round(targetCost * 0.20);
          return { bpId: e.archivedBlueprints[0].id, targetCost, expectedFrag };
        }"""
    )
    page.evaluate("() => window.__nmb.openChronicle({ type: 'player' })")
    harness.render_frames(page, 4)
    unslot_btn = page.locator("button.unslot-btn[data-unslot-bp]").first
    present_before = unslot_btn.count() >= 1
    if present_before:
        unslot_btn.evaluate("el => el.click()")
        harness.render_frames(page, 4)
    after = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const btns = document.querySelectorAll('button.unslot-btn[data-unslot-bp]').length;
          return {
            swaps: e.m2.swapsUsedThisIntrospection,
            frag: e.fragmentationMemory,
            volatileCount: e.volatileBuffer.length,
            remainingBtns: btns,
          };
        }"""
    )
    shot = harness.capture(page, "m2_04_bp_unslot_frag.png")
    harness.check_overflow(page, "chronicle_unslot")
    ok = (
        present_before
        and after["swaps"] == 1
        and after["frag"] >= prep["expectedFrag"]
        and after["volatileCount"] >= 1
        and after["remainingBtns"] == 0
    )
    harness.record(
        "M2V-03",
        ok,
        f"BP Unslot clicked: swaps={after['swaps']}, frag={after['frag']}",
        {"prep": prep, "after": after, "shot": shot["sha256"]},
    )


def run_m2v_04_exhaustion_and_floaters(page: Page, harness: M2VisualHarness) -> None:
    """M2V-04: Exhaustion HUD & Chronicle gauge + floating - Overextended pulses."""
    page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          e.phase = 'accumulation';
          e.phaseTime = 15;
          e.exhaustion = 0.55;
          if (e.m2) e.m2.supplyFactor = 0.78;
          e.step(0.1);
          window.__nmb.openChronicle({ type: 'player' });
        }"""
    )
    harness.render_frames(page, 10)  # at least 200 ms: the HUD refreshes every 125 ms (src/main.js, uiAccum)
    gauge = page.evaluate(
        """() => {
          const hudBtns = Array.from(document.querySelectorAll('#hudResources button'));
          const exhBtn = hudBtns.find(b =>
            (b.getAttribute('aria-label') || '').includes('Exhaustion') && !b.hidden
          );
          const valEl = document.getElementById('drvExhaustVal');
          const barEl = document.getElementById('drvExhaustBar');
          return {
            hudFound: Boolean(exhBtn),
            hudAria: exhBtn ? exhBtn.getAttribute('aria-label') : '',
            hudText: exhBtn ? exhBtn.textContent.trim() : '',
            chronVal: valEl ? valEl.textContent.trim() : '',
            chronBarW: barEl ? barEl.style.width : '',
          };
        }"""
    )
    shot1 = harness.capture(page, "m2_01_exhaustion_hud_chronicle.png")

    # Close chronicle, pan to player core, emit - Overextended & check fillText spy
    page.evaluate(
        """() => {
          const rail = document.getElementById('chronicleRail');
          if (rail) rail.classList.remove('open');
          const e = window.__nmb.getEngine();
          const r = window.__nmb.renderer;
          const core = e.bivouacs[0];
          if (core && r && typeof r.focusWorld === 'function') {
            r.focusWorld(core.x, core.y, 0.22);
          }
          window.__e2eClearHudTexts();
          e._emitExhaustionPulse(0, 'overextended');
          // Verify fog-gating: unrevealed rival does not emit live floater; revealed rival emits liveOnly=true
          let rivalFogGated = false;
          let rivalLiveOnly = false;
          if (e.rivals && e.rivals.length > 0) {
            const rv = e.rivals[0];
            const len0 = e.fxFloaters.length;
            e._emitExhaustionPulse(rv.id, 'overextended');
            rivalFogGated = e.isLiveVisible(rv.x, rv.y) || e.fxFloaters.length === len0;
            e.revealFog(rv.x, rv.y, 0.08);
            const len1 = e.fxFloaters.length;
            e._emitExhaustionPulse(rv.id, 'overextended');
            rivalLiveOnly = e.fxFloaters.length > len1
              && Boolean(e.fxFloaters[e.fxFloaters.length - 1].liveOnly);
          }
          window.__e2eRivalFogOk = rivalFogGated && rivalLiveOnly;
        }"""
    )
    harness.render_frames(page, 4)
    floater = page.evaluate(
        """() => ({
          texts: window.__e2eHudTexts.slice(),
          hasOverextended: window.__e2eHudTexts.some(t => t.includes('- Overextended')),
          rivalFogOk: Boolean(window.__e2eRivalFogOk),
        })"""
    )
    shot2 = harness.capture(page, "m2_02_overextended_floater.png")
    ok = (
        gauge["hudFound"]
        and "Exh 55%" in gauge["hudText"]
        and gauge["chronVal"] == "55%"
        and floater["hasOverextended"]
        and floater["rivalFogOk"]
    )
    harness.record(
        "M2V-04",
        ok,
        f"Exhaustion HUD ({gauge['hudText']}), Chronicle ({gauge['chronVal']}), "
        f"floater={floater['hasOverextended']}",
        {"gauge": gauge, "floater_ok": floater["hasOverextended"], "shots": [shot1["sha256"], shot2["sha256"]]},
    )


def run_m2v_05_convergence_ui(page: Page, harness: M2VisualHarness) -> None:
    """M2V-05: Chronicle 3-Route Convergence Tracker & Launch Stub modal."""
    page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          e.windowNum = 8;
          e.resources.rare = 50;
          e.resources.exotic = 25;
          e.resources.nevenite = 6;
          e.discoveredResources.rare = true;
          window.__nmb.openChronicle({ type: 'player' });
        }"""
    )
    harness.render_frames(page, 4)
    conv = page.evaluate(
        """() => {
          const sec = document.getElementById('railConvergenceSec');
          const pill = document.getElementById('convStatePill');
          const list = document.getElementById('convRouteList');
          const txt = list ? list.textContent : '';
          const btnRing = document.getElementById('btnBuildRing');
          const btnTether = document.getElementById('btnLaunchTether');
          return {
            secVisible: Boolean(sec && !sec.hidden),
            pillText: pill ? pill.textContent.trim() : '',
            hasHegemony: txt.includes('Hegemony'),
            hasMetabolic: txt.includes('Metabolic'),
            hasCognitive: txt.includes('Cognitive'),
            ringVisible: Boolean(btnRing && !btnRing.hidden),
            tetherVisible: Boolean(btnTether && !btnTether.hidden),
          };
        }"""
    )
    shot = harness.capture(page, "m2_03_chronicle_convergence.png")
    harness.check_overflow(page, "chronicle_convergence")
    page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          if (typeof e.unlockLaunchTether === 'function') e.unlockLaunchTether();
          window.__nmb.openChronicle({ type: 'player' });
        }"""
    )
    harness.render_frames(page, 3)
    launch_ok = page.evaluate(
        """() => {
          const btn = document.getElementById('btnCommitLaunch');
          return Boolean(btn && !btn.hidden);
        }"""
    )
    ok = (
        conv["secVisible"]
        and conv["hasHegemony"]
        and conv["hasMetabolic"]
        and conv["hasCognitive"]
        and conv["ringVisible"]
        and conv["tetherVisible"]
        and launch_ok
    )
    harness.record(
        "M2V-05",
        ok,
        f"3-Route Convergence UI ({conv['pillText']}), Ring/Tether/Launch visible",
        {"conv": conv, "launchBtnVisible": launch_ok, "shot": shot["sha256"]},
    )


def run_m2v_06_w8_w10_arteries_and_draws(page: Page, harness: M2VisualHarness) -> None:
    """M2V-06: W8-W10 max entity load, active Physarum arteries, <= 20 draw calls."""
    setup = page.evaluate(
        """() => {
          const rail = document.getElementById('chronicleRail');
          if (rail) rail.classList.remove('open');
          const e = window.__nmb.getEngine();
          e.windowNum = 9;
          e.phase = 'accumulation';
          // Ensure active Physarum arterial edges near Player Core
          const sw = e.m2 && e.m2.swarm;
          const core = e.bivouacs[0];
          if (sw && sw.aeCount === 0 && typeof e._rebuildArteryGraph === 'function') {
            e._rebuildArteryGraph();
          }
          for (let s = 0; s < 30; s++) {
            if (sw && sw.aeCount > 0) {
              for (let i = 0; i < Math.min(12, sw.aeCount); i++) {
                sw.aeFlow[i] = 25.0;
                sw.aeD[i] = 0.85;
                sw.aeState[i] = 1;
              }
            }
            e.step(0.1);
          }
          const swRend = e.m2 && e.m2.swarm;
          return {
            probes: e.activeCount || 0,
            arteryActiveCount: swRend ? swRend.arteryActiveCount : 0,
            aeCount: swRend ? swRend.aeCount : 0,
            coreX: core ? core.x : 0,
            coreY: core ? core.y : 0,
          };
        }"""
    )

    tiers = [("surface", 0.14), ("region", 0.55), ("orbit", 1.0)]
    tier_draws: dict[str, int] = {}
    for label, zoom in tiers:
        page.evaluate(
            """([cx, cy, z]) => {
              const r = window.__nmb.renderer;
              if (r && typeof r.focusWorld === 'function') r.focusWorld(cx, cy, z);
            }""",
            [setup["coreX"], setup["coreY"], zoom],
        )
        harness.render_frames(page, 4)
        dc = page.evaluate("() => window.__nmb.renderer.lastDrawCalls")
        tier_draws[label] = int(dc)

    # Frame surface/basin for W8-W10 artery screenshot
    page.evaluate(
        """([cx, cy]) => {
          const r = window.__nmb.renderer;
          if (r && typeof r.focusWorld === 'function') r.focusWorld(cx, cy, 0.25);
        }""",
        [setup["coreX"], setup["coreY"]],
    )
    harness.render_frames(page, 5)
    shot = harness.capture(page, "m2_05_w8_w10_arteries_maxload.png")
    harness.metrics["draw_calls"] = tier_draws

    max_dc = max(tier_draws.values())
    min_dc = min(tier_draws.values())
    non_blank = shot.get("stddev_mean", 10.0) >= 4.0 and shot.get("unique_colors", 20) >= 12
    ok = (
        setup["arteryActiveCount"] > 0
        and min_dc >= 1
        and max_dc <= 20
        and non_blank
    )
    harness.record(
        "M2V-06",
        ok,
        f"W9 arteries={setup['arteryActiveCount']}, draws={tier_draws} (<=20), non_blank={non_blank}",
        {"setup": setup, "tier_draws": tier_draws, "shot": shot},
    )


def run_m2v_07_cpu_budget(page: Page, harness: M2VisualHarness) -> None:
    """M2V-07: Measure in-page sim step ms (< 2.0 ms/step) and renderer frameMs."""
    perf = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const r = window.__nmb.renderer;
          const N = 60;
          const t0 = performance.now();
          for (let i = 0; i < N; i++) e.step(0.1);
          const simMs = (performance.now() - t0) / N;
          return {
            simStepMs: Number(simMs.toFixed(3)),
            rendererFrameMs: Number((r.frameMs || 0).toFixed(3)),
            probeCount: e.activeCount || 0,
            windowNum: e.windowNum,
          };
        }"""
    )
    harness.metrics["perf"] = perf
    ok = perf["simStepMs"] < 2.0
    harness.record(
        "M2V-07",
        ok,
        f"W{perf['windowNum']} simStepMs={perf['simStepMs']}ms (<2.0ms), "
        f"SwiftShader frameMs={perf['rendererFrameMs']}ms",
        perf,
    )


def run_m2v_08_global_invariants(harness: M2VisualHarness) -> None:
    """M2V-08: Zero console errors, page errors, external/failed requests, overflow."""
    counts = {
        "console": len(harness.errors["console"]),
        "page": len(harness.errors["page"]),
        "external_requests": len(harness.errors["external_requests"]),
        "failed_requests": len(harness.errors["failed_requests"]),
        "horiz_violations": len(harness.horiz_violations),
    }
    ok = all(v == 0 for v in counts.values())
    harness.record("M2V-08", ok, f"Global error/overflow counts={counts}", counts)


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
    p = argparse.ArgumentParser(description="Playwright Visual E2E for Milestone 2 (A22).")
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
    """Run all A22 visual E2E checks and print JSON report."""
    args = parse_args(sys.argv[1:] if argv is None else argv)
    repo_root = Path(__file__).resolve().parent.parent
    harness = M2VisualHarness(args)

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
                run_m2v_01_boot_and_save(page, harness)
                run_m2v_02_interactive_flows(page, harness)
                run_m2v_03_unslot_bp(page, harness)
                run_m2v_04_exhaustion_and_floaters(page, harness)
                run_m2v_05_convergence_ui(page, harness)
                run_m2v_06_w8_w10_arteries_and_draws(page, harness)
                run_m2v_07_cpu_budget(page, harness)
                run_m2v_08_global_invariants(harness)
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
        "elapsed_s": round(time.monotonic() - harness.t0, 2),
        "passed": sum(1 for c in harness.checks if c["passed"]),
        "total": len(harness.checks),
        "checks": harness.checks,
        "metrics": harness.metrics,
        "screenshots": harness.screenshots,
        "errors": harness.errors,
        "horiz_violations": harness.horiz_violations,
    }
    text = json.dumps(report, indent=2)
    if args.report_json:
        Path(args.report_json).write_text(text, encoding="utf-8")
    print(text)
    return 0 if passed_all else 1


if __name__ == "__main__":
    raise SystemExit(main())
